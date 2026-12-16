import { Component, Suspense, lazy, useCallback, useMemo, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import '@fontsource/cinzel/600.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import type { TemplateData } from '../adapter';
import { useMasterWeddingState } from '../common/useMasterWeddingState';
import { SharedLightboxModal, SharedVideoModal } from '../common/MediaModals';
import { ThemedRsvpForm } from '../common/ThemedRsvpForm';
import FloatingMusicButton from '../common/FloatingMusicButton';
import FooterSocialLinks from '../common/FooterSocialLinks';
import { EVENT_DEFAULT_ARTWORK_PHOTOS } from '../royal-jaipur/RoyalOrnaments';
import { BrassKuthuvilakku, JasmineMangoToran, KanjeevaramZariBorder } from './TempleSanctuaryArt';
import { TempleGateFallback, type SanctuaryProclamationInfo } from './TempleGateFallback';
import './template.css';

const LazyTempleSanctuaryGate = lazy(() => import('./TempleSanctuaryGate'));

class GateErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

const TEMPLE_PRESETS = [
  'maroon-gold',
  'royal-blue-silver',
  'emerald-champagne',
  'blush-rosegold',
  'kumkum-zari',
  'peacock-brass',
  'sandalwood-leaf',
  'lotus-silk',
] as const;

const SANCTUARY_REVEAL = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 'some' as const },
  transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] as const },
};

const HERO_DEFAULT = '/images/royal-jaipur/family-blessings.jpg';

/**
 * Kanchipuram Sanctuary — Serene South Indian temple courtyard & handloom Kanjeevaram Zari Silk.
 * Features an interactive 3D Agni & Kuthuvilakku threshold opening, lit brass oil lamps,
 * carved temple architecture, zari border stripes, Muhurtham timeline spine, and full Master Wedding section parity.
 */
