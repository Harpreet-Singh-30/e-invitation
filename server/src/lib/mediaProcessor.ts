import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { prisma } from './prisma';
import { uploadMedia } from './storage';
import { validateUploadedMedia } from './mediaValidation';

const execFileAsync = promisify(execFile);

export interface MediaVariantRecord {
  url: string;
  storageKey: string;
  mimeType: string;
  size: number;
  width?: number;
  height?: number;
}

const activeJobs = new Map<string, Promise<void>>();

function trackMediaJob(assetId: string, job: Promise<void>): Promise<void> {
  const tracked = job.finally(() => {
    if (activeJobs.get(assetId) === tracked) {
      activeJobs.delete(assetId);
    }
  });
  activeJobs.set(assetId, tracked);
  return tracked;
}

/** Await in-flight background transcode/probe job (primarily for deterministic integration tests). */
export async function waitForMediaJob(assetId: string): Promise<void> {
  const job = activeJobs.get(assetId);
  if (job) {
    await job;
  }
}

/** Run ffprobe to extract duration and dimensions for MP4/WebM assets. */
export async function probeVideoMetadata(filePath: string): Promise<{
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
}> {
  const ffprobeBin = process.env.FFPROBE_BIN || 'ffprobe';
  const { stdout } = await execFileAsync(ffprobeBin, [
    '-v', 'error',
    '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height:format=duration',
    '-of', 'json',
    filePath,
  ], { timeout: 25000 });

  const parsed = JSON.parse(stdout || '{}') as {
    streams?: Array<{ width?: number; height?: number }>;
    format?: { duration?: string | number };
  };
  const vStream = parsed.streams?.[0];
  const rawDur = parsed.format?.duration !== undefined ? Number(parsed.format.duration) : NaN;
  return {
    width: typeof vStream?.width === 'number' ? vStream.width : null,
    height: typeof vStream?.height === 'number' ? vStream.height : null,
    durationSeconds: Number.isFinite(rawDur) ? Math.round(rawDur * 100) / 100 : null,
  };
}

/**
 * Strip EXIF/GPS metadata and build `thumb` (400w WebP), `display` (1600w WebP), and `og` (1200x630 JPEG) variants.
 * Returns animated GIF flag when multi-frame GIF needs async MP4 transcoding.
 */
export async function prepareImageUploadArtifacts(input: {
  buffer: Buffer;
  mimeType: string;
  baseStem: string;
  folder: string;
  invitationId: string;
}): Promise<
  | {
      kind: 'static_image';
      width: number | null;
      height: number | null;
      primary: { url: string; filename: string; size: number; mimeType: string; provider: 'local' | 'supabase' | 'cloudinary' };
      variants: Record<string, MediaVariantRecord>;
    }
  | {
      kind: 'animated_gif';
      width: number | null;
      height: number | null;
      poster: MediaVariantRecord;
      posterProvider: 'local' | 'supabase' | 'cloudinary';
    }
