import path from 'node:path';
import {
  ALLOWED_ALL_UPLOAD_MIME_TYPES,
  ALLOWED_MEDIA_MIME_TYPES,
  ALLOWED_VIDEO_MIME_TYPES,
  FORBIDDEN_UPLOAD_EXTENSIONS,
  DEFAULT_MAX_UPLOAD_BYTES,
  DEFAULT_MAX_VIDEO_UPLOAD_BYTES,
  type AllowedMediaMimeType,
  type AllowedVideoMimeType,
} from '@invitehub/shared';

export type SupportedUploadMime = AllowedMediaMimeType | AllowedVideoMimeType;

export class MediaValidationError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = 'MediaValidationError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

interface MimeSpec {
  canonicalMime: SupportedUploadMime;
  canonicalExt: string;
  validExts: readonly string[];
  matchesMagic: (buf: Buffer) => boolean;
}

const MIME_SPECS: Record<SupportedUploadMime, MimeSpec> = {
  'image/jpeg': {
    canonicalMime: 'image/jpeg',
    canonicalExt: '.jpg',
    validExts: ['.jpg', '.jpeg'],
    matchesMagic: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  'image/png': {
    canonicalMime: 'image/png',
    canonicalExt: '.png',
    validExts: ['.png'],
    matchesMagic: (b) =>
      b.length >= 8 &&
      b[0] === 0x89 &&
      b[1] === 0x50 &&
      b[2] === 0x4e &&
      b[3] === 0x47 &&
      b[4] === 0x0d &&
      b[5] === 0x0a &&
      b[6] === 0x1a &&
      b[7] === 0x0a,
  },
  'image/gif': {
    canonicalMime: 'image/gif',
    canonicalExt: '.gif',
    validExts: ['.gif'],
    matchesMagic: (b) => {
      if (b.length < 6) return false;
      const head = b.subarray(0, 6).toString('ascii');
      return head === 'GIF87a' || head === 'GIF89a';
    },
  },
  'image/webp': {
    canonicalMime: 'image/webp',
    canonicalExt: '.webp',
    validExts: ['.webp'],
    matchesMagic: (b) =>
      b.length >= 12 &&
      b.subarray(0, 4).toString('ascii') === 'RIFF' &&
      b.subarray(8, 12).toString('ascii') === 'WEBP',
  },
  'audio/mpeg': {
    canonicalMime: 'audio/mpeg',
    canonicalExt: '.mp3',
    validExts: ['.mp3'],
    matchesMagic: (b) =>
      b.length >= 3 &&
      (b.subarray(0, 3).toString('ascii') === 'ID3' ||
        (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)),
  },
  'audio/mp3': {
    canonicalMime: 'audio/mpeg',
    canonicalExt: '.mp3',
    validExts: ['.mp3'],
    matchesMagic: (b) =>
      b.length >= 3 &&
      (b.subarray(0, 3).toString('ascii') === 'ID3' ||
        (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)),
  },
  'audio/wav': {
    canonicalMime: 'audio/wav',
    canonicalExt: '.wav',
    validExts: ['.wav'],
    matchesMagic: (b) =>
      b.length >= 12 &&
      b.subarray(0, 4).toString('ascii') === 'RIFF' &&
      b.subarray(8, 12).toString('ascii') === 'WAVE',
  },
  'audio/ogg': {
    canonicalMime: 'audio/ogg',
    canonicalExt: '.ogg',
    validExts: ['.ogg', '.oga'],
    matchesMagic: (b) => b.length >= 4 && b.subarray(0, 4).toString('ascii') === 'OggS',
  },
  'video/mp4': {
    canonicalMime: 'video/mp4',
    canonicalExt: '.mp4',
    validExts: ['.mp4', '.m4v'],
    matchesMagic: (b) => b.length >= 12 && b.subarray(4, 8).toString('ascii') === 'ftyp',
  },
  'video/webm': {
    canonicalMime: 'video/webm',
    canonicalExt: '.webm',
    validExts: ['.webm'],
    matchesMagic: (b) =>
      b.length >= 16 &&
      b[0] === 0x1a &&
      b[1] === 0x45 &&
      b[2] === 0xdf &&
      b[3] === 0xa3 &&
      b.subarray(0, 64).toString('latin1').toLowerCase().includes('webm'),
  },
};

const ACTIVE_MARKUP_MARKERS = ['<svg', '<?xml', '<!doctype', '<html', '<script', '<iframe', '<object', '<embed'];

function containsActiveMarkupHeader(buf: Buffer): boolean {
  const sample = buf
    .subarray(0, 512)
    .toString('utf8')
    .replace(/^\uFEFF/, '')
    .trimStart()
    .toLowerCase();
  return ACTIVE_MARKUP_MARKERS.some((marker) => sample.includes(marker));
}

/** Pre-buffer MIME & extension gate (blocks SVG/HTML/XML before reading into memory). */
export function assertAllowedUploadHeader(
  mimeType: string,
  originalFilename?: string,
  options?: { allowVideo?: boolean }
): void {
  const normalizedMime = mimeType.toLowerCase().trim();
  const ext = path.extname(originalFilename || '').toLowerCase();

  if ((FORBIDDEN_UPLOAD_EXTENSIONS as readonly string[]).includes(ext)) {
    throw new MediaValidationError(
      415,
      'FORBIDDEN_MEDIA_EXTENSION',
      `File extension ${ext} is prohibited for security reasons`
    );
  }

  if (normalizedMime === 'image/svg+xml' || normalizedMime.includes('svg') || normalizedMime.includes('xml')) {
    throw new MediaValidationError(
      415,
      'SVG_UPLOAD_FORBIDDEN',
      'SVG uploads are prohibited for security reasons'
    );
  }

  const allowList = options?.allowVideo
    ? (ALLOWED_ALL_UPLOAD_MIME_TYPES as readonly string[])
    : (ALLOWED_MEDIA_MIME_TYPES as readonly string[]);

  if (!allowList.includes(normalizedMime)) {
    throw new MediaValidationError(
      415,
      'UNSUPPORTED_MEDIA_TYPE',
      `File type ${mimeType} is not supported`
    );
  }
}

export interface ValidatedMediaDescriptor {
  mimeType: SupportedUploadMime;
  extension: string;
}

/** Validate uploaded buffer bytes, extension consistency, size, and binary magic numbers. */
export function validateUploadedMedia(input: {
  buffer: Buffer;
  mimeType: string;
  originalFilename?: string;
  maxBytes?: number;
  allowVideo?: boolean;
}): ValidatedMediaDescriptor {
  const isDeclaredVideo = (ALLOWED_VIDEO_MIME_TYPES as readonly string[]).includes(input.mimeType.toLowerCase().trim());
  const defaultLimit = isDeclaredVideo ? DEFAULT_MAX_VIDEO_UPLOAD_BYTES : DEFAULT_MAX_UPLOAD_BYTES;
  const maxBytes = input.maxBytes ?? defaultLimit;

  if (!input.buffer || input.buffer.length === 0) {
    throw new MediaValidationError(400, 'EMPTY_FILE', 'Uploaded file is empty');
  }
  if (input.buffer.length > maxBytes) {
    throw new MediaValidationError(413, 'FILE_TOO_LARGE', `File exceeds maximum allowed size of ${maxBytes} bytes`);
  }

  assertAllowedUploadHeader(input.mimeType, input.originalFilename, { allowVideo: input.allowVideo });

  const normalizedMime = input.mimeType.toLowerCase().trim() as SupportedUploadMime;
  const spec = MIME_SPECS[normalizedMime];
  const ext = path.extname(input.originalFilename || '').toLowerCase();

  if (ext && !spec.validExts.includes(ext)) {
    throw new MediaValidationError(
      400,
      'EXTENSION_MIME_MISMATCH',
      `File extension ${ext} does not match declared type ${normalizedMime}`
    );
  }

  if (containsActiveMarkupHeader(input.buffer)) {
    throw new MediaValidationError(
      415,
      'ACTIVE_MARKUP_DETECTED',
      'Uploaded payload contains prohibited SVG or markup content'
    );
  }

  if (!spec.matchesMagic(input.buffer)) {
    throw new MediaValidationError(
      400,
      'INVALID_FILE_SIGNATURE',
      `Uploaded file content does not match declared type ${normalizedMime}`
    );
  }

  return {
    mimeType: spec.canonicalMime,
    extension: spec.canonicalExt,
  };
}