export default function TempleKanjeevaramTemplate({ data }: { data: TemplateData }) {
  const s = useMasterWeddingState(data, {
    defaultHeroPhoto: HERO_DEFAULT,
    defaultPreset: 'maroon-gold',
    allowedPresets: TEMPLE_PRESETS,
    revealDelayMs: 0,
  });

  const { t, heroCfg, coupleLine, p1, p2 } = s;

  const primaryEvent = useMemo(() => {
    if (!s.visibleEvents.length) return null;
    const rawWeddingDate = String(s.weddingDate || '').split('T')[0];
    return (
      s.visibleEvents.find(
        (ev) =>
          (rawWeddingDate && String(ev.eventDate || ev.date || '').startsWith(rawWeddingDate)) ||
          String(ev.eventArtwork || '').toLowerCase() === 'wedding'
      ) || s.visibleEvents[0]
    );
  }, [s.visibleEvents, s.weddingDate]);

  const proclamation: SanctuaryProclamationInfo = useMemo(() => {
    const effectiveDate = s.weddingDate || primaryEvent?.eventDate || primaryEvent?.date || '';
    const dateText = s.isNonEmpty(effectiveDate)
      ? s.formatFriendlyDate(effectiveDate, s.lang)
      : '';
    const timeText = primaryEvent ? s.formatEventTimeRange(primaryEvent) : '';

    const rawVenueName = primaryEvent ? primaryEvent.venueName || primaryEvent.venue || '' : '';
    const rawVenueCity = primaryEvent
      ? primaryEvent.addressLocked
        ? primaryEvent.venueAreaPublic || primaryEvent.venueCity || s.weddingCity
        : primaryEvent.venueCity || s.weddingCity
      : s.weddingCity;

    const venueParts = [
      rawVenueName,
      rawVenueCity && !rawVenueName.toLowerCase().includes(String(rawVenueCity).toLowerCase())
        ? rawVenueCity
        : '',
    ].filter(s.isNonEmpty);

    return {
      blessingLine: s.isNonEmpty(heroCfg.blessing_line) ? String(heroCfg.blessing_line) : '',
      eyebrowLine: s.isNonEmpty(heroCfg.intro_line) ? String(heroCfg.intro_line) : 'SUBHA MUHURTHAM',
      p1: String(p1 || ''),
      p2: String(p2 || ''),
      initial1: s.unicodeInitial(p1, 'A'),
      initial2: p2 ? s.unicodeInitial(p2, 'M') : '',
      tagline: String(heroCfg.tagline || data.couple?.tagline || ''),
      dateText,
      timeText,
      venueText: venueParts.join(', '),
    };
  }, [
    data.couple?.tagline,
    heroCfg.blessing_line,
    heroCfg.intro_line,
    heroCfg.tagline,
    p1,
    p2,
    primaryEvent,
    s,
  ]);

  const handleStartAudio = useCallback(() => {
    const autoplay = Boolean(s.custom.settings?.music_autoplay || data.music?.autoplay);
    if (autoplay && (s.safeAudioUrl || s.previewMode) && !s.musicPlaying) {
      s.toggleMusic(true);
    }
  }, [data.music?.autoplay, s]);

  const hasWatermark = Boolean(s.previewMode && data.previewWatermark !== '');

  const fallbackGate = (
    <TempleGateFallback
      proclamation={proclamation}
      openCtaLabel={t('curtain.openCta')}
      isOpening={s.isOpeningDoor}
      onOpen={s.handleOpenInvitation}
      hasWatermark={hasWatermark}
    />
  );

  return (
    <div
      className="ih-temple-kanjeevaram"
      data-theme={s.themePreset}
      lang={s.lang}
      data-entered={s.curtainOpen ? 'true' : undefined}
    >
      {hasWatermark && (
        <div className="tk-watermark" aria-live="polite">
          {data.previewWatermark || t('preview.watermark')}
        </div>
      )}

      {/* Kanchipuram Sanctuary Photorealistic Carved Temple Doorway */}
      {!s.curtainOpen && (
        <GateErrorBoundary fallback={fallbackGate}>
          <Suspense fallback={fallbackGate}>
            <LazyTempleSanctuaryGate
              themePreset={s.themePreset}
              proclamation={proclamation}
              openCtaLabel={t('curtain.openCta')}
              hasWatermark={hasWatermark}
              onStartAudio={handleStartAudio}
              onComplete={s.handleOpenInvitation}
            />
          </Suspense>
        </GateErrorBoundary>
      )}

      {s.curtainOpen && (
        <>
          <KanjeevaramZariBorder />
          <header className="sticky top-0 z-40 bg-[#FBF6EC]/95 backdrop-blur-md border-b border-[var(--tk-border)]">
            <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
              <a href="#section-hero" className="tk-cinzel text-lg font-bold text-[var(--tk-primary)]">
                {coupleLine}
              </a>
              <nav className="hidden lg:flex items-center gap-5" aria-label="Main navigation">
                {s.navItems.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className="tk-cinzel text-[11px] tracking-[0.14em] uppercase text-[var(--tk-muted)] hover:text-[var(--tk-primary)] transition-colors"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
              <div className="flex items-center gap-2">
                {s.hasRsvp && (
                  <a href="#section-rsvp" className="tk-btn tk-btn-kumkum py-1.5 px-4 text-[11px]">
                    {t('hero.rsvpCta')}
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => s.setMobileNavOpen((v) => !v)}
                  className="lg:hidden px-2.5 py-1 border border-[var(--tk-zari)] rounded text-[var(--tk-primary)] text-xs"
                  aria-label="Menu"
                >
                  ☰
                </button>
              </div>
            </div>
            {s.mobileNavOpen && (
              <div className="lg:hidden px-4 pb-4 grid grid-cols-2 gap-2">
                {s.navItems.map((item) => (
                  <a key={item.id} href={`#${item.id}`} onClick={() => s.setMobileNavOpen(false)} className="tk-cinzel text-xs py-1.5 border-b border-[var(--tk-border)]">
                    {item.label}
                  </a>
                ))}
              </div>
            )}
          </header>

          <main>
            {/* Hero — Palm-Leaf Manuscript & Carved Pillar Frame */}
            <section id="section-hero" className="py-12 sm:py-20 px-4 text-center">
              <div className="max-w-4xl mx-auto bg-[var(--tk-surface)] border-2 border-[var(--tk-zari)] rounded-2xl p-6 sm:p-12 shadow-xl relative">
                <JasmineMangoToran className="mb-4" />
                {s.isNonEmpty(heroCfg.blessing_line) && <p className="text-base font-semibold text-[var(--tk-primary)] mb-1">{heroCfg.blessing_line}</p>}
                {s.isNonEmpty(heroCfg.intro_line) && <p className="tk-cinzel text-[11px] tracking-[0.22em] uppercase text-[var(--tk-muted)] mb-3">{heroCfg.intro_line}</p>}
                <h1 className="tk-serif text-4xl sm:text-6xl text-[var(--tk-primary)] font-semibold">
                  {p1} {p2 ? <span className="italic text-[var(--tk-zari)]">&amp;</span> : null} {p2}
                </h1>
                {(s.isNonEmpty(heroCfg.partner1_full_name) || s.isNonEmpty(heroCfg.partner2_full_name)) && (
                  <p className="text-sm text-[var(--tk-muted)] mt-1 mb-6">
                    {[heroCfg.partner1_full_name, heroCfg.partner2_full_name].filter(s.isNonEmpty).join(' • ')}
                  </p>
                )}

                <div className="flex items-center justify-center gap-4 sm:gap-8 my-6">
                  <BrassKuthuvilakku className="hidden sm:block" />
                  <div className="w-60 sm:w-72 aspect-[3/4] rounded-t-full border-4 border-[var(--tk-zari)] p-1.5 bg-[var(--tk-bg-alt)] shadow-lg overflow-hidden">
                    <img
                      src={s.heroPhotoSrc}
                      alt={coupleLine}
                      className="w-full h-full object-cover rounded-t-full"
                      style={{ objectPosition: s.heroPhotoPosition }}
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = '/images/royal-jaipur/hero-couple.jpg';
                      }}
                    />
                  </div>
                  <BrassKuthuvilakku className="hidden sm:block" />
                </div>

                {s.isNonEmpty(heroCfg.tagline || data.couple?.tagline) && (
                  <p className="tk-serif italic text-xl sm:text-2xl text-[var(--tk-primary)] my-3">&ldquo;{heroCfg.tagline || data.couple?.tagline}&rdquo;</p>
                )}
                {s.isNonEmpty(heroCfg.invite_line) && <p className="text-sm text-[var(--tk-muted)] max-w-xl mx-auto mb-4">{heroCfg.invite_line}</p>}
                <div className="flex flex-wrap justify-center gap-2 text-xs font-semibold mb-5">
                  {s.isNonEmpty(s.weddingDate) && <span className="px-3.5 py-1.5 rounded bg-[var(--tk-bg-alt)] border border-[var(--tk-border)]">📅 {s.formatFriendlyDate(s.weddingDate, s.lang)}</span>}
                  {s.isNonEmpty(s.weddingCity) && <span className="px-3.5 py-1.5 rounded bg-[var(--tk-bg-alt)] border border-[var(--tk-border)] text-[var(--tk-leaf)]">📍 {s.weddingCity}</span>}
                  {s.isNonEmpty(heroCfg.hashtag) && <span className="px-3.5 py-1.5 rounded bg-[var(--tk-bg-alt)] border border-[var(--tk-zari)] text-[var(--tk-primary)]">{heroCfg.hashtag}</span>}
                </div>
                <div className="flex flex-wrap justify-center gap-3">
                  {s.hasEvents && <a href="#section-events" className="tk-btn tk-btn-zari">{t('hero.exploreCta')}</a>}
                  {s.hasRsvp && <a href="#section-rsvp" className="tk-btn tk-btn-kumkum">{t('hero.rsvpCta')}</a>}
                </div>
                <KanjeevaramZariBorder className="mt-8" />
              </div>
            </section>

            {/* Countdown */}
            {s.hasCountdown && (
              <motion.section id="section-countdown" className="py-10 px-4 bg-[var(--tk-bg-alt)]" {...SANCTUARY_REVEAL}>
                <div className="max-w-3xl mx-auto text-center">
                  {s.isNonEmpty(s.countdownCfg.countdown_label) && <p className="tk-cinzel text-xs tracking-[0.22em] uppercase text-[var(--tk-primary)] mb-5">{s.countdownCfg.countdown_label}</p>}
                  {s.countdownParts.isPast ? (
                    <p className="tk-serif italic text-2xl">{s.countdownCfg.after_event_message || t('countdown.afterFallback')}</p>
                  ) : (
                    <div className="grid grid-cols-4 gap-3">
                      {[
                        [s.countdownParts.days, t('countdown.days')],
                        [s.countdownParts.hours, t('countdown.hours')],
                        [s.countdownParts.mins, t('countdown.mins')],
                        [s.countdownParts.secs, t('countdown.secs')],
                      ].map(([num, unit]) => (
                        <div key={String(unit)} className="bg-[var(--tk-surface)] border border-[var(--tk-zari)] rounded-xl py-4">
                          <div className="tk-serif text-3xl sm:text-4xl font-bold text-[var(--tk-primary)]">{String(num).padStart(2, '0')}</div>
                          <div className="tk-cinzel text-[10px] tracking-widest uppercase text-[var(--tk-muted)]">{unit}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.section>
            )}

            {/* Welcome */}
            {s.hasWelcome && (
              <motion.section id="section-welcome" className="py-16 px-4" {...SANCTUARY_REVEAL}>
                <div className="max-w-3xl mx-auto bg-[var(--tk-surface)] border border-[var(--tk-border)] rounded-2xl p-8 sm:p-12 text-center shadow-sm">
                  <JasmineMangoToran className="mb-3" />
                  <p className="tk-cinzel text-[11px] tracking-[0.22em] uppercase text-[var(--tk-zari)]">{t('welcome.eyebrow')}</p>
                  {s.isNonEmpty(s.welcomeCfg.welcome_title) && <h2 className="tk-serif text-3xl sm:text-4xl text-[var(--tk-primary)] my-3">{s.welcomeCfg.welcome_title}</h2>}
                  {s.isNonEmpty(s.welcomeMsgFallback) && <p className="text-sm sm:text-base text-[var(--tk-muted)] whitespace-pre-line leading-relaxed">{s.welcomeMsgFallback}</p>}
                  {s.isNonEmpty(s.welcomeCfg.closing_note) && <p className="tk-serif italic text-xl text-[var(--tk-primary)] mt-5">{s.welcomeCfg.closing_note}</p>}
                </div>
              </motion.section>
            )}

            {/* Families */}
            {s.hasFamily && (
              <motion.section id="section-family" className="py-16 px-4 bg-[var(--tk-bg-alt)]" {...SANCTUARY_REVEAL}>
                <div className="max-w-5xl mx-auto">
                  <div className="text-center mb-10">
                    <p className="tk-cinzel text-[11px] tracking-[0.22em] uppercase text-[var(--tk-zari)]">{t('family.eyebrow')}</p>
                    <h2 className="tk-serif text-4xl text-[var(--tk-primary)]">{s.isNonEmpty(s.familyCfg.family_section_title) ? s.familyCfg.family_section_title : t('family.title')}</h2>
                    {s.isNonEmpty(s.familyCfg.family_section_subtitle || s.familyCfg.hosted_by) && (
                      <p className="text-sm text-[var(--tk-muted)] mt-2">{s.familyCfg.family_section_subtitle || s.familyCfg.hosted_by}</p>
                    )}
                    {s.isNonEmpty(s.familyCfg.request_line) && (
                      <p className="text-xs sm:text-sm text-[var(--tk-muted)] italic max-w-2xl mx-auto mt-1">{s.familyCfg.request_line}</p>
                    )}
                    <JasmineMangoToran className="mt-3" />
                  </div>
                  {(s.hasP1 || s.hasP2) && (
                    <div className={`grid gap-6 mb-8 ${s.hasP1 && s.hasP2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 max-w-xl mx-auto'}`}>
                      {s.hasP1 && (
                        <div className="bg-[var(--tk-surface)] border border-[var(--tk-border)] rounded-2xl p-6 text-center">
                          <KanjeevaramZariBorder className="mb-4" />
                          <p className="tk-cinzel text-[10px] tracking-[0.2em] uppercase text-[var(--tk-zari)]">{s.isNonEmpty(s.familyCfg.side1_heading) ? s.familyCfg.side1_heading : t('family.side1')}</p>
                          <h3 className="tk-serif text-2xl text-[var(--tk-primary)] mt-1">{s.familyCfg.partner1_family_name}</h3>
                          <p className="text-xs text-[var(--tk-muted)]">{s.familyCfg.partner1_family_city}</p>
                          {s.isNonEmpty(s.p1Parents) && <p className="tk-serif text-lg font-semibold mt-2">{s.p1Parents}</p>}
                        </div>
                      )}
                      {s.hasP2 && (
                        <div className="bg-[var(--tk-surface)] border border-[var(--tk-border)] rounded-2xl p-6 text-center">
                          <KanjeevaramZariBorder className="mb-4" />
                          <p className="tk-cinzel text-[10px] tracking-[0.2em] uppercase text-[var(--tk-zari)]">{s.isNonEmpty(s.familyCfg.side2_heading) ? s.familyCfg.side2_heading : t('family.side2')}</p>
                          <h3 className="tk-serif text-2xl text-[var(--tk-primary)] mt-1">{s.familyCfg.partner2_family_name}</h3>
                          <p className="text-xs text-[var(--tk-muted)]">{s.familyCfg.partner2_family_city}</p>
                          {s.isNonEmpty(s.p2Parents) && <p className="tk-serif text-lg font-semibold mt-2">{s.p2Parents}</p>}
                        </div>
                      )}
                    </div>
                  )}
                  {s.familyMembers.length > 0 && (
                    <div
                      className={`grid gap-5 mb-6 ${
                        s.familyMembers.length === 1
                          ? 'grid-cols-1 max-w-sm mx-auto'
                          : s.familyMembers.length === 2
                          ? 'grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto'
                          : 'grid-cols-1 sm:grid-cols-3'
                      }`}
                    >
                      {s.familyMembers.map((m, i) => (
                        <div key={m.id || i} className="bg-[var(--tk-surface)] border border-[var(--tk-border)] rounded-xl p-5 text-center">
                          {s.isNonEmpty(m.photo) && <img src={m.photo} alt={m.name} className="w-20 h-20 rounded-full object-cover mx-auto mb-3 border-2 border-[var(--tk-zari)]" style={{ objectPosition: s.getImagePosition(`family.family_members.${i}.photo`, m.photo, '50% 20%') }} />}
                          <div className="tk-serif text-xl text-[var(--tk-primary)] font-semibold">{m.name}</div>
                          <div className="text-xs text-[var(--tk-muted)]">{m.relation}</div>
                        </div>
                      ))}
                    </div>
                  )}
                  {s.compliments.length > 0 && (
                    <div className="bg-[var(--tk-surface)] border border-[var(--tk-border)] rounded-xl p-4 text-center text-sm text-[var(--tk-muted)]">
                      <p className="tk-cinzel text-[10px] tracking-[0.2em] uppercase text-[var(--tk-zari)] mb-1">
                        {s.isNonEmpty(s.familyCfg.compliments_heading) ? s.familyCfg.compliments_heading : t('family.compliments')}
                      </p>
                      {s.compliments.join(' • ')}
                    </div>
                  )}
                </div>
              </motion.section>
            )}

            {/* Story */}
            {s.hasStory && (
              <motion.section id="section-story" className="py-16 px-4" {...SANCTUARY_REVEAL}>
                <div className="max-w-5xl mx-auto">
                  <div className="text-center mb-10">
                    <p className="tk-cinzel text-[11px] tracking-[0.22em] uppercase text-[var(--tk-zari)]">{t('story.eyebrow')}</p>
                    <h2 className="tk-serif text-4xl text-[var(--tk-primary)]">{s.isNonEmpty(s.storyCfg.story_title) ? s.storyCfg.story_title : t('story.title')}</h2>
                    {s.isNonEmpty(s.storyCfg.story_subtitle) && (
                      <p className="text-sm text-[var(--tk-muted)] mt-2">{s.storyCfg.story_subtitle}</p>
                    )}
                    <JasmineMangoToran className="mt-3" />
                  </div>
                  {s.storyParas.length > 0 && (
                    <div className="max-w-2xl mx-auto space-y-4 text-center text-sm sm:text-base text-[var(--tk-muted)] mb-10">
                      {s.storyParas.map((p, i) => <p key={i}>{p}</p>)}
                    </div>
                  )}
                  {s.milestones.length > 0 && (
                    <>
                      {s.isNonEmpty(s.storyCfg.milestones_heading) && (
                        <p className="tk-cinzel text-xs tracking-[0.22em] uppercase text-[var(--tk-zari)] text-center mb-5">{s.storyCfg.milestones_heading}</p>
                      )}
                      <div
                        className={`grid gap-6 ${
                          s.milestones.length === 1
                            ? 'grid-cols-1 max-w-md mx-auto'
                            : s.milestones.length === 2
                            ? 'grid-cols-1 md:grid-cols-2 max-w-3xl mx-auto'
                            : 'grid-cols-1 md:grid-cols-3'
                        }`}
                      >
                        {s.milestones.map((m, i) => (
                          <div key={m.id || i} className="bg-[var(--tk-surface)] border border-[var(--tk-border)] rounded-2xl overflow-hidden shadow-sm">
                            {s.isNonEmpty(m.photo) && <img src={m.photo} alt={m.label || 'Milestone'} className="w-full h-44 object-cover" style={{ objectPosition: s.getImagePosition(`story.milestones.${i}.photo`, m.photo, '50% 25%') }} />}
                            <div className="p-5">
                              <p className="tk-cinzel text-[10px] tracking-[0.18em] uppercase text-[var(--tk-zari)]">{m.date}</p>
                              <h3 className="tk-serif text-2xl text-[var(--tk-primary)] my-1">{m.label}</h3>
                              <p className="text-xs text-[var(--tk-muted)]">{m.description}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </motion.section>
            )}

            {/* Events — Muhurtham Sacred Timeline */}
            {s.hasEvents && (
              <section id="section-events" className="py-16 px-4 bg-[var(--tk-bg-alt)]">
                <div className="max-w-4xl mx-auto">
                  <div className="text-center mb-12">
                    <p className="tk-cinzel text-[11px] tracking-[0.22em] uppercase text-[var(--tk-zari)]">{t('events.eyebrow')}</p>
                    <h2 className="tk-serif text-4xl text-[var(--tk-primary)]">{s.isNonEmpty(s.custom.events_section?.events_title) ? s.custom.events_section.events_title : t('events.title')}</h2>
                    {s.isNonEmpty(s.custom.events_section?.events_subtitle) && (
                      <p className="text-sm text-[var(--tk-muted)] mt-2">{s.custom.events_section.events_subtitle}</p>
                    )}
                    <JasmineMangoToran className="mt-3" />
                  </div>

                  <div className="relative pl-6 sm:pl-10 border-l-2 border-[var(--tk-zari)] space-y-8">
                    {s.visibleEvents.map((ev, i) => {
                      const artKey = (ev.eventArtwork || 'custom').toLowerCase();
                      const posterSrc =
                        (s.isNonEmpty(ev.posterImageUrl) && s.safeHref(ev.posterImageUrl) !== '#'
                          ? s.safeHref(ev.posterImageUrl)
                          : undefined) ||
                        EVENT_DEFAULT_ARTWORK_PHOTOS[artKey] ||
                        s.heroPhotoSrc;
                      const displayAddr = ev.addressLocked
                        ? ev.venueAreaPublic || ev.venueCity || s.weddingCity
                        : ev.venueAddress || ev.venueAreaPublic || ev.venueCity || '';
                      const mapsHref = s.safeHref(ev.mapLink || ev.mapUrl);
                      const canShowMap = !ev.addressLocked && mapsHref !== '#';

                      return (
                        <motion.article key={ev.id || i} className="relative bg-[var(--tk-surface)] border border-[var(--tk-border)] rounded-2xl overflow-hidden shadow-md grid grid-cols-1 sm:grid-cols-12" {...SANCTUARY_REVEAL}>
                          <span className="absolute -left-[33px] sm:-left-[49px] top-7 w-4 h-4 rounded-full bg-[var(--tk-zari)] border-4 border-[var(--tk-bg-alt)]" aria-hidden="true" />
                          <div className="sm:col-span-4 min-h-[200px]">
                            <img
                              src={posterSrc}
                              alt={ev.name || ev.title}
                              className="w-full h-full object-cover"
                              style={{ objectPosition: s.getEventImagePosition(ev, i, posterSrc, '50% 25%') }}
                            />
                          </div>
                          <div className="sm:col-span-8 p-6 space-y-3">
                            <p className="tk-cinzel text-[10px] tracking-[0.2em] uppercase text-[var(--tk-zari)]">
                              MUHURTHAM 0{i + 1} {s.isNonEmpty(ev.subtitle) ? `• ${ev.subtitle}` : ''}
                            </p>
                            <h3 className="tk-serif text-2xl sm:text-3xl text-[var(--tk-primary)] font-semibold">{ev.name || ev.title}</h3>
                            {s.isNonEmpty(ev.description) && <p className="text-xs sm:text-sm text-[var(--tk-muted)]">{ev.description}</p>}
                            <div className="text-xs space-y-1 text-[var(--tk-muted)]">
                              <div><strong>{t('events.dateLabel')}:</strong> {s.formatFriendlyDate(ev.eventDate || ev.date, s.lang)} • {s.formatEventTimeRange(ev)}</div>
                              <div><strong>{t('events.venueLabel')}:</strong> {ev.venueName || ev.venue} {displayAddr ? `(${displayAddr})` : ''}</div>
                              {s.isNonEmpty(ev.dressCode) && <div className="text-[var(--tk-leaf)] font-semibold">🪔 {ev.dressCode}</div>}
                            </div>
                            <div className="flex flex-wrap gap-2 pt-2">
                              {canShowMap && <a href={mapsHref} target="_blank" rel="noopener noreferrer" className="tk-btn tk-btn-kumkum py-2 px-4 text-[10px]">{t('events.openMaps')}</a>}
                              <button type="button" onClick={() => s.downloadIcs(ev)} className="tk-btn tk-btn-outline py-2 px-4 text-[10px]">{t('events.addCalendar')}</button>
                            </div>
                          </div>
                        </motion.article>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* Gallery — Athangudi Tile Frames */}
            {s.hasGallery && (
              <motion.section id="section-gallery" className="py-16 px-4" {...SANCTUARY_REVEAL}>
                <div className="max-w-5xl mx-auto">
                  <div className="text-center mb-8">
                    <p className="tk-cinzel text-[11px] tracking-[0.22em] uppercase text-[var(--tk-zari)]">{t('gallery.eyebrow')}</p>
                    <h2 className="tk-serif text-4xl text-[var(--tk-primary)]">{s.isNonEmpty(s.galleryCfg.gallery_title) ? s.galleryCfg.gallery_title : t('gallery.title')}</h2>
                    {s.isNonEmpty(s.galleryCfg.gallery_subtitle) && (
                      <p className="text-sm text-[var(--tk-muted)] mt-2">{s.galleryCfg.gallery_subtitle}</p>
                    )}
                  </div>
                  {s.rawAlbums.length > 0 && (
                    <div className="flex flex-wrap justify-center gap-2 mb-8">
                      <button type="button" onClick={() => s.setActiveAlbum('All')} className={`px-4 py-1.5 rounded text-xs tk-cinzel ${s.activeAlbum === 'All' ? 'bg-[var(--tk-primary)] text-white' : 'border border-[var(--tk-border)]'}`}>{t('gallery.allAlbum')}</button>
                      {s.rawAlbums.map((a, idx) => (
                        <button key={a.id || idx} type="button" onClick={() => s.setActiveAlbum(a.album_name)} className={`px-4 py-1.5 rounded text-xs tk-cinzel ${s.activeAlbum === a.album_name ? 'bg-[var(--tk-primary)] text-white' : 'border border-[var(--tk-border)]'}`}>{a.album_name}</button>
                      ))}
                    </div>
                  )}
                  <div
                    className={`grid gap-5 ${
                      s.filteredPhotos.length === 1
                        ? 'grid-cols-1 max-w-md mx-auto'
                        : s.filteredPhotos.length === 2
                        ? 'grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto'
                        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                    }`}
                  >
                    {s.filteredPhotos.map((p, idx) => (
                      <figure key={p.id || idx} tabIndex={0} role="button" onClick={() => s.setLightboxIdx(idx)} className="cursor-pointer bg-[var(--tk-surface)] p-2.5 border-2 border-[var(--tk-zari)]/45 rounded-xl">
                        <img
                          src={p.image}
                          alt={p.caption || 'Photo'}
                          className="w-full aspect-square object-cover rounded-lg"
                          style={{ objectPosition: s.getGalleryImagePosition(p, idx) }}
                          loading="lazy"
                        />
                        {s.isNonEmpty(p.caption) && <figcaption className="text-xs text-center text-[var(--tk-muted)] pt-2">{p.caption}</figcaption>}
                      </figure>
                    ))}
                  </div>
                </div>
              </motion.section>
            )}

            {/* Video */}
            {s.hasVideo && (
              <motion.section id="section-video" className="py-14 px-4 bg-[var(--tk-bg-alt)]" {...SANCTUARY_REVEAL}>
                <div className="max-w-5xl mx-auto">
                  <h2 className="tk-serif text-4xl text-[var(--tk-primary)] text-center mb-2">{s.isNonEmpty(s.videoCfg.video_section_title) ? s.videoCfg.video_section_title : t('video.title')}</h2>
                  {s.isNonEmpty(s.videoCfg.video_subtitle) && (
                    <p className="text-sm text-[var(--tk-muted)] text-center mb-8">{s.videoCfg.video_subtitle}</p>
                  )}
                  <div
                    className={`${s.isNonEmpty(s.videoCfg.video_subtitle) ? '' : 'mt-6 '} ${
                      s.rawVideos.length === 1
                        ? 'max-w-xl mx-auto'
                        : 'grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto'
                    }`}
                  >
                    {s.rawVideos.map((vid, idx) => (
                      <div key={vid.id || idx} className="bg-[var(--tk-surface)] rounded-xl overflow-hidden border border-[var(--tk-border)]">
                        <button
                          type="button"
                          className="relative w-full aspect-video bg-black block"
                          onClick={() => {
                            const res = s.resolveVideoPlayback(vid, s.previewMode);
                            if (res.mode === 'external') window.open(res.url, '_blank', 'noopener,noreferrer');
                            else s.setActiveVideo(vid);
                          }}
                        >
                          <img
                            src={vid.thumbnail || s.heroPhotoSrc}
                            alt={vid.video_title}
                            className="w-full h-full object-cover opacity-85"
                            style={{ objectPosition: s.getVideoImagePosition(vid, idx, vid.thumbnail || s.heroPhotoSrc) }}
                          />
                          <span className="absolute inset-0 flex items-center justify-center">
                            <span className="w-12 h-12 rounded-full bg-[var(--tk-zari)] text-[#2A1A14] flex items-center justify-center font-bold">▶</span>
                          </span>
                        </button>
                        <div className="p-4 tk-serif text-xl text-[var(--tk-primary)]">{vid.video_title}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.section>
            )}

            {/* RSVP */}
            {s.hasRsvp && (
              <motion.section id="section-rsvp" className="py-16 px-4" {...SANCTUARY_REVEAL}>
                <div className="max-w-xl mx-auto bg-[var(--tk-surface)] border-2 border-[var(--tk-zari)] rounded-2xl p-6 sm:p-8 text-center shadow-lg">
                  <JasmineMangoToran className="mb-3" />
                  <h2 className="tk-serif text-3xl text-[var(--tk-primary)] mb-2">{s.isNonEmpty(s.rsvpCfg.rsvp_title) ? s.rsvpCfg.rsvp_title : t('rsvp.title')}</h2>
                  {s.isNonEmpty(s.rsvpCfg.rsvp_intro) && <p className="text-sm text-[var(--tk-muted)] mb-2">{s.rsvpCfg.rsvp_intro}</p>}
                  {s.isNonEmpty(s.rsvpDeadline) && (
                    <p className="text-xs font-semibold uppercase tracking-wider text-[var(--tk-primary)] mb-4">
                      {t('rsvp.deadlinePrefix')}: {s.formatFriendlyDate(s.rsvpDeadline, s.lang)}
                    </p>
                  )}
                  <ThemedRsvpForm
                    rsvpCfg={s.rsvpCfg}
                    rsvpHousehold={s.rsvpHousehold}
                    rsvpEvents={s.rsvpEvents}
                    rsvpGuestName={s.rsvpGuestName}
                    setRsvpGuestName={s.setRsvpGuestName}
                    rsvpPhone={s.rsvpPhone}
                    setRsvpPhone={s.setRsvpPhone}
                    rsvpEmail={s.rsvpEmail}
                    setRsvpEmail={s.setRsvpEmail}
                    rsvpAttending={s.rsvpAttending}
                    setRsvpAttending={s.setRsvpAttending}
                    rsvpAttendance={s.rsvpAttendance}
                    setRsvpAttendance={s.setRsvpAttendance}
                    rsvpGuests={s.rsvpGuests}
                    setRsvpGuests={s.setRsvpGuests}
                    rsvpMeal={s.rsvpMeal}
                    setRsvpMeal={s.setRsvpMeal}
                    rsvpAccom={s.rsvpAccom}
                    setRsvpAccom={s.setRsvpAccom}
                    rsvpQuestionAns={s.rsvpQuestionAns}
                    setRsvpQuestionAns={s.setRsvpQuestionAns}
                    rsvpMessage={s.rsvpMessage}
                    setRsvpMessage={s.setRsvpMessage}
                    rsvpSubmitted={s.rsvpSubmitted}
                    setRsvpSubmitted={s.setRsvpSubmitted}
                    rsvpBusy={s.rsvpBusy}
                    rsvpError={s.rsvpError}
                    handleRsvpSubmit={s.handleRsvpSubmit}
                    t={t}
                    theme={{
                      containerClass: 'space-y-3.5 text-left mt-4',
                      inputClass:
                        'w-full px-4 py-2.5 rounded border border-[var(--tk-border)] bg-[var(--tk-bg)] text-sm text-[var(--tk-ink)] focus:outline-none focus:border-[var(--tk-primary)] transition',
                      labelClass:
                        'block text-[11px] font-semibold uppercase tracking-wider text-[var(--tk-primary)] mb-1.5',
                      cardClass: 'rounded border border-[var(--tk-border)] bg-[var(--tk-bg-alt)]/70',
                      householdClass:
                        'p-3 bg-[var(--tk-bg-alt)] rounded border border-[var(--tk-border)] font-semibold flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm',
                      toggleActiveClass:
                        'rounded border-[var(--tk-primary)] bg-[var(--tk-primary)] text-white',
                      toggleInactiveClass:
                        'rounded border-[var(--tk-border)] bg-[var(--tk-bg)] text-[var(--tk-ink)]',
                      eventRowClass: 'p-2.5 border border-[var(--tk-border)] rounded bg-[var(--tk-bg)]/70 text-xs',
                      eventAccentClass: 'accent-[var(--tk-primary)]',
                      submitButtonClass: 'tk-btn tk-btn-kumkum w-full',
                      outlineButtonClass: 'tk-btn tk-btn-outline',
                      errorClass: 'text-xs text-red-700 font-semibold',
                      confirmedBoxClass:
                        'p-6 rounded-xl border border-[var(--tk-border)] bg-[var(--tk-bg-alt)] text-center space-y-3 mt-4',
                      confirmedTitleClass: 'tk-serif text-2xl text-[var(--tk-leaf)]',
                      confirmedBodyClass: 'text-sm text-[var(--tk-muted)]',
                      eventMode: 'radio',
                    }}
                  />
                </div>
              </motion.section>
            )}

            {/* Guest Info & Contacts */}
            {(s.hasGuestInfo || s.hasContact) && (
              <section id="section-guest_info" className="py-16 px-4 bg-[var(--tk-bg-alt)]">
                <div className={`grid gap-8 ${s.hasGuestInfo && s.hasContact ? 'max-w-5xl mx-auto grid-cols-1 lg:grid-cols-2' : 'max-w-2xl mx-auto grid-cols-1'}`}>
                  {s.hasGuestInfo && (
                    <div>
                      <h2 className="tk-serif text-3xl text-[var(--tk-primary)] mb-2">{s.isNonEmpty(s.giCfg.guest_info_title) ? s.giCfg.guest_info_title : t('guestInfo.title')}</h2>
                      {s.isNonEmpty(s.giCfg.guest_info_subtitle) && <p className="text-sm text-[var(--tk-muted)] mb-4">{s.giCfg.guest_info_subtitle}</p>}
                      <div className="space-y-3">
                        {s.infoBlocks.map((b, idx) => (
                          <div key={b.id || idx} className="bg-[var(--tk-surface)] border border-[var(--tk-border)] rounded-xl overflow-hidden">
                            <button type="button" onClick={() => s.setOpenAccIdx(s.openAccIdx === idx ? -1 : idx)} className="w-full px-5 py-3.5 text-left font-semibold flex justify-between">
                              <span>{b.title}</span>
                              <span>{s.openAccIdx === idx ? '−' : '+'}</span>
                            </button>
                            {s.openAccIdx === idx && <p className="px-5 pb-4 text-xs sm:text-sm text-[var(--tk-muted)]">{b.body}</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {s.hasContact && (
                    <div id="section-contact">
                      <h2 className="tk-serif text-3xl text-[var(--tk-primary)] mb-2">{s.isNonEmpty(s.contactCfg.contact_title) ? s.contactCfg.contact_title : t('contact.title')}</h2>
                      {s.isNonEmpty(s.contactCfg.contact_subtitle) && <p className="text-sm text-[var(--tk-muted)] mb-4">{s.contactCfg.contact_subtitle}</p>}
                      <div className="space-y-3">
                        {s.contacts.map((ct, i) => {
                          const tel = String(ct.phone || '').replace(/[^+\d]/g, '');
                          const wa = String(ct.whatsapp || '').replace(/\D/g, '');
                          return (
                            <div key={ct.id || i} className="bg-[var(--tk-surface)] border border-[var(--tk-border)] rounded-xl p-4 flex items-center justify-between gap-3">
                              <div>
                                <div className="tk-cinzel text-[10px] text-[var(--tk-zari)]">{ct.label}</div>
                                <div className="tk-serif text-xl font-semibold text-[var(--tk-primary)]">{ct.name}</div>
                                <div className="text-xs text-[var(--tk-muted)]">{ct.phone}</div>
                              </div>
                              <div className="flex gap-2">
                                {tel && <a href={`tel:${tel}`} className="tk-btn tk-btn-outline py-1.5 px-3 text-[10px]">{t('contact.callBtn')}</a>}
                                {wa && <a href={s.safeHref(`https://wa.me/${wa}`)} target="_blank" rel="noopener noreferrer" className="tk-btn tk-btn-kumkum py-1.5 px-3 text-[10px]">WA</a>}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Guestbook */}
            {s.hasGuestbook && (
              <section id="section-guestbook" className="py-16 px-4">
                <div className="max-w-5xl mx-auto">
                  <div className="text-center mb-8">
                    <h2 className="tk-serif text-4xl text-[var(--tk-primary)]">{s.isNonEmpty(s.gbCfg.guestbook_title) ? s.gbCfg.guestbook_title : t('guestbook.title')}</h2>
                    {s.isNonEmpty(s.gbCfg.guestbook_subtitle) && <p className="text-sm text-[var(--tk-muted)] mt-2">{s.gbCfg.guestbook_subtitle}</p>}
                  </div>
                  <div
                    className={`grid gap-6 ${
                      s.localWishes.length === 0 && s.allowWishes
                        ? 'grid-cols-1 max-w-xl mx-auto'
                        : !s.allowWishes
                        ? 'grid-cols-1 max-w-4xl mx-auto'
                        : 'grid-cols-1 lg:grid-cols-3'
                    }`}
                  >
                    {s.localWishes.length > 0 && (
                      <div className={`${s.allowWishes ? 'lg:col-span-2' : ''} grid gap-4 content-start ${s.localWishes.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
                        {s.localWishes.map((w: any, idx: number) => (
                          <article key={w.id || idx} className="bg-[var(--tk-surface)] border border-[var(--tk-border)] rounded-xl p-5">
                            <p className="text-sm mb-3">&ldquo;{w.message}&rdquo;</p>
                            <div className="flex items-center justify-between">
                              <strong className="tk-serif text-lg text-[var(--tk-primary)]">{w.name}</strong>
                              {w.pendingApproval && <span className="text-[10px] px-2 py-0.5 rounded bg-amber-100 text-amber-800">Pending</span>}
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                    {s.allowWishes && (
                      <div className="bg-[var(--tk-surface)] border border-[var(--tk-border)] rounded-xl p-6">
                        <h3 className="tk-serif text-2xl text-[var(--tk-primary)] mb-3">{t('guestbook.leaveTitle')}</h3>
                        <form onSubmit={s.handleWishSubmit} className="space-y-3">
                          <input value={s.wishName} onChange={(e) => s.setWishName(e.target.value)} placeholder={t('guestbook.yourName')} className="w-full p-2.5 text-sm rounded border border-[var(--tk-border)]" required />
                          <input value={s.wishRel} onChange={(e) => s.setWishRel(e.target.value)} placeholder={t('guestbook.relationOpt')} className="w-full p-2.5 text-sm rounded border border-[var(--tk-border)]" />
                          <textarea rows={3} value={s.wishMsg} onChange={(e) => s.setWishMsg(e.target.value)} placeholder={t('guestbook.yourWish')} className="w-full p-2.5 text-sm rounded border border-[var(--tk-border)]" required />
                          <button type="submit" className="tk-btn tk-btn-kumkum w-full">{t('guestbook.sendBtn')}</button>
                          {s.wishStatus && <p className="text-xs text-[var(--tk-primary)] font-semibold">{s.wishStatus}</p>}
                        </form>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}
          </main>

          <footer id="section-footer" className="bg-[#2A1A14] text-[#FBF6EC] py-12 px-4 text-center">
            <KanjeevaramZariBorder className="mb-6" />
            <h2 className="tk-serif text-3xl text-[#F4D88A] mb-1">{s.footerNames}</h2>
            {s.isNonEmpty(s.footerCfg.footer_message) && <p className="tk-serif italic opacity-80 mb-2">&ldquo;{s.footerCfg.footer_message}&rdquo;</p>}
            <FooterSocialLinks
              links={s.footerSocialLinks}
              className="flex items-center justify-center gap-3 my-4"
              itemClassName="w-9 h-9 rounded-full border border-[#F4D88A]/40 text-[#F4D88A] flex items-center justify-center hover:bg-white/10 transition"
            />
            {s.showBranding && <p className="text-[11px] opacity-60">{t('branding.footerLine')}</p>}
          </footer>

          {(s.safeAudioUrl || s.previewMode) && (
            <FloatingMusicButton
              playing={s.musicPlaying}
              label={s.musicPlaying ? 'Pause Nadaswaram' : s.musicTitle}
              musicTitle={s.musicTitle}
              onClick={() => s.toggleMusic()}
              buttonClassName="tk-btn tk-btn-zari py-2 px-4 text-[11px] shadow-xl"
            />
          )}
        </>
      )}

      <SharedLightboxModal
        photo={s.lightboxIdx !== null ? s.filteredPhotos[s.lightboxIdx] : null}
        onClose={() => s.setLightboxIdx(null)}
      />
      <SharedVideoModal
        video={s.activeVideo}
        previewMode={s.previewMode}
        fallbackThumb={s.heroPhotoSrc}
        onClose={() => s.setActiveVideo(null)}
      />
    </div>
  );
}
