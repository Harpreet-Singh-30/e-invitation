import React, { useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import type { TemplateEvent } from '../adapter';
import {
  formatEventTimeRange,
  formatFriendlyDate,
  formatShortBadgeDate,
  isNonEmpty,
  safeHref,
} from './invitationRuntime';
import { OCCASION_HERO_IMAGES } from '@invitehub/shared';
import { playCelebrationSfx } from './audio';
import './occasionStage.css';

export type OccasionCrestKind =
  | 'cake_candle'
  | 'arcade_coin'
  | 'storybook_butterfly'
  | 'safari_sun'
  | 'distillery_oak'
  | 'comic_bolt'
  | 'mermaid_shell'
  | 'vinyl_disc'
  | 'fairy_butterfly'
  | 'botanical_camellia'
  | 'astronaut_planet'
  | 'jubilee_rings'
  | 'ruby_gem'
  | 'sunset_arch'
  | 'cinema_reel'
  | 'crescent_lullaby'
  | 'woodland_acorn'
  | 'royal_crown'
  | 'sunny_daisy'
  | 'boho_rainbow'
  | 'brass_key_diya'
  | 'scandi_leaf'
  | 'haveli_jharokha'
  | 'coastal_anchor'
  | 'disco_mirrorball'
  | 'cocktail_coupe'
  | 'sacred_lotus'
  | 'khanda_darbar'
  | 'stained_dove'
  | 'crescent_noor'
  | 'banyan_lineage'
  | 'festive_diya'
  | 'sapphire_laurel'
  | 'compass_atlas'
  | 'solitaire_ring'
  | 'roka_thali';

export type OccasionGateStyle =
  | 'gift_box'
  | 'arcade_cabinet'
  | 'velvet_locket'
  | 'storybook_popup'
  | 'sanctuary_doors'
  | 'neon_shutter'
  | 'mandap_sanctum'
  | 'heirloom_folio'
  | 'crystal_monolith'
  | 'wax_envelope'
  | 'comic_burst'
  | 'shell_reveal'
  | 'holo_pass'
  | 'space_hatch'
  | 'carousel_curtain'
  | 'cinema_shutter';

export type OccasionParticleMood =
  | 'confetti_spark'
  | 'synth_grid'
  | 'petals_champagne'
  | 'stars_clouds'
  | 'embers_marigold'
  | 'mirrorball_rays'
  | 'lantern_leaves'
  | 'aurora_crystals';

const PARTICLE_SEEDS = [
  { left: '6%', delay: '0s', duration: '11.5s', size: 10 },
  { left: '14%', delay: '2.1s', duration: '14s', size: 7 },
  { left: '24%', delay: '0.9s', duration: '12s', size: 12 },
  { left: '35%', delay: '3.6s', duration: '13.5s', size: 8 },
  { left: '46%', delay: '1.4s', duration: '10.8s', size: 11 },
  { left: '58%', delay: '4.1s', duration: '13s', size: 9 },
  { left: '68%', delay: '0.5s', duration: '12.4s', size: 12 },
  { left: '79%', delay: '2.9s', duration: '11s', size: 8 },
  { left: '89%', delay: '1.7s', duration: '14.5s', size: 11 },
  { left: '95%', delay: '3.4s', duration: '12.2s', size: 7 },
] as const;

export function OccasionCrestSvg({
  kind,
  className = 'w-14 h-14',
}: {
  kind: OccasionCrestKind;
  className?: string;
}) {
  switch (kind) {
    case 'arcade_coin':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect x="8" y="16" width="48" height="32" rx="8" stroke="currentColor" strokeWidth="2.2" fill="currentColor" fillOpacity="0.12" />
          <path d="M18 32h10m-5-5v10" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="40" cy="29" r="3" fill="currentColor" />
          <circle cx="47" cy="35" r="3" fill="currentColor" />
        </svg>
      );
    case 'cake_candle':
    case 'distillery_oak':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M32 8 C35 13 35 17 32 19 C29 17 29 13 32 8 Z" fill="currentColor" />
          <rect x="30" y="20" width="4" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
          <rect x="18" y="28" width="28" height="10" rx="3" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.14" />
          <rect x="12" y="38" width="40" height="14" rx="4" stroke="currentColor" strokeWidth="2.2" fill="currentColor" fillOpacity="0.2" />
          <path d="M12 43 Q22 47 32 43 Q42 47 52 43" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'comic_bolt':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <polygon points="36,8 14,36 30,36 26,56 50,26 34,26" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
        </svg>
      );
    case 'mermaid_shell':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M12 42 C10 24 22 14 32 14 C42 14 54 24 52 42 L42 50 H22 Z" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2.2" />
          <path d="M32 14 V50 M22 18 L27 50 M42 18 L37 50" stroke="currentColor" strokeWidth="1.4" strokeOpacity="0.65" />
          <circle cx="32" cy="40" r="4.5" fill="currentColor" />
        </svg>
      );
    case 'vinyl_disc':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <circle cx="32" cy="32" r="20" stroke="currentColor" strokeWidth="2.2" fill="currentColor" fillOpacity="0.16" />
          <circle cx="32" cy="32" r="12" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.55" />
          <circle cx="32" cy="32" r="5" fill="currentColor" />
        </svg>
      );
    case 'astronaut_planet':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <circle cx="32" cy="32" r="13" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2.2" />
          <ellipse cx="32" cy="32" rx="25" ry="7" transform="rotate(-22 32 32)" stroke="currentColor" strokeWidth="2" />
          <circle cx="48" cy="18" r="2.5" fill="currentColor" />
        </svg>
      );
    case 'botanical_camellia':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <circle cx="32" cy="32" r="7" fill="currentColor" fillOpacity="0.35" stroke="currentColor" strokeWidth="1.8" />
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <ellipse key={deg} cx="32" cy="18" rx="6" ry="10" transform={`rotate(${deg} 32 32)`} stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.12" />
          ))}
        </svg>
      );
    case 'fairy_butterfly':
    case 'storybook_butterfly':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M32 22 C20 8 8 18 14 32 C18 38 26 36 32 34 C38 36 46 38 50 32 C56 18 44 8 32 22 Z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2" />
          <path d="M32 34 C22 36 16 46 22 52 C26 55 30 48 32 42 C34 48 38 55 42 52 C48 46 42 36 32 34 Z" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.8" />
          <line x1="32" y1="18" x2="32" y2="48" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'safari_sun':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <circle cx="32" cy="32" r="14" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2.2" />
          {Array.from({ length: 8 }).map((_, i) => (
            <line key={i} x1="32" y1="8" x2="32" y2="14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" transform={`rotate(${i * 45} 32 32)`} />
          ))}
        </svg>
      );
    case 'jubilee_rings':
    case 'ruby_gem':
    case 'sunset_arch':
    case 'cinema_reel':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <circle cx="25" cy="34" r="13" stroke="currentColor" strokeWidth="2.2" />
          <circle cx="39" cy="34" r="13" stroke="currentColor" strokeWidth="2.2" />
          <path d="M32 12 L36 18 L32 24 L28 18 Z" fill="currentColor" fillOpacity="0.35" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case 'crescent_lullaby':
    case 'woodland_acorn':
    case 'royal_crown':
    case 'sunny_daisy':
    case 'boho_rainbow':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M38 14 A18 18 0 1 0 50 42 A14 14 0 1 1 38 14 Z" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2.2" />
          <path d="M44 20 L46 25 L51 25 L47 28 L49 33 L44 30 L39 33 L41 28 L37 25 L42 25 Z" fill="currentColor" />
        </svg>
      );
    case 'brass_key_diya':
    case 'scandi_leaf':
    case 'haveli_jharokha':
    case 'coastal_anchor':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M14 34 L32 16 L50 34" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M20 31 V49 H44 V31" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.12" />
          <circle cx="32" cy="40" r="4" fill="currentColor" />
        </svg>
      );
    case 'disco_mirrorball':
    case 'cocktail_coupe':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <circle cx="32" cy="34" r="16" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.16" />
          <line x1="32" y1="8" x2="32" y2="18" stroke="currentColor" strokeWidth="2" />
          <ellipse cx="32" cy="34" rx="8" ry="16" stroke="currentColor" strokeWidth="1.4" />
          <line x1="16" y1="34" x2="48" y2="34" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case 'sacred_lotus':
    case 'khanda_darbar':
    case 'stained_dove':
    case 'crescent_noor':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M32 14 C38 24 38 36 32 46 C26 36 26 24 32 14 Z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2" />
          <path d="M32 46 C20 44 12 34 14 24 C22 26 28 34 32 46 Z" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.8" />
          <path d="M32 46 C44 44 52 34 50 24 C42 26 36 34 32 46 Z" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.8" />
          <path d="M18 50 H46" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'banyan_lineage':
    case 'festive_diya':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <circle cx="32" cy="24" r="14" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.14" />
          <circle cx="22" cy="30" r="8" stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.1" />
          <circle cx="42" cy="30" r="8" stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.1" />
          <path d="M32 34 V52 M24 52 H40" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'solitaire_ring':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <circle cx="32" cy="39" r="14" stroke="currentColor" strokeWidth="2.4" fill="currentColor" fillOpacity="0.1" />
          <path d="M25 14h14l4 6-11 9-11-9 4-6Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" fill="currentColor" fillOpacity="0.22" />
          <path d="M32 6v4M18 11l2.5 2.5M46 11l-2.5 2.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'roka_thali':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <circle cx="32" cy="34" r="20" stroke="currentColor" strokeWidth="2.2" fill="currentColor" fillOpacity="0.1" />
          <circle cx="32" cy="34" r="13" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 3" />
          <path d="M32 16c4 5 4 9 0 12-4-3-4-7 0-12Z" fill="currentColor" />
          <circle cx="24" cy="38" r="4" stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.2" />
          <circle cx="40" cy="38" r="4" stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.2" />
        </svg>
      );
    case 'sapphire_laurel':
    case 'compass_atlas':
    default:
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M32 10 L38 26 L54 32 L38 38 L32 54 L26 38 L10 32 L26 26 Z" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
          <circle cx="32" cy="32" r="5" fill="currentColor" />
        </svg>
      );
  }
}

