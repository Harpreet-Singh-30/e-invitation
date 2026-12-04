import { useState, useRef } from 'react';
import { RegistryFieldSpec } from '@invitehub/shared';
import api from '../lib/api';

interface MediaUploadFieldProps {
  field: RegistryFieldSpec;
  value: string | null | undefined;
  onChange: (url: string) => void;
  invitationId: string;
  disabled?: boolean;
}

export default function MediaUploadField({
  field,
  value,
  onChange,
  invitationId,
  disabled = false,
}: MediaUploadFieldProps) {
  const { label, helpText, type, mediaConstraints } = field;
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setUploading(true);
    setUploadProgress(0);

    try {
      // Validate file size
      if (mediaConstraints?.maxBytes && file.size > mediaConstraints.maxBytes) {
        throw new Error(
          `File size exceeds ${Math.round(mediaConstraints.maxBytes / 1024 / 1024)}MB limit`
        );
      }

      // Validate MIME type
      if (
        mediaConstraints?.acceptedMimes &&
        !mediaConstraints.acceptedMimes.includes(file.type)
      ) {
        throw new Error(`File type ${file.type} is not allowed`);
      }

      // Use signed direct upload for files > 4 MB (to bypass Vercel's 4.5 MB payload cap) or videos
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

        // Upload binary directly (uses XMLHttpRequest so progress bar updates smoothly without sending API auth header to Supabase)
        const putResult = await new Promise<any>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open(signData.method || 'PUT', putUrl, true);
          Object.entries(putHeaders).forEach(([k, v]) => xhr.setRequestHeader(k, v));
          xhr.upload.onprogress = (evt) => {
            if (evt.lengthComputable && evt.total > 0) {
              setUploadProgress(Math.round((evt.loaded * 100) / evt.total));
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
          onChange(completedAsset?.url || putResult?.url);
        } else if (type === 'media_video' && signData.assetId) {
          const finalUrl = await pollVideoStatus(signData.assetId);
          onChange(finalUrl);
        } else {
          onChange(putResult?.url || signData.url);
        }

        setUploadProgress(100);
        return;
      }

      const formData = new FormData();
      formData.append('file', file);
      formData.append('fieldKey', field.key);

      const response = await api.post(`/api/host/invitations/${invitationId}/media`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setUploadProgress(percentCompleted);
          }
        },
      });

      const uploadedAsset = response.data.asset;
      onChange(uploadedAsset.url || uploadedAsset.displayUrl || uploadedAsset.originalUrl);

      setUploadProgress(100);
    } catch (err: any) {
      console.error('Upload error:', err);
      const status = err.response?.status;
      if (status === 413 && !err.response?.data?.message) {
        setError(
          'File exceeds the 4.5 MB serverless upload limit. Configure SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY for direct large-file uploads.'
        );
      } else {
        setError(err.response?.data?.message || err.message || 'Upload failed');
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const pollVideoStatus = async (assetId: string): Promise<string> => {
    const maxAttempts = 30;
    const pollInterval = 2000; // 2 seconds

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, pollInterval));

      try {
        const statusResponse = await api.get(
          `/api/host/invitations/${invitationId}/media/${assetId}/status`
        );
        const { status, url, displayUrl, originalUrl } = statusResponse.data.asset;

        if (status === 'ready') {
          return url || displayUrl || originalUrl;
        } else if (status === 'failed') {
          throw new Error('Video processing failed');
        }

        // Update progress for processing
        const processingProgress = 50 + Math.min(45, Math.round((attempt / maxAttempts) * 45));
        setUploadProgress(processingProgress);
      } catch (err: any) {
        if (attempt === maxAttempts - 1) {
          throw new Error('Video processing timeout');
        }
      }
    }

    throw new Error('Video processing timeout');
  };

  const handleRemove = () => {
    if (confirm('Remove this file?')) {
      onChange('');
    }
  };

  const getAcceptedTypes = () => {
    if (!mediaConstraints?.acceptedMimes) {
      if (type === 'media_image') return 'image/*';
      if (type === 'media_audio') return 'audio/*';
      if (type === 'media_video') return 'video/*';
    }
    return mediaConstraints?.acceptedMimes.join(',');
  };

  const getMediaIcon = () => {
    if (type === 'media_image') return '🖼️';
    if (type === 'media_audio') return '🎵';
    if (type === 'media_video') return '🎬';
    return '📎';
  };

  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>

      {value ? (
        <div className="space-y-3">
          {/* Preview */}
          <div className="border border-gray-200 rounded-lg p-3 bg-gray-50">
            {type === 'media_image' && (
              <img
                src={value}
                alt={label}
                className="max-w-full h-auto max-h-48 rounded-lg mx-auto"
              />
            )}
            {type === 'media_audio' && (
              <audio controls className="w-full">
                <source src={value} />
                Your browser does not support audio playback.
              </audio>
            )}
            {type === 'media_video' && (
              <video controls className="max-w-full h-auto max-h-64 rounded-lg mx-auto">
                <source src={value} />
                Your browser does not support video playback.
              </video>
            )}
          </div>

          {/* URL display and remove button */}
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={value}
              readOnly
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg bg-gray-100 text-sm text-gray-600 font-mono"
            />
            <button
              type="button"
              onClick={handleRemove}
              disabled={disabled}
              className="px-3 py-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-sm font-medium transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Remove
            </button>
          </div>
        </div>
      ) : (
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept={getAcceptedTypes()}
            onChange={handleFileSelect}
            disabled={disabled || uploading}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || uploading}
            className="w-full px-4 py-3 border-2 border-dashed border-gray-300 rounded-lg hover:border-rose-400 hover:bg-rose-50 transition text-sm font-medium text-gray-600 hover:text-rose-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            <span className="text-xl">{getMediaIcon()}</span>
            <span>{uploading ? 'Uploading...' : `Upload ${label}`}</span>
          </button>
        </div>
      )}

      {/* Upload progress */}
      {uploading && (
        <div className="mt-2">
          <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
            <div
              className="bg-rose-600 h-2 transition-all duration-300 ease-out"
              style={{ width: `${uploadProgress}%` }}
            ></div>
          </div>
          <p className="text-xs text-gray-500 mt-1 text-center">{uploadProgress}%</p>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Help text */}
      {helpText && <p className="text-xs text-gray-500 mt-1">{helpText}</p>}

      {/* File constraints */}
      {mediaConstraints && (
        <p className="text-xs text-gray-400 mt-1">
          {mediaConstraints.maxBytes &&
            `Max size: ${Math.round(mediaConstraints.maxBytes / 1024 / 1024)}MB`}
          {mediaConstraints.acceptedMimes &&
            ` • Formats: ${mediaConstraints.acceptedMimes
              .map((m) => m.split('/')[1])
              .join(', ')}`}
        </p>
      )}
    </div>
  );
}
