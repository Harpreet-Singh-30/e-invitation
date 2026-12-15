import { motion } from 'framer-motion';
import type { TemplateData } from '../adapter';
import { useMasterWeddingState } from '../common/useMasterWeddingState';
import { SharedLightboxModal, SharedVideoModal } from '../common/MediaModals';
import FloatingMusicButton from '../common/FloatingMusicButton';
import FooterSocialLinks from '../common/FooterSocialLinks';
import { EVENT_DEFAULT_ARTWORK_PHOTOS } from '../royal-jaipur/RoyalOrnaments';
import { KaleereHangings, PhulkariChakri, PhulkariStitchBand } from './PhulkariArt';
import './template.css';

const BHANGRA_PRESETS = [
  'maroon-gold',
  'emerald-champagne',
  'royal-blue-silver',
  'blush-rosegold',
  'rani-marigold',
  'phulkari-emerald',
  'mustard-indigo',
  'ruby-tangerine',
] as const;

const MELA_BOUNCE = {
  initial: { opacity: 0, scale: 0.96, y: 20 },
  whileInView: { opacity: 1, scale: 1, y: 0 },
  viewport: { once: true, amount: 'some' as const },
  transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] as const },
};

const HERO_DEFAULT = '/images/royal-jaipur/sangeet-palace.jpg';

/**
 * Bhangra Mela (Patiala Di Baraat) — Kinetic Punjabi wedding celebration
 * with Phulkari geometric diamond stitchwork, kaleere droplets, ceremony pass stubs,
 * scrapbook milestones, and full Master Wedding section parity.
 */
