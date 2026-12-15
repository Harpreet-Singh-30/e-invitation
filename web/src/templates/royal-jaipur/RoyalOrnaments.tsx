import React, { useCallback, useRef } from 'react';
import type { TemplateEvent } from '../adapter';
import { formatEventTimeRange, formatShortBadgeDate, isNonEmpty } from '../common/invitationRuntime';

const PETAL_SEEDS = [
  { left: '8%', delay: '0s', duration: '11s', size: 10, kind: 'petal' },
  { left: '19%', delay: '2.4s', duration: '13s', size: 7, kind: 'spark' },
  { left: '31%', delay: '1.1s', duration: '10.5s', size: 11, kind: 'petal' },
  { left: '44%', delay: '4.2s', duration: '14s', size: 6, kind: 'spark' },
  { left: '57%', delay: '0.6s', duration: '12s', size: 10, kind: 'petal' },
  { left: '69%', delay: '3.1s', duration: '11.5s', size: 8, kind: 'spark' },
  { left: '81%', delay: '1.8s', duration: '13.5s', size: 11, kind: 'petal' },
  { left: '92%', delay: '5s', duration: '12.5s', size: 7, kind: 'spark' },
] as const;

export const EVENT_DEFAULT_ARTWORK_PHOTOS: Record<string, string> = {
  haldi: '/images/royal-jaipur/haldi-courtyard.jpg',
  mehendi: '/images/royal-jaipur/sangeet-palace.jpg',
  sangeet: '/images/royal-jaipur/sangeet-palace.jpg',
  wedding: '/images/royal-jaipur/pheras-mandap.jpg',
  reception: '/images/royal-jaipur/reception-ballroom.jpg',
  custom: '/images/royal-jaipur/hero-couple.jpg',
};

/** Slow-rotating sacred geometric lotus mandala in brushed gold. */
export function RotatingMandala({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 260 260"
      aria-hidden="true"
      className={`rj-mandala-svg ${className}`}
    >
      <defs>
        <radialGradient id="rj-mandala-grad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.95" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0.35" />
        </radialGradient>
      </defs>
      <circle cx="130" cy="130" r="122" fill="none" stroke="url(#rj-mandala-grad)" strokeWidth="1.2" strokeDasharray="3 5" />
      <circle cx="130" cy="130" r="108" fill="none" stroke="currentColor" strokeWidth="1" strokeOpacity="0.55" />
      <circle cx="130" cy="130" r="78" fill="none" stroke="currentColor" strokeWidth="1.1" strokeOpacity="0.65" />
      <circle cx="130" cy="130" r="46" fill="none" stroke="currentColor" strokeWidth="1" strokeOpacity="0.5" />
      {Array.from({ length: 16 }).map((_, i) => (
        <g key={i} transform={`rotate(${i * 22.5} 130 130)`}>
          <path
            d="M130 10 C138 30 138 44 130 56 C122 44 122 30 130 10 Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            strokeOpacity="0.6"
          />
          <circle cx="130" cy="22" r="2" fill="currentColor" fillOpacity="0.7" />
        </g>
      ))}
      {Array.from({ length: 8 }).map((_, i) => (
        <g key={`inner-${i}`} transform={`rotate(${i * 45} 130 130)`}>
          <path
            d="M130 56 C140 76 140 94 130 108 C120 94 120 76 130 56 Z"
            fill="currentColor"
            fillOpacity="0.08"
            stroke="currentColor"
            strokeWidth="1"
            strokeOpacity="0.55"
          />
        </g>
      ))}
    </svg>
  );
}

/** Four Rajasthani filigree corners for royal cards and medallions. */
export function JharokhaCorners({ light = false }: { light?: boolean }) {
  const colorClass = light ? 'text-[#EAD39E]/75' : 'text-[var(--rj-accent-dark)]/55';
  const corners = ['tl', 'tr', 'bl', 'br'] as const;
  return (
    <>
      {corners.map((pos) => (
        <svg
          key={pos}
          viewBox="0 0 48 48"
          aria-hidden="true"
          className={`rj-corner-ornament is-${pos} ${colorClass}`}
        >
          <path d="M4 44 V14 C4 8 8 4 14 4 H44" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M10 38 V18 C10 13 13 10 18 10 H38" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="2 3" />
          <circle cx="12" cy="12" r="2.6" fill="currentColor" />
        </svg>
      ))}
    </>
  );
}

