import path from 'path';
import fs from 'fs';
import { nanoid } from 'nanoid';
import jwt from 'jsonwebtoken';
import { validateUploadedMedia, type SupportedUploadMime } from './mediaValidation';
import { getEnvConfig } from '../config/env';

export interface UploadResult {
  url: string;
  filename: string;
  size: number;
  mimeType: string;
  provider: 'local' | 'supabase' | 'cloudinary';
}

export interface UploadOptions {
  buffer: Buffer;
  originalFilename?: string;
  mimeType: string;
  folder?: string;
  fixedFilename?: string;
  allowVideo?: boolean;
  skipValidation?: boolean;
  maxBytes?: number;
}

export interface DirectUploadTokenClaims {
  purpose: 'media_direct_upload';
  assetId: string;
  invitationId: string;
  userId: string;
  filename: string;
  mimeType: SupportedUploadMime;
  maxBytes: number;
}

export function getLocalUploadsDir(): string {
  return process.env.UPLOAD_DIR || (process.env.VERCEL ? '/tmp/uploads' : path.join(process.cwd(), 'uploads'));
}

try {
  const dir = getLocalUploadsDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
} catch {
  // Read-only serverless environment
}

export function generateDirectUploadToken(claims: Omit<DirectUploadTokenClaims, 'purpose'>, ttlSeconds = 900): string {
  const env = getEnvConfig();
  return jwt.sign({ ...claims, purpose: 'media_direct_upload' }, env.JWT_SECRET, { expiresIn: ttlSeconds });
}

export function verifyDirectUploadToken(token: string): DirectUploadTokenClaims {
  const env = getEnvConfig();
  const decoded = jwt.verify(token, env.JWT_SECRET) as DirectUploadTokenClaims;
  if (!decoded || decoded.purpose !== 'media_direct_upload') {
    throw new Error('INVALID_UPLOAD_TOKEN');
  }
  return decoded;
}

/** Report active storage provider capabilities honestly (Supabase Storage vs Cloudinary vs Local Disk + ffmpeg). */
export function getStorageProviderCapabilities() {
  const supabaseConfigured = Boolean(
    process.env.SUPABASE_URL && (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY)
  );
  const cloudinaryConfigured = Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_UPLOAD_PRESET);
  return {
    activeProvider: supabaseConfigured ? 'supabase' : cloudinaryConfigured ? 'cloudinary' : 'local',
    supportsSignedDirectUpload: true,
    supabaseConfigured,
    cloudinaryConfigured,
    localDiskDir: getLocalUploadsDir(),
  };
}

/** Upload validated binary payload (or pre-processed variant artifact) to active storage backend. */
export async function uploadMedia(options: UploadOptions): Promise<UploadResult> {
  const {
    buffer,
    originalFilename = 'file',
    mimeType,
    folder = 'invitations',
    fixedFilename,
    allowVideo = false,
    skipValidation = false,
    maxBytes,
  } = options;

  let canonicalMime = mimeType;
  let ext = path.extname(originalFilename || '').toLowerCase() || '';
  if (!skipValidation) {
    const validated = validateUploadedMedia({
      buffer,
      mimeType,
      originalFilename,
      maxBytes: maxBytes ?? getEnvConfig().MAX_FILE_SIZE,
      allowVideo,
    });
    canonicalMime = validated.mimeType;
    ext = validated.extension;
  }

  const uniqueName = fixedFilename || `${nanoid(16)}${ext}`;
  const storagePath = `${folder}/${uniqueName}`;

  // 1. Supabase Storage
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY;
  const supabaseBucket = process.env.SUPABASE_STORAGE_BUCKET || 'invitation-assets';

  if (supabaseUrl && supabaseKey) {
    try {
      const cleanUrl = supabaseUrl.replace(/\/+$/, '');
      const uploadEndpoint = `${cleanUrl}/storage/v1/object/${supabaseBucket}/${storagePath}`;

      const res = await fetch(uploadEndpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${supabaseKey}`,
          apikey: supabaseKey,
          'Content-Type': canonicalMime,
          'x-upsert': 'true',
        },
        body: buffer,
      });

      if (res.ok) {
        const publicUrl = `${cleanUrl}/storage/v1/object/public/${supabaseBucket}/${storagePath}`;
        return {
          url: publicUrl,
          filename: uniqueName,
          size: buffer.length,
          mimeType: canonicalMime,
          provider: 'supabase',
        };
      }
      const errText = await res.text();
      console.warn(`Supabase storage upload failed (${res.status}): ${errText}. Falling back to local disk.`);
    } catch (err) {
      console.warn('Supabase storage error, falling back to local disk:', err);
    }
  }

  // 2. Cloudinary
  const cloudinaryCloud = process.env.CLOUDINARY_CLOUD_NAME;
  const cloudinaryPreset = process.env.CLOUDINARY_UPLOAD_PRESET;

  if (cloudinaryCloud && cloudinaryPreset) {
    try {
      const formData = new FormData();
      const blob = new Blob([buffer], { type: canonicalMime });
      formData.append('file', blob, `${nanoid(8)}${ext}`);
      formData.append('upload_preset', cloudinaryPreset);
      formData.append('folder', folder);

      const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudinaryCloud}/auto/upload`, {
        method: 'POST',
        body: formData,
      });

      if (res.ok) {
        const data = (await res.json()) as any;
        return {
          url: data.secure_url || data.url,
          filename: uniqueName,
          size: buffer.length,
          mimeType: canonicalMime,
          provider: 'cloudinary',
        };
      }
    } catch (err) {
      console.warn('Cloudinary upload error, falling back to local disk:', err);
    }
  }

  // 3. Local Disk
  const dir = getLocalUploadsDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const localTarget = path.join(dir, path.basename(uniqueName));
  await fs.promises.writeFile(localTarget, buffer);

  return {
    url: `/uploads/${path.basename(uniqueName)}`,
    filename: path.basename(uniqueName),
    size: buffer.length,
    mimeType: canonicalMime,
    provider: 'local',
  };
}

