import { useRef, useState } from 'react';
import { RegistryFieldSpec } from '@invitehub/shared';
import { uploadInvitationMedia } from '../lib/mediaUpload';
import ConfirmModal from './ConfirmModal';

interface MediaUploadFieldProps {
  field: RegistryFieldSpec;
  value: string | null | undefined;
  onChange: (url: string) => void;
  invitationId: string;
  disabled?: boolean;
  imagePosition?: string;
  onImagePositionChange?: (position: string) => void;
}

export function parseObjectPosition(pos?: string): { x: number; y: number } {
  const match = /^\s*(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%\s*$/.exec(pos || '');
  if (!match) return { x: 50, y: 25 };
  return {
    x: Math.min(100, Math.max(0, Number(match[1]))),
    y: Math.min(100, Math.max(0, Number(match[2]))),
  };
}

export interface FocalImageFrameProps {
  src: string;
  alt: string;
  imagePosition?: string;
  onImagePositionChange?: (position: string) => void;
  disabled?: boolean;
  heightClass?: string;
  rightAction?: React.ReactNode;
}

/** Shared interactive drag-to-fit image focal frame used across single media fields & gallery albums. */
export function FocalImageFrame({
  src,
  alt,
  imagePosition,
  onImagePositionChange,
  disabled = false,
  heightClass = 'h-48',
  rightAction,
}: FocalImageFrameProps) {
  const [isPanning, setIsPanning] = useState(false);
  const panningRef = useRef(false);
  const panStartRef = useRef<{ clientX: number; clientY: number; x: number; y: number } | null>(null);
  const parsedPos = parseObjectPosition(imagePosition);
  const currentPosCss = `${parsedPos.x}% ${parsedPos.y}%`;

  const startPan = (clientX: number, clientY: number) => {
    if (!onImagePositionChange || disabled) return;
    panningRef.current = true;
    setIsPanning(true);
    panStartRef.current = { clientX, clientY, x: parsedPos.x, y: parsedPos.y };
  };

  const movePan = (clientX: number, clientY: number) => {
    if (!panningRef.current || !panStartRef.current || !onImagePositionChange) return;
    const dx = clientX - panStartRef.current.clientX;
    const dy = clientY - panStartRef.current.clientY;
    // Dragging image right reveals left side (smaller X%); dragging down reveals top (smaller Y%)
    const nextX = Math.round(Math.min(100, Math.max(0, panStartRef.current.x - dx * 0.45)));
    const nextY = Math.round(Math.min(100, Math.max(0, panStartRef.current.y - dy * 0.45)));
    onImagePositionChange(`${nextX}% ${nextY}%`);
  };

  const endPan = () => {
    panningRef.current = false;
    setIsPanning(false);
    panStartRef.current = null;
  };

  return (
    <div className="space-y-1.5">
      <div
        className={`relative w-full ${heightClass} rounded-lg overflow-hidden bg-slate-900 select-none touch-none ${
          onImagePositionChange && !disabled ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') : ''
        }`}
        onPointerDown={(e) => {
          if (onImagePositionChange && !disabled) {
            e.stopPropagation();
            try {
              (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
            } catch {
              // synthetic pointer events in tests may not expose active pointerId
            }
            startPan(e.clientX, e.clientY);
          }
        }}
        onPointerMove={(e) => movePan(e.clientX, e.clientY)}
        onPointerUp={endPan}
        onPointerCancel={endPan}
      >
        <img
          src={src}
          alt={alt}
          draggable={false}
          onDragStart={(e) => e.preventDefault()}
          className="w-full h-full object-cover pointer-events-none select-none"
          style={{ objectPosition: currentPosCss }}
        />
        {onImagePositionChange && !disabled && (
          <>
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_2px_rgba(0,0,0,0.55)] transition-opacity ${
                isPanning ? 'w-4 h-4 bg-rose-500/80 opacity-100 scale-110' : 'w-3 h-3 bg-white/40 opacity-75'
              }`}
              style={{ left: `${parsedPos.x}%`, top: `${parsedPos.y}%` }}
            />
            <div className="pointer-events-none absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2 text-[10px] font-medium text-white bg-black/60 backdrop-blur-xs px-2.5 py-1 rounded-md">
              <span>✋ Drag photo to adjust fit</span>
              <span>{Math.round(parsedPos.x)}% · {Math.round(parsedPos.y)}%</span>
            </div>
          </>
        )}
      </div>
      {onImagePositionChange && !disabled && (
        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onImagePositionChange('50% 15%')}
              className="px-2 py-0.5 rounded bg-white border border-gray-200 hover:border-rose-300 text-gray-700"
            >
              Fit Top / Faces
            </button>
            <button
              type="button"
              onClick={() => onImagePositionChange('50% 50%')}
              className="px-2 py-0.5 rounded bg-white border border-gray-200 hover:border-rose-300 text-gray-700"
            >
              Center
            </button>
          </div>
          {rightAction}
        </div>
      )}
    </div>
  );
}

export default function MediaUploadField({
  field,
  value,
  onChange,
  invitationId,
  disabled = false,
  imagePosition,
  onImagePositionChange,
}: MediaUploadFieldProps) {
  const { label, helpText, type, mediaConstraints } = field;
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFile = async (file: File) => {
    if (!file || disabled) return;
    setError('');
    setUploading(true);
    setUploadProgress(0);

    try {
      const url = await uploadInvitationMedia({
        file,
        field,
        invitationId,
        onProgress: setUploadProgress,
      });
      onChange(url);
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

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
  };

  const handleDragEnter = (e: React.DragEvent) => {
    if (disabled || !e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (disabled || !e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    if (!dragActive) setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    if (!e.dataTransfer?.files?.length) return;
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (disabled || uploading) return;
    const file = e.dataTransfer.files[0];
    if (file) void processFile(file);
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

      <input
        ref={fileInputRef}
        type="file"
        accept={getAcceptedTypes()}
        onChange={handleFileSelect}
        disabled={disabled || uploading}
        className="hidden"
      />

      {value ? (
        <div
          className={`space-y-2.5 rounded-xl transition ${dragActive ? 'ring-2 ring-rose-500 bg-rose-50/40 p-1' : ''}`}
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {/* Preview (+ Drag-to-fit focal frame for images & file-drop replacement) */}
          <div className="border border-gray-200 rounded-xl p-2.5 bg-gray-50 space-y-2">
            {type === 'media_image' && (
              <FocalImageFrame
                src={value}
                alt={label}
                imagePosition={imagePosition}
                onImagePositionChange={onImagePositionChange}
                disabled={disabled}
                heightClass="h-48"
                rightAction={
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-rose-600 hover:text-rose-700 font-medium"
                  >
                    Replace or drop new file
                  </button>
                }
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
              className="flex-1 min-w-0 px-3 py-2 border border-gray-300 rounded-lg bg-gray-100 text-xs sm:text-sm text-gray-600 font-mono"
            />
            <button
              type="button"
              onClick={() => setConfirmRemoveOpen(true)}
              disabled={disabled}
              className="shrink-0 px-3 py-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-sm font-medium transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Remove
            </button>
          </div>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          onClick={() => !disabled && !uploading && fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !disabled && !uploading) {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`w-full px-4 py-4 border-2 border-dashed rounded-lg transition text-sm font-medium flex flex-col items-center justify-center gap-1 cursor-pointer ${
            dragActive
              ? 'border-rose-500 bg-rose-50 text-rose-700'
              : 'border-gray-300 hover:border-rose-400 hover:bg-rose-50 text-gray-600 hover:text-rose-700'
          } ${disabled || uploading ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          <div className="flex items-center gap-2">
            <span className="text-xl">{getMediaIcon()}</span>
            <span>
              {uploading
                ? `Uploading ${uploadProgress}%...`
                : dragActive
                ? `Drop ${label} here`
                : `Drag & drop or click to upload ${label}`}
            </span>
          </div>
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

      <ConfirmModal
        open={confirmRemoveOpen}
        title="Remove File"
        message={`Remove ${label} from this section?`}
        confirmLabel="Remove"
        variant="danger"
        onCancel={() => setConfirmRemoveOpen(false)}
        onConfirm={() => {
          onChange('');
          setConfirmRemoveOpen(false);
        }}
      />
    </div>
  );
}