export function AmbientCelebrationParticles({ mood }: { mood: OccasionParticleMood }) {
  const isRising = mood === 'embers_marigold' || mood === 'petals_champagne' || mood === 'lantern_leaves';
  return (
    <div className="occ-particles-layer" aria-hidden="true">
      {mood === 'synth_grid' && <div className="occ-synth-grid-floor opacity-30" />}
      {PARTICLE_SEEDS.map((p, idx) => (
        <span
          key={idx}
          className={`occ-particle-dot ${isRising ? 'is-rise' : ''}`}
          style={{
            left: p.left,
            width: `${p.size}px`,
            height: `${mood === 'confetti_spark' && idx % 2 === 0 ? p.size * 1.6 : p.size}px`,
            borderRadius: mood === 'confetti_spark' ? '3px' : '9999px',
            background:
              idx % 3 === 0
                ? 'var(--occ-accent)'
                : idx % 3 === 1
                ? 'var(--occ-accent-2)'
                : 'rgba(255,255,255,0.65)',
            boxShadow: `0 0 12px color-mix(in srgb, var(--occ-accent) 45%, transparent)`,
            animationDelay: p.delay,
            animationDuration: p.duration,
          }}
        />
      ))}
    </div>
  );
}

export function CelebrationTiltCard3D({
  children,
  className = '',
  intensity = 8,
}: {
  children: React.ReactNode;
  className?: string;
  intensity?: number;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);

  const applyTilt = useCallback(
    (clientX: number, clientY: number) => {
      const el = cardRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = (clientX - rect.left) / rect.width;
      const py = (clientY - rect.top) / rect.height;
      el.style.setProperty('--occ-rx', `${((0.5 - py) * intensity).toFixed(2)}deg`);
      el.style.setProperty('--occ-ry', `${((px - 0.5) * intensity).toFixed(2)}deg`);
      el.style.setProperty('--occ-mx', `${(px * 100).toFixed(1)}%`);
      el.style.setProperty('--occ-my', `${(py * 100).toFixed(1)}%`);
    },
    [intensity]
  );

  const resetTilt = useCallback(() => {
    const el = cardRef.current;
    if (!el) return;
    el.style.setProperty('--occ-rx', '0deg');
    el.style.setProperty('--occ-ry', '0deg');
  }, []);

  return (
    <div className="occ-tilt-wrap">
      <div
        ref={cardRef}
        onMouseMove={(e) => applyTilt(e.clientX, e.clientY)}
        onMouseLeave={resetTilt}
        onTouchMove={(e) => {
          const t = e.touches[0];
          if (t) applyTilt(t.clientX, t.clientY);
        }}
        onTouchEnd={resetTilt}
        onTouchCancel={resetTilt}
        className={`occ-tilt-card ${className}`}
      >
        {children}
        <div className="occ-tilt-sheen" aria-hidden="true" />
      </div>
    </div>
  );
}

