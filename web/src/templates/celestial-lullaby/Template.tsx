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

const BABY_SHOWER_PRESET_VARS: Record<string, Record<string, string>> = {
  'starlight-mist': {
    '--occ-bg': '#182238',
    '--occ-surface': '#243252',
    '--occ-card': 'rgba(36, 50, 82, 0.88)',
    '--occ-ink': '#fdfaf6',
    '--occ-muted': '#dbeafe',
    '--occ-accent': '#fde68a',
    '--occ-accent-2': '#93c5fd',
    '--occ-border': 'rgba(253, 230, 138, 0.36)',
    '--occ-btn-bg': 'linear-gradient(135deg, #fde68a 0%, #f59e0b 100%)',
    '--occ-btn-ink': '#182238',
  },
  'woodland-sage': {
    '--occ-bg': '#16241c',
    '--occ-surface': '#21362a',
    '--occ-card': 'rgba(33, 54, 42, 0.88)',
    '--occ-ink': '#f7fee7',
    '--occ-muted': '#d9f99d',
    '--occ-accent': '#e2b488',
    '--occ-accent-2': '#86efac',
    '--occ-border': 'rgba(226, 180, 136, 0.38)',
    '--occ-btn-bg': 'linear-gradient(135deg, #e2b488 0%, #b48257 100%)',
    '--occ-btn-ink': '#16241c',
  },
  'blush-nursery': {
    '--occ-bg': '#381e28',
    '--occ-surface': '#4d2937',
    '--occ-card': 'rgba(77, 41, 55, 0.88)',
    '--occ-ink': '#fff5f7',
    '--occ-muted': '#fbcfe8',
    '--occ-accent': '#f9a8d4',
    '--occ-accent-2': '#fed7aa',
    '--occ-border': 'rgba(249, 168, 212, 0.38)',
    '--occ-btn-bg': 'linear-gradient(135deg, #f9a8d4 0%, #f472b6 100%)',
    '--occ-btn-ink': '#381e28',
  },
  'honey-meadow': {
    '--occ-bg': '#2c240f',
    '--occ-surface': '#3f3416',
    '--occ-card': 'rgba(63, 52, 22, 0.88)',
    '--occ-ink': '#fefce8',
    '--occ-muted': '#fef08a',
    '--occ-accent': '#facc15',
    '--occ-accent-2': '#fb923c',
    '--occ-border': 'rgba(250, 204, 21, 0.38)',
    '--occ-btn-bg': 'linear-gradient(135deg, #fde047 0%, #eab308 100%)',
    '--occ-btn-ink': '#2c240f',
  },
};

const BABY_SHOWER_ALLOWED_PRESETS = [
  'starlight-mist',
  'woodland-sage',
  'blush-nursery',
  'honey-meadow',
] as const;

const HERO_DEFAULT = '/images/occasions/baby-shower-hero.jpg';

/**
 * Celestial Lullaby — Flagship 3D animated baby shower suite featuring a pastel
 * storybook pop-up reveal, floating crescent mobile, interactive wishing star for baby,
 * and full 14-section InviteHub platform support.
 */
