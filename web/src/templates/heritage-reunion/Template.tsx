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

const FAMILY_PRESET_VARS: Record<string, Record<string, string>> = {
  'banyan-emerald': {
    '--occ-bg': '#0c241b',
    '--occ-surface': '#13382c',
    '--occ-card': 'rgba(19, 56, 44, 0.88)',
    '--occ-ink': '#fefce8',
    '--occ-muted': '#d1fae5',
    '--occ-accent': '#d4a853',
    '--occ-accent-2': '#34d399',
    '--occ-border': 'rgba(212, 168, 83, 0.36)',
    '--occ-btn-bg': 'linear-gradient(135deg, #eab308 0%, #b4842c 100%)',
    '--occ-btn-ink': '#0c241b',
  },
  'sepia-archive': {
    '--occ-bg': '#23160f',
    '--occ-surface': '#352217',
    '--occ-card': 'rgba(53, 34, 23, 0.88)',
    '--occ-ink': '#fef3c7',
    '--occ-muted': '#e7d5be',
    '--occ-accent': '#ddb57b',
    '--occ-accent-2': '#f59e0b',
    '--occ-border': 'rgba(221, 181, 123, 0.35)',
    '--occ-btn-bg': 'linear-gradient(135deg, #ddb57b 0%, #b77935 100%)',
    '--occ-btn-ink': '#23160f',
  },
  'carnival-meadow': {
    '--occ-bg': '#401111',
    '--occ-surface': '#5c1a1a',
    '--occ-card': 'rgba(92, 26, 26, 0.88)',
    '--occ-ink': '#fffbeb',
    '--occ-muted': '#fde68a',
    '--occ-accent': '#fbbf24',
    '--occ-accent-2': '#4ade80',
    '--occ-border': 'rgba(251, 191, 36, 0.38)',
    '--occ-btn-bg': 'linear-gradient(135deg, #fbbf24 0%, #f97316 100%)',
    '--occ-btn-ink': '#401111',
  },
  'diwali-amber': {
    '--occ-bg': '#260a1c',
    '--occ-surface': '#3d112d',
    '--occ-card': 'rgba(61, 17, 45, 0.88)',
    '--occ-ink': '#fffbeb',
    '--occ-muted': '#fde68a',
    '--occ-accent': '#f59e0b',
    '--occ-accent-2': '#fb7185',
    '--occ-border': 'rgba(245, 158, 11, 0.4)',
    '--occ-btn-bg': 'linear-gradient(135deg, #fbbf24 0%, #ea580c 100%)',
    '--occ-btn-ink': '#260a1c',
  },
};

const FAMILY_ALLOWED_PRESETS = [
  'banyan-emerald',
  'sepia-archive',
  'carnival-meadow',
  'diwali-amber',
] as const;

const HERO_DEFAULT = '/images/occasions/family-hero.jpg';

/**
 * Heritage Family Reunion — Flagship 3D animated family reunion suite with heirloom
 * folio reveal, interactive family tree branch leaf check-in, and full 14-section parity.
 */