/** Traditional Mangal Kalash & Lotus finial emblem. */
export function RoyalKalashCrest({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 88 52" aria-hidden="true" className={`rj-kalash-crest ${className}`}>
      <path d="M8 38 H32 M56 38 H80" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.55" />
      <circle cx="20" cy="38" r="2" fill="currentColor" fillOpacity="0.7" />
      <circle cx="68" cy="38" r="2" fill="currentColor" fillOpacity="0.7" />
      <path
        d="M36 27 C30 20 26 24 27 29 M52 27 C58 20 62 24 61 29 M44 25 C40 16 48 16 44 25"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="44" cy="23" r="4.5" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M36 28 H52 C55 34 53 44 44 46 C35 44 33 34 36 28 Z"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path d="M35 34 Q44 38 53 34" fill="none" stroke="currentColor" strokeWidth="1" strokeOpacity="0.75" />
    </svg>
  );
}

/** Traditional hanging toran & brass bell section divider. */
export function PalaceToranDivider({ className = '' }: { className?: string }) {
  return (
    <div className={`rj-toran-divider ${className}`} aria-hidden="true">
      <span className="rj-toran-line" />
      <svg viewBox="0 0 120 28" className="w-24 h-6 shrink-0 text-[var(--rj-accent-dark)]">
        <path d="M4 10 Q32 24 60 10 Q88 24 116 10" fill="none" stroke="currentColor" strokeWidth="1.4" strokeOpacity="0.75" />
        <path d="M60 4 L66 12 L60 20 L54 12 Z" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="1.3" />
        <circle cx="32" cy="18" r="2.4" fill="currentColor" />
        <circle cx="88" cy="18" r="2.4" fill="currentColor" />
        <circle cx="60" cy="24" r="2" fill="currentColor" />
      </svg>
      <span className="rj-toran-line" />
    </div>
  );
}

/** GPU-friendly falling marigold petals & warm golden sparks. */
export function FloatingRoyalPetals() {
  return (
    <div className="rj-petals-layer" aria-hidden="true">
      {PETAL_SEEDS.map((p, idx) => (
        <span
          key={idx}
          className={`rj-floating-particle is-${p.kind}`}
          style={{
            left: p.left,
            width: `${p.size}px`,
            height: `${p.kind === 'petal' ? p.size * 1.4 : p.size}px`,
            animationDelay: p.delay,
            animationDuration: p.duration,
          }}
        />
      ))}
    </div>
  );
}

/** Interactive 3D perspective card with subtle tilt + gold light reflection sheen. */
export function RoyalTiltCard({
  children,
  className = '',
  intensity = 7,
}: {
  children: React.ReactNode;
  className?: string;
  intensity?: number;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);

  const applyTiltFromPoint = useCallback(
    (clientX: number, clientY: number) => {
      const el = cardRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = (clientX - rect.left) / rect.width;
      const py = (clientY - rect.top) / rect.height;
      const rx = (0.5 - py) * intensity;
      const ry = (px - 0.5) * intensity;
      el.style.setProperty('--rj-rx', `${rx.toFixed(2)}deg`);
      el.style.setProperty('--rj-ry', `${ry.toFixed(2)}deg`);
      el.style.setProperty('--rj-mx', `${(px * 100).toFixed(1)}%`);
      el.style.setProperty('--rj-my', `${(py * 100).toFixed(1)}%`);
    },
    [intensity]
  );

  const resetTilt = useCallback(() => {
    const el = cardRef.current;
    if (!el) return;
    el.style.setProperty('--rj-rx', '0deg');
    el.style.setProperty('--rj-ry', '0deg');
  }, []);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => applyTiltFromPoint(e.clientX, e.clientY),
    [applyTiltFromPoint]
  );

  const handleTouchMove = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const touch = e.touches[0];
      if (touch) applyTiltFromPoint(touch.clientX, touch.clientY);
    },
    [applyTiltFromPoint]
  );

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={resetTilt}
      onTouchMove={handleTouchMove}
      onTouchEnd={resetTilt}
      onTouchCancel={resetTilt}
      className={`rj-tilt-card ${className}`}
    >
      {children}
      <div className="rj-tilt-sheen" aria-hidden="true" />
    </div>
  );
}

