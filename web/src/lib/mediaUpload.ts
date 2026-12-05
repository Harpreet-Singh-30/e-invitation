import { RegistryFieldSpec } from '@invitehub/shared';
import api from './api';

export interface UploadMediaOptions {
  file: File;
  field: Pick<RegistryFieldSpec, 'key' | 'type' | 'mediaConstraints'>;
  invitationId: string;
  onProgress?: (percent: number) => void;
}

async function pollVideoStatus(
  invitationId: string,
  assetId: string,
  onProgress?: (percent: number) => void
): Promise<string> {
  const maxAttempts = 30;
  const pollInterval = 2000;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, pollInterval));
    try {
      const statusResponse = await api.get(
        `/api/host/invitations/${invitationId}/media/${assetId}/status`
      );
      const { status, url, displayUrl, originalUrl } = statusResponse.data.asset;
      if (status === 'ready') {
        return url || displayUrl || originalUrl;
      }
      if (status === 'failed') {
        throw new Error('Video processing failed');
      }
      onProgress?.(50 + Math.min(45, Math.round((attempt / maxAttempts) * 45)));
    } catch (err: any) {
      if (attempt === maxAttempts - 1) {
        throw err instanceof Error ? err : new Error('Video processing timeout');
      }
    }
  }
  throw new Error('Video processing timeout');
}

/** Shared client media uploader supporting drag-drop, signed >4 MB Supabase uploads, and video polling. */
export async function uploadInvitationMedia({
  file,
  field,
  invitationId,
  onProgress,
}: UploadMediaOptions): Promise<string> {
  const { mediaConstraints, type, key } = field;

  if (mediaConstraints?.maxBytes && file.size > mediaConstraints.maxBytes) {
    throw new Error(
      `File size exceeds ${Math.round(mediaConstraints.maxBytes / 1024 / 1024)}MB limit`
    );
  }

  if (
    mediaConstraints?.acceptedMimes &&
    file.type &&
    !mediaConstraints.acceptedMimes.includes(file.type)
  ) {
    throw new Error(`File type ${file.type} is not allowed`);
  }

  const useSignedDirectUpload = file.size > 4 * 1024 * 1024 || type === 'media_video';

  if (useSignedDirectUpload) {
    const slot =
      type === 'media_video' ? 'video' : type === 'media_audio' ? 'audio' : 'gallery';
    const signRes = await api.post(`/api/host/invitations/${invitationId}/media/signed-upload`, {
      filename: file.name,
      mimeType: file.type || 'application/octet-stream',
      fileSize: file.size,
      slot,
    });

    const signData = signRes.data;
    const putUrl: string = signData.uploadUrl;
    const putHeaders: Record<string, string> = {
      ...(signData.headers || {}),
      'Content-Type': file.type || 'application/octet-stream',
    };

    const putResult = await new Promise<any>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open(signData.method || 'PUT', putUrl, true);
      Object.entries(putHeaders).forEach(([k, v]) => xhr.setRequestHeader(k, v));
      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && evt.total > 0) {
          onProgress?.(Math.round((evt.loaded * 100) / evt.total));
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            resolve(xhr.responseText ? JSON.parse(xhr.responseText) : {});
          } catch {
            resolve({});
          }
        } else {
          let msg = `Direct upload failed (${xhr.status})`;
          try {
            const parsed = JSON.parse(xhr.responseText);
            msg = parsed?.message || parsed?.error || msg;
          } catch {
            // Keep default status message
          }
          reject(new Error(msg));
        }
      };
      xhr.onerror = () => reject(new Error('Network error during direct file upload.'));
      xhr.send(file);
    });

    if (signData.provider === 'supabase') {
      const completeRes = await api.post(
        `/api/host/invitations/${invitationId}/media/signed-upload/complete`,
        { assetId: signData.assetId }
      );
      const completedAsset = completeRes.data?.asset;
      onProgress?.(100);
      return completedAsset?.url || putResult?.url;
    }

    if (type === 'media_video' && signData.assetId) {
      const finalUrl = await pollVideoStatus(invitationId, signData.assetId, onProgress);
      onProgress?.(100);
      return finalUrl;
    }

    onProgress?.(100);
    return putResult?.url || signData.url;
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('fieldKey', key);

  const response = await api.post(`/api/host/invitations/${invitationId}/media`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (progressEvent) => {
      if (progressEvent.total) {
        onProgress?.(Math.round((progressEvent.loaded * 100) / progressEvent.total));
      }
    },
  });

  const uploadedAsset = response.data.asset;
  onProgress?.(100);
  return uploadedAsset.url || uploadedAsset.displayUrl || uploadedAsset.originalUrl;
}

