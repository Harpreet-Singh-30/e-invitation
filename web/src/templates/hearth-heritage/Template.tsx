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

const HOUSEWARMING_PRESET_VARS: Record<string, Record<string, string>> = {
  'terracotta-brass': {
    '--occ-bg': '#2b150e',
    '--occ-surface': '#402016',
    '--occ-card': 'rgba(64, 32, 22, 0.88)',
    '--occ-ink': '#fff7ed',
    '--occ-muted': '#fed7aa',
    '--occ-accent': '#eab308',
    '--occ-accent-2': '#fb923c',
    '--occ-border': 'rgba(234, 179, 8, 0.36)',
    '--occ-btn-bg': 'linear-gradient(135deg, #fbbf24 0%, #d97706 100%)',
    '--occ-btn-ink': '#2b150e',
  },
  'nordic-olive': {
    '--occ-bg': '#1c241d',
    '--occ-surface': '#2a362b',
    '--occ-card': 'rgba(42, 54, 43, 0.88)',
    '--occ-ink': '#f8fafc',
    '--occ-muted': '#d1d5db',
    '--occ-accent': '#d4a373',
    '--occ-accent-2': '#a3b18a',
    '--occ-border': 'rgba(212, 163, 115, 0.35)',
    '--occ-btn-bg': 'linear-gradient(135deg, #e9c46a 0%, #d4a373 100%)',
    '--occ-btn-ink': '#1c241d',
  },
  'haveli-saffron': {
    '--occ-bg': '#340b15',
    '--occ-surface': '#4c111f',
    '--occ-card': 'rgba(76, 17, 31, 0.88)',
    '--occ-ink': '#fffbeb',
    '--occ-muted': '#fde68a',
    '--occ-accent': '#f59e0b',
    '--occ-accent-2': '#fb7185',
    '--occ-border': 'rgba(245, 158, 11, 0.38)',
    '--occ-btn-bg': 'linear-gradient(135deg, #fbbf24 0%, #d97706 100%)',
    '--occ-btn-ink': '#340b15',
  },
  'coastal-seaglass': {
    '--occ-bg': '#0a262b',
    '--occ-surface': '#113a41',
    '--occ-card': 'rgba(17, 58, 65, 0.88)',
    '--occ-ink': '#f0fdfa',
    '--occ-muted': '#99f6e4',
    '--occ-accent': '#5eead4',
    '--occ-accent-2': '#fcd34d',
    '--occ-border': 'rgba(94, 234, 212, 0.35)',
    '--occ-btn-bg': 'linear-gradient(135deg, #5eead4 0%, #14b8a6 100%)',
    '--occ-btn-ink': '#0a262b',
  },
};

const HOUSEWARMING_ALLOWED_PRESETS = [
  'terracotta-brass',
  'nordic-olive',
  'haveli-saffron',
  'coastal-seaglass',
] as const;

const HERO_DEFAULT = '/images/occasions/housewarming-hero.jpg';

/**
 * Hearth & Heritage — Flagship 3D animated housewarming & Griha Pravesh suite with
 * carved sanctuary entrance doors, interactive brass hearth diya ritual, and full
 * 14-section InviteHub platform support.
 */
