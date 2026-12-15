import { motion } from 'framer-motion';
import type { TemplateData } from '../adapter';
import { useMasterWeddingState } from '../common/useMasterWeddingState';
import { SharedLightboxModal, SharedVideoModal } from '../common/MediaModals';
import FloatingMusicButton from '../common/FloatingMusicButton';
import FooterSocialLinks from '../common/FooterSocialLinks';
import { EVENT_DEFAULT_ARTWORK_PHOTOS } from '../royal-jaipur/RoyalOrnaments';
import { FanoosLantern, MeenakariStarDivider } from './CharbaghArt';
import './template.css';

const CHARBAGH_PRESETS = [
  'maroon-gold',
  'emerald-champagne',
  'royal-blue-silver',
  'blush-rosegold',
  'midnight-meenakari',
  'emerald-fanoos',
  'sapphire-silver',
  'plum-noor',
] as const;

const NOCTURNAL_REVEAL = {
  initial: { opacity: 0, y: 22 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 'some' as const },
  transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] as const },
};

const HERO_DEFAULT = '/images/royal-jaipur/reception-ballroom.jpg';

/**
 * Noor-e-Charbagh — Moonlit nocturnal courtyard & Meenakari indigo luxury.
 * Features dark starlight glassmorphism, glowing brass fanoos lanterns,
 * pierced jaali cover lattice, and full Master Wedding section parity.
 */
