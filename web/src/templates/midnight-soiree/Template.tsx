import { useState } from 'react';
import { motion } from 'framer-motion';
import type { TemplateData } from '../adapter';
import { useCelebrationState } from '../common/useMasterWeddingState';
import { OccasionBodySections, OCCASION_SECTION_REVEAL } from '../common/OccasionCommonSections';
import {
  AmbientCelebrationParticles,
  CelebrationTiltCard3D,
  OccasionCrestSvg,
  OccasionGate3D,
} from '../common/OccasionStagePrimitives';
import '../common/occasionStage.css';

const PARTY_PRESET_VARS: Record<string, Record<string, string>> = {
  'ultraviolet-night': {
    '--occ-bg': '#100724',
    '--occ-surface': '#1c0d3d',
    '--occ-card': 'rgba(28, 13, 61, 0.88)',
    '--occ-ink': '#f8fafc',
    '--occ-muted': '#e9d5ff',
    '--occ-accent': '#d946ef',
    '--occ-accent-2': '#22d3ee',
    '--occ-border': 'rgba(217, 70, 239, 0.42)',
    '--occ-btn-bg': 'linear-gradient(135deg, #d946ef 0%, #22d3ee 100%)',
    '--occ-btn-ink': '#ffffff',
  },
  'disco-chrome': {
    '--occ-bg': '#130b20',
    '--occ-surface': '#221438',
    '--occ-card': 'rgba(34, 20, 56, 0.88)',
    '--occ-ink': '#ffffff',
    '--occ-muted': '#f5d0fe',
    '--occ-accent': '#f43f5e',
    '--occ-accent-2': '#a855f7',
    '--occ-border': 'rgba(244, 63, 94, 0.4)',
    '--occ-btn-bg': 'linear-gradient(135deg, #f43f5e 0%, #a855f7 100%)',
    '--occ-btn-ink': '#ffffff',
  },
  'speakeasy-amber': {
    '--occ-bg': '#120f0b',
    '--occ-surface': '#1f1a12',
    '--occ-card': 'rgba(31, 26, 18, 0.90)',
    '--occ-ink': '#fef3c7',
    '--occ-muted': '#fde68a',
    '--occ-accent': '#d4af37',
    '--occ-accent-2': '#b45309',
    '--occ-border': 'rgba(212, 175, 55, 0.38)',
    '--occ-btn-bg': 'linear-gradient(135deg, #eab308 0%, #a16207 100%)',
    '--occ-btn-ink': '#120f0b',
  },
  'poolside-aqua': {
    '--occ-bg': '#062830',
    '--occ-surface': '#0a3f4b',
    '--occ-card': 'rgba(10, 63, 75, 0.88)',
    '--occ-ink': '#f0fdfa',
    '--occ-muted': '#a5f3fc',
    '--occ-accent': '#ff7e67',
    '--occ-accent-2': '#2dd4bf',
    '--occ-border': 'rgba(45, 212, 191, 0.38)',
    '--occ-btn-bg': 'linear-gradient(135deg, #ff7e67 0%, #fbbf24 100%)',
    '--occ-btn-ink': '#062830',
  },
};

const PARTY_ALLOWED_PRESETS = [
  'ultraviolet-night',
  'disco-chrome',
  'speakeasy-amber',
  'poolside-aqua',
] as const;

const HERO_DEFAULT = '/images/occasions/party-hero.jpg';

/**
 * Velvet Midnight Soirée — Flagship 3D animated party suite with prismatic mirrorball
 * shutter reveal, interactive equalizer groove floor boost, and full 14-section parity.
 */