export default function BhangraMelaTemplate({ data }: { data: TemplateData }) {
  const s = useMasterWeddingState(data, {
    defaultHeroPhoto: HERO_DEFAULT,
    defaultPreset: 'maroon-gold',
    allowedPresets: BHANGRA_PRESETS,
    revealDelayMs: 650,
  });

  const { t, heroCfg, coupleLine, p1, p2 } = s;

  return (
    <div
      className="ih-bhangra-mela"
      data-theme={s.themePreset}
      lang={s.lang}
      data-entered={s.curtainOpen ? 'true' : undefined}
    >
      {s.previewMode && data.previewWatermark !== '' && (
        <div className="bm-watermark" aria-live="polite">
          {data.previewWatermark || t('preview.watermark')}
        </div>
      )}

      {/* Embroidered Phulkari Kaleere Gate */}
      {!s.curtainOpen && (
        <section
          className={`bm-gate ${s.isOpeningDoor ? 'is-opening' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label="Punjabi Wedding Cover"
        >
          <div className="bm-gate-wing is-left" aria-hidden="true" />
          <div className="bm-gate-wing is-right" aria-hidden="true" />

          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6 }}
            className="relative z-10 max-w-md w-[90%] text-center bg-[#FFFBF2] text-[#2B1820] rounded-3xl p-8 sm:p-10 shadow-2xl border-4 border-[#F5B700]"
          >
            <div className="flex justify-center -mt-10 mb-2">
              <div className="bg-[#FFFBF2] p-2 rounded-full border-2 border-[#F5B700] shadow-md">
                <PhulkariChakri className="w-16 h-16" />
              </div>
            </div>
            <PhulkariStitchBand />
            {s.isNonEmpty(heroCfg.blessing_line) && (
              <p className="text-sm font-semibold text-[#9E1B52] mt-2">{heroCfg.blessing_line}</p>
            )}
            <h1 className="bm-display text-4xl sm:text-5xl text-[#9E1B52] my-3">
              {p1} {p2 ? <span className="text-[#E08D00]">&amp;</span> : null} {p2}
            </h1>
            {s.isNonEmpty(heroCfg.tagline || data.couple?.tagline) && (
              <p className="bm-serif italic text-base text-[#6C505A] mb-4">
                &ldquo;{heroCfg.tagline || data.couple?.tagline}&rdquo;
              </p>
            )}
            {(s.isNonEmpty(s.weddingDate) || s.isNonEmpty(s.weddingCity)) && (
              <p className="text-xs font-bold uppercase tracking-widest text-[#1B7A43] mb-6">
                {[s.formatFriendlyDate(s.weddingDate, s.lang), s.weddingCity].filter(s.isNonEmpty).join(' • ')}
              </p>
            )}
            <button type="button" onClick={s.handleOpenInvitation} className="bm-btn bm-btn-primary w-full justify-center">
              <span>{t('curtain.openCta')}</span>
              <span>🥁</span>
            </button>
            <PhulkariStitchBand className="mt-4" />
          </motion.div>
        </section>
      )}

      {s.curtainOpen && (
        <>
          {/* Festive Stitched Ribbon Nav */}
          <header className="sticky top-0 z-40 bg-[#FFFBF2]/95 backdrop-blur-md border-b-2 border-[var(--bm-accent)]/40 shadow-sm">
            <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
              <a href="#section-hero" className="bm-display text-xl sm:text-2xl text-[var(--bm-primary)]">
                {coupleLine}
              </a>
              <nav className="hidden lg:flex items-center gap-2" aria-label="Main navigation">
                {s.navItems.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider text-[var(--bm-ink)] hover:bg-[var(--bm-bg-alt)] hover:text-[var(--bm-primary)] transition-colors"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
              <div className="flex items-center gap-2">
                {s.hasRsvp && (
                  <a href="#section-rsvp" className="bm-btn bm-btn-gold py-1.5 px-4 text-xs">
                    {t('hero.rsvpCta')}
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => s.setMobileNavOpen((v) => !v)}
                  className="lg:hidden px-3 py-1.5 rounded-full border-2 border-[var(--bm-primary)] text-[var(--bm-primary)] text-xs font-bold"
                  aria-label="Menu"
                >
                  ☰
                </button>
              </div>
            </div>
            {s.mobileNavOpen && (
              <div className="lg:hidden px-4 pb-4 flex flex-wrap gap-2">
                {s.navItems.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={() => s.setMobileNavOpen(false)}
                    className="px-3 py-1.5 rounded-full bg-[var(--bm-bg-alt)] text-xs font-bold text-[var(--bm-primary)]"
                  >
                    {item.label}
                  </a>
                ))}
              </div>
            )}
          </header>

          <main>
            {/* Hero with Hanging Kaleere & Stitched Octagon Frame */}
            <section id="section-hero" className="py-12 sm:py-20 px-4 relative overflow-hidden">
              <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                <div className="lg:col-span-6 text-center lg:text-left space-y-4">
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--bm-bg-alt)] border border-[var(--bm-accent)] text-xs font-bold uppercase tracking-widest text-[var(--bm-primary)]">
                    <span>✨</span>
                    <span>{heroCfg.intro_line || 'SHAGAN & CELEBRATIONS'}</span>
                  </div>
                  {s.isNonEmpty(heroCfg.blessing_line) && (
                    <p className="text-base font-bold text-[var(--bm-emerald)]">{heroCfg.blessing_line}</p>
                  )}
                  <h1 className="bm-display text-5xl sm:text-6xl lg:text-7xl leading-tight text-[var(--bm-primary)]">
                    {p1} {p2 ? <span className="text-[var(--bm-accent)]">&amp;</span> : null} {p2}
                  </h1>
                  {(s.isNonEmpty(heroCfg.partner1_full_name) || s.isNonEmpty(heroCfg.partner2_full_name)) && (
                    <p className="text-sm font-medium text-[var(--bm-muted)]">
                      {[heroCfg.partner1_full_name, heroCfg.partner2_full_name].filter(s.isNonEmpty).join(' • ')}
                    </p>
                  )}
                  {s.isNonEmpty(heroCfg.tagline || data.couple?.tagline) && (
                    <p className="bm-serif italic text-xl sm:text-2xl text-[var(--bm-ink)]">
                      &ldquo;{heroCfg.tagline || data.couple?.tagline}&rdquo;
                    </p>
                  )}
                  {s.isNonEmpty(heroCfg.invite_line) && (
                    <p className="text-sm text-[var(--bm-muted)] max-w-xl mx-auto lg:mx-0">{heroCfg.invite_line}</p>
                  )}
                  <div className="flex flex-wrap justify-center lg:justify-start gap-2 pt-2">
                    {s.isNonEmpty(s.weddingDate) && (
                      <span className="px-4 py-1.5 rounded-full bg-white border-2 border-[var(--bm-accent)] text-xs font-bold">
                        📅 {s.formatFriendlyDate(s.weddingDate, s.lang)}
                      </span>
                    )}
                    {s.isNonEmpty(s.weddingCity) && (
                      <span className="px-4 py-1.5 rounded-full bg-white border-2 border-[var(--bm-emerald)] text-xs font-bold text-[var(--bm-emerald)]">
                        📍 {s.weddingCity}
                      </span>
                    )}
                    {s.isNonEmpty(heroCfg.hashtag) && (
                      <span className="px-4 py-1.5 rounded-full bg-[var(--bm-primary)] text-white text-xs font-bold">
                        {heroCfg.hashtag}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap justify-center lg:justify-start gap-3 pt-4">
                    {s.hasEvents && (
                      <a href="#section-events" className="bm-btn bm-btn-primary">
                        {t('hero.exploreCta')} 🎉
                      </a>
                    )}
                    {s.hasRsvp && (
                      <a href="#section-rsvp" className="bm-btn bm-btn-gold">
                        {t('hero.rsvpCta')}
                      </a>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-6 flex items-center justify-center relative">
                  <PhulkariChakri className="w-[340px] h-[340px] sm:w-[410px] sm:h-[410px] opacity-25 absolute pointer-events-none" />
                  <div className="relative z-10 flex items-start justify-center">
                    <div className="hidden sm:block pt-12 -mr-3 z-20">
                      <KaleereHangings side="left" />
                    </div>
                    <div className="w-72 sm:w-80 aspect-[3/4] rounded-[36px] p-2.5 bg-gradient-to-br from-[#F5B700] via-[#9E1B52] to-[#1B7A43] shadow-2xl">
                      <div className="w-full h-full rounded-[28px] overflow-hidden bg-white border-4 border-[#FFFBF2]">
                        <img
                          src={s.heroPhotoSrc}
                          alt={coupleLine}
                          className="w-full h-full object-cover"
                          style={{ objectPosition: s.heroPhotoPosition }}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = '/images/royal-jaipur/hero-couple.jpg';
                          }}
                        />
                      </div>
                    </div>
                    <div className="hidden sm:block pt-12 -ml-3 z-20">
                      <KaleereHangings side="right" />
                    </div>
                  </div>
                </div>
              </div>
              <PhulkariStitchBand className="mt-12" />
            </section>

            {/* Countdown Medallions */}
            {s.hasCountdown && (
              <motion.section id="section-countdown" className="py-12 px-4 bg-[var(--bm-bg-alt)]" {...MELA_BOUNCE}>
                <div className="max-w-3xl mx-auto text-center">
                  {s.isNonEmpty(s.countdownCfg.countdown_label) && (
                    <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--bm-primary)] mb-5">
                      {s.countdownCfg.countdown_label}
                    </p>
                  )}
                  {s.countdownParts.isPast ? (
                    <div className="p-6 rounded-2xl bg-white border-2 border-[var(--bm-accent)] bm-serif italic text-xl">
                      {s.countdownCfg.after_event_message || t('countdown.afterFallback')}
                    </div>
                  ) : (
                    <div className="grid grid-cols-4 gap-3 sm:gap-5">
                      {[
                        [s.countdownParts.days, t('countdown.days')],
                        [s.countdownParts.hours, t('countdown.hours')],
                        [s.countdownParts.mins, t('countdown.mins')],
                        [s.countdownParts.secs, t('countdown.secs')],
                      ].map(([num, unit], idx) => (
                        <div
                          key={String(unit)}
                          className="bg-white rounded-2xl py-4 px-2 border-2 shadow-md"
                          style={{ borderColor: idx % 2 === 0 ? 'var(--bm-primary)' : 'var(--bm-accent)' }}
                        >
                          <div className="bm-display text-3xl sm:text-4xl text-[var(--bm-primary)]">{String(num).padStart(2, '0')}</div>
                          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--bm-muted)]">{unit}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.section>
            )}

            {/* Welcome Card */}
            {s.hasWelcome && (
              <motion.section id="section-welcome" className="py-16 px-4" {...MELA_BOUNCE}>
                <div className="max-w-3xl mx-auto bg-white rounded-3xl p-8 sm:p-12 border-2 border-[var(--bm-border)] shadow-lg text-center relative">
                  <PhulkariStitchBand className="mb-4" />
                  <p className="text-xs font-bold uppercase tracking-[0.24em] text-[var(--bm-emerald)]">{t('welcome.eyebrow')}</p>
                  {s.isNonEmpty(s.welcomeCfg.welcome_title) && (
                    <h2 className="bm-display text-3xl sm:text-4xl text-[var(--bm-primary)] my-3">{s.welcomeCfg.welcome_title}</h2>
                  )}
                  {s.isNonEmpty(s.welcomeMsgFallback) && (
                    <p className="text-sm sm:text-base text-[var(--bm-muted)] whitespace-pre-line leading-relaxed">{s.welcomeMsgFallback}</p>
                  )}
                  {s.isNonEmpty(s.welcomeCfg.closing_note) && (
                    <p className="bm-serif italic text-xl text-[var(--bm-primary)] mt-6">{s.welcomeCfg.closing_note}</p>
                  )}
                </div>
              </motion.section>
            )}

            {/* Families — Pind & Parivaar */}
            {s.hasFamily && (
              <motion.section id="section-family" className="py-16 px-4 bg-[var(--bm-bg-alt)]" {...MELA_BOUNCE}>
                <div className="max-w-6xl mx-auto">
                  <div className="text-center mb-10">
                    <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--bm-emerald)]">{t('family.eyebrow')}</p>
                    <h2 className="bm-display text-4xl text-[var(--bm-primary)] mt-1">
                      {s.isNonEmpty(s.familyCfg.family_section_title) ? s.familyCfg.family_section_title : t('family.title')}
                    </h2>
                    {s.isNonEmpty(s.familyCfg.family_section_subtitle || s.familyCfg.hosted_by) && (
                      <p className="text-sm text-[var(--bm-muted)] mt-2">
                        {s.familyCfg.family_section_subtitle || s.familyCfg.hosted_by}
                      </p>
                    )}
                    {s.isNonEmpty(s.familyCfg.request_line) && (
                      <p className="text-xs sm:text-sm text-[var(--bm-muted)] italic max-w-2xl mx-auto mt-1">
                        {s.familyCfg.request_line}
                      </p>
                    )}
                  </div>
                  {(s.hasP1 || s.hasP2) && (
                    <div
                      className={`grid gap-6 mb-8 ${
                        s.hasP1 && s.hasP2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 max-w-xl mx-auto'
                      }`}
                    >
                      {s.hasP1 && (
                        <div className="bg-white rounded-3xl p-7 border-t-4 border-[var(--bm-primary)] shadow-md text-center">
                          <p className="text-xs font-bold uppercase tracking-widest text-[var(--bm-accent)]">
                            {s.isNonEmpty(s.familyCfg.side1_heading) ? s.familyCfg.side1_heading : t('family.side1')}
                          </p>
                          <h3 className="bm-display text-2xl text-[var(--bm-primary)] mt-1">{s.familyCfg.partner1_family_name}</h3>
                          <p className="text-xs text-[var(--bm-muted)]">{s.familyCfg.partner1_family_city}</p>
                          {s.isNonEmpty(s.p1Parents) && <p className="bm-serif text-lg font-semibold mt-2">{s.p1Parents}</p>}
                        </div>
                      )}
                      {s.hasP2 && (
                        <div className="bg-white rounded-3xl p-7 border-t-4 border-[var(--bm-emerald)] shadow-md text-center">
                          <p className="text-xs font-bold uppercase tracking-widest text-[var(--bm-accent)]">
                            {s.isNonEmpty(s.familyCfg.side2_heading) ? s.familyCfg.side2_heading : t('family.side2')}
                          </p>
                          <h3 className="bm-display text-2xl text-[var(--bm-emerald)] mt-1">{s.familyCfg.partner2_family_name}</h3>
                          <p className="text-xs text-[var(--bm-muted)]">{s.familyCfg.partner2_family_city}</p>
                          {s.isNonEmpty(s.p2Parents) && <p className="bm-serif text-lg font-semibold mt-2">{s.p2Parents}</p>}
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
                      {s.familyMembers.map((m, idx) => (
                        <div key={m.id || idx} className="bg-white rounded-2xl p-5 border-2 border-[var(--bm-accent)]/40 text-center shadow-sm">
                          {s.isNonEmpty(m.photo) && (
                            <img src={m.photo} alt={m.name} className="w-20 h-20 rounded-full object-cover mx-auto mb-3 border-4 border-[var(--bm-accent)]" style={{ objectPosition: s.getImagePosition(`family.family_members.${idx}.photo`, m.photo, '50% 20%') }} />
                          )}
                          <h4 className="bm-serif text-xl font-bold text-[var(--bm-primary)]">{m.name}</h4>
                          <p className="text-xs text-[var(--bm-muted)]">{m.relation}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {s.compliments.length > 0 && (
                    <div className="bg-white rounded-2xl p-4 border border-[var(--bm-border)] text-center text-sm text-[var(--bm-muted)]">
                      <strong className="text-[var(--bm-primary)] uppercase text-xs tracking-wider block mb-1">
                        {s.isNonEmpty(s.familyCfg.compliments_heading) ? s.familyCfg.compliments_heading : t('family.compliments')}
                      </strong>
                      {s.compliments.join(' • ')}
                    </div>
                  )}
                </div>
              </motion.section>
            )}

            {/* Story — Scrapbook Milestones */}
            {s.hasStory && (
              <motion.section id="section-story" className="py-16 px-4" {...MELA_BOUNCE}>
                <div className="max-w-5xl mx-auto">
                  <div className="text-center mb-10">
                    <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--bm-emerald)]">{t('story.eyebrow')}</p>
                    <h2 className="bm-display text-4xl text-[var(--bm-primary)]">
                      {s.isNonEmpty(s.storyCfg.story_title) ? s.storyCfg.story_title : t('story.title')}
                    </h2>
                    {s.isNonEmpty(s.storyCfg.story_subtitle) && (
                      <p className="text-sm text-[var(--bm-muted)] mt-2">{s.storyCfg.story_subtitle}</p>
                    )}
                    <PhulkariStitchBand />
                  </div>
                  {s.storyParas.length > 0 && (
                    <div className="max-w-2xl mx-auto text-center space-y-4 text-sm sm:text-base text-[var(--bm-muted)] mb-10">
                      {s.storyParas.map((p, i) => <p key={i}>{p}</p>)}
                    </div>
                  )}
                  {s.milestones.length > 0 && (
                    <>
                      {s.isNonEmpty(s.storyCfg.milestones_heading) && (
                        <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--bm-emerald)] text-center mb-5">
                          {s.storyCfg.milestones_heading}
                        </p>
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
                      {s.milestones.map((m, idx) => (
                        <div
                          key={m.id || idx}
                          className={`bg-white p-4 pb-6 rounded-2xl border-2 border-[var(--bm-accent)]/40 shadow-md transition-transform duration-300 hover:rotate-0 ${
                            idx % 2 === 0 ? 'md:-rotate-1' : 'md:rotate-1'
                          }`}
                        >
                          {s.isNonEmpty(m.photo) && (
                            <img src={m.photo} alt={m.label || 'Milestone'} className="w-full h-48 object-cover rounded-xl mb-3" style={{ objectPosition: s.getImagePosition(`story.milestones.${idx}.photo`, m.photo, '50% 25%') }} />
                          )}
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--bm-accent)]">{m.date}</p>
                          <h3 className="bm-serif text-xl font-bold text-[var(--bm-primary)]">{m.label}</h3>
                          <p className="text-xs text-[var(--bm-muted)] mt-1">{m.description}</p>
                        </div>
                      ))}
                      </div>
                    </>
                  )}
                </div>
              </motion.section>
            )}

            {/* Events — Festive Ticket Pass Stubs */}
            {s.hasEvents && (
              <section id="section-events" className="py-16 px-4 bg-[var(--bm-bg-alt)]">
                <div className="max-w-5xl mx-auto">
                  <div className="text-center mb-12">
                    <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--bm-emerald)]">{t('events.eyebrow')}</p>
                    <h2 className="bm-display text-4xl sm:text-5xl text-[var(--bm-primary)]">
                      {s.isNonEmpty(s.custom.events_section?.events_title) ? s.custom.events_section.events_title : t('events.title')}
                    </h2>
                    {s.isNonEmpty(s.custom.events_section?.events_subtitle) && (
                      <p className="text-sm text-[var(--bm-muted)] mt-2">{s.custom.events_section.events_subtitle}</p>
                    )}
                    <PhulkariStitchBand />
                  </div>

                  <div className="space-y-8">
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
                        <motion.article key={ev.id || i} className="bm-ticket overflow-hidden grid grid-cols-1 md:grid-cols-12" {...MELA_BOUNCE}>
                          <div className="md:col-span-5 relative min-h-[260px]">
                            <img
                              src={posterSrc}
                              alt={ev.name || ev.title}
                              className="w-full h-full object-cover"
                              style={{ objectPosition: s.getEventImagePosition(ev, i, posterSrc, '50% 25%') }}
                            />
                            <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[var(--bm-primary)] text-white text-[10px] font-bold uppercase tracking-widest">
                              PASS #0{i + 1}
                            </span>
                          </div>
                          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-4 border-t-2 md:border-t-0 md:border-l-2 border-dashed border-[var(--bm-accent)]">
                            <div>
                              <p className="text-xs font-bold uppercase tracking-widest text-[var(--bm-emerald)]">{ev.subtitle}</p>
                              <h3 className="bm-display text-3xl text-[var(--bm-primary)] mt-1">{ev.name || ev.title}</h3>
                              {s.isNonEmpty(ev.description) && <p className="text-sm text-[var(--bm-muted)] mt-2">{ev.description}</p>}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4 text-xs">
                                <div><strong>{t('events.dateLabel')}:</strong> {s.formatFriendlyDate(ev.eventDate || ev.date, s.lang)}</div>
                                <div><strong>{t('events.timeLabel')}:</strong> {s.formatEventTimeRange(ev)}</div>
                                <div className="sm:col-span-2">
                                  <strong>{t('events.venueLabel')}:</strong> {ev.venueName || ev.venue} {displayAddr ? `— ${displayAddr}` : ''}
                                </div>
                                {s.isNonEmpty(ev.dressCode) && (
                                  <div className="sm:col-span-2 inline-block px-3 py-1 rounded-full bg-[var(--bm-bg-alt)] text-[var(--bm-primary)] font-semibold">
                                    👗 {ev.dressCode}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-3">
                              {canShowMap && (
                                <a href={mapsHref} target="_blank" rel="noopener noreferrer" className="bm-btn bm-btn-primary text-xs">
                                  {t('events.openMaps')}
                                </a>
                              )}
                              <button type="button" onClick={() => s.downloadIcs(ev)} className="bm-btn bm-btn-outline text-xs">
                                {t('events.addCalendar')}
                              </button>
                            </div>
                          </div>
                        </motion.article>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* Gallery */}
            {s.hasGallery && (
              <motion.section id="section-gallery" className="py-16 px-4" {...MELA_BOUNCE}>
                <div className="max-w-6xl mx-auto">
                  <div className="text-center mb-8">
                    <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--bm-emerald)]">{t('gallery.eyebrow')}</p>
                    <h2 className="bm-display text-4xl text-[var(--bm-primary)]">
                      {s.isNonEmpty(s.galleryCfg.gallery_title) ? s.galleryCfg.gallery_title : t('gallery.title')}
                    </h2>
                    {s.isNonEmpty(s.galleryCfg.gallery_subtitle) && (
                      <p className="text-sm text-[var(--bm-muted)] mt-2">{s.galleryCfg.gallery_subtitle}</p>
                    )}
                  </div>
                  {s.rawAlbums.length > 0 && (
                    <div className="flex flex-wrap justify-center gap-2 mb-8">
                      <button
                        type="button"
                        onClick={() => s.setActiveAlbum('All')}
                        className={`px-4 py-1.5 rounded-full text-xs font-bold ${s.activeAlbum === 'All' ? 'bg-[var(--bm-primary)] text-white' : 'bg-[var(--bm-bg-alt)]'}`}
                      >
                        {t('gallery.allAlbum')}
                      </button>
                      {s.rawAlbums.map((a, idx) => (
                        <button
                          key={a.id || idx}
                          type="button"
                          onClick={() => s.setActiveAlbum(a.album_name)}
                          className={`px-4 py-1.5 rounded-full text-xs font-bold ${s.activeAlbum === a.album_name ? 'bg-[var(--bm-primary)] text-white' : 'bg-[var(--bm-bg-alt)]'}`}
                        >
                          {a.album_name}
                        </button>
                      ))}
                    </div>
                  )}
                  <div
                    className={`grid gap-6 ${
                      s.filteredPhotos.length === 1
                        ? 'grid-cols-1 max-w-md mx-auto'
                        : s.filteredPhotos.length === 2
                        ? 'grid-cols-1 sm:grid-cols-2 max-w-4xl mx-auto'
                        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                    }`}
                  >
                    {s.filteredPhotos.map((p, idx) => (
                      <figure
                        key={p.id || idx}
                        tabIndex={0}
                        role="button"
                        onClick={() => s.setLightboxIdx(idx)}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); s.setLightboxIdx(idx); } }}
                        className="cursor-pointer bg-white p-3 rounded-2xl border-2 border-[var(--bm-accent)]/40 shadow-md hover:-translate-y-1 transition-transform"
                      >
                        <img
                          src={p.image}
                          alt={p.caption || 'Memory'}
                          className="w-full h-60 object-cover rounded-xl"
                          style={{ objectPosition: s.getGalleryImagePosition(p, idx) }}
                          loading="lazy"
                        />
                        {s.isNonEmpty(p.caption) && <figcaption className="text-xs text-center text-[var(--bm-muted)] pt-2">{p.caption}</figcaption>}
                      </figure>
                    ))}
                  </div>
                </div>
              </motion.section>
            )}

            {/* Video */}
            {s.hasVideo && (
              <motion.section id="section-video" className="py-14 px-4 bg-[var(--bm-bg-alt)]" {...MELA_BOUNCE}>
                <div className="max-w-5xl mx-auto text-center">
                  <h2 className="bm-display text-4xl text-[var(--bm-primary)] mb-2">
                    {s.isNonEmpty(s.videoCfg.video_section_title) ? s.videoCfg.video_section_title : t('video.title')}
                  </h2>
                  {s.isNonEmpty(s.videoCfg.video_subtitle) && (
                    <p className="text-sm text-[var(--bm-muted)] mb-6">{s.videoCfg.video_subtitle}</p>
                  )}
                  <div
                    className={`${s.isNonEmpty(s.videoCfg.video_subtitle) ? '' : 'mt-6'} ${
                      s.rawVideos.length === 1
                        ? 'max-w-xl mx-auto'
                        : 'grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto'
                    }`}
                  >
                    {s.rawVideos.map((vid, idx) => (
                      <div key={vid.id || idx} className="bg-white rounded-2xl overflow-hidden border-2 border-[var(--bm-accent)]/40 shadow-md text-left">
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
                            <span className="w-14 h-14 rounded-full bg-[var(--bm-primary)] text-white flex items-center justify-center text-xl shadow-xl">▶</span>
                          </span>
                        </button>
                        <div className="p-4 font-bold text-[var(--bm-primary)]">{vid.video_title}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.section>
            )}

            {/* RSVP */}
            {s.hasRsvp && (
              <motion.section id="section-rsvp" className="py-16 px-4" {...MELA_BOUNCE}>
                <div className="max-w-xl mx-auto bg-white rounded-3xl p-8 border-2 border-[var(--bm-primary)] shadow-xl text-center">
                  <PhulkariStitchBand className="mb-3" />
                  <h2 className="bm-display text-3xl text-[var(--bm-primary)] mb-2">
                    {s.isNonEmpty(s.rsvpCfg.rsvp_title) ? s.rsvpCfg.rsvp_title : t('rsvp.title')}
                  </h2>
                  {s.isNonEmpty(s.rsvpCfg.rsvp_intro) && <p className="text-sm text-[var(--bm-muted)] mb-5">{s.rsvpCfg.rsvp_intro}</p>}
                  {s.rsvpSubmitted ? (
                    <div className="space-y-3">
                      <p className="font-bold text-lg text-[var(--bm-emerald)]">{t('rsvp.confirmedTitle')}</p>
                      <button type="button" onClick={() => s.setRsvpSubmitted(false)} className="bm-btn bm-btn-outline">{t('rsvp.modifyBtn')}</button>
                    </div>
                  ) : (
                    <form onSubmit={s.handleRsvpSubmit} className="space-y-3 text-left">
                      {s.rsvpHousehold ? (
                        <div className="p-3 rounded-xl bg-[var(--bm-bg-alt)] font-bold">{s.rsvpHousehold.householdName}</div>
                      ) : (
                        <div className="space-y-2.5">
                          <input
                            type="text"
                            required
                            value={s.rsvpGuestName}
                            onChange={(e) => s.setRsvpGuestName(e.target.value)}
                            placeholder={t('rsvp.namePlaceholder')}
                            className="w-full px-4 py-2.5 rounded-xl border-2 border-[var(--bm-border)] text-sm"
                          />
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <input
                              type="tel"
                              value={s.rsvpPhone}
                              onChange={(e) => s.setRsvpPhone(e.target.value)}
                              placeholder={t('rsvp.phonePlaceholder')}
                              className="w-full px-4 py-2.5 rounded-xl border-2 border-[var(--bm-border)] text-sm"
                            />
                            <input
                              type="email"
                              value={s.rsvpEmail}
                              onChange={(e) => s.setRsvpEmail(e.target.value)}
                              placeholder={t('rsvp.emailPlaceholder')}
                              className="w-full px-4 py-2.5 rounded-xl border-2 border-[var(--bm-border)] text-sm"
                            />
                          </div>
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                        <button
                          type="button"
                          onClick={() => s.setRsvpAttending(true)}
                          className={`py-2 px-3 rounded-xl border-2 transition cursor-pointer ${
                            s.rsvpAttending
                              ? 'border-[var(--bm-primary)] bg-[var(--bm-primary)] text-white'
                              : 'border-[var(--bm-border)] bg-white text-[var(--bm-ink)]'
                          }`}
                        >
                          ✓ {t('rsvp.attendingLabel')}
                        </button>
                        <button
                          type="button"
                          onClick={() => s.setRsvpAttending(false)}
                          className={`py-2 px-3 rounded-xl border-2 transition cursor-pointer ${
                            !s.rsvpAttending
                              ? 'border-[var(--bm-primary)] bg-[var(--bm-primary)] text-white'
                              : 'border-[var(--bm-border)] bg-white text-[var(--bm-ink)]'
                          }`}
                        >
                          ✕ {t('rsvp.regretsLabel')}
                        </button>
                      </div>
                      {s.rsvpAttending &&
                        s.rsvpEvents.map((ev) => (
                          <div key={ev.id || ev.key} className="flex items-center justify-between p-2.5 rounded-xl border border-[var(--bm-border)] text-xs">
                            <span className="font-bold">{ev.name || ev.title}</span>
                            <div className="flex gap-3">
                              <label><input type="radio" checked={ev.id ? s.rsvpAttendance[ev.id] !== false : true} onChange={() => ev.id && s.setRsvpAttendance((p) => ({ ...p, [ev.id!]: true }))} /> {t('rsvp.attending')}</label>
                              <label><input type="radio" checked={ev.id ? s.rsvpAttendance[ev.id] === false : false} onChange={() => ev.id && s.setRsvpAttendance((p) => ({ ...p, [ev.id!]: false }))} /> {t('rsvp.unable')}</label>
                            </div>
                          </div>
                        ))}
                      {s.rsvpCfg.ask_message_to_couple !== false && (
                        <textarea
                          rows={2}
                          value={s.rsvpMessage}
                          onChange={(e) => s.setRsvpMessage(e.target.value)}
                          placeholder={t('rsvp.msgLabel')}
                          className="w-full p-2.5 rounded-xl border border-[var(--bm-border)] text-sm"
                        />
                      )}
                      {s.rsvpError && <p className="text-xs font-bold text-red-700">{s.rsvpError}</p>}
                      <button type="submit" disabled={s.rsvpBusy} className="bm-btn bm-btn-primary w-full">{t('rsvp.submitBtn')}</button>
                    </form>
                  )}
                </div>
              </motion.section>
            )}

            {/* Guest Info & Contacts */}
            {(s.hasGuestInfo || s.hasContact) && (
              <section id="section-guest_info" className="py-16 px-4 bg-[var(--bm-bg-alt)]">
                <div
                  className={`grid gap-8 ${
                    s.hasGuestInfo && s.hasContact
                      ? 'max-w-5xl mx-auto grid-cols-1 lg:grid-cols-2'
                      : 'max-w-2xl mx-auto grid-cols-1'
                  }`}
                >
                  {s.hasGuestInfo && (
                    <div>
                      <h2 className="bm-display text-3xl text-[var(--bm-primary)] mb-2">
                        {s.isNonEmpty(s.giCfg.guest_info_title) ? s.giCfg.guest_info_title : t('guestInfo.title')}
                      </h2>
                      {s.isNonEmpty(s.giCfg.guest_info_subtitle) && (
                        <p className="text-sm text-[var(--bm-muted)] mb-4">{s.giCfg.guest_info_subtitle}</p>
                      )}
                      <div className={`space-y-3 ${s.isNonEmpty(s.giCfg.guest_info_subtitle) ? '' : 'mt-2'}`}>
                        {s.infoBlocks.map((b, idx) => (
                          <div key={b.id || idx} className="bg-white rounded-2xl border border-[var(--bm-border)] overflow-hidden">
                            <button type="button" onClick={() => s.setOpenAccIdx(s.openAccIdx === idx ? -1 : idx)} className="w-full px-5 py-3.5 text-left font-bold flex justify-between">
                              <span>{b.title}</span>
                              <span>{s.openAccIdx === idx ? '−' : '+'}</span>
                            </button>
                            {s.openAccIdx === idx && <p className="px-5 pb-4 text-xs sm:text-sm text-[var(--bm-muted)]">{b.body}</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {s.hasContact && (
                    <div id="section-contact">
                      <h2 className="bm-display text-3xl text-[var(--bm-primary)] mb-2">
                        {s.isNonEmpty(s.contactCfg.contact_title) ? s.contactCfg.contact_title : t('contact.title')}
                      </h2>
                      {s.isNonEmpty(s.contactCfg.contact_subtitle) && (
                        <p className="text-sm text-[var(--bm-muted)] mb-4">{s.contactCfg.contact_subtitle}</p>
                      )}
                      <div className={`space-y-3 ${s.isNonEmpty(s.contactCfg.contact_subtitle) ? '' : 'mt-2'}`}>
                        {s.contacts.map((ct, i) => {
                          const tel = String(ct.phone || '').replace(/[^+\d]/g, '');
                          const wa = String(ct.whatsapp || '').replace(/\D/g, '');
                          return (
                            <div key={ct.id || i} className="bg-white rounded-2xl p-4 border border-[var(--bm-border)] flex items-center justify-between gap-3">
                              <div>
                                <div className="text-[10px] font-bold uppercase text-[var(--bm-emerald)]">{ct.label}</div>
                                <div className="font-bold text-[var(--bm-primary)]">{ct.name}</div>
                                <div className="text-xs text-[var(--bm-muted)]">{ct.phone}</div>
                              </div>
                              <div className="flex gap-2">
                                {tel && <a href={`tel:${tel}`} className="bm-btn bm-btn-outline py-1.5 px-3 text-[11px]">{t('contact.callBtn')}</a>}
                                {wa && <a href={s.safeHref(`https://wa.me/${wa}`)} target="_blank" rel="noopener noreferrer" className="bm-btn bm-btn-primary py-1.5 px-3 text-[11px]">WA</a>}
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
                    <h2 className="bm-display text-4xl text-[var(--bm-primary)]">
                      {s.isNonEmpty(s.gbCfg.guestbook_title) ? s.gbCfg.guestbook_title : t('guestbook.title')}
                    </h2>
                    {s.isNonEmpty(s.gbCfg.guestbook_subtitle) && (
                      <p className="text-sm text-[var(--bm-muted)] mt-2">{s.gbCfg.guestbook_subtitle}</p>
                    )}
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
                      <div
                        className={`${s.allowWishes ? 'lg:col-span-2' : ''} grid gap-4 content-start ${
                          s.localWishes.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                        }`}
                      >
                        {s.localWishes.map((w: any, idx: number) => (
                          <article key={w.id || idx} className="bg-white rounded-2xl p-5 border-2 border-[var(--bm-accent)]/40">
                            <p className="text-sm mb-3">&ldquo;{w.message}&rdquo;</p>
                            <div className="flex items-center justify-between">
                              <strong className="text-[var(--bm-primary)] text-sm">{w.name}</strong>
                              {w.pendingApproval && <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">Pending</span>}
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                    {s.allowWishes && (
                      <div className="bg-white rounded-2xl p-6 border-2 border-[var(--bm-primary)]">
                        <h3 className="bm-display text-2xl text-[var(--bm-primary)] mb-3">{t('guestbook.leaveTitle')}</h3>
                        <form onSubmit={s.handleWishSubmit} className="space-y-3">
                          <input value={s.wishName} onChange={(e) => s.setWishName(e.target.value)} placeholder={t('guestbook.yourName')} className="w-full p-2.5 text-sm rounded-xl border border-[var(--bm-border)]" required />
                          <input value={s.wishRel} onChange={(e) => s.setWishRel(e.target.value)} placeholder={t('guestbook.relationOpt')} className="w-full p-2.5 text-sm rounded-xl border border-[var(--bm-border)]" />
                          <textarea rows={3} value={s.wishMsg} onChange={(e) => s.setWishMsg(e.target.value)} placeholder={t('guestbook.yourWish')} className="w-full p-2.5 text-sm rounded-xl border border-[var(--bm-border)]" required />
                          <button type="submit" className="bm-btn bm-btn-primary w-full">{t('guestbook.sendBtn')}</button>
                          {s.wishStatus && <p className="text-xs font-bold text-[var(--bm-emerald)]">{s.wishStatus}</p>}
                        </form>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}
          </main>

          <footer id="section-footer" className="bg-[#630A32] text-[#FFFBF2] py-12 px-4 text-center">
            <PhulkariStitchBand className="mb-4" />
            <h2 className="bm-display text-3xl text-[#F5B700] mb-1">{s.footerNames}</h2>
            {s.isNonEmpty(s.footerCfg.footer_message) && <p className="bm-serif italic opacity-85 mb-2">&ldquo;{s.footerCfg.footer_message}&rdquo;</p>}
            <FooterSocialLinks
              links={s.footerSocialLinks}
              className="flex items-center justify-center gap-3 my-4"
              itemClassName="w-9 h-9 rounded-full border border-[#F5B700]/40 text-[#F5B700] flex items-center justify-center hover:bg-white/10 transition"
            />
            {s.showBranding && <p className="text-[11px] opacity-60">{t('branding.footerLine')}</p>}
          </footer>

          {(s.safeAudioUrl || s.previewMode) && (
            <FloatingMusicButton
              playing={s.musicPlaying}
              label={s.musicPlaying ? 'Pause Dhol' : s.musicTitle}
              musicTitle={s.musicTitle}
              onClick={() => s.toggleMusic()}
              buttonClassName="bm-btn bm-btn-primary py-2 px-4 text-xs shadow-xl"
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