export default function MughalCharbaghTemplate({ data }: { data: TemplateData }) {
  const s = useMasterWeddingState(data, {
    defaultHeroPhoto: HERO_DEFAULT,
    defaultPreset: 'maroon-gold',
    allowedPresets: CHARBAGH_PRESETS,
    revealDelayMs: 680,
  });

  const { t, heroCfg, coupleLine, p1, p2 } = s;

  return (
    <div
      className="ih-mughal-charbagh"
      data-theme={s.themePreset}
      lang={s.lang}
      data-entered={s.curtainOpen ? 'true' : undefined}
    >
      {s.previewMode && data.previewWatermark !== '' && (
        <div className="mc-watermark" aria-live="polite">
          {data.previewWatermark || t('preview.watermark')}
        </div>
      )}

      {/* Moonlit Jaali Lattice Gate */}
      {!s.curtainOpen && (
        <section
          className={`mc-gate ${s.isOpeningDoor ? 'is-opening' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label="Starlight Courtyard Cover"
        >
          <div className="mc-jaali-lattice" aria-hidden="true" />
          <div className="absolute top-0 left-10 hidden sm:block">
            <FanoosLantern />
          </div>
          <div className="absolute top-0 right-10 hidden sm:block">
            <FanoosLantern />
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.65 }}
            className="relative z-10 max-w-md w-[90%] mc-card rounded-[32px] p-8 sm:p-10 text-center"
          >
            <p className="mc-cinzel text-[10px] tracking-[0.28em] uppercase text-[var(--mc-gold)] mb-3">
              NOOR-E-SHAB • STARLIGHT INVITATION
            </p>
            <MeenakariStarDivider className="mb-4" />
            <h1 className="mc-serif text-4xl sm:text-5xl text-[var(--mc-ink)] font-normal mb-2">
              {p1} {p2 ? <span className="italic text-[var(--mc-gold)]">&amp;</span> : null} {p2}
            </h1>
            {s.isNonEmpty(heroCfg.tagline || data.couple?.tagline) && (
              <p className="mc-serif italic text-lg text-[var(--mc-muted)] mb-5">
                &ldquo;{heroCfg.tagline || data.couple?.tagline}&rdquo;
              </p>
            )}
            <button type="button" onClick={s.handleOpenInvitation} className="mc-btn mc-btn-gold w-full justify-center">
              {t('curtain.openCta')} ✦
            </button>
          </motion.div>
        </section>
      )}

      {s.curtainOpen && (
        <>
          <header className="sticky top-0 z-40 bg-[#0B1622]/90 backdrop-blur-md border-b border-[var(--mc-border)]">
            <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
              <a href="#section-hero" className="mc-cinzel text-lg text-[var(--mc-gold)]">
                {coupleLine}
              </a>
              <nav className="hidden lg:flex items-center gap-5" aria-label="Main navigation">
                {s.navItems.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className="mc-cinzel text-[10px] tracking-[0.18em] uppercase text-[var(--mc-muted)] hover:text-[var(--mc-gold)] transition-colors"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
              <div className="flex items-center gap-2">
                {s.hasRsvp && (
                  <a href="#section-rsvp" className="mc-btn mc-btn-gold py-1.5 px-4 text-[10px]">
                    {t('hero.rsvpCta')}
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => s.setMobileNavOpen((v) => !v)}
                  className="lg:hidden px-2.5 py-1 border border-[var(--mc-gold)] rounded text-[var(--mc-gold)] text-xs"
                  aria-label="Menu"
                >
                  ☰
                </button>
              </div>
            </div>
            {s.mobileNavOpen && (
              <div className="lg:hidden px-4 pb-4 grid grid-cols-2 gap-2">
                {s.navItems.map((item) => (
                  <a key={item.id} href={`#${item.id}`} onClick={() => s.setMobileNavOpen(false)} className="mc-cinzel text-[11px] text-[var(--mc-ink)] py-1.5 border-b border-[var(--mc-border)]">
                    {item.label}
                  </a>
                ))}
              </div>
            )}
          </header>

          <main>
            {/* Hero Courtyard with Floating Lanterns */}
            <section id="section-hero" className="py-12 sm:py-20 px-4 relative overflow-hidden">
              <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                <div className="lg:col-span-6 text-center lg:text-left space-y-4">
                  {s.isNonEmpty(heroCfg.blessing_line) && <p className="text-sm text-[var(--mc-gold)]">{heroCfg.blessing_line}</p>}
                  {s.isNonEmpty(heroCfg.intro_line) && (
                    <p className="mc-cinzel text-[11px] tracking-[0.26em] uppercase text-[var(--mc-teal)]">{heroCfg.intro_line}</p>
                  )}
                  <h1 className="mc-serif text-5xl sm:text-6xl lg:text-7xl font-normal text-[var(--mc-ink)]">
                    {p1} {p2 ? <span className="italic text-[var(--mc-gold)]">&amp;</span> : null} {p2}
                  </h1>
                  {(s.isNonEmpty(heroCfg.partner1_full_name) || s.isNonEmpty(heroCfg.partner2_full_name)) && (
                    <p className="text-sm text-[var(--mc-muted)]">
                      {[heroCfg.partner1_full_name, heroCfg.partner2_full_name].filter(s.isNonEmpty).join(' • ')}
                    </p>
                  )}
                  {s.isNonEmpty(heroCfg.tagline || data.couple?.tagline) && (
                    <p className="mc-serif italic text-xl sm:text-2xl text-[var(--mc-gold)]">
                      &ldquo;{heroCfg.tagline || data.couple?.tagline}&rdquo;
                    </p>
                  )}
                  {s.isNonEmpty(heroCfg.invite_line) && <p className="text-sm text-[var(--mc-muted)] max-w-xl mx-auto lg:mx-0">{heroCfg.invite_line}</p>}
                  <div className="flex flex-wrap justify-center lg:justify-start gap-2 pt-2 text-xs">
                    {s.isNonEmpty(s.weddingDate) && <span className="px-3.5 py-1.5 rounded-full mc-card">📅 {s.formatFriendlyDate(s.weddingDate, s.lang)}</span>}
                    {s.isNonEmpty(s.weddingCity) && <span className="px-3.5 py-1.5 rounded-full mc-card text-[var(--mc-gold)]">📍 {s.weddingCity}</span>}
                    {s.isNonEmpty(heroCfg.hashtag) && <span className="px-3.5 py-1.5 rounded-full mc-card text-[var(--mc-teal)]">{heroCfg.hashtag}</span>}
                  </div>
                  <div className="flex flex-wrap justify-center lg:justify-start gap-3 pt-4">
                    {s.hasEvents && <a href="#section-events" className="mc-btn mc-btn-gold">{t('hero.exploreCta')} ✦</a>}
                    {s.hasRsvp && <a href="#section-rsvp" className="mc-btn mc-btn-outline">{t('hero.rsvpCta')}</a>}
                  </div>
                </div>

                <div className="lg:col-span-6 flex items-center justify-center gap-4">
                  <FanoosLantern className="hidden sm:block" />
                  <div className="w-72 sm:w-80 aspect-[3/4] rounded-t-full p-2 border border-[var(--mc-gold)]/60 bg-gradient-to-b from-[#E6B86E]/20 to-transparent shadow-2xl overflow-hidden">
                    <img
                      src={s.heroPhotoSrc}
                      alt={coupleLine}
                      className="w-full h-full object-cover rounded-t-full"
                      style={{ objectPosition: s.heroPhotoPosition }}
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = '/images/royal-jaipur/reception-ballroom.jpg';
                      }}
                    />
                  </div>
                  <FanoosLantern className="hidden sm:block" />
                </div>
              </div>
            </section>

            {/* Starlight Countdown */}
            {s.hasCountdown && (
              <motion.section id="section-countdown" className="py-10 px-4 bg-[var(--mc-bg-alt)]" {...NOCTURNAL_REVEAL}>
                <div className="max-w-3xl mx-auto text-center">
                  {s.isNonEmpty(s.countdownCfg.countdown_label) && <p className="mc-cinzel text-[11px] tracking-[0.24em] uppercase text-[var(--mc-gold)] mb-5">{s.countdownCfg.countdown_label}</p>}
                  {s.countdownParts.isPast ? (
                    <p className="mc-serif italic text-2xl">{s.countdownCfg.after_event_message || t('countdown.afterFallback')}</p>
                  ) : (
                    <div className="grid grid-cols-4 gap-3">
                      {[
                        [s.countdownParts.days, t('countdown.days')],
                        [s.countdownParts.hours, t('countdown.hours')],
                        [s.countdownParts.mins, t('countdown.mins')],
                        [s.countdownParts.secs, t('countdown.secs')],
                      ].map(([num, unit]) => (
                        <div key={String(unit)} className="mc-card rounded-2xl py-4">
                          <div className="mc-serif text-3xl sm:text-4xl text-[var(--mc-gold)]">{String(num).padStart(2, '0')}</div>
                          <div className="mc-cinzel text-[10px] uppercase tracking-widest text-[var(--mc-muted)]">{unit}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.section>
            )}

            {/* Welcome */}
            {s.hasWelcome && (
              <motion.section id="section-welcome" className="py-16 px-4" {...NOCTURNAL_REVEAL}>
                <div className="max-w-3xl mx-auto mc-card rounded-3xl p-8 sm:p-12 text-center">
                  <p className="mc-cinzel text-[10px] tracking-[0.26em] uppercase text-[var(--mc-gold)]">{t('welcome.eyebrow')}</p>
                  {s.isNonEmpty(s.welcomeCfg.welcome_title) && <h2 className="mc-serif text-4xl text-[var(--mc-ink)] my-3">{s.welcomeCfg.welcome_title}</h2>}
                  <MeenakariStarDivider className="mb-6" />
                  {s.isNonEmpty(s.welcomeMsgFallback) && <p className="text-sm sm:text-base text-[var(--mc-muted)] whitespace-pre-line leading-relaxed">{s.welcomeMsgFallback}</p>}
                  {s.isNonEmpty(s.welcomeCfg.closing_note) && <p className="mc-serif italic text-xl text-[var(--mc-gold)] mt-6">{s.welcomeCfg.closing_note}</p>}
                </div>
              </motion.section>
            )}

            {/* Families */}
            {s.hasFamily && (
              <motion.section id="section-family" className="py-16 px-4 bg-[var(--mc-bg-alt)]" {...NOCTURNAL_REVEAL}>
                <div className="max-w-5xl mx-auto">
                  <div className="text-center mb-10">
                    <p className="mc-cinzel text-[10px] tracking-[0.26em] uppercase text-[var(--mc-gold)]">{t('family.eyebrow')}</p>
                    <h2 className="mc-serif text-4xl text-[var(--mc-ink)]">{s.isNonEmpty(s.familyCfg.family_section_title) ? s.familyCfg.family_section_title : t('family.title')}</h2>
                    {s.isNonEmpty(s.familyCfg.family_section_subtitle || s.familyCfg.hosted_by) && (
                      <p className="text-sm text-[var(--mc-muted)] mt-2">{s.familyCfg.family_section_subtitle || s.familyCfg.hosted_by}</p>
                    )}
                    {s.isNonEmpty(s.familyCfg.request_line) && (
                      <p className="text-xs sm:text-sm text-[var(--mc-muted)] italic max-w-2xl mx-auto mt-1">{s.familyCfg.request_line}</p>
                    )}
                    <MeenakariStarDivider className="mt-3" />
                  </div>
                  {(s.hasP1 || s.hasP2) && (
                    <div className={`grid gap-6 mb-8 ${s.hasP1 && s.hasP2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 max-w-xl mx-auto'}`}>
                      {s.hasP1 && (
                        <div className="mc-card rounded-2xl p-6 text-center">
                          <p className="mc-cinzel text-[10px] text-[var(--mc-gold)] uppercase">{s.isNonEmpty(s.familyCfg.side1_heading) ? s.familyCfg.side1_heading : t('family.side1')}</p>
                          <h3 className="mc-serif text-3xl text-[var(--mc-ink)] mt-1">{s.familyCfg.partner1_family_name}</h3>
                          <p className="text-xs text-[var(--mc-muted)]">{s.familyCfg.partner1_family_city}</p>
                          {s.isNonEmpty(s.p1Parents) && <p className="mc-serif text-lg italic text-[var(--mc-gold)] mt-2">{s.p1Parents}</p>}
                        </div>
                      )}
                      {s.hasP2 && (
                        <div className="mc-card rounded-2xl p-6 text-center">
                          <p className="mc-cinzel text-[10px] text-[var(--mc-gold)] uppercase">{s.isNonEmpty(s.familyCfg.side2_heading) ? s.familyCfg.side2_heading : t('family.side2')}</p>
                          <h3 className="mc-serif text-3xl text-[var(--mc-ink)] mt-1">{s.familyCfg.partner2_family_name}</h3>
                          <p className="text-xs text-[var(--mc-muted)]">{s.familyCfg.partner2_family_city}</p>
                          {s.isNonEmpty(s.p2Parents) && <p className="mc-serif text-lg italic text-[var(--mc-gold)] mt-2">{s.p2Parents}</p>}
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
                        <div key={m.id || i} className="mc-card rounded-2xl p-5 text-center">
                          {s.isNonEmpty(m.photo) && <img src={m.photo} alt={m.name} className="w-20 h-20 rounded-full object-cover mx-auto mb-3 border-2 border-[var(--mc-gold)]" style={{ objectPosition: s.getImagePosition(`family.family_members.${i}.photo`, m.photo, '50% 20%') }} />}
                          <div className="mc-serif text-xl text-[var(--mc-ink)]">{m.name}</div>
                          <div className="text-xs text-[var(--mc-muted)]">{m.relation}</div>
                        </div>
                      ))}
                    </div>
                  )}
                  {s.compliments.length > 0 && (
                    <div className="mc-card rounded-xl p-4 text-center text-sm text-[var(--mc-muted)]">
                      <p className="mc-cinzel text-[10px] tracking-[0.2em] uppercase text-[var(--mc-gold)] mb-1">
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
              <motion.section id="section-story" className="py-16 px-4" {...NOCTURNAL_REVEAL}>
                <div className="max-w-5xl mx-auto">
                  <div className="text-center mb-10">
                    <p className="mc-cinzel text-[10px] tracking-[0.26em] uppercase text-[var(--mc-gold)]">{t('story.eyebrow')}</p>
                    <h2 className="mc-serif text-4xl text-[var(--mc-ink)]">{s.isNonEmpty(s.storyCfg.story_title) ? s.storyCfg.story_title : t('story.title')}</h2>
                    {s.isNonEmpty(s.storyCfg.story_subtitle) && (
                      <p className="text-sm text-[var(--mc-muted)] mt-2">{s.storyCfg.story_subtitle}</p>
                    )}
                    <MeenakariStarDivider className="mt-3" />
                  </div>
                  {s.storyParas.length > 0 && (
                    <div className="max-w-2xl mx-auto space-y-4 text-center text-sm sm:text-base text-[var(--mc-muted)] mb-10">
                      {s.storyParas.map((p, i) => <p key={i}>{p}</p>)}
                    </div>
                  )}
                  {s.milestones.length > 0 && (
                    <>
                      {s.isNonEmpty(s.storyCfg.milestones_heading) && (
                        <p className="mc-cinzel text-[10px] tracking-[0.26em] uppercase text-[var(--mc-gold)] text-center mb-5">{s.storyCfg.milestones_heading}</p>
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
                          <div key={m.id || i} className="mc-card rounded-2xl overflow-hidden">
                            {s.isNonEmpty(m.photo) && <img src={m.photo} alt={m.label || 'Milestone'} className="w-full h-44 object-cover" style={{ objectPosition: s.getImagePosition(`story.milestones.${i}.photo`, m.photo, '50% 25%') }} />}
                            <div className="p-5">
                              <p className="mc-cinzel text-[10px] uppercase text-[var(--mc-gold)]">{m.date}</p>
                              <h3 className="mc-serif text-2xl my-1">{m.label}</h3>
                              <p className="text-xs text-[var(--mc-muted)]">{m.description}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </motion.section>
            )}

            {/* Events — Moonlit Courtyard Walk */}
            {s.hasEvents && (
              <section id="section-events" className="py-16 px-4 bg-[var(--mc-bg-alt)]">
                <div className="max-w-5xl mx-auto">
                  <div className="text-center mb-12">
                    <p className="mc-cinzel text-[10px] tracking-[0.26em] uppercase text-[var(--mc-gold)]">{t('events.eyebrow')}</p>
                    <h2 className="mc-serif text-4xl text-[var(--mc-ink)]">{s.isNonEmpty(s.custom.events_section?.events_title) ? s.custom.events_section.events_title : t('events.title')}</h2>
                    {s.isNonEmpty(s.custom.events_section?.events_subtitle) && (
                      <p className="text-sm text-[var(--mc-muted)] mt-2">{s.custom.events_section.events_subtitle}</p>
                    )}
                    <MeenakariStarDivider className="mt-3" />
                  </div>
                  <div className="space-y-8">
                    {s.visibleEvents.map((ev, i) => {
                      const artKey = (ev.eventArtwork || 'custom').toLowerCase();
                      const posterSrc =
                        (s.isNonEmpty(ev.posterImageUrl) && s.safeHref(ev.posterImageUrl) !== '#' ? s.safeHref(ev.posterImageUrl) : undefined) ||
                        EVENT_DEFAULT_ARTWORK_PHOTOS[artKey] ||
                        s.heroPhotoSrc;
                      const displayAddr = ev.addressLocked ? ev.venueAreaPublic || ev.venueCity || s.weddingCity : ev.venueAddress || ev.venueAreaPublic || ev.venueCity || '';
                      const mapsHref = s.safeHref(ev.mapLink || ev.mapUrl);
                      const canShowMap = !ev.addressLocked && mapsHref !== '#';

                      return (
                        <motion.article key={ev.id || i} className="mc-card rounded-3xl overflow-hidden grid grid-cols-1 md:grid-cols-12" {...NOCTURNAL_REVEAL}>
                          <div className={`md:col-span-5 min-h-[260px] ${i % 2 === 1 ? 'md:order-2' : ''}`}>
                            <img
                              src={posterSrc}
                              alt={ev.name || ev.title}
                              className="w-full h-full object-cover"
                              style={{ objectPosition: s.getEventImagePosition(ev, i, posterSrc, '50% 25%') }}
                            />
                          </div>
                          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-4">
                            <div>
                              <p className="mc-cinzel text-[10px] tracking-[0.22em] uppercase text-[var(--mc-gold)]">SOIRÉE 0{i + 1} • {ev.subtitle}</p>
                              <h3 className="mc-serif text-3xl text-[var(--mc-ink)] mt-1">{ev.name || ev.title}</h3>
                              {s.isNonEmpty(ev.description) && <p className="text-sm text-[var(--mc-muted)] mt-2">{ev.description}</p>}
                              <div className="text-xs text-[var(--mc-muted)] space-y-1 mt-4">
                                <div><strong className="text-[var(--mc-gold)]">{t('events.dateLabel')}:</strong> {s.formatFriendlyDate(ev.eventDate || ev.date, s.lang)} • {s.formatEventTimeRange(ev)}</div>
                                <div><strong className="text-[var(--mc-gold)]">{t('events.venueLabel')}:</strong> {ev.venueName || ev.venue} {displayAddr ? `(${displayAddr})` : ''}</div>
                                {s.isNonEmpty(ev.dressCode) && <div className="text-[var(--mc-teal)]">✦ {ev.dressCode}</div>}
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-3">
                              {canShowMap && <a href={mapsHref} target="_blank" rel="noopener noreferrer" className="mc-btn mc-btn-gold text-[10px]">{t('events.openMaps')}</a>}
                              <button type="button" onClick={() => s.downloadIcs(ev)} className="mc-btn mc-btn-outline text-[10px]">{t('events.addCalendar')}</button>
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
              <motion.section id="section-gallery" className="py-16 px-4" {...NOCTURNAL_REVEAL}>
                <div className="max-w-5xl mx-auto">
                  <div className="text-center mb-8">
                    <h2 className="mc-serif text-4xl text-[var(--mc-ink)]">{s.isNonEmpty(s.galleryCfg.gallery_title) ? s.galleryCfg.gallery_title : t('gallery.title')}</h2>
                    {s.isNonEmpty(s.galleryCfg.gallery_subtitle) && (
                      <p className="text-sm text-[var(--mc-muted)] mt-2">{s.galleryCfg.gallery_subtitle}</p>
                    )}
                  </div>
                  {s.rawAlbums.length > 0 && (
                    <div className="flex flex-wrap justify-center gap-2 mb-8">
                      <button type="button" onClick={() => s.setActiveAlbum('All')} className={`px-4 py-1.5 rounded-full text-xs mc-cinzel ${s.activeAlbum === 'All' ? 'bg-[var(--mc-gold)] text-[#0B1622]' : 'mc-card text-[var(--mc-ink)]'}`}>{t('gallery.allAlbum')}</button>
                      {s.rawAlbums.map((a, idx) => (
                        <button key={a.id || idx} type="button" onClick={() => s.setActiveAlbum(a.album_name)} className={`px-4 py-1.5 rounded-full text-xs mc-cinzel ${s.activeAlbum === a.album_name ? 'bg-[var(--mc-gold)] text-[#0B1622]' : 'mc-card text-[var(--mc-ink)]'}`}>{a.album_name}</button>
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
                      <figure key={p.id || idx} tabIndex={0} role="button" onClick={() => s.setLightboxIdx(idx)} className="cursor-pointer mc-card p-2.5 rounded-t-full overflow-hidden">
                        <img
                          src={p.image}
                          alt={p.caption || 'Memory'}
                          className="w-full h-64 object-cover rounded-t-full"
                          style={{ objectPosition: s.getGalleryImagePosition(p, idx) }}
                          loading="lazy"
                        />
                        {s.isNonEmpty(p.caption) && <figcaption className="text-xs text-center text-[var(--mc-muted)] p-2">{p.caption}</figcaption>}
                      </figure>
                    ))}
                  </div>
                </div>
              </motion.section>
            )}

            {/* Video */}
            {s.hasVideo && (
              <motion.section id="section-video" className="py-14 px-4 bg-[var(--mc-bg-alt)]" {...NOCTURNAL_REVEAL}>
                <div className="max-w-5xl mx-auto">
                  <h2 className="mc-serif text-4xl text-center mb-2">{s.isNonEmpty(s.videoCfg.video_section_title) ? s.videoCfg.video_section_title : t('video.title')}</h2>
                  {s.isNonEmpty(s.videoCfg.video_subtitle) && (
                    <p className="text-sm text-[var(--mc-muted)] text-center mb-8">{s.videoCfg.video_subtitle}</p>
                  )}
                  <div
                    className={`${s.isNonEmpty(s.videoCfg.video_subtitle) ? '' : 'mt-6 '} ${
                      s.rawVideos.length === 1
                        ? 'max-w-xl mx-auto'
                        : 'grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto'
                    }`}
                  >
                    {s.rawVideos.map((vid, idx) => (
                      <div key={vid.id || idx} className="mc-card rounded-2xl overflow-hidden">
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
                            className="w-full h-full object-cover opacity-80"
                            style={{ objectPosition: s.getVideoImagePosition(vid, idx, vid.thumbnail || s.heroPhotoSrc) }}
                          />
                          <span className="absolute inset-0 flex items-center justify-center">
                            <span className="w-12 h-12 rounded-full bg-[var(--mc-gold)] text-[#0B1622] flex items-center justify-center">▶</span>
                          </span>
                        </button>
                        <div className="p-4 mc-serif text-xl">{vid.video_title}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.section>
            )}

            {/* RSVP */}
            {s.hasRsvp && (
              <motion.section id="section-rsvp" className="py-16 px-4" {...NOCTURNAL_REVEAL}>
                <div className="max-w-xl mx-auto mc-card rounded-3xl p-8 text-center">
                  <MeenakariStarDivider className="mb-3" />
                  <h2 className="mc-serif text-3xl mb-2">{s.isNonEmpty(s.rsvpCfg.rsvp_title) ? s.rsvpCfg.rsvp_title : t('rsvp.title')}</h2>
                  {s.isNonEmpty(s.rsvpCfg.rsvp_intro) && <p className="text-sm text-[var(--mc-muted)] mb-5">{s.rsvpCfg.rsvp_intro}</p>}
                  {s.rsvpSubmitted ? (
                    <div className="space-y-3">
                      <p className="mc-serif text-2xl text-[var(--mc-gold)]">{t('rsvp.confirmedTitle')}</p>
                      <button type="button" onClick={() => s.setRsvpSubmitted(false)} className="mc-btn mc-btn-outline">{t('rsvp.modifyBtn')}</button>
                    </div>
                  ) : (
                    <form onSubmit={s.handleRsvpSubmit} className="space-y-3 text-left">
                      {s.rsvpHousehold ? (
                        <div className="p-3 rounded-xl bg-white/5 font-semibold text-[var(--mc-gold)]">{s.rsvpHousehold.householdName}</div>
                      ) : (
                        <div className="space-y-2.5">
                          <input
                            type="text"
                            required
                            value={s.rsvpGuestName}
                            onChange={(e) => s.setRsvpGuestName(e.target.value)}
                            placeholder={t('rsvp.namePlaceholder')}
                            className="w-full px-4 py-2.5 rounded-xl border border-[var(--mc-border)] bg-[#071019] text-white text-sm"
                          />
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <input
                              type="tel"
                              value={s.rsvpPhone}
                              onChange={(e) => s.setRsvpPhone(e.target.value)}
                              placeholder={t('rsvp.phonePlaceholder')}
                              className="w-full px-4 py-2.5 rounded-xl border border-[var(--mc-border)] bg-[#071019] text-white text-sm"
                            />
                            <input
                              type="email"
                              value={s.rsvpEmail}
                              onChange={(e) => s.setRsvpEmail(e.target.value)}
                              placeholder={t('rsvp.emailPlaceholder')}
                              className="w-full px-4 py-2.5 rounded-xl border border-[var(--mc-border)] bg-[#071019] text-white text-sm"
                            />
                          </div>
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                        <button
                          type="button"
                          onClick={() => s.setRsvpAttending(true)}
                          className={`py-2 px-3 rounded-xl border transition cursor-pointer ${
                            s.rsvpAttending
                              ? 'border-[var(--mc-gold)] bg-[var(--mc-gold)] text-[#0B1622]'
                              : 'border-[var(--mc-border)] bg-[#071019] text-[var(--mc-ink)]'
                          }`}
                        >
                          ✦ {t('rsvp.attendingLabel')}
                        </button>
                        <button
                          type="button"
                          onClick={() => s.setRsvpAttending(false)}
                          className={`py-2 px-3 rounded-xl border transition cursor-pointer ${
                            !s.rsvpAttending
                              ? 'border-[var(--mc-gold)] bg-[var(--mc-gold)] text-[#0B1622]'
                              : 'border-[var(--mc-border)] bg-[#071019] text-[var(--mc-ink)]'
                          }`}
                        >
                          ✕ {t('rsvp.regretsLabel')}
                        </button>
                      </div>
                      {s.rsvpAttending &&
                        s.rsvpEvents.map((ev) => (
                          <div key={ev.id || ev.key} className="flex items-center justify-between p-2.5 rounded-xl border border-[var(--mc-border)] text-xs">
                            <span>{ev.name || ev.title}</span>
                            <div className="flex gap-3">
                              <label><input type="radio" checked={ev.id ? s.rsvpAttendance[ev.id] !== false : true} onChange={() => ev.id && s.setRsvpAttendance((p) => ({ ...p, [ev.id!]: true }))} /> {t('rsvp.attending')}</label>
                              <label><input type="radio" checked={ev.id ? s.rsvpAttendance[ev.id] === false : false} onChange={() => ev.id && s.setRsvpAttendance((p) => ({ ...p, [ev.id!]: false }))} /> {t('rsvp.unable')}</label>
                            </div>
                          </div>
                        ))}
                      {s.rsvpCfg.ask_message_to_couple !== false && (
                        <textarea rows={2} value={s.rsvpMessage} onChange={(e) => s.setRsvpMessage(e.target.value)} placeholder={t('rsvp.msgLabel')} className="w-full p-2.5 rounded-xl border border-[var(--mc-border)] bg-[#071019] text-white text-sm" />
                      )}
                      {s.rsvpError && <p className="text-xs text-rose-400">{s.rsvpError}</p>}
                      <button type="submit" disabled={s.rsvpBusy} className="mc-btn mc-btn-gold w-full">{t('rsvp.submitBtn')}</button>
                    </form>
                  )}
                </div>
              </motion.section>
            )}

            {/* Guest Info & Contacts */}
            {(s.hasGuestInfo || s.hasContact) && (
              <section id="section-guest_info" className="py-16 px-4 bg-[var(--mc-bg-alt)]">
                <div className={`grid gap-8 ${s.hasGuestInfo && s.hasContact ? 'max-w-5xl mx-auto grid-cols-1 lg:grid-cols-2' : 'max-w-2xl mx-auto grid-cols-1'}`}>
                  {s.hasGuestInfo && (
                    <div>
                      <h2 className="mc-serif text-3xl text-[var(--mc-gold)] mb-2">{s.isNonEmpty(s.giCfg.guest_info_title) ? s.giCfg.guest_info_title : t('guestInfo.title')}</h2>
                      {s.isNonEmpty(s.giCfg.guest_info_subtitle) && <p className="text-sm text-[var(--mc-muted)] mb-4">{s.giCfg.guest_info_subtitle}</p>}
                      <div className="space-y-3">
                        {s.infoBlocks.map((b, idx) => (
                          <div key={b.id || idx} className="mc-card rounded-xl overflow-hidden">
                            <button type="button" onClick={() => s.setOpenAccIdx(s.openAccIdx === idx ? -1 : idx)} className="w-full px-5 py-3.5 text-left font-semibold flex justify-between">
                              <span>{b.title}</span>
                              <span className="text-[var(--mc-gold)]">{s.openAccIdx === idx ? '−' : '+'}</span>
                            </button>
                            {s.openAccIdx === idx && <p className="px-5 pb-4 text-xs sm:text-sm text-[var(--mc-muted)]">{b.body}</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {s.hasContact && (
                    <div id="section-contact">
                      <h2 className="mc-serif text-3xl text-[var(--mc-gold)] mb-2">{s.isNonEmpty(s.contactCfg.contact_title) ? s.contactCfg.contact_title : t('contact.title')}</h2>
                      {s.isNonEmpty(s.contactCfg.contact_subtitle) && <p className="text-sm text-[var(--mc-muted)] mb-4">{s.contactCfg.contact_subtitle}</p>}
                      <div className="space-y-3">
                        {s.contacts.map((ct, i) => {
                          const tel = String(ct.phone || '').replace(/[^+\d]/g, '');
                          const wa = String(ct.whatsapp || '').replace(/\D/g, '');
                          return (
                            <div key={ct.id || i} className="mc-card rounded-xl p-4 flex items-center justify-between gap-3">
                              <div>
                                <div className="mc-cinzel text-[10px] text-[var(--mc-teal)]">{ct.label}</div>
                                <div className="mc-serif text-xl">{ct.name}</div>
                                <div className="text-xs text-[var(--mc-muted)]">{ct.phone}</div>
                              </div>
                              <div className="flex gap-2">
                                {tel && <a href={`tel:${tel}`} className="mc-btn mc-btn-outline py-1.5 px-3 text-[10px]">{t('contact.callBtn')}</a>}
                                {wa && <a href={s.safeHref(`https://wa.me/${wa}`)} target="_blank" rel="noopener noreferrer" className="mc-btn mc-btn-gold py-1.5 px-3 text-[10px]">WA</a>}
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
                    <h2 className="mc-serif text-4xl">{s.isNonEmpty(s.gbCfg.guestbook_title) ? s.gbCfg.guestbook_title : t('guestbook.title')}</h2>
                    {s.isNonEmpty(s.gbCfg.guestbook_subtitle) && <p className="text-sm text-[var(--mc-muted)] mt-2">{s.gbCfg.guestbook_subtitle}</p>}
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
                          <article key={w.id || idx} className="mc-card rounded-2xl p-5">
                            <p className="text-sm mb-3">&ldquo;{w.message}&rdquo;</p>
                            <div className="flex items-center justify-between">
                              <strong className="mc-serif text-lg text-[var(--mc-gold)]">{w.name}</strong>
                              {w.pendingApproval && <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-[var(--mc-gold)]">Pending</span>}
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                    {s.allowWishes && (
                      <div className="mc-card rounded-2xl p-6">
                        <h3 className="mc-serif text-2xl text-[var(--mc-gold)] mb-3">{t('guestbook.leaveTitle')}</h3>
                        <form onSubmit={s.handleWishSubmit} className="space-y-3">
                          <input value={s.wishName} onChange={(e) => s.setWishName(e.target.value)} placeholder={t('guestbook.yourName')} className="w-full p-2.5 text-sm rounded-lg border border-[var(--mc-border)] bg-[#071019] text-white" required />
                          <input value={s.wishRel} onChange={(e) => s.setWishRel(e.target.value)} placeholder={t('guestbook.relationOpt')} className="w-full p-2.5 text-sm rounded-lg border border-[var(--mc-border)] bg-[#071019] text-white" />
                          <textarea rows={3} value={s.wishMsg} onChange={(e) => s.setWishMsg(e.target.value)} placeholder={t('guestbook.yourWish')} className="w-full p-2.5 text-sm rounded-lg border border-[var(--mc-border)] bg-[#071019] text-white" required />
                          <button type="submit" className="mc-btn mc-btn-gold w-full">{t('guestbook.sendBtn')}</button>
                          {s.wishStatus && <p className="text-xs text-[var(--mc-gold)]">{s.wishStatus}</p>}
                        </form>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}
          </main>

          <footer id="section-footer" className="border-t border-[var(--mc-border)] py-12 px-4 text-center bg-[#071019]">
            <MeenakariStarDivider className="mb-4" />
            <h2 className="mc-serif text-3xl text-[var(--mc-gold)] mb-1">{s.footerNames}</h2>
            {s.isNonEmpty(s.footerCfg.footer_message) && <p className="mc-serif italic opacity-75 mb-2">&ldquo;{s.footerCfg.footer_message}&rdquo;</p>}
            <FooterSocialLinks
              links={s.footerSocialLinks}
              className="flex items-center justify-center gap-3 my-4"
              itemClassName="w-9 h-9 rounded-full border border-[var(--mc-gold)]/40 text-[var(--mc-gold)] flex items-center justify-center hover:bg-white/10 transition"
            />
            {s.showBranding && <p className="text-[11px] opacity-50">{t('branding.footerLine')}</p>}
          </footer>

          {(s.safeAudioUrl || s.previewMode) && (
            <FloatingMusicButton
              playing={s.musicPlaying}
              label={s.musicPlaying ? 'Pause Sitars' : s.musicTitle}
              musicTitle={s.musicTitle}
              onClick={() => s.toggleMusic()}
              buttonClassName="mc-btn mc-btn-gold py-2 px-4 text-[10px] shadow-2xl"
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