export function OccasionGate3D({
  gateStyle,
  crestKind,
  isOpening,
  onOpen,
  eyebrow,
  title,
  subtitle,
  metaLine,
  ctaLabel,
  badgeEmoji,
  soundEnabled = true,
}: {
  gateStyle: OccasionGateStyle;
  crestKind: OccasionCrestKind;
  isOpening: boolean;
  onOpen: () => void;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  metaLine?: string;
  ctaLabel: string;
  badgeEmoji?: string;
  soundEnabled?: boolean;
}) {
  const gateClassMap: Record<OccasionGateStyle, string> = {
    gift_box: 'is-gift-hinge',
    carousel_curtain: 'is-gift-hinge',
    wax_envelope: 'is-wax-envelope',
    comic_burst: 'is-comic-burst',
    shell_reveal: 'is-shell-reveal',
    holo_pass: 'is-holo-pass',
    arcade_cabinet: '',
    velvet_locket: '',
    storybook_popup: 'is-wax-envelope',
    sanctuary_doors: '',
    neon_shutter: 'is-holo-pass',
    mandap_sanctum: '',
    heirloom_folio: '',
    crystal_monolith: '',
    space_hatch: 'is-shell-reveal',
    cinema_shutter: 'is-holo-pass',
  };

  const handleOpenClick = () => {
    const sfxKind =
      gateStyle === 'arcade_cabinet'
        ? 'arcade_blip'
        : gateStyle === 'comic_burst'
        ? 'comic_pow'
        : gateStyle === 'holo_pass'
        ? 'vinyl_drop'
        : gateStyle === 'wax_envelope' || gateStyle === 'storybook_popup' || gateStyle === 'shell_reveal'
        ? 'magic_sparkle'
        : 'confetti';
    playCelebrationSfx(sfxKind, soundEnabled);
    onOpen();
  };

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className={`occ-gate-backdrop ${gateClassMap[gateStyle] || ''} ${isOpening ? 'is-opening' : ''}`}
    >
      <div className="occ-gate-sticky-viewport">
        <div className="occ-gate-wing is-left" aria-hidden="true" />
        <div className="occ-gate-wing is-right" aria-hidden="true" />

        {gateStyle === 'arcade_cabinet' && <div className="occ-synth-grid-floor" aria-hidden="true" />}

        <motion.div
        initial={{ opacity: 0, scale: 0.92, rotateX: 8 }}
        animate={{ opacity: 1, scale: 1, rotateX: 0 }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        className="occ-gate-stage-card w-full max-w-md rounded-[2rem] p-7 sm:p-10 text-center backdrop-blur-xl"
        style={{
          background: 'linear-gradient(155deg, color-mix(in srgb, var(--occ-surface) 92%, #fff 8%), color-mix(in srgb, var(--occ-bg) 94%, #000 6%))',
        }}
      >
        {/* 3D Orbital Seal Medallion */}
        <div className="relative w-24 h-24 mx-auto mb-5 flex items-center justify-center occ-float-bob">
          <div
            className="occ-halo-ring absolute inset-0 rounded-full border border-dashed"
            style={{ borderColor: 'var(--occ-accent)' }}
          />
          <div
            className="occ-halo-ring-reverse absolute inset-2 rounded-full border opacity-55"
            style={{ borderColor: 'var(--occ-accent-2)' }}
          />
          <div
            className="w-16 h-16 rounded-full flex items-center justify-center shadow-inner"
            style={{
              background: 'radial-gradient(circle, color-mix(in srgb, var(--occ-accent) 26%, transparent), transparent)',
              color: 'var(--occ-accent)',
            }}
          >
            <OccasionCrestSvg kind={crestKind} className="w-10 h-10" />
          </div>
        </div>

        {eyebrow && (
          <p
            className="text-[11px] font-bold uppercase tracking-[0.26em] mb-2"
            style={{ color: 'var(--occ-accent)' }}
          >
            {eyebrow}
          </p>
        )}

        <h1
          className="ih-stage-display text-3xl sm:text-4xl font-semibold tracking-wide leading-tight mb-3"
          style={{ color: 'var(--occ-ink)' }}
        >
          {title}
        </h1>

        {subtitle && (
          <p className="ih-stage-serif italic text-base sm:text-lg mb-4 leading-relaxed" style={{ color: 'var(--occ-muted)' }}>
            &ldquo;{subtitle}&rdquo;
          </p>
        )}

        {metaLine && (
          <p
            className="text-xs uppercase tracking-[0.2em] font-semibold mb-7"
            style={{ color: 'var(--occ-accent)' }}
          >
            {metaLine}
          </p>
        )}

        <button
          type="button"
          onClick={handleOpenClick}
          className="w-full py-3.5 px-6 rounded-full font-bold text-xs sm:text-sm uppercase tracking-[0.2em] shadow-xl transition-transform hover:scale-[1.03] active:scale-[0.98] flex items-center justify-center gap-2.5 cursor-pointer"
          style={{
            background: 'var(--occ-btn-bg)',
            color: 'var(--occ-btn-ink)',
            boxShadow: '0 14px 30px -10px color-mix(in srgb, var(--occ-accent) 55%, transparent)',
          }}
        >
          <span>{ctaLabel}</span>
          {badgeEmoji && <span className="text-base">{badgeEmoji}</span>}
        </button>
      </motion.div>
      </div>
    </section>
  );
}