/** Luxury 3D arch-framed event poster pairing rich photography & gold calligraphy overlay. */
export function RoyalEventPoster({
  ev,
  coupleLine,
  posterKicker,
  safePosterUrl,
  posterPosition,
  fallbackImg,
}: {
  ev: TemplateEvent;
  coupleLine: string;
  posterKicker: string;
  safePosterUrl?: string;
  posterPosition?: string;
  fallbackImg: string;
}) {
  const artKey = (ev.eventArtwork || 'custom').toLowerCase();
  const bgPhoto = safePosterUrl || EVENT_DEFAULT_ARTWORK_PHOTOS[artKey] || EVENT_DEFAULT_ARTWORK_PHOTOS.custom;
  const dateStr = formatShortBadgeDate(ev.eventDate || ev.date);
  const timeStr = formatEventTimeRange(ev);
  const venueLine = ev.venueAreaPublic || ev.venueCity || '';

  return (
    <RoyalTiltCard className="rj-poster-3d max-w-[340px] w-full mx-auto rounded-[28px]" intensity={9}>
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[26px] border-2 border-[#EAD39E]/75 bg-[#2A0B14] shadow-2xl">
        <img
          src={bgPhoto}
          alt={`${ev.name || ev.title} Royal Poster`}
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
          style={{ objectPosition: posterPosition || '50% 25%' }}
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).src = fallbackImg;
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(22,8,13,0.45) 0%, rgba(22,8,13,0.18) 42%, rgba(22,8,13,0.86) 80%, rgba(16,5,9,0.96) 100%)',
          }}
        />
        {/* Inner Mughal Scalloped Arch SVG Overlay */}
        <svg viewBox="0 0 360 480" aria-hidden="true" className="absolute inset-0 w-full h-full pointer-events-none">
          <path
            d="M22 456 V118 C22 58 95 28 180 16 C265 28 338 58 338 118 V456 Z"
            fill="none"
            stroke="#EAD39E"
            strokeOpacity="0.72"
            strokeWidth="1.8"
          />
          <path
            d="M32 446 V124 C32 70 100 42 180 30 C260 42 328 70 328 124 V446 Z"
            fill="none"
            stroke="#EAD39E"
            strokeOpacity="0.38"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
        </svg>

        <div className="relative z-10 h-full flex flex-col justify-between p-6 text-center text-[#FFFDF9]">
          <div className="pt-2">
            <span className="inline-block px-3 py-1 rounded-full bg-black/45 backdrop-blur-sm border border-[#EAD39E]/45 rj-cinzel text-[10px] tracking-[0.22em] uppercase text-[#EAD39E]">
              {posterKicker}
            </span>
          </div>

          <div className="pb-2 space-y-1.5">
            {isNonEmpty(coupleLine) && (
              <p className="rj-serif italic text-base text-[#EAD39E] [text-shadow:0_2px_10px_rgba(0,0,0,0.65)]">{coupleLine}</p>
            )}
            <h3 className="rj-serif text-2xl sm:text-[26px] leading-tight font-semibold text-white [text-shadow:0_3px_14px_rgba(0,0,0,0.75)] px-2">
              {ev.name || ev.title}
            </h3>
            <div className="w-16 h-[1.5px] bg-gradient-to-r from-transparent via-[#EAD39E] to-transparent mx-auto my-1.5" />
            {(isNonEmpty(dateStr) || isNonEmpty(timeStr)) && (
              <p className="rj-cinzel text-[11px] tracking-[0.14em] uppercase text-[#F7E6BE]">
                {[dateStr, timeStr].filter(isNonEmpty).join(' • ')}
              </p>
            )}
            {isNonEmpty(venueLine) && (
              <p className="text-[11px] tracking-[0.18em] uppercase text-[#EAD39E]/85">{venueLine}</p>
            )}
          </div>
        </div>
      </div>
    </RoyalTiltCard>
  );
}

