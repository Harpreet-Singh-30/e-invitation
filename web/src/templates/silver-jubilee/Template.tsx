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

const ANNIVERSARY_PRESET_VARS: Record<string, Record<string, string>> = {
  'sterling-navy': {
    '--occ-bg': '#0d1626',
    '--occ-surface': '#16243d',
    '--occ-card': 'rgba(22, 36, 61, 0.88)',
    '--occ-ink': '#f8fafc',
    '--occ-muted': '#cbd5e1',
    '--occ-accent': '#e2e8f0',
    '--occ-accent-2': '#93c5fd',
    '--occ-border': 'rgba(226, 232, 240, 0.34)',
    '--occ-btn-bg': 'linear-gradient(135deg, #f1f5f9 0%, #cbd5e1 100%)',
    '--occ-btn-ink': '#0f172a',
  },
  'jubilee-emerald': {
    '--occ-bg': '#091f18',
    '--occ-surface': '#113328',
    '--occ-card': 'rgba(17, 51, 40, 0.88)',
    '--occ-ink': '#fefce8',
    '--occ-muted': '#d1fae5',
    '--occ-accent': '#eab308',
    '--occ-accent-2': '#34d399',
    '--occ-border': 'rgba(234, 179, 8, 0.36)',
    '--occ-btn-bg': 'linear-gradient(135deg, #facc15 0%, #ca8a04 100%)',
    '--occ-btn-ink': '#091f18',
  },
  'ruby-velvet': {
    '--occ-bg': '#260812',
    '--occ-surface': '#3b0c1c',
    '--occ-card': 'rgba(59, 12, 28, 0.88)',
    '--occ-ink': '#fff1f2',
    '--occ-muted': '#fecdd3',
    '--occ-accent': '#fb7185',
    '--occ-accent-2': '#f5d0c5',
    '--occ-border': 'rgba(251, 113, 133, 0.38)',
    '--occ-btn-bg': 'linear-gradient(135deg, #fb7185 0%, #e11d48 100%)',
    '--occ-btn-ink': '#fff1f2',
  },
  'boho-terracotta': {
    '--occ-bg': '#26140f',
    '--occ-surface': '#3a2018',
    '--occ-card': 'rgba(58, 32, 24, 0.88)',
    '--occ-ink': '#fff7ed',
    '--occ-muted': '#fed7aa',
    '--occ-accent': '#fb923c',
    '--occ-accent-2': '#fdba74',
    '--occ-border': 'rgba(251, 146, 60, 0.36)',
    '--occ-btn-bg': 'linear-gradient(135deg, #fb923c 0%, #c2410c 100%)',
    '--occ-btn-ink': '#fff7ed',
  },
};

const ANNIVERSARY_ALLOWED_PRESETS = [
  'sterling-navy',
  'jubilee-emerald',
  'ruby-velvet',
  'boho-terracotta',
] as const;

const HERO_DEFAULT = '/images/occasions/anniversary-hero.jpg';

/**
 * Silver Jubilee Elegance — Flagship 3D animated anniversary suite featuring velvet
 * locket keepsake reveal, intertwined heirloom rings, champagne toast ritual, and full
 * 14-section platform support.
 */