export default function HearthHeritageTemplate({ data }: { data: TemplateData }) {
  const isThumbnail = Boolean((data as any)?._isThumbnail);
  const [diyaLit, setDiyaLit] = useState(false);

  const s = useCelebrationState(data, {
    defaultHeroPhoto: HERO_DEFAULT,
    defaultPreset: 'terracotta-brass',
    allowedPresets: HOUSEWARMING_ALLOWED_PRESETS,
    revealDelayMs: 650,
    occasionType: 'housewarming',
    musicalScale: 'devotional',
  });

  const presetCss = (HOUSEWARMING_PRESET_VARS[s.themePreset] ||
    HOUSEWARMING_PRESET_VARS['terracotta-brass']) as React.CSSProperties;

  const { t, heroCfg, p1, p2, coupleLine } = s;
  const hostName = s.isNonEmpty(p1) ? p1 : 'The Sharma Family';
  const homeTitle = s.isNonEmpty(p2) ? p2 : 'Aashiyana';
  const tagline =
    heroCfg.tagline ||
    data.couple?.tagline ||
    'Bricks build a house; your warmth, footsteps & blessings turn it into a home';

  return (
    <div
      className="ih-stage-root"
      data-theme={s.themePreset}
      data-occasion="housewarming"
      lang={s.lang}
      style={presetCss}
    >
      {!isThumbnail && <AmbientCelebrationParticles mood="embers_marigold" />}

      {s.previewMode && !isThumbnail && data.previewWatermark !== '' && (
        <div className="relative z-40 py-1.5 text-center text-[11px] font-bold uppercase tracking-[0.25em] bg-amber-400 text-slate-950">
          {data.previewWatermark || t('preview.watermark')}
        </div>
      )}

      {/* 3D Sanctuary Double-Doors Portal */}
      {!s.curtainOpen && !isThumbnail && (
        <OccasionGate3D
          gateStyle="sanctuary_doors"
          crestKind="brass_key_diya"
          isOpening={s.isOpeningDoor}
          onOpen={s.handleOpenInvitation}
          eyebrow={heroCfg.blessing_line || 'शुभ गृह प्रवेश • NEW HOME BLESSINGS'}
          title={hostName}
          subtitle={tagline}
          metaLine={[homeTitle, s.formatFriendlyDate(s.weddingDate, s.lang), s.weddingCity]
            .filter(s.isNonEmpty)
            .join(' • ')}
          ctaLabel="Unlock & Step Inside"
          badgeEmoji="🏡"
        />
      )}

      {/* Navigation */}
      {!isThumbnail && (
        <nav className="sticky top-0 z-40 backdrop-blur-xl border-b border-[var(--occ-border)] bg-[var(--occ-bg)]/85 px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#section-hero" className="flex items-center gap-2.5 min-w-0">
            <span className="text-[var(--occ-accent)] shrink-0">
              <OccasionCrestSvg kind="brass_key_diya" className="w-7 h-7" />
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
              <span>🪔</span>
              <span>{heroCfg.blessing_line || 'GRIHA PRAVESH & HOUSEWARMING'}</span>
            </div>

            {s.isNonEmpty(heroCfg.intro_line) && (
              <p className="text-xs uppercase tracking-[0.22em] text-[var(--occ-muted)] font-semibold mb-2">
                {heroCfg.intro_line}
              </p>
            )}

            <h1 className="ih-stage-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.08] tracking-tight text-[var(--occ-ink)] mb-4">
              {hostName}
            </h1>

            {homeTitle && (
              <div className="mb-5">
                <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm sm:text-base font-bold uppercase tracking-[0.2em] border border-[var(--occ-border)] bg-[var(--occ-surface)] text-[var(--occ-accent)] shadow-lg">
                  🏡 {homeTitle}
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
                    House Tour &amp; Puja 🏡
                  </a>
                )}
                {s.hasRsvp && (
                  <a
                    href="#section-rsvp"
                    className="px-6 py-3 rounded-full text-xs font-bold uppercase tracking-[0.2em] border border-[var(--occ-border)] bg-[var(--occ-card)] text-[var(--occ-accent)] hover:bg-white/5 transition"
                  >
                    {t('hero.rsvpCta')}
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
                  alt={homeTitle}
                  className="w-full h-full object-cover"
                  style={{ objectPosition: s.heroPhotoPosition }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between occ-depth-badge">
                  <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-widest bg-black/60 text-[var(--occ-accent)] border border-[var(--occ-border)] backdrop-blur-md">
                    Welcome to {homeTitle}
                  </span>
                  <span className="text-[var(--occ-accent)]">
                    <OccasionCrestSvg kind="brass_key_diya" className="w-8 h-8" />
                  </span>
                </div>
              </div>
            </CelebrationTiltCard3D>
          </div>
        </div>
      </header>

      {/* COUNTDOWN + INTERACTIVE THRESHOLD DIYA BLESSING */}
      {s.hasCountdown && !isThumbnail && (
        <motion.section
          {...OCCASION_SECTION_REVEAL}
          id="section-countdown"
          className="relative z-10 py-10 px-4 sm:px-8 max-w-4xl mx-auto text-center"
        >
          <p className="text-xs font-bold uppercase tracking-[0.26em] text-[var(--occ-accent)] mb-5">
            {s.countdownCfg.countdown_label || 'Auspicious Door Opening In'}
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
            <div className="text-4xl mb-2 transition-all duration-500">
              {diyaLit ? '🪔✨' : '🪔'}
            </div>
            <p className="ih-stage-serif italic text-base text-[var(--occ-muted)] mb-3">
              {diyaLit
                ? `Hearth Diya glowing brightly! May peace and abundance fill ${homeTitle}.`
                : `Light a ceremonial brass diya to bless ${hostName}'s new threshold.`}
            </p>
            <button
              type="button"
              onClick={() => setDiyaLit(true)}
              className="px-5 py-2 rounded-full text-xs font-bold uppercase tracking-widest transition-transform hover:scale-105 cursor-pointer"
              style={{ background: 'var(--occ-btn-bg)', color: 'var(--occ-btn-ink)' }}
            >
              {diyaLit ? '✨ Diya Lit With Blessings' : '🪔 Light Threshold Diya'}
            </button>
          </CelebrationTiltCard3D>
        </motion.section>
      )}

      <OccasionBodySections
        s={s}
        crestKind="brass_key_diya"
        heroFallbackPhoto={HERO_DEFAULT}
        isThumbnail={isThumbnail}
        audioLabel="Auspicious Hearth"
        labels={{
          welcomeHeading: 'Our Doors Are Open',
          familyTitle: 'New Homeowners & Elders',
          storyTitle: 'Building Our Sanctuary',
          eventsTitle: 'Griha Pravesh Schedule',
          guestbookTitle: 'Home Blessings Book',
          closingQuote: 'Blessed doorway • Endless warmth within 🏡',
        }}
      />
    </div>
  );
}