export function CelebrationEventPoster3D({
  ev,
  index,
  fallbackPhoto,
  posterPosition,
  onDownloadIcs,
  labels,
}: {
  ev: TemplateEvent;
  index: number;
  fallbackPhoto: string;
  posterPosition?: string;
  onDownloadIcs: (ev: any) => void;
  labels: {
    dateLabel: string;
    timeLabel: string;
    venueLabel: string;
    dressCodeLabel: string;
    addCalendar: string;
    openMaps: string;
    addressLocked: string;
    addressUnlockedBadge: string;
  };
}) {
  const dateBadge = formatShortBadgeDate(ev.eventDate || ev.date);
  const timeRange = formatEventTimeRange(ev);
  const posterPhoto = ev.posterImageUrl || fallbackPhoto || OCCASION_HERO_IMAGES.other;
  const mapUrl = safeHref(ev.mapLink || ev.mapUrl);

  return (
    <CelebrationTiltCard3D className="rounded-3xl overflow-hidden border border-[var(--occ-border)] bg-[var(--occ-card)]">
      <div className="grid grid-cols-1 md:grid-cols-12">
        <div className="md:col-span-5 relative min-h-[210px] overflow-hidden">
          <img
            src={posterPhoto}
            alt={ev.name || ev.title}
            className="w-full h-full object-cover"
            style={{ objectPosition: posterPosition || '50% 25%' }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
          <div
            className="top-3.5 left-3.5 occ-depth-badge px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest border border-[var(--occ-border)] backdrop-blur-md absolute"
            style={{ background: 'var(--occ-badge-bg)', color: 'var(--occ-accent)' }}
          >
            #{index + 1} • {dateBadge || formatFriendlyDate(ev.eventDate || ev.date)}
          </div>
          {ev.subtitle && (
            <div className="absolute bottom-3.5 left-3.5 right-3.5 text-xs font-medium text-white/90 italic">
              {ev.subtitle}
            </div>
          )}
        </div>

        <div className="md:col-span-7 p-6 sm:p-7 flex flex-col justify-between gap-4">
          <div>
            <h3 className="ih-stage-display text-xl sm:text-2xl font-semibold text-[var(--occ-ink)] mb-1.5">
              {ev.name || ev.title}
            </h3>
            {ev.quote && (
              <p className="ih-stage-serif italic text-sm text-[var(--occ-accent)] mb-3">
                &ldquo;{ev.quote}&rdquo;
              </p>
            )}
            {ev.description && (
              <p className="text-sm text-[var(--occ-muted)] leading-relaxed mb-4">
                {ev.description}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[var(--occ-muted)]">
              <div className="flex items-start gap-2">
                <span className="text-[var(--occ-accent)] font-semibold shrink-0">{labels.dateLabel.replace(/:+$/, '')}:</span>
                <span>{formatFriendlyDate(ev.eventDate || ev.date)}</span>
              </div>
              {timeRange && (
                <div className="flex items-start gap-2">
                  <span className="text-[var(--occ-accent)] font-semibold shrink-0">{labels.timeLabel.replace(/:+$/, '')}:</span>
                  <span>{timeRange}</span>
                </div>
              )}
              <div className="flex items-start gap-2 sm:col-span-2">
                <span className="text-[var(--occ-accent)] font-semibold shrink-0">{labels.venueLabel.replace(/:+$/, '')}:</span>
                <span>
                  {ev.venueName || ev.venue}
                  {!ev.addressLocked && isNonEmpty(ev.venueAddress || ev.address)
                    ? ` • ${ev.venueAddress || ev.address}`
                    : ''}
                  {ev.addressLocked && (
                    <span className="ml-2 inline-block px-2 py-0.5 rounded-full text-[10px] bg-amber-500/20 text-amber-300">
                      {labels.addressLocked}
                    </span>
                  )}
                </span>
              </div>
              {ev.dressCode && (
                <div className="flex items-start gap-2 sm:col-span-2">
                  <span className="text-[var(--occ-accent)] font-semibold shrink-0">{labels.dressCodeLabel.replace(/:+$/, '')}:</span>
                  <span>{ev.dressCode}</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[var(--occ-hairline)]">
            <button
              type="button"
              onClick={() => onDownloadIcs(ev)}
              className="px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider border border-[var(--occ-border)] text-[var(--occ-accent)] hover:bg-[var(--occ-glass)] transition cursor-pointer"
            >
              📅 {labels.addCalendar}
            </button>
            {mapUrl !== '#' && (
              <a
                href={mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider transition"
                style={{
                  background: 'var(--occ-btn-bg)',
                  color: 'var(--occ-btn-ink)',
                }}
              >
                📍 {labels.openMaps}
              </a>
            )}
          </div>
        </div>
      </div>
    </CelebrationTiltCard3D>
  );
}