/** Issue a direct-to-storage signed upload instruction (Supabase signed URL if available, else app-signed PUT). */
export async function issueSignedDirectUploadTarget(input: {
  assetId: string;
  invitationId: string;
  userId: string;
  mimeType: SupportedUploadMime;
  ext: string;
  maxBytes: number;
  folder: string;
}): Promise<{
  provider: 'supabase' | 'local';
  filename: string;
  storageKey: string;
  uploadUrl: string;
  method: 'PUT';
  headers: Record<string, string>;
  publicUrl: string;
  uploadToken: string;
}> {
  const filename = `${nanoid(16)}${input.ext}`;
  const storageKey = `${input.invitationId}/${filename}`;
  const storagePath = `${input.folder}/${filename}`;
  const uploadToken = generateDirectUploadToken({
    assetId: input.assetId,
    invitationId: input.invitationId,
    userId: input.userId,
    filename,
    mimeType: input.mimeType,
    maxBytes: input.maxBytes,
  });

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY;
  const supabaseBucket = process.env.SUPABASE_STORAGE_BUCKET || 'invitation-assets';

  if (supabaseUrl && supabaseKey) {
    try {
      const cleanUrl = supabaseUrl.replace(/\/+$/, '');
      const signRes = await fetch(`${cleanUrl}/storage/v1/object/upload/sign/${supabaseBucket}/${storagePath}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${supabaseKey}`,
          apikey: supabaseKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      });
      if (signRes.ok) {
        const signJson = (await signRes.json()) as { url?: string; signedURL?: string };
        const signedRel = signJson.url || signJson.signedURL;
        if (signedRel) {
          const uploadUrl = signedRel.startsWith('http') ? signedRel : `${cleanUrl}/storage/v1${signedRel}`;
          return {
            provider: 'supabase',
            filename,
            storageKey,
            uploadUrl,
            method: 'PUT',
            headers: { 'Content-Type': input.mimeType },
            publicUrl: `${cleanUrl}/storage/v1/object/public/${supabaseBucket}/${storagePath}`,
            uploadToken,
          };
        }
      }
    } catch {
      // Fallback cleanly to app-signed direct upload
    }
  }

  return {
    provider: 'local',
    filename,
    storageKey,
    uploadUrl: `/api/host/invitations/${input.invitationId}/media/direct-upload?token=${encodeURIComponent(uploadToken)}`,
    method: 'PUT',
    headers: { 'Content-Type': input.mimeType },
    publicUrl: `/uploads/${filename}`,
    uploadToken,
  };
}

/** Delete a media file from storage */
export async function deleteMedia(filename: string, folder = 'invitations'): Promise<boolean> {
  const safeName = path.basename(filename);
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY;
  const supabaseBucket = process.env.SUPABASE_STORAGE_BUCKET || 'invitation-assets';

  if (supabaseUrl && supabaseKey) {
    try {
      const cleanUrl = supabaseUrl.replace(/\/+$/, '');
      const storagePath = `${folder}/${safeName}`;
      const deleteEndpoint = `${cleanUrl}/storage/v1/object/${supabaseBucket}/${storagePath}`;

      await fetch(deleteEndpoint, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${supabaseKey}`,
          apikey: supabaseKey,
        },
      });
    } catch (err) {
      console.warn('Supabase delete error:', err);
    }
  }

  try {
    const localTarget = path.join(getLocalUploadsDir(), safeName);
    if (fs.existsSync(localTarget)) {
      await fs.promises.unlink(localTarget);
    }
    return true;
  } catch {
    return false;
  }
}
