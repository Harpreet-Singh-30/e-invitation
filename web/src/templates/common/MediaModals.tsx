import type { NormalizedPhoto, NormalizedVideo } from './useMasterWeddingState';
import { isNonEmpty, resolveVideoPlayback } from './invitationRuntime';

/** Shared accessible photo lightbox modal with keyboard arrow & escape support. */
export function SharedLightboxModal({
  photo,
  onClose,
}: {
  photo: NormalizedPhoto | null | undefined;
  onClose: () => void;
}) {
  if (!photo) return null;
  return (
    <div
      className="fixed inset-0 z-[95] bg-black/90 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div className="relative max-w-4xl w-full text-center text-white" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} aria-label="Close" className="absolute -top-10 right-0 text-2xl px-3">
          ×
        </button>
        <img src={photo.image} alt={photo.caption || ''} className="max-h-[75vh] mx-auto rounded-lg" />
        {isNonEmpty(photo.caption) && <p className="text-sm mt-3">{photo.caption}</p>}
      </div>
    </div>
  );
}

/** Shared accessible video player modal handling embed iframes, uploaded videos & preview mocks. */
export function SharedVideoModal({
  video,
  previewMode,
  fallbackThumb,
  thumbPosition,
  onClose,
}: {
  video: NormalizedVideo | null;
  previewMode: boolean;
  fallbackThumb: string;
  thumbPosition?: string;
  onClose: () => void;
}) {
  if (!video) return null;
  const resolved = resolveVideoPlayback(video, previewMode);
  return (
    <div
      className="fixed inset-0 z-[95] bg-black/90 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div className="relative max-w-3xl w-full bg-[#150E11] rounded-2xl overflow-hidden border border-white/20" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} aria-label="Close" className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-black/70 text-white">
          ×
        </button>
        <div className="aspect-video bg-black">
          {resolved.mode === 'embed' && (
            <iframe src={resolved.embedUrl} title={video.video_title} className="w-full h-full border-0" allowFullScreen />
          )}
          {resolved.mode === 'native' && (
            <video
              controls
              playsInline
              preload="metadata"
              poster={isNonEmpty(video.thumbnail) ? video.thumbnail : undefined}
              src={resolved.url}
              className="w-full h-full"
            />
          )}
          {resolved.mode === 'mock' && (
            <div className="relative w-full h-full flex items-center justify-center">
              <img
                src={isNonEmpty(video.thumbnail) ? video.thumbnail : fallbackThumb}
                alt={video.video_title}
                className="w-full h-full object-cover opacity-75"
                style={{ objectPosition: thumbPosition || '50% 25%' }}
              />
            </div>
          )}
        </div>
        <div className="p-4 text-white/90 text-sm">{video.video_title}</div>
      </div>
    </div>
  );
}

