import { useState } from 'react';
import { motion } from 'framer-motion';
import type { TemplateData } from '../adapter';
import { useCelebrationState } from '../common/useMasterWeddingState';
import { OccasionBodySections } from '../common/OccasionCommonSections';
import {
  AmbientCelebrationParticles,
  CelebrationTiltCard3D,
  OccasionCrestSvg,
  OccasionGate3D,
} from '../common/OccasionStagePrimitives';
import '../common/occasionStage.css';

const BIRTHDAY_PRESET_VARS: Record<string, Record<string, string>> = {
  'champagne-noir': {
    '--occ-bg': '#120d1b',
    '--occ-surface': '#1f162e',
    '--occ-card': 'rgba(31, 22, 46, 0.88)',
    '--occ-ink': '#fffaf0',
    '--occ-muted': '#dcd2ea',
    '--occ-accent': '#f5c451',
    '--occ-accent-2': '#f97316',
    '--occ-border': 'rgba(245, 196, 81, 0.36)',
    '--occ-btn-bg': 'linear-gradient(135deg, #f5c451 0%, #d4962a 100%)',
    '--occ-btn-ink': '#170f21',
  },
  'cyber-arcade': {
    '--occ-bg': '#090318',
    '--occ-surface': '#140832',
    '--occ-card': 'rgba(18, 9, 44, 0.90)',
    '--occ-ink': '#f8fafc',
    '--occ-muted': '#e0aaff',
    '--occ-accent': '#f72585',
    '--occ-accent-2': '#4cc9f0',
    '--occ-border': 'rgba(76, 201, 240, 0.42)',
    '--occ-btn-bg': 'linear-gradient(135deg, #f72585 0%, #7209b7 50%, #4cc9f0 100%)',
    '--occ-btn-ink': '#ffffff',
  },
  'fairy-twilight': {
    '--occ-bg': '#190c29',
    '--occ-surface': '#271342',
    '--occ-card': 'rgba(40, 20, 68, 0.86)',
    '--occ-ink': '#fdf4ff',
    '--occ-muted': '#e9d5ff',
    '--occ-accent': '#f472b6',
    '--occ-accent-2': '#c084fc',
    '--occ-border': 'rgba(244, 114, 182, 0.38)',
    '--occ-btn-bg': 'linear-gradient(135deg, #f472b6 0%, #c084fc 100%)',
    '--occ-btn-ink': '#1b0d2a',
  },
  'safari-sunburst': {
    '--occ-bg': '#1c2416',
    '--occ-surface': '#28331f',
    '--occ-card': 'rgba(38, 49, 30, 0.88)',
    '--occ-ink': '#fefae0',
    '--occ-muted': '#dcd7b8',
    '--occ-accent': '#e9c46a',
    '--occ-accent-2': '#f4a261',
    '--occ-border': 'rgba(233, 196, 106, 0.38)',
    '--occ-btn-bg': 'linear-gradient(135deg, #e9c46a 0%, #e76f51 100%)',
    '--occ-btn-ink': '#1c2416',
  },
  'pastel-carousel': {
    '--occ-bg': '#13293d',
    '--occ-surface': '#1d3e53',
    '--occ-card': 'rgba(29, 62, 83, 0.88)',
    '--occ-ink': '#fffbf5',
    '--occ-muted': '#bae6fd',
    '--occ-accent': '#7dd3fc',
    '--occ-accent-2': '#fdba74',
    '--occ-border': 'rgba(125, 211, 252, 0.38)',
    '--occ-btn-bg': 'linear-gradient(135deg, #7dd3fc 0%, #fdba74 100%)',
    '--occ-btn-ink': '#13293d',
  },
  'cosmic-galaxy': {
    '--occ-bg': '#070e24',
    '--occ-surface': '#111b3d',
    '--occ-card': 'rgba(17, 27, 61, 0.90)',
    '--occ-ink': '#f8fafc',
    '--occ-muted': '#bfdbfe',
    '--occ-accent': '#22d3ee',
    '--occ-accent-2': '#a3e635',
    '--occ-border': 'rgba(34, 211, 238, 0.42)',
    '--occ-btn-bg': 'linear-gradient(135deg, #22d3ee 0%, #3b82f6 55%, #a3e635 100%)',
    '--occ-btn-ink': '#060c1f',
  },
  'oak-reserve': {
    '--occ-bg': '#1d110a',
    '--occ-surface': '#2c190f',
    '--occ-card': 'rgba(44, 25, 15, 0.90)',
    '--occ-ink': '#fef3c7',
    '--occ-muted': '#e7ccb0',
    '--occ-accent': '#e89b3c',
    '--occ-accent-2': '#c26d2d',
    '--occ-border': 'rgba(232, 155, 60, 0.38)',
    '--occ-btn-bg': 'linear-gradient(135deg, #e89b3c 0%, #b45309 100%)',
    '--occ-btn-ink': '#1d110a',
  },
  'heritage-emerald': {
    '--occ-bg': '#0b291e',
    '--occ-surface': '#123d2d',
    '--occ-card': 'rgba(18, 61, 45, 0.90)',
    '--occ-ink': '#fdfbf4',
    '--occ-muted': '#d4e9de',
    '--occ-accent': '#e5b85b',
    '--occ-accent-2': '#f3d89b',
    '--occ-border': 'rgba(229, 184, 91, 0.42)',
    '--occ-btn-bg': 'linear-gradient(135deg, #e5b85b 0%, #c8963e 100%)',
    '--occ-btn-ink': '#0b291e',
  },
};