> {
  const isGif = input.mimeType === 'image/gif';
  const meta = await sharp(input.buffer, { animated: isGif }).metadata();
  const isAnimatedGif = isGif && (meta.pages ?? 1) > 1;

  if (isAnimatedGif) {
    // Synchronous poster extraction from first frame (strips all metadata)
    const posterBuf = await sharp(input.buffer, { page: 0 })
      .rotate()
      .resize({ width: 1200, withoutEnlargement: true })
      .jpeg({ quality: 84 })
      .toBuffer();
    const posterMeta = await sharp(posterBuf).metadata();
    const posterUpload = await uploadMedia({
      buffer: posterBuf,
      originalFilename: `${input.baseStem}-poster.jpg`,
      fixedFilename: `${input.baseStem}-poster.jpg`,
      mimeType: 'image/jpeg',
      folder: input.folder,
      skipValidation: true,
    });
    return {
      kind: 'animated_gif',
      width: meta.width ?? posterMeta.width ?? null,
      height: meta.pageHeight ?? meta.height ?? posterMeta.height ?? null,
      posterProvider: posterUpload.provider,
      poster: {
        url: posterUpload.url,
        storageKey: `${input.invitationId}/${posterUpload.filename}`,
        mimeType: 'image/jpeg',
        size: posterUpload.size,
        width: posterMeta.width ?? undefined,
        height: posterMeta.height ?? undefined,
      },
    };
  }

  // Static raster image: `.rotate()` applies EXIF orientation then omits all EXIF/GPS/XMP metadata
  const thumbOut = await sharp(input.buffer)
    .rotate()
    .resize({ width: 400, withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer({ resolveWithObject: true });

  const displayOut = await sharp(input.buffer)
    .rotate()
    .resize({ width: 1600, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });

  const ogOut = await sharp(input.buffer)
    .rotate()
    .resize({ width: 1200, height: 630, fit: 'cover', position: 'centre' })
    .jpeg({ quality: 84 })
    .toBuffer({ resolveWithObject: true });

  const [thumbUp, displayUp, ogUp] = await Promise.all([
    uploadMedia({
      buffer: thumbOut.data,
      originalFilename: `${input.baseStem}-thumb.webp`,
      fixedFilename: `${input.baseStem}-thumb.webp`,
      mimeType: 'image/webp',
      folder: input.folder,
      skipValidation: true,
    }),
    uploadMedia({
      buffer: displayOut.data,
      originalFilename: `${input.baseStem}-display.webp`,
      fixedFilename: `${input.baseStem}-display.webp`,
      mimeType: 'image/webp',
      folder: input.folder,
      skipValidation: true,
    }),
    uploadMedia({
      buffer: ogOut.data,
      originalFilename: `${input.baseStem}-og.jpg`,
      fixedFilename: `${input.baseStem}-og.jpg`,
      mimeType: 'image/jpeg',
      folder: input.folder,
      skipValidation: true,
    }),
  ]);

  return {
    kind: 'static_image',
    width: displayOut.info.width ?? meta.width ?? null,
    height: displayOut.info.height ?? meta.height ?? null,
    primary: displayUp,
    variants: {
      thumb: {
        url: thumbUp.url,
        storageKey: `${input.invitationId}/${thumbUp.filename}`,
        mimeType: 'image/webp',
        size: thumbUp.size,
        width: thumbOut.info.width,
        height: thumbOut.info.height,
      },
      display: {
        url: displayUp.url,
        storageKey: `${input.invitationId}/${displayUp.filename}`,
        mimeType: 'image/webp',
        size: displayUp.size,
        width: displayOut.info.width,
        height: displayOut.info.height,
      },
      og: {
        url: ogUp.url,
        storageKey: `${input.invitationId}/${ogUp.filename}`,
        mimeType: 'image/jpeg',
        size: ogUp.size,
        width: ogOut.info.width,
        height: ogOut.info.height,
      },
    },
  };
}

/** Async job converting animated GIF to muted looping MP4 + poster variant. */
export function enqueueAnimatedGifToMp4Job(input: {
  assetId: string;
  invitationId: string;
  gifBuffer: Buffer;
  baseStem: string;
  folder: string;
  poster: MediaVariantRecord;
}): Promise<void> {
  const runJob = async () => {
    const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'ih-gif-'));
    const gifPath = path.join(tmpDir, 'input.gif');
    const mp4Path = path.join(tmpDir, 'output.mp4');
    try {
      await fs.promises.writeFile(gifPath, input.gifBuffer);
      const ffmpegBin = process.env.FFMPEG_BIN || 'ffmpeg';
      await execFileAsync(ffmpegBin, [
        '-y',
        '-f', 'gif',
        '-i', gifPath,
        '-movflags', '+faststart',
        '-pix_fmt', 'yuv420p',
        '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2',
        '-an',
        mp4Path,
      ], { timeout: 45000 });

      const probe = await probeVideoMetadata(mp4Path);
      const mp4Buffer = await fs.promises.readFile(mp4Path);
      const mp4Up = await uploadMedia({
        buffer: mp4Buffer,
        originalFilename: `${input.baseStem}.mp4`,
        fixedFilename: `${input.baseStem}.mp4`,
        mimeType: 'video/mp4',
        folder: input.folder,
        skipValidation: true,
      });

      const variants: Record<string, MediaVariantRecord> = {
        poster: input.poster,
        mp4: {
          url: mp4Up.url,
          storageKey: `${input.invitationId}/${mp4Up.filename}`,
          mimeType: 'video/mp4',
          size: mp4Up.size,
          width: probe.width ?? input.poster.width,
          height: probe.height ?? input.poster.height,
        },
      };

      await prisma.mediaAsset.update({
        where: { id: input.assetId },
        data: {
          cdnUrl: mp4Up.url,
          storageKey: `${input.invitationId}/${mp4Up.filename}`,
          mimeType: 'video/mp4',
          fileSize: mp4Up.size,
          width: probe.width ?? input.poster.width ?? null,
          height: probe.height ?? input.poster.height ?? null,
          durationSeconds: probe.durationSeconds,
          variantsJson: variants as any,
          status: 'ready',
          processingError: null,
        },
      });
    } catch (err: any) {
      await prisma.mediaAsset.update({
        where: { id: input.assetId },
        data: {
          status: 'failed',
          processingError: String(err?.message || 'GIF conversion failed').slice(0, 500),
        },
      }).catch(() => {});
    } finally {
      await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
  };
  return trackMediaJob(input.assetId, runJob());
}

/** Async job probing video metadata, extracting a poster frame, and storing final ready/failed status. */
export function enqueueVideoProcessJob(input: {
  assetId: string;
  invitationId: string;
  buffer: Buffer;
  mimeType: string;
  originalFilename: string;
  baseStem: string;
  folder: string;
  maxBytes: number;
  storedUrl: string;
  storedStorageKey: string;
}): Promise<void> {
  const runJob = async () => {
    const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'ih-vid-'));
    const ext = input.mimeType === 'video/webm' ? '.webm' : '.mp4';
    const inputPath = path.join(tmpDir, `input${ext}`);
    const posterPath = path.join(tmpDir, 'poster.jpg');
    try {
      validateUploadedMedia({
        buffer: input.buffer,
        mimeType: input.mimeType,
        originalFilename: input.originalFilename,
        maxBytes: input.maxBytes,
        allowVideo: true,
      });

      await fs.promises.writeFile(inputPath, input.buffer);
      const probe = await probeVideoMetadata(inputPath);
      if (!probe.width || !probe.height) {
        throw new Error('Unable to read valid video dimensions from stream');
      }

      const ffmpegBin = process.env.FFMPEG_BIN || 'ffmpeg';
      await execFileAsync(ffmpegBin, [
        '-y',
        '-ss', '00:00:00.2',
        '-i', inputPath,
        '-vframes', '1',
        '-vf', 'scale=1200:-2',
        posterPath,
      ], { timeout: 30000 }).catch(async () => {
        // Fallback at timestamp 0 for single-frame / ultra-short clips
        await execFileAsync(ffmpegBin, [
          '-y',
          '-i', inputPath,
          '-vframes', '1',
          '-vf', 'scale=1200:-2',
          posterPath,
        ], { timeout: 30000 });
      });

      const rawPoster = await fs.promises.readFile(posterPath);
      const cleanPoster = await sharp(rawPoster).jpeg({ quality: 84 }).toBuffer({ resolveWithObject: true });
      const posterUp = await uploadMedia({
        buffer: cleanPoster.data,
        originalFilename: `${input.baseStem}-poster.jpg`,
        fixedFilename: `${input.baseStem}-poster.jpg`,
        mimeType: 'image/jpeg',
        folder: input.folder,
        skipValidation: true,
      });

      const variants: Record<string, MediaVariantRecord> = {
        original: {
          url: input.storedUrl,
          storageKey: input.storedStorageKey,
          mimeType: input.mimeType,
          size: input.buffer.length,
          width: probe.width,
          height: probe.height,
        },
        poster: {
          url: posterUp.url,
          storageKey: `${input.invitationId}/${posterUp.filename}`,
          mimeType: 'image/jpeg',
          size: posterUp.size,
          width: cleanPoster.info.width,
          height: cleanPoster.info.height,
        },
      };

      await prisma.mediaAsset.update({
        where: { id: input.assetId },
        data: {
          width: probe.width,
          height: probe.height,
          durationSeconds: probe.durationSeconds,
          variantsJson: variants as any,
          status: 'ready',
          processingError: null,
        },
      });
    } catch (err: any) {
      await prisma.mediaAsset.update({
        where: { id: input.assetId },
        data: {
          status: 'failed',
          processingError: String(err?.message || 'Video processing failed').slice(0, 500),
        },
      }).catch(() => {});
    } finally {
      await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
  };
  return trackMediaJob(input.assetId, runJob());
}