export default function HeritageReunionTemplate({ data }: { data: TemplateData }) {
  const isThumbnail = Boolean((data as any)?._isThumbnail);
  const [branchPinned, setBranchPinned] = useState(false);

  const s = useCelebrationState(data, {
    defaultHeroPhoto: HERO_DEFAULT,
    defaultPreset: 'banyan-emerald',
    allowedPresets: FAMILY_ALLOWED_PRESETS,
    revealDelayMs: 650,
    occasionType: 'family_celebration',
    musicalScale: 'jazz',
  });

  const presetCss = (FAMILY_PRESET_VARS[s.themePreset] ||
    FAMILY_PRESET_VARS['banyan-emerald']) as React.CSSProperties;

  const { t, heroCfg, p1, p2, coupleLine } = s;
  const clanName = s.isNonEmpty(p1) ? p1 : 'The Kapoor Family';
  const editionBadge = s.isNonEmpty(p2) ? p2 : 'Reunion 2027';
  const tagline =
    heroCfg.tagline ||
    data.couple?.tagline ||
    'Different cities, varied paths — forever anchored to the same loving roots';

  return (
    <div
      className="ih-stage-root"
      data-theme={s.themePreset}
      data-occasion="family_celebration"
      lang={s.lang}
      style={presetCss}
    >
      {!isThumbnail && <AmbientCelebrationParticles mood="lantern_leaves" />}

      {s.previewMode && !isThumbnail && data.previewWatermark !== '' && (
        <div className="relative z-40 py-1.5 text-center text-[11px] font-bold uppercase tracking-[0.25em] bg-amber-300 text-slate-950">
          {data.previewWatermark || t('preview.watermark')}
        </div>
      )}

      {/* 3D Heirloom Linen Folio Portal */}
      {!s.curtainOpen && !isThumbnail && (
        <OccasionGate3D
          gateStyle="heirloom_folio"
          crestKind="banyan_lineage"
          isOpening={s.isOpeningDoor}
          onOpen={s.handleOpenInvitation}
          eyebrow={heroCfg.blessing_line || 'THREE GENERATIONS • ONE HERITAGE'}
          title={clanName}
          subtitle={tagline}
          metaLine={[editionBadge, s.formatFriendlyDate(s.weddingDate, s.lang), s.weddingCity]
            .filter(s.isNonEmpty)
            .join(' • ')}
          ctaLabel="Open Family Chronicle"
          badgeEmoji="🌳"
        />
      )}

      {/* Navigation */}
      {!isThumbnail && (
        <nav className="sticky top-0 z-40 backdrop-blur-xl border-b border-[var(--occ-border)] bg-[var(--occ-bg)]/85 px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#section-hero" className="flex items-center gap-2.5 min-w-0">
            <span className="text-[var(--occ-accent)] shrink-0">
              <OccasionCrestSvg kind="banyan_lineage" className="w-7 h-7" />
            </span>
            <span className="ih-stage-display font-semibold text-sm sm:text-base tracking-wide text-[var(--occ-ink)] truncate">
              {coupleLine || clanName}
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
              <span>🌳</span>
              <span>{heroCfg.blessing_line || 'GENERATIONAL FAMILY REUNION'}</span>
            </div>

            {s.isNonEmpty(heroCfg.intro_line) && (
              <p className="text-xs uppercase tracking-[0.22em] text-[var(--occ-muted)] font-semibold mb-2">
                {heroCfg.intro_line}
              </p>
            )}

            <h1 className="ih-stage-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.08] tracking-tight text-[var(--occ-ink)] mb-4">
              {clanName}
            </h1>

            {editionBadge && (
              <div className="mb-5">
                <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm sm:text-base font-bold uppercase tracking-[0.2em] border border-[var(--occ-border)] bg-[var(--occ-surface)] text-[var(--occ-accent)] shadow-lg">
                  ✨ {editionBadge}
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
                    Reunion Program 🌳
                  </a>
                )}
                {s.hasRsvp && (
                  <a
                    href="#section-rsvp"
                    className="px-6 py-3 rounded-full text-xs font-bold uppercase tracking-[0.2em] border border-[var(--occ-border)] bg-[var(--occ-card)] text-[var(--occ-accent)] hover:bg-white/5 transition"
                  >
                    Branch Headcount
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
                  alt={clanName}
                  className="w-full h-full object-cover"
                  style={{ objectPosition: s.heroPhotoPosition }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between occ-depth-badge">
                  <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-widest bg-black/60 text-[var(--occ-accent)] border border-[var(--occ-border)] backdrop-blur-md">
                    {editionBadge}
                  </span>
                  <span className="text-[var(--occ-accent)]">
                    <OccasionCrestSvg kind="banyan_lineage" className="w-8 h-8" />
                  </span>
                </div>
              </div>
            </CelebrationTiltCard3D>
          </div>
        </div>
      </header>

      {/* COUNTDOWN + INTERACTIVE FAMILY TREE LEAF PIN */}
      {s.hasCountdown && !isThumbnail && (
        <motion.section
          {...OCCASION_SECTION_REVEAL}
          id="section-countdown"
          className="relative z-10 py-10 px-4 sm:px-8 max-w-4xl mx-auto text-center"
        >
          <p className="text-xs font-bold uppercase tracking-[0.26em] text-[var(--occ-accent)] mb-5">
            {s.countdownCfg.countdown_label || 'Every Generation Meets In'}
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
            <div className="flex justify-center mb-2 text-[var(--occ-accent)]">
              <OccasionCrestSvg kind="banyan_lineage" className="w-11 h-11" />
            </div>
            <p className="ih-stage-serif italic text-base text-[var(--occ-muted)] mb-3">
              {branchPinned
                ? `Welcome home! Your branch is anchored with warmth on ${clanName}'s banyan crest.`
                : 'Mark your family branch attendance beneath the heritage banyan.'}
            </p>
            <button
              type="button"
              onClick={() => setBranchPinned(true)}
              className="px-5 py-2 rounded-full text-xs font-bold uppercase tracking-widest transition-transform hover:scale-105 cursor-pointer"
              style={{ background: 'var(--occ-btn-bg)', color: 'var(--occ-btn-ink)' }}
            >
              {branchPinned ? '🌿 Branch Pinned With Love!' : '🌿 Pin Your Family Branch'}
            </button>
          </CelebrationTiltCard3D>
        </motion.section>
      )}

      <OccasionBodySections
        s={s}
        crestKind="banyan_lineage"
        heroFallbackPhoto={HERO_DEFAULT}
        isThumbnail={isThumbnail}
        audioLabel="Heritage Folk"
        labels={{
          welcomeHeading: 'Welcome Home',
          familyTitle: 'Our Family Branches & Elders',
          storyTitle: 'Generational Roots',
          eventsTitle: 'Reunion Weekend Itinerary',
          guestbookTitle: 'Family Memories Wall',
          closingQuote: 'Deep roots • Wide branches • Enduring love 🌳',
        }}
      />
    </div>
  );
}