export default function MidnightSoireeTemplate({ data }: { data: TemplateData }) {
  const isThumbnail = Boolean((data as any)?._isThumbnail);
  const [floorLit, setFloorLit] = useState(false);

  const s = useCelebrationState(data, {
    defaultHeroPhoto: HERO_DEFAULT,
    defaultPreset: 'ultraviolet-night',
    allowedPresets: PARTY_ALLOWED_PRESETS,
    revealDelayMs: 620,
    occasionType: 'party',
    musicalScale: 'groovy',
  });

  const presetCss = (PARTY_PRESET_VARS[s.themePreset] ||
    PARTY_PRESET_VARS['ultraviolet-night']) as React.CSSProperties;

  const { t, heroCfg, p1, p2, coupleLine } = s;
  const hostName = s.isNonEmpty(p1) ? p1 : 'Karan & Crew';
  const partyEdition = s.isNonEmpty(p2) ? p2 : 'Midnight Edition';
  const tagline =
    heroCfg.tagline ||
    data.couple?.tagline ||
    'Skyline lights, crystal cocktails, deep house beats & pure electric joy';

  return (
    <div
      className="ih-stage-root"
      data-theme={s.themePreset}
      data-occasion="party"
      lang={s.lang}
      style={presetCss}
    >
      {!isThumbnail && <AmbientCelebrationParticles mood="mirrorball_rays" />}

      {s.previewMode && !isThumbnail && data.previewWatermark !== '' && (
        <div className="relative z-40 py-1.5 text-center text-[11px] font-bold uppercase tracking-[0.25em] bg-fuchsia-500 text-white">
          {data.previewWatermark || t('preview.watermark')}
        </div>
      )}

      {/* 3D Neon Mirrorball Shutter Portal */}
      {!s.curtainOpen && !isThumbnail && (
        <OccasionGate3D
          gateStyle="neon_shutter"
          crestKind="disco_mirrorball"
          isOpening={s.isOpeningDoor}
          onOpen={s.handleOpenInvitation}
          eyebrow={heroCfg.blessing_line || 'VIP ACCESS • ROOFTOP EDITION'}
          title={hostName}
          subtitle={tagline}
          metaLine={[partyEdition, s.formatFriendlyDate(s.weddingDate, s.lang), s.weddingCity]
            .filter(s.isNonEmpty)
            .join(' • ')}
          ctaLabel="Activate VIP Pass"
          badgeEmoji="🪩"
        />
      )}

      {/* Navigation */}
      {!isThumbnail && (
        <nav className="sticky top-0 z-40 backdrop-blur-xl border-b border-[var(--occ-border)] bg-[var(--occ-bg)]/85 px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#section-hero" className="flex items-center gap-2.5 min-w-0">
            <span className="text-[var(--occ-accent)] shrink-0">
              <OccasionCrestSvg kind="disco_mirrorball" className="w-7 h-7" />
            </span>
            <span className="ih-stage-display font-semibold text-sm sm:text-base tracking-wide text-[var(--occ-ink)] truncate">
              {coupleLine || hostName}
            </span>
          </a>

          <div className="hidden lg:flex items-center gap-5 text-xs font-medium tracking-wider uppercase text-[var(--occ-muted)]">
            {s.navItems.slice(0, 7).map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="hover:text-[var(--occ-accent)] transition-colors whitespace-nowrap"
              >
                {item.label}
              </a>
            ))}
          </div>

          {s.hasRsvp && (
            <a
              href="#section-rsvp"
              className="px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest shrink-0 shadow-md transition-transform hover:scale-105"
              style={{ background: 'var(--occ-btn-bg)', color: 'var(--occ-btn-ink)' }}
            >
              {t('nav.rsvpBtn')}
            </a>
          )}
        </nav>
      )}

      {/* HERO BANNER */}
      <header
        id="section-hero"
        className="relative z-10 py-14 sm:py-20 px-4 sm:px-8 max-w-6xl mx-auto"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[var(--occ-border)] bg-[var(--occ-card)] text-[11px] font-bold uppercase tracking-[0.24em] text-[var(--occ-accent)] mb-5">
              <span>🪩</span>
              <span>{heroCfg.blessing_line || 'VIP ROOFTOP SOIRÉE'}</span>
            </div>

            {s.isNonEmpty(heroCfg.intro_line) && (
              <p className="text-xs uppercase tracking-[0.22em] text-[var(--occ-muted)] font-semibold mb-2">
                {heroCfg.intro_line}
              </p>
            )}

            <h1 className="ih-stage-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.08] tracking-tight text-[var(--occ-ink)] mb-4">
              {hostName}
            </h1>

            {partyEdition && (
              <div className="mb-5">
                <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm sm:text-base font-bold uppercase tracking-[0.2em] border border-[var(--occ-border)] bg-[var(--occ-surface)] text-[var(--occ-accent)] shadow-lg">
                  ✨ {partyEdition}
                </span>
              </div>
            )}

            <p className="ih-stage-serif italic text-xl sm:text-2xl text-[var(--occ-muted)] leading-relaxed mb-4 max-w-2xl mx-auto lg:mx-0">
              &ldquo;{tagline}&rdquo;
            </p>

            {s.isNonEmpty(heroCfg.invite_line) && (
              <p className="text-sm sm:text-base text-[var(--occ-muted)]/90 leading-relaxed mb-7 max-w-xl mx-auto lg:mx-0">
                {heroCfg.invite_line}
              </p>
            )}

            <div className="flex flex-wrap justify-center lg:justify-start gap-2.5 mb-8">
              {s.isNonEmpty(s.weddingDate) && (
                <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold border border-[var(--occ-border)] bg-[var(--occ-card)] text-[var(--occ-ink)]">
                  📅 {s.formatFriendlyDate(s.weddingDate, s.lang)}
                </span>
              )}
              {s.isNonEmpty(s.weddingCity) && (
                <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold border border-[var(--occ-border)] bg-[var(--occ-card)] text-[var(--occ-ink)]">
                  📍 {s.weddingCity}
                </span>
              )}
              {s.isNonEmpty(heroCfg.hashtag) && (
                <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold border border-[var(--occ-border)] bg-[var(--occ-card)] text-[var(--occ-accent)]">
                  {heroCfg.hashtag}
                </span>
              )}
            </div>

            {!isThumbnail && (
              <div className="flex flex-wrap justify-center lg:justify-start gap-3">
                {s.hasEvents && (
                  <a
                    href="#section-events"
                    className="px-6 py-3 rounded-full text-xs font-bold uppercase tracking-[0.2em] shadow-lg transition-transform hover:scale-105"
                    style={{ background: 'var(--occ-btn-bg)', color: 'var(--occ-btn-ink)' }}
                  >
                    Lineup &amp; Zones 🥂
                  </a>
                )}
                {s.hasRsvp && (
                  <a
                    href="#section-rsvp"
                    className="px-6 py-3 rounded-full text-xs font-bold uppercase tracking-[0.2em] border border-[var(--occ-border)] bg-[var(--occ-card)] text-[var(--occ-accent)] hover:bg-white/5 transition"
                  >
                    Claim Pass
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 flex justify-center">
            <CelebrationTiltCard3D className="w-full max-w-md rounded-[2rem] p-3 border border-[var(--occ-border)] bg-[var(--occ-card)]">
              <div className="relative rounded-[1.5rem] overflow-hidden aspect-[4/4.6]">
                <img
                  src={s.heroPhotoSrc}
                  alt={partyEdition}
                  className="w-full h-full object-cover"
                  style={{ objectPosition: s.heroPhotoPosition }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between occ-depth-badge">
                  <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-widest bg-black/60 text-[var(--occ-accent)] border border-[var(--occ-border)] backdrop-blur-md">
                    {partyEdition}
                  </span>
                  <span className="text-[var(--occ-accent)]">
                    <OccasionCrestSvg kind="disco_mirrorball" className="w-8 h-8" />
                  </span>
                </div>
              </div>
            </CelebrationTiltCard3D>
          </div>
        </div>
      </header>

      {/* COUNTDOWN + INTERACTIVE FLOOR EQUALIZER */}
      {s.hasCountdown && !isThumbnail && (
        <motion.section
          {...OCCASION_SECTION_REVEAL}
          id="section-countdown"
          className="relative z-10 py-10 px-4 sm:px-8 max-w-4xl mx-auto text-center"
        >
          <p className="text-xs font-bold uppercase tracking-[0.26em] text-[var(--occ-accent)] mb-5">
            {s.countdownCfg.countdown_label || 'Doors Drop & Beat Begins In'}
          </p>

          {s.countdownParts.isPast ? (
            <div className="p-6 rounded-2xl border border-[var(--occ-border)] bg-[var(--occ-card)] text-base font-medium text-[var(--occ-ink)] mb-8">
              {s.countdownCfg.after_event_message || t('countdown.afterFallback')}
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-3 sm:gap-5 max-w-xl mx-auto mb-8">
              {[
                { val: s.countdownParts.days, label: t('countdown.days') },
                { val: s.countdownParts.hours, label: t('countdown.hours') },
                { val: s.countdownParts.mins, label: t('countdown.mins') },
                { val: s.countdownParts.secs, label: t('countdown.secs') },
              ].map((unit) => (
                <div key={unit.label} className="occ-countdown-tile py-4 sm:py-5 px-2">
                  <div className="ih-stage-display text-2xl sm:text-4xl font-bold text-[var(--occ-accent)]">
                    {String(unit.val).padStart(2, '0')}
                  </div>
                  <div className="text-[10px] sm:text-xs uppercase tracking-widest text-[var(--occ-muted)] mt-1">
                    {unit.label}
                  </div>
                </div>
              ))}
            </div>
          )}

          <CelebrationTiltCard3D
            intensity={4}
            className="max-w-lg mx-auto rounded-3xl border border-[var(--occ-border)] bg-[var(--occ-card)] p-6 text-center"
          >
            <div className="flex items-end justify-center gap-1.5 h-10 mb-3">
              {[18, 30, 22, 36, 26, 34, 20].map((h, idx) => (
                <span
                  key={idx}
                  className={`w-2 rounded-full transition-all duration-300 ${
                    floorLit ? 'animate-pulse' : 'opacity-45'
                  }`}
                  style={{
                    height: floorLit ? `${h}px` : '10px',
                    backgroundColor: idx % 2 === 0 ? 'var(--occ-accent)' : 'var(--occ-accent-2)',
                    animationDelay: `${idx * 0.12}s`,
                  }}
                />
              ))}
            </div>
            <p className="ih-stage-serif italic text-base text-[var(--occ-muted)] mb-3">
              {floorLit
                ? 'Mirrorball spinning! See you under the skyline lights.'
                : 'Ready to light up the dancefloor?'}
            </p>
            <button
              type="button"
              onClick={() => setFloorLit(true)}
              className="px-5 py-2 rounded-full text-xs font-bold uppercase tracking-widest transition-transform hover:scale-105 cursor-pointer"
              style={{ background: 'var(--occ-btn-bg)', color: 'var(--occ-btn-ink)' }}
            >
              {floorLit ? '🪩 Dancefloor Lit!' : '🪩 Spin Mirrorball & Drop Beat'}
            </button>
          </CelebrationTiltCard3D>
        </motion.section>
      )}

      <OccasionBodySections
        s={s}
        crestKind="disco_mirrorball"
        heroFallbackPhoto={HERO_DEFAULT}
        isThumbnail={isThumbnail}
        audioLabel="Midnight Grooves"
        labels={{
          welcomeHeading: 'VIP Velvet Pass',
          familyTitle: 'Party Producers & Lineup',
          storyTitle: 'Tonight After Dusk',
          eventsTitle: 'Setlist & Zones',
          guestbookTitle: 'Track Requests & Shoutouts',
          closingQuote: 'High above the skyline • Good energy only 🪩',
        }}
      />
    </div>
  );
}
