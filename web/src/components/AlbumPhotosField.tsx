import { useRef, useState } from 'react';
import { ALLOWED_IMAGE_MIME_TYPES, DEFAULT_MAX_UPLOAD_BYTES } from '@invitehub/shared';
import { uploadInvitationMedia } from '../lib/mediaUpload';
import ConfirmModal from './ConfirmModal';
import { FocalImageFrame } from './MediaUploadField';

export interface AlbumPhotoItem {
  id?: string;
  image: string;
  caption?: string;
}

interface AlbumPhotosFieldProps {
  photos: AlbumPhotoItem[];
  onChange: (photos: AlbumPhotoItem[]) => void;
  invitationId: string;
  albumCaption?: string;
  maxTotalPhotos?: number;
  disabled?: boolean;
  albumIndex?: number;
  imagePositions?: Record<string, string>;
  onImagePositionChange?: (posKey: string, pos: string) => void;
}

/** Multi-photo drag-and-drop uploader, focal-point panner & caption editor inside each Gallery Album. */
export default function AlbumPhotosField({
  photos,
  onChange,
  invitationId,
  albumCaption = '',
  maxTotalPhotos = 60,
  disabled = false,
  albumIndex,
  imagePositions = {},
  onImagePositionChange,
}: AlbumPhotosFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [draggingFile, setDraggingFile] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [confirmRemoveIdx, setConfirmRemoveIdx] = useState<number | null>(null);

  const list = Array.isArray(photos) ? photos : [];

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList || []).filter((f) => f && f.size > 0);
    if (files.length === 0 || disabled) return;

    const remaining = Math.max(0, maxTotalPhotos - list.length);
    if (remaining <= 0) {
      setError(`Maximum ${maxTotalPhotos} photos reached.`);
      return;
    }

    const batch = files.slice(0, remaining);
    setError('');
    setUploadingCount(batch.length);
    setProgress(0);

    const added: AlbumPhotoItem[] = [];
    for (let i = 0; i < batch.length; i++) {
      const file = batch[i];
      try {
        const url = await uploadInvitationMedia({
          file,
          field: {
            key: 'gallery.photos.image',
            type: 'media_image',
            mediaConstraints: {
              acceptedMimes: ALLOWED_IMAGE_MIME_TYPES,
              maxBytes: DEFAULT_MAX_UPLOAD_BYTES,
            },
          },
          invitationId,
          onProgress: (pct) => {
            const overall = Math.round(((i + pct / 100) / batch.length) * 100);
            setProgress(overall);
          },
        });
        if (url) {
          added.push({
            id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${i}`,
            image: url,
            caption: albumCaption || '',
          });
        }
      } catch (err: any) {
        setError(err?.response?.data?.message || err?.message || `Failed to upload ${file.name}`);
      }
    }

    if (added.length > 0) {
      onChange([...list, ...added]);
    }
    setUploadingCount(0);
    setProgress(0);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-sm font-medium text-gray-700">
          Album Photos ({list.length})
        </label>
        <span className="text-[11px] text-gray-500">Upload or drop multiple photos at once</span>
      </div>

      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ALLOWED_IMAGE_MIME_TYPES.join(',')}
        onChange={(e) => e.target.files && void handleFiles(e.target.files)}
        disabled={disabled || uploadingCount > 0}
        className="hidden"
      />

      <div
        role="button"
        tabIndex={0}
        onClick={() => !disabled && uploadingCount === 0 && inputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !disabled && uploadingCount === 0) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragEnter={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!disabled) setDraggingFile(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!disabled && !draggingFile) setDraggingFile(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDraggingFile(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDraggingFile(false);
          if (!disabled && e.dataTransfer?.files?.length) {
            void handleFiles(e.dataTransfer.files);
          }
        }}
        className={`w-full px-4 py-4 border-2 border-dashed rounded-xl transition text-center cursor-pointer ${
          draggingFile
            ? 'border-rose-500 bg-rose-50 text-rose-700'
            : 'border-gray-300 bg-white hover:border-rose-400 hover:bg-rose-50/60 text-gray-600'
        } ${disabled || uploadingCount > 0 ? 'opacity-60 cursor-not-allowed' : ''}`}
      >
        <div className="text-xl mb-1">📸</div>
        <p className="text-xs font-semibold">
          {uploadingCount > 0
            ? `Uploading ${uploadingCount} photo${uploadingCount > 1 ? 's' : ''}... (${progress}%)`
            : 'Drag & drop multiple photos here, or click to select files'}
        </p>
        <p className="text-[11px] text-gray-400 mt-0.5">JPEG, PNG, WebP • Auto-grouped into this album</p>
      </div>

      {uploadingCount > 0 && (
        <div className="w-full bg-gray-200 rounded-full h-1.5 overflow-hidden">
          <div className="bg-rose-600 h-1.5 transition-all duration-200" style={{ width: `${progress}%` }} />
        </div>
      )}

      {error && (
        <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} className="text-red-500 hover:text-red-700 font-bold">
            ✕
          </button>
        </div>
      )}

      {list.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          {list.map((photo, idx) => {
            const albumPosKey =
              typeof albumIndex === 'number' ? `gallery.albums.${albumIndex}.photos.${idx}.image` : '';
            const idPosKey = photo.id ? `gallery.photos.id.${photo.id}.image` : '';
            const resolvedPos =
              (idPosKey && imagePositions[idPosKey]) ||
              (albumPosKey && imagePositions[albumPosKey]) ||
              (photo.image && imagePositions[photo.image]) ||
              undefined;
            const sharedCount = list.filter((p) => p?.image === photo.image).length;

            return (
              <div
                key={photo.id || idx}
                className="rounded-xl border border-gray-200 bg-white overflow-hidden shadow-xs flex flex-col p-2 space-y-2"
              >
                <div className="relative">
                  <FocalImageFrame
                    src={photo.image}
                    alt={photo.caption || `Album photo ${idx + 1}`}
                    heightClass="h-36"
                    disabled={disabled}
                    imagePosition={resolvedPos}
                    onImagePositionChange={
                      onImagePositionChange
                        ? (pos) => {
                            if (idPosKey) onImagePositionChange(idPosKey, pos);
                            if (albumPosKey) onImagePositionChange(albumPosKey, pos);
                            if (photo.image && sharedCount <= 1) {
                              onImagePositionChange(photo.image, pos);
                            }
                          }
                        : undefined
                    }
                    rightAction={
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveIdx(idx)}
                        disabled={disabled}
                        className="text-red-600 hover:text-red-700 font-medium"
                      >
                        Remove
                      </button>
                    }
                  />
                </div>
                <input
                  type="text"
                  value={photo.caption || ''}
                  onChange={(e) => {
                    const updated = [...list];
                    updated[idx] = { ...updated[idx], caption: e.target.value };
                    onChange(updated);
                  }}
                  disabled={disabled}
                  maxLength={200}
                  placeholder="Photo caption (optional)"
                  className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:ring-1 focus:ring-rose-500 focus:border-rose-500"
                />
              </div>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={confirmRemoveIdx !== null}
        title="Remove Photo"
        message="Remove this photo from the album?"
        confirmLabel="Remove"
        variant="danger"
        onCancel={() => setConfirmRemoveIdx(null)}
        onConfirm={() => {
          if (confirmRemoveIdx !== null) {
            onChange(list.filter((_, i) => i !== confirmRemoveIdx));
          }
          setConfirmRemoveIdx(null);
        }}
      />
    </div>
  );
}