const BIRTHDAY_ALLOWED_PRESETS = [
  'champagne-noir',
  'cyber-arcade',
  'fairy-twilight',
  'safari-sunburst',
  'pastel-carousel',
  'cosmic-galaxy',
  'oak-reserve',
  'heritage-emerald',
] as const;

const BIRTHDAY_REVEAL = {
  initial: { opacity: 0, y: 22 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 'some' as const },
  transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] as const },
};

const HERO_DEFAULT = '/images/occasions/birthday-hero.jpg';

/**
 * Golden Milestone Soirée — Flagship 3D animated birthday suite with interactive
 * gift-box portal opening, tactile candle-wish ritual, 3D tilt memories & full
 * 14-section InviteHub platform integration.
 */
export default function GoldenMilestoneTemplate({ data }: { data: TemplateData }) {
  const isThumbnail = Boolean((data as any)?._isThumbnail);
  const [wishLit, setWishLit] = useState(true);
  const [wishSentToast, setWishSentToast] = useState(false);

  const s = useCelebrationState(data, {
    defaultHeroPhoto: HERO_DEFAULT,
    defaultPreset: 'champagne-noir',
    allowedPresets: BIRTHDAY_ALLOWED_PRESETS,
    revealDelayMs: 650,
    occasionType: 'birthday',
    musicalScale: 'celebration',
  });

  const presetCss = (BIRTHDAY_PRESET_VARS[s.themePreset] ||
    BIRTHDAY_PRESET_VARS['champagne-noir']) as React.CSSProperties;

  const { t, heroCfg, p1, p2, coupleLine } = s;
  const honoreeName = s.isNonEmpty(p1) ? p1 : 'Aryan Malhotra';
  const milestoneBadge = s.isNonEmpty(p2) ? p2 : 'Turning 25';
  const tagline =
    heroCfg.tagline ||
    data.couple?.tagline ||
    'Young, fearless dreams, loud laughs & unforgettable midnight toasts';

  const handleToggleCandles = () => {
    setWishLit((prev) => {
      const next = !prev;
      if (!next) {
        setWishSentToast(true);
        window.setTimeout(() => setWishSentToast(false), 4500);
      }
      return next;
    });
  };

  return (
    <div
      className="ih-stage-root"
      data-theme={s.themePreset}
      data-occasion="birthday"
      lang={s.lang}
      style={presetCss}
    >
      {!isThumbnail && <AmbientCelebrationParticles mood="confetti_spark" />}

      {s.previewMode && !isThumbnail && data.previewWatermark !== '' && (
        <div className="relative z-40 py-1.5 text-center text-[11px] font-bold uppercase tracking-[0.25em] bg-amber-400 text-slate-950">
          {data.previewWatermark || t('preview.watermark')}
        </div>
      )}

      {/* 3D Embossed Velvet Gift-Box Entrance Portal */}
      {!s.curtainOpen && !isThumbnail && (
        <OccasionGate3D
          gateStyle="gift_box"
          crestKind="cake_candle"
          isOpening={s.isOpeningDoor}
          onOpen={s.handleOpenInvitation}
          eyebrow={heroCfg.blessing_line || 'CHEERS TO ANOTHER GOLDEN CHAPTER'}
          title={honoreeName}
          subtitle={tagline}
          metaLine={[milestoneBadge, s.formatFriendlyDate(s.weddingDate, s.lang), s.weddingCity]
            .filter(s.isNonEmpty)
            .join(' • ')}
          ctaLabel="Unwrap Birthday Invite"
          badgeEmoji="🎂"
        />
      )}

      {/* Sticky Glass Navigation */}
      {!isThumbnail && (
        <nav className="sticky top-0 z-40 backdrop-blur-xl border-b border-[var(--occ-border)] bg-[var(--occ-bg)]/85 px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#section-hero" className="flex items-center gap-2.5 min-w-0">
            <span className="text-[var(--occ-accent)] shrink-0">
              <OccasionCrestSvg kind="cake_candle" className="w-7 h-7" />
            </span>
            <span className="ih-stage-display font-semibold text-sm sm:text-base tracking-wide text-[var(--occ-ink)] truncate">
              {coupleLine || honoreeName}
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

      {/* SECTION: HERO BANNER */}
      <header
        id="section-hero"
        className="relative z-10 py-14 sm:py-20 px-4 sm:px-8 max-w-6xl mx-auto"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[var(--occ-border)] bg-[var(--occ-card)] text-[11px] font-bold uppercase tracking-[0.25em] text-[var(--occ-accent)] mb-5">
              <span>🥂</span>
              <span>{heroCfg.blessing_line || 'MILESTONE BIRTHDAY SOIRÉE'}</span>
            </div>

            {s.isNonEmpty(heroCfg.intro_line) && (
              <p className="text-xs uppercase tracking-[0.22em] text-[var(--occ-muted)] font-semibold mb-2">
                {heroCfg.intro_line}
              </p>
            )}

            <h1 className="ih-stage-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.08] tracking-tight text-[var(--occ-ink)] mb-4">
              {honoreeName}
            </h1>

            {milestoneBadge && (
              <div className="mb-5">
                <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm sm:text-base font-bold uppercase tracking-[0.2em] border border-[var(--occ-border)] bg-[var(--occ-surface)] text-[var(--occ-accent)] shadow-lg">
                  ✨ {milestoneBadge} ✨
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
                    {t('hero.exploreCta')} 🎂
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
                  alt={honoreeName}
                  className="w-full h-full object-cover"
                  style={{ objectPosition: s.heroPhotoPosition }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between occ-depth-badge">
                  <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-widest bg-black/60 text-[var(--occ-accent)] border border-[var(--occ-border)] backdrop-blur-md">
                    {milestoneBadge}
                  </span>
                  <span className="text-[var(--occ-accent)]">
                    <OccasionCrestSvg kind="cake_candle" className="w-8 h-8" />
                  </span>
                </div>
              </div>
            </CelebrationTiltCard3D>
          </div>
        </div>
      </header>

      {/* SECTION: 3D FLIP COUNTDOWN + INTERACTIVE BIRTHDAY CANDLE WISH RITUAL */}
      {s.hasCountdown && !isThumbnail && (
        <motion.section
          {...BIRTHDAY_REVEAL}
          id="section-countdown"
          className="relative z-10 py-10 px-4 sm:px-8 max-w-4xl mx-auto text-center"
        >
          <p className="text-xs font-bold uppercase tracking-[0.26em] text-[var(--occ-accent)] mb-5">
            {s.countdownCfg.countdown_label || 'Countdown to the Champagne Toast'}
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

          {/* Joyful Interactive Three-Candle Wish Stage */}
          <CelebrationTiltCard3D
            intensity={4}
            className="max-w-lg mx-auto rounded-3xl border border-[var(--occ-border)] bg-[var(--occ-card)] p-6 text-center"
          >
            <div className="flex justify-center gap-6 mb-4">
              {[0, 1, 2].map((candleIdx) => (
                <div key={candleIdx} className="flex flex-col items-center">
                  <div
                    className={`w-4 h-6 rounded-full transition-all duration-500 ${
                      wishLit
                        ? 'bg-gradient-to-t from-orange-500 via-amber-300 to-yellow-100 shadow-[0_0_20px_rgba(251,191,36,0.9)] animate-pulse scale-100 opacity-100'
                        : 'scale-50 opacity-20 bg-slate-500'
                    }`}
                  />
                  <div className="w-3 h-10 rounded-b-md bg-gradient-to-b from-amber-100 to-amber-300 border border-[var(--occ-border)] mt-0.5" />
                </div>
              ))}
            </div>
            <p className="text-xs sm:text-sm text-[var(--occ-muted)] mb-3">
              {wishLit
                ? `Tap below to blow out the birthday candles for ${honoreeName}!`
                : 'Your birthday wish is soaring to the stars ✨'}
            </p>
            <button
              type="button"
              onClick={handleToggleCandles}
              className="px-5 py-2 rounded-full text-xs font-bold uppercase tracking-widest transition-transform hover:scale-105 cursor-pointer"
              style={{ background: 'var(--occ-btn-bg)', color: 'var(--occ-btn-ink)' }}
            >
              {wishLit ? '🎂 Make a Wish & Blow Candles' : '🔥 Relight Birthday Candles'}
            </button>
            {wishSentToast && (
              <p className="text-xs font-semibold text-[var(--occ-accent)] mt-2.5 animate-fade-in">
                ✨ Happy Birthday {honoreeName}! Wishing you endless light &amp; joy!
              </p>
            )}
          </CelebrationTiltCard3D>
        </motion.section>
      )}

      <OccasionBodySections
        s={s}
        crestKind="cake_candle"
        heroFallbackPhoto={HERO_DEFAULT}
        isThumbnail={isThumbnail}
        audioLabel="Celebration Beats"
        labels={{
          welcomeHeading: 'Personal Birthday Note',
          familyTitle: 'Hosts & Party Crew',
          storyTitle: 'Journey in Highlights',
          eventsTitle: 'Party Schedule & Toasts',
          rsvpEyebrow: 'VIP Guestlist',
          rsvpTitle: 'Confirm Your Party Spot',
          guestbookTitle: 'Birthday Wishes Wall',
          closingQuote: 'Made with sparklers & joy • See you at the toast',
        }}
      />
    </div>
  );
}
