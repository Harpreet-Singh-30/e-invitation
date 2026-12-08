import { useEffect, useRef, useState } from 'react';

interface FloatingMusicButtonProps {
  playing: boolean;
  label: string;
  musicTitle?: string;
  onClick: () => void;
  buttonClassName: string;
}

export default function FloatingMusicButton({
  playing,
  label,
  musicTitle,
  onClick,
  buttonClassName,
}: FloatingMusicButtonProps) {
  const [popupText, setPopupText] = useState<string | null>(() =>
    playing
      ? `🎶 Now playing${musicTitle ? `: ${musicTitle}` : ''}`
      : '🎵 Tap here for music'
  );
  const prevPlayingRef = useRef(playing);

  // Initial prompt & playback-start popup notification
  useEffect(() => {
    const wasPlaying = prevPlayingRef.current;
    prevPlayingRef.current = playing;

    if (!wasPlaying && playing) {
      setPopupText(`🎶 Now playing${musicTitle ? `: ${musicTitle}` : ''}`);
    } else if (wasPlaying && !playing) {
      setPopupText(null);
      return;
    }

    const timer = window.setTimeout(() => {
      setPopupText(null);
    }, playing ? 4000 : 6500);

    return () => window.clearTimeout(timer);
  }, [playing, musicTitle]);

  return (
    <div className="ih-floating-music fixed bottom-4 left-4 z-50 flex flex-col items-start gap-2 max-w-[calc(100vw-2rem)]">
      {popupText && (
        <div
          role="status"
          aria-live="polite"
          className="ih-music-popup relative px-3.5 py-2 rounded-xl bg-slate-900/95 text-white text-xs font-medium shadow-2xl border border-amber-400/40 backdrop-blur-md flex items-center gap-2 max-w-[260px]"
        >
          <span className="truncate">{popupText}</span>
          <span
            aria-hidden="true"
            className="absolute -bottom-1.5 left-5 w-3 h-3 bg-slate-900/95 border-r border-b border-amber-400/40 rotate-45"
          />
        </div>
      )}

      <div className="relative inline-flex items-center">
        {/* Subtle pulsing attention ring */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-1 rounded-full ${
            playing
              ? 'bg-amber-400/30 animate-ping'
              : 'bg-rose-400/20 animate-pulse'
          }`}
          style={{ animationDuration: playing ? '2.2s' : '2.8s' }}
        />

        <button
          type="button"
          onClick={() => {
            if (playing) setPopupText(null);
            onClick();
          }}
          aria-pressed={playing}
          title={musicTitle || label}
          className={`relative ${buttonClassName} flex items-center gap-2`}
        >
          {playing ? (
            <span className="inline-flex items-end gap-[2px] h-3 shrink-0" aria-hidden="true">
              <span className="w-[2.5px] bg-current rounded-full ih-eq-bar ih-eq-bar-1" />
              <span className="w-[2.5px] bg-current rounded-full ih-eq-bar ih-eq-bar-2" />
              <span className="w-[2.5px] bg-current rounded-full ih-eq-bar ih-eq-bar-3" />
            </span>
          ) : (
            <span aria-hidden="true" className="inline-block animate-bounce" style={{ animationDuration: '2.2s' }}>
              ♫
            </span>
          )}
          <span className="truncate max-w-[180px] sm:max-w-[240px]">{label}</span>
        </button>
      </div>
    </div>
  );
}