export default function CelestialLullabyTemplate({ data }: { data: TemplateData }) {
  const isThumbnail = Boolean((data as any)?._isThumbnail);
  const [starsCount, setStarsCount] = useState(0);

  const s = useCelebrationState(data, {
    defaultHeroPhoto: HERO_DEFAULT,
    defaultPreset: 'starlight-mist',
    allowedPresets: BABY_SHOWER_ALLOWED_PRESETS,
    revealDelayMs: 650,
    occasionType: 'baby_shower',
    musicalScale: 'lullaby',
  });

  const presetCss = (BABY_SHOWER_PRESET_VARS[s.themePreset] ||
    BABY_SHOWER_PRESET_VARS['starlight-mist']) as React.CSSProperties;

  const { t, heroCfg, p1, p2, coupleLine } = s;
  const parent1 = s.isNonEmpty(p1) ? p1 : 'Priya';
  const parent2 = s.isNonEmpty(p2) ? p2 : 'Aarav';
  const parentsHeadline = parent2 ? `${parent1} & ${parent2}` : parent1;
  const tagline =
    heroCfg.tagline ||
    data.couple?.tagline ||
    'Tiny toes, starlit dreams, and a lifetime of cuddles waiting to begin';

  return (
    <div
      className="ih-stage-root"
      data-theme={s.themePreset}
      data-occasion="baby_shower"
      lang={s.lang}
      style={presetCss}
    >
      {!isThumbnail && <AmbientCelebrationParticles mood="stars_clouds" />}

      {s.previewMode && !isThumbnail && data.previewWatermark !== '' && (
        <div className="relative z-40 py-1.5 text-center text-[11px] font-bold uppercase tracking-[0.25em] bg-amber-200 text-slate-900">
          {data.previewWatermark || t('preview.watermark')}
        </div>
      )}

      {/* 3D Pastel Storybook Pop-Up Portal */}
      {!s.curtainOpen && !isThumbnail && (
        <OccasionGate3D
          gateStyle="storybook_popup"
          crestKind="crescent_lullaby"
          isOpening={s.isOpeningDoor}
          onOpen={s.handleOpenInvitation}
          eyebrow={heroCfg.blessing_line || 'OVER THE MOON • A SWEET MIRACLE'}
          title={parentsHeadline}
          subtitle={tagline}
          metaLine={[s.formatFriendlyDate(s.weddingDate, s.lang), s.weddingCity]
            .filter(s.isNonEmpty)
            .join(' • ')}
          ctaLabel="Open Baby Storybook"
          badgeEmoji="🌙"
        />
      )}

      {/* Sticky Navigation */}
      {!isThumbnail && (
        <nav className="sticky top-0 z-40 backdrop-blur-xl border-b border-[var(--occ-border)] bg-[var(--occ-bg)]/85 px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#section-hero" className="flex items-center gap-2.5 min-w-0">
            <span className="text-[var(--occ-accent)] shrink-0">
              <OccasionCrestSvg kind="crescent_lullaby" className="w-7 h-7" />
            </span>
            <span className="ih-stage-display font-semibold text-sm sm:text-base tracking-wide text-[var(--occ-ink)] truncate">
              {coupleLine || parentsHeadline}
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
              <span>🌙</span>
              <span>{heroCfg.blessing_line || 'CELESTIAL BABY SHOWER'}</span>
            </div>

            {s.isNonEmpty(heroCfg.intro_line) && (
              <p className="text-xs uppercase tracking-[0.22em] text-[var(--occ-muted)] font-semibold mb-2">
                {heroCfg.intro_line}
              </p>
            )}

            <h1 className="ih-stage-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.08] tracking-tight text-[var(--occ-ink)] mb-4">
              {parent2 ? (
                <>
                  {parent1}{' '}
                  <span className="text-[var(--occ-accent)] font-normal italic ih-stage-serif">
                    &amp;
                  </span>{' '}
                  {parent2}
                </>
              ) : (
                parent1
              )}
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
                  alt={parentsHeadline}
                  className="w-full h-full object-cover"
                  style={{ objectPosition: s.heroPhotoPosition }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between occ-depth-badge">
                  <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-widest bg-black/55 text-[var(--occ-accent)] border border-[var(--occ-border)] backdrop-blur-md">
                    Waiting For Our Little Star
                  </span>
                  <span className="text-[var(--occ-accent)]">
                    <OccasionCrestSvg kind="crescent_lullaby" className="w-8 h-8" />
                  </span>
                </div>
              </div>
            </CelebrationTiltCard3D>
          </div>
        </div>
      </header>

      {/* COUNTDOWN + INTERACTIVE WISHING STAR FOR BABY */}
      {s.hasCountdown && !isThumbnail && (
        <motion.section
          {...OCCASION_SECTION_REVEAL}
          id="section-countdown"
          className="relative z-10 py-10 px-4 sm:px-8 max-w-4xl mx-auto text-center"
        >
          <p className="text-xs font-bold uppercase tracking-[0.26em] text-[var(--occ-accent)] mb-5">
            {s.countdownCfg.countdown_label || 'Counting Down to High Tea & Blessings'}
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

          {/* Tender Interactive Wishing Star Constellation */}
          <CelebrationTiltCard3D
            intensity={4}
            className="max-w-lg mx-auto rounded-3xl border border-[var(--occ-border)] bg-[var(--occ-card)] p-6 text-center"
          >
            <div className="flex justify-center gap-3 mb-3">
              {Array.from({ length: Math.min(5, Math.max(1, starsCount + 1)) }).map((_, i) => (
                <span
                  key={i}
                  className="text-2xl occ-float-bob inline-block"
                  style={{ animationDelay: `${i * 0.35}s` }}
                >
                  ⭐
                </span>
              ))}
            </div>
            <p className="ih-stage-serif italic text-base text-[var(--occ-muted)] mb-3">
              {starsCount > 0
                ? `You lit a wishing star! (${starsCount} gentle ${starsCount === 1 ? 'blessing' : 'blessings'} glowing in Baby's sky)`
                : `Send a tender wishing star to brighten Baby's welcome night!`}
            </p>
            <button
              type="button"
              onClick={() => setStarsCount((c) => c + 1)}
              className="px-5 py-2 rounded-full text-xs font-bold uppercase tracking-widest transition-transform hover:scale-105 cursor-pointer"
              style={{ background: 'var(--occ-btn-bg)', color: 'var(--occ-btn-ink)' }}
            >
              🌙 Send a Wishing Star
            </button>
          </CelebrationTiltCard3D>
        </motion.section>
      )}

      <OccasionBodySections
        s={s}
        crestKind="crescent_lullaby"
        heroFallbackPhoto={HERO_DEFAULT}
        isThumbnail={isThumbnail}
        audioLabel="Celestial Lullaby"
        labels={{
          welcomeHeading: 'Hello, Sweetest Chapter',
          familyTitle: 'Grandparents & Shower Hosts',
          storyTitle: 'Preparing the Nest',
          eventsTitle: 'Shower Program & Activities',
          guestbookTitle: 'Blessings for Baby & Parents',
          closingQuote: 'Over the moon and counting stars ✨',
        }}
      />
    </div>
  );
}