export default function SilverJubileeTemplate({ data }: { data: TemplateData }) {
  const isThumbnail = Boolean((data as any)?._isThumbnail);
  const [glassesRaised, setGlassesRaised] = useState(false);

  const s = useCelebrationState(data, {
    defaultHeroPhoto: HERO_DEFAULT,
    defaultPreset: 'sterling-navy',
    allowedPresets: ANNIVERSARY_ALLOWED_PRESETS,
    revealDelayMs: 680,
    occasionType: 'anniversary',
    musicalScale: 'jazz',
  });

  const presetCss = (ANNIVERSARY_PRESET_VARS[s.themePreset] ||
    ANNIVERSARY_PRESET_VARS['sterling-navy']) as React.CSSProperties;

  const { t, heroCfg, p1, p2, coupleLine } = s;
  const partner1 = s.isNonEmpty(p1) ? p1 : 'Rajesh';
  const partner2 = s.isNonEmpty(p2) ? p2 : 'Sunita';
  const tagline =
    heroCfg.tagline ||
    data.couple?.tagline ||
    'Twenty-five golden seasons, one timeless love story still unfolding';

  return (
    <div
      className="ih-stage-root"
      data-theme={s.themePreset}
      data-occasion="anniversary"
      lang={s.lang}
      style={presetCss}
    >
      {!isThumbnail && <AmbientCelebrationParticles mood="petals_champagne" />}

      {s.previewMode && !isThumbnail && data.previewWatermark !== '' && (
        <div className="relative z-40 py-1.5 text-center text-[11px] font-bold uppercase tracking-[0.25em] bg-slate-200 text-slate-900">
          {data.previewWatermark || t('preview.watermark')}
        </div>
      )}

      {/* 3D Velvet Keepsake Locket Portal */}
      {!s.curtainOpen && !isThumbnail && (
        <OccasionGate3D
          gateStyle="velvet_locket"
          crestKind="jubilee_rings"
          isOpening={s.isOpeningDoor}
          onOpen={s.handleOpenInvitation}
          eyebrow={heroCfg.blessing_line || 'SILVER JUBILEE • 25 YEARS'}
          title={`${partner1} & ${partner2}`}
          subtitle={tagline}
          metaLine={[s.formatFriendlyDate(s.weddingDate, s.lang), s.weddingCity]
            .filter(s.isNonEmpty)
            .join(' • ')}
          ctaLabel="Open Silver Keepsake"
          badgeEmoji="🥂"
        />
      )}

      {/* Sticky Glass Navigation */}
      {!isThumbnail && (
        <nav className="sticky top-0 z-40 backdrop-blur-xl border-b border-[var(--occ-border)] bg-[var(--occ-bg)]/85 px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#section-hero" className="flex items-center gap-2.5 min-w-0">
            <span className="text-[var(--occ-accent)] shrink-0">
              <OccasionCrestSvg kind="jubilee_rings" className="w-7 h-7" />
            </span>
            <span className="ih-stage-display font-semibold text-sm sm:text-base tracking-wide text-[var(--occ-ink)] truncate">
              {coupleLine || `${partner1} & ${partner2}`}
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
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[var(--occ-border)] bg-[var(--occ-card)] text-[11px] font-bold uppercase tracking-[0.25em] text-[var(--occ-accent)] mb-5">
              <span>💍</span>
              <span>{heroCfg.blessing_line || 'SILVER JUBILEE VOW RENEWAL'}</span>
            </div>

            {s.isNonEmpty(heroCfg.intro_line) && (
              <p className="text-xs uppercase tracking-[0.22em] text-[var(--occ-muted)] font-semibold mb-2">
                {heroCfg.intro_line}
              </p>
            )}

            <h1 className="ih-stage-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.08] tracking-tight text-[var(--occ-ink)] mb-4">
              {partner1}{' '}
              <span className="text-[var(--occ-accent)] font-normal italic ih-stage-serif">
                &amp;
              </span>{' '}
              {partner2}
            </h1>

            {(s.isNonEmpty(heroCfg.partner1_full_name) ||
              s.isNonEmpty(heroCfg.partner2_full_name)) && (
              <p className="text-sm text-[var(--occ-accent)] font-medium mb-4">
                {[heroCfg.partner1_full_name, heroCfg.partner2_full_name]
                  .filter(s.isNonEmpty)
                  .join(' • ')}
              </p>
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
                    {t('hero.exploreCta')} ✨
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
                  alt={`${partner1} & ${partner2}`}
                  className="w-full h-full object-cover"
                  style={{ objectPosition: s.heroPhotoPosition }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between occ-depth-badge">
                  <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-widest bg-black/60 text-[var(--occ-accent)] border border-[var(--occ-border)] backdrop-blur-md">
                    Silver Jubilee Keepsake
                  </span>
                  <span className="text-[var(--occ-accent)]">
                    <OccasionCrestSvg kind="jubilee_rings" className="w-8 h-8" />
                  </span>
                </div>
              </div>
            </CelebrationTiltCard3D>
          </div>
        </div>
      </header>

      {/* COUNTDOWN + INTERACTIVE VOW TOAST RITUAL */}
      {s.hasCountdown && !isThumbnail && (
        <motion.section
          {...OCCASION_SECTION_REVEAL}
          id="section-countdown"
          className="relative z-10 py-10 px-4 sm:px-8 max-w-4xl mx-auto text-center"
        >
          <p className="text-xs font-bold uppercase tracking-[0.26em] text-[var(--occ-accent)] mb-5">
            {s.countdownCfg.countdown_label || 'Countdown to Vow Renewal'}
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
            <div className="flex justify-center mb-3 text-[var(--occ-accent)]">
              <OccasionCrestSvg kind="jubilee_rings" className="w-12 h-12" />
            </div>
            <p className="ih-stage-serif italic text-base text-[var(--occ-muted)] mb-3">
              {glassesRaised
                ? `Cheers raised! Here is to twenty-five more luminous years for ${partner1} & ${partner2}.`
                : `Raise a virtual glass celebrating ${partner1} & ${partner2}'s timeless devotion.`}
            </p>
            <button
              type="button"
              onClick={() => setGlassesRaised(true)}
              className="px-5 py-2 rounded-full text-xs font-bold uppercase tracking-widest transition-transform hover:scale-105 cursor-pointer"
              style={{ background: 'var(--occ-btn-bg)', color: 'var(--occ-btn-ink)' }}
            >
              {glassesRaised ? '🥂 Silver Toast Sent!' : '🥂 Raise a Jubilee Glass'}
            </button>
          </CelebrationTiltCard3D>
        </motion.section>
      )}

      <OccasionBodySections
        s={s}
        crestKind="jubilee_rings"
        heroFallbackPhoto={HERO_DEFAULT}
        isThumbnail={isThumbnail}
        audioLabel="Romantic Waltz"
        labels={{
          welcomeHeading: 'A Quarter Century of Grace',
          familyTitle: 'Hosted By Our Family',
          storyTitle: 'Years Together',
          eventsTitle: 'Jubilee Evening',
          guestbookTitle: 'Anniversary Wishes Wall',
          closingQuote: 'Forever young at heart • Cheers to 25 Golden Years',
        }}
      />
    </div>
  );
}
