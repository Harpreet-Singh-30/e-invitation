import { motion } from 'framer-motion';
import type { TemplateData } from '../adapter';
import { useMasterWeddingState } from '../common/useMasterWeddingState';
import { SharedLightboxModal, SharedVideoModal } from '../common/MediaModals';
import FloatingMusicButton from '../common/FloatingMusicButton';
import FooterSocialLinks from '../common/FooterSocialLinks';
import { EVENT_DEFAULT_ARTWORK_PHOTOS } from '../royal-jaipur/RoyalOrnaments';
import { KalamkariVineDivider, PichwaiLotusCrest, WoodblockCorners } from './KalamkariArt';
import './template.css';

const KALAMKARI_PRESETS = [
  'maroon-gold',
  'emerald-champagne',
  'royal-blue-silver',
  'blush-rosegold',
  'pichwai-lotus',
  'terracotta-sage',
  'indigo-marigold',
  'ochre-plum',
] as const;

const ATELIER_REVEAL = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 'some' as const },
  transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const },
};

const HERO_DEFAULT = '/images/royal-jaipur/udaipur-proposal.jpg';

/**
 * Pichwai & Kalamkari Atelier — Artisanal Indian folk painting & block-print keepsake.
 * Features handmade parchment textures, painted lotus medallions, wax-seal cover scroll,
 * studio pinboard gallery, and full Master Wedding section parity.
 */
export default function KalamkariAtelierTemplate({ data }: { data: TemplateData }) {
  const s = useMasterWeddingState(data, {
    defaultHeroPhoto: HERO_DEFAULT,
    defaultPreset: 'maroon-gold',
    allowedPresets: KALAMKARI_PRESETS,
    revealDelayMs: 620,
  });

  const { t, heroCfg, coupleLine, p1, p2 } = s;

  return (
    <div
      className="ih-kalamkari-atelier"
      data-theme={s.themePreset}
      lang={s.lang}
      data-entered={s.curtainOpen ? 'true' : undefined}
    >
      {s.previewMode && data.previewWatermark !== '' && (
        <div className="ka-watermark" aria-live="polite">
          {data.previewWatermark || t('preview.watermark')}
        </div>
      )}

      {/* Wax-Sealed Painted Scroll Gate */}
      {!s.curtainOpen && (
        <section
          className={`ka-gate ${s.isOpeningDoor ? 'is-opening' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label="Kalamkari Keepsake Cover"
        >
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="ka-scroll-card relative z-10 max-w-md w-[90%] bg-[#FCF8EE] text-[#24211C] rounded-2xl p-8 sm:p-10 text-center border-2 border-[#B84A27]/60 shadow-2xl"
          >
            <WoodblockCorners />
            <PichwaiLotusCrest className="mx-auto mb-2" />
            {s.isNonEmpty(heroCfg.blessing_line) && (
              <p className="text-sm font-semibold text-[#B84A27] mb-1">{heroCfg.blessing_line}</p>
            )}
            <p className="text-[11px] uppercase tracking-[0.24em] text-[#425C3A] font-bold">HANDPAINTED INVITATION</p>
            <h1 className="ka-serif text-4xl sm:text-5xl text-[#1E3D58] font-bold my-2">
              {p1} {p2 ? <span className="italic text-[#B84A27]">&amp;</span> : null} {p2}
            </h1>
            {s.isNonEmpty(heroCfg.tagline || data.couple?.tagline) && (
              <p className="ka-serif italic text-lg text-[#665D4F] mb-5">&ldquo;{heroCfg.tagline || data.couple?.tagline}&rdquo;</p>
            )}
            <button type="button" onClick={s.handleOpenInvitation} className="ka-btn ka-btn-terracotta w-full justify-center">
              <span>{t('curtain.openCta')}</span>
              <span>🪷</span>
            </button>
          </motion.div>
        </section>
      )}

      {s.curtainOpen && (
        <>
          <header className="sticky top-0 z-40 bg-[#F5EEDB]/95 backdrop-blur-md border-b border-[var(--ka-border)]">
            <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
              <a href="#section-hero" className="ka-serif text-2xl font-bold text-[var(--ka-indigo)]">
                {coupleLine}
              </a>
              <nav className="hidden lg:flex items-center gap-5" aria-label="Main navigation">
                {s.navItems.map((item) => (
                  <a key={item.id} href={`#${item.id}`} className="text-xs font-bold uppercase tracking-wider text-[var(--ka-muted)] hover:text-[var(--ka-terracotta)]">
                    {item.label}
                  </a>
                ))}
              </nav>
              <div className="flex items-center gap-2">
                {s.hasRsvp && <a href="#section-rsvp" className="ka-btn ka-btn-terracotta py-1.5 px-4 text-[11px]">{t('hero.rsvpCta')}</a>}
                <button type="button" onClick={() => s.setMobileNavOpen((v) => !v)} className="lg:hidden px-2.5 py-1 border border-[var(--ka-indigo)] rounded text-xs" aria-label="Menu">☰</button>
              </div>
            </div>
            {s.mobileNavOpen && (
              <div className="lg:hidden px-4 pb-4 grid grid-cols-2 gap-2">
                {s.navItems.map((item) => (
                  <a key={item.id} href={`#${item.id}`} onClick={() => s.setMobileNavOpen(false)} className="text-xs font-bold py-1.5 border-b border-[var(--ka-border)]">{item.label}</a>
                ))}
              </div>
            )}
          </header>

          <main>
            {/* Storybook Atelier Hero */}
            <section id="section-hero" className="py-12 sm:py-20 px-4">
              <div className="max-w-5xl mx-auto bg-[var(--ka-surface)] border-2 border-[var(--ka-border)] rounded-3xl p-6 sm:p-12 shadow-xl relative">
                <WoodblockCorners />
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-6 text-center lg:text-left space-y-4">
                    <PichwaiLotusCrest className="mx-auto lg:mx-0" />
                    {s.isNonEmpty(heroCfg.blessing_line) && <p className="text-sm font-bold text-[var(--ka-terracotta)]">{heroCfg.blessing_line}</p>}
                    {s.isNonEmpty(heroCfg.intro_line) && <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--ka-olive)]">{heroCfg.intro_line}</p>}
                    <h1 className="ka-serif text-5xl sm:text-6xl text-[var(--ka-indigo)] font-bold">
                      {p1} {p2 ? <span className="italic text-[var(--ka-lotus)]">&amp;</span> : null} {p2}
                    </h1>
                    {(s.isNonEmpty(heroCfg.partner1_full_name) || s.isNonEmpty(heroCfg.partner2_full_name)) && (
                      <p className="text-sm text-[var(--ka-muted)]">{[heroCfg.partner1_full_name, heroCfg.partner2_full_name].filter(s.isNonEmpty).join(' • ')}</p>
                    )}
                    {s.isNonEmpty(heroCfg.tagline || data.couple?.tagline) && (
                      <p className="ka-serif italic text-xl text-[var(--ka-terracotta)]">&ldquo;{heroCfg.tagline || data.couple?.tagline}&rdquo;</p>
                    )}
                    {s.isNonEmpty(heroCfg.invite_line) && <p className="text-sm text-[var(--ka-muted)]">{heroCfg.invite_line}</p>}
                    <div className="flex flex-wrap justify-center lg:justify-start gap-2 text-xs font-bold pt-2">
                      {s.isNonEmpty(s.weddingDate) && <span className="px-3.5 py-1.5 rounded-full bg-[var(--ka-bg-alt)] border border-[var(--ka-border)]">📅 {s.formatFriendlyDate(s.weddingDate, s.lang)}</span>}
                      {s.isNonEmpty(s.weddingCity) && <span className="px-3.5 py-1.5 rounded-full bg-[var(--ka-bg-alt)] border border-[var(--ka-border)] text-[var(--ka-olive)]">📍 {s.weddingCity}</span>}
                      {s.isNonEmpty(heroCfg.hashtag) && <span className="px-3.5 py-1.5 rounded-full bg-[var(--ka-bg-alt)] border border-[var(--ka-border)] text-[var(--ka-terracotta)]">{heroCfg.hashtag}</span>}
                    </div>
                    <div className="flex flex-wrap justify-center lg:justify-start gap-3 pt-3">
                      {s.hasEvents && <a href="#section-events" className="ka-btn ka-btn-indigo">{t('hero.exploreCta')}</a>}
                      {s.hasRsvp && <a href="#section-rsvp" className="ka-btn ka-btn-terracotta">{t('hero.rsvpCta')}</a>}
                    </div>
                  </div>
                  <div className="lg:col-span-6">
                    <div className="bg-[var(--ka-bg-alt)] p-3 rounded-2xl border-2 border-[var(--ka-terracotta)]/40 shadow-md">
                      <img
                        src={s.heroPhotoSrc}
                        alt={coupleLine}
                        className="w-full aspect-[4/5] object-cover rounded-xl"
                        style={{ objectPosition: s.heroPhotoPosition }}
                        onError={(e) => { (e.currentTarget as HTMLImageElement).src = '/images/royal-jaipur/udaipur-proposal.jpg'; }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Countdown */}
            {s.hasCountdown && (
              <motion.section id="section-countdown" className="py-10 px-4 bg-[var(--ka-bg-alt)]" {...ATELIER_REVEAL}>
                <div className="max-w-3xl mx-auto text-center">
                  {s.isNonEmpty(s.countdownCfg.countdown_label) && <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--ka-terracotta)] mb-4">{s.countdownCfg.countdown_label}</p>}
                  {s.countdownParts.isPast ? (
                    <p className="ka-serif italic text-2xl">{s.countdownCfg.after_event_message || t('countdown.afterFallback')}</p>
                  ) : (
                    <div className="grid grid-cols-4 gap-3">
                      {[
                        [s.countdownParts.days, t('countdown.days')],
                        [s.countdownParts.hours, t('countdown.hours')],
                        [s.countdownParts.mins, t('countdown.mins')],
                        [s.countdownParts.secs, t('countdown.secs')],
                      ].map(([num, unit]) => (
                        <div key={String(unit)} className="bg-[var(--ka-surface)] border border-[var(--ka-border)] rounded-2xl py-4">
                          <div className="ka-serif text-3xl sm:text-4xl font-bold text-[var(--ka-indigo)]">{String(num).padStart(2, '0')}</div>
                          <div className="text-[11px] font-bold uppercase text-[var(--ka-muted)]">{unit}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.section>
            )}

            {/* Welcome */}
            {s.hasWelcome && (
              <motion.section id="section-welcome" className="py-16 px-4" {...ATELIER_REVEAL}>
                <div className="max-w-3xl mx-auto bg-[var(--ka-surface)] border border-[var(--ka-border)] rounded-3xl p-8 sm:p-12 text-center relative">
                  <WoodblockCorners />
                  <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--ka-olive)]">{t('welcome.eyebrow')}</p>
                  {s.isNonEmpty(s.welcomeCfg.welcome_title) && <h2 className="ka-serif text-4xl text-[var(--ka-indigo)] font-bold my-2">{s.welcomeCfg.welcome_title}</h2>}
                  <KalamkariVineDivider className="mb-5" />
                  {s.isNonEmpty(s.welcomeMsgFallback) && <p className="text-sm sm:text-base text-[var(--ka-muted)] whitespace-pre-line">{s.welcomeMsgFallback}</p>}
                  {s.isNonEmpty(s.welcomeCfg.closing_note) && <p className="ka-serif italic text-xl text-[var(--ka-terracotta)] mt-5">{s.welcomeCfg.closing_note}</p>}
                </div>
              </motion.section>
            )}

            {/* Families */}
            {s.hasFamily && (
              <motion.section id="section-family" className="py-16 px-4 bg-[var(--ka-bg-alt)]" {...ATELIER_REVEAL}>
                <div className="max-w-5xl mx-auto">
                  <div className="text-center mb-10">
                    <h2 className="ka-serif text-4xl text-[var(--ka-indigo)] font-bold">{s.isNonEmpty(s.familyCfg.family_section_title) ? s.familyCfg.family_section_title : t('family.title')}</h2>
                    {s.isNonEmpty(s.familyCfg.family_section_subtitle || s.familyCfg.hosted_by) && (
                      <p className="text-sm text-[var(--ka-muted)] mt-2">{s.familyCfg.family_section_subtitle || s.familyCfg.hosted_by}</p>
                    )}
                    {s.isNonEmpty(s.familyCfg.request_line) && (
                      <p className="text-xs sm:text-sm text-[var(--ka-muted)] italic max-w-2xl mx-auto mt-1">{s.familyCfg.request_line}</p>
                    )}
                    <KalamkariVineDivider className="mt-3" />
                  </div>
                  {(s.hasP1 || s.hasP2) && (
                    <div className={`grid gap-6 mb-8 ${s.hasP1 && s.hasP2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 max-w-xl mx-auto'}`}>
                      {s.hasP1 && (
                        <div className="bg-[var(--ka-surface)] border border-[var(--ka-border)] rounded-2xl p-6 text-center relative">
                          <WoodblockCorners />
                          <p className="text-xs font-bold uppercase text-[var(--ka-terracotta)]">{s.isNonEmpty(s.familyCfg.side1_heading) ? s.familyCfg.side1_heading : t('family.side1')}</p>
                          <h3 className="ka-serif text-2xl font-bold text-[var(--ka-indigo)] mt-1">{s.familyCfg.partner1_family_name}</h3>
                          <p className="text-xs text-[var(--ka-muted)]">{s.familyCfg.partner1_family_city}</p>
                          {s.isNonEmpty(s.p1Parents) && <p className="ka-serif text-lg font-semibold mt-2">{s.p1Parents}</p>}
                        </div>
                      )}
                      {s.hasP2 && (
                        <div className="bg-[var(--ka-surface)] border border-[var(--ka-border)] rounded-2xl p-6 text-center relative">
                          <WoodblockCorners />
                          <p className="text-xs font-bold uppercase text-[var(--ka-terracotta)]">{s.isNonEmpty(s.familyCfg.side2_heading) ? s.familyCfg.side2_heading : t('family.side2')}</p>
                          <h3 className="ka-serif text-2xl font-bold text-[var(--ka-indigo)] mt-1">{s.familyCfg.partner2_family_name}</h3>
                          <p className="text-xs text-[var(--ka-muted)]">{s.familyCfg.partner2_family_city}</p>
                          {s.isNonEmpty(s.p2Parents) && <p className="ka-serif text-lg font-semibold mt-2">{s.p2Parents}</p>}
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
                        <div key={m.id || i} className="bg-[var(--ka-surface)] border border-[var(--ka-border)] rounded-2xl p-5 text-center">
                          {s.isNonEmpty(m.photo) && <img src={m.photo} alt={m.name} className="w-20 h-20 rounded-full object-cover mx-auto mb-3 border-2 border-[var(--ka-lotus)]" style={{ objectPosition: s.getImagePosition(`family.family_members.${i}.photo`, m.photo, '50% 20%') }} />}
                          <div className="ka-serif text-xl font-bold text-[var(--ka-indigo)]">{m.name}</div>
                          <div className="text-xs text-[var(--ka-muted)]">{m.relation}</div>
                        </div>
                      ))}
                    </div>
                  )}
                  {s.compliments.length > 0 && (
                    <div className="bg-[var(--ka-surface)] border border-[var(--ka-border)] rounded-xl p-4 text-center text-sm text-[var(--ka-muted)]">
                      <p className="text-xs font-bold uppercase tracking-wider text-[var(--ka-terracotta)] mb-1">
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
              <motion.section id="section-story" className="py-16 px-4" {...ATELIER_REVEAL}>
                <div className="max-w-5xl mx-auto">
                  <div className="text-center mb-10">
                    <h2 className="ka-serif text-4xl text-[var(--ka-indigo)] font-bold">{s.isNonEmpty(s.storyCfg.story_title) ? s.storyCfg.story_title : t('story.title')}</h2>
                    {s.isNonEmpty(s.storyCfg.story_subtitle) && (
                      <p className="text-sm text-[var(--ka-muted)] mt-2">{s.storyCfg.story_subtitle}</p>
                    )}
                    <KalamkariVineDivider className="mt-3" />
                  </div>
                  {s.storyParas.length > 0 && (
                    <div className="max-w-2xl mx-auto space-y-4 text-center text-sm sm:text-base text-[var(--ka-muted)] mb-10">
                      {s.storyParas.map((p, i) => <p key={i}>{p}</p>)}
                    </div>
                  )}
                  {s.milestones.length > 0 && (
                    <>
                      {s.isNonEmpty(s.storyCfg.milestones_heading) && (
                        <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--ka-terracotta)] text-center mb-5">{s.storyCfg.milestones_heading}</p>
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
                          <div key={m.id || i} className="bg-[var(--ka-surface)] border border-[var(--ka-border)] rounded-2xl overflow-hidden">
                            {s.isNonEmpty(m.photo) && <img src={m.photo} alt={m.label || 'Milestone'} className="w-full h-44 object-cover" style={{ objectPosition: s.getImagePosition(`story.milestones.${i}.photo`, m.photo, '50% 25%') }} />}
                            <div className="p-5">
                              <p className="text-[11px] font-bold uppercase text-[var(--ka-terracotta)]">{m.date}</p>
                              <h3 className="ka-serif text-2xl font-bold text-[var(--ka-indigo)] my-1">{m.label}</h3>
                              <p className="text-xs text-[var(--ka-muted)]">{m.description}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </motion.section>
            )}

            {/* Events — Woodblock Keepsake Cards */}
            {s.hasEvents && (
              <section id="section-events" className="py-16 px-4 bg-[var(--ka-bg-alt)]">
                <div className="max-w-5xl mx-auto">
                  <div className="text-center mb-10">
                    <h2 className="ka-serif text-4xl text-[var(--ka-indigo)] font-bold">{s.isNonEmpty(s.custom.events_section?.events_title) ? s.custom.events_section.events_title : t('events.title')}</h2>
                    {s.isNonEmpty(s.custom.events_section?.events_subtitle) && (
                      <p className="text-sm text-[var(--ka-muted)] mt-2">{s.custom.events_section.events_subtitle}</p>
                    )}
                    <KalamkariVineDivider className="mt-3" />
                  </div>
                  <div className={`grid gap-8 ${s.visibleEvents.length === 1 ? 'grid-cols-1 max-w-lg mx-auto' : 'grid-cols-1 md:grid-cols-2'}`}>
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
                        <motion.article key={ev.id || i} className="bg-[var(--ka-surface)] border-2 border-[var(--ka-border)] rounded-2xl overflow-hidden flex flex-col justify-between relative shadow-md" {...ATELIER_REVEAL}>
                          <div className="h-52 overflow-hidden">
                            <img
                              src={posterSrc}
                              alt={ev.name || ev.title}
                              className="w-full h-full object-cover"
                              style={{ objectPosition: s.getEventImagePosition(ev, i, posterSrc, '50% 25%') }}
                            />
                          </div>
                          <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
                            <div>
                              <span className="inline-block px-2.5 py-0.5 rounded bg-[var(--ka-bg-alt)] text-[10px] font-bold uppercase text-[var(--ka-terracotta)]">
                                0{i + 1} • {ev.subtitle}
                              </span>
                              <h3 className="ka-serif text-2xl font-bold text-[var(--ka-indigo)] mt-2">{ev.name || ev.title}</h3>
                              {s.isNonEmpty(ev.description) && <p className="text-xs text-[var(--ka-muted)] mt-1">{ev.description}</p>}
                              <div className="text-xs space-y-1 mt-3 text-[var(--ka-muted)]">
                                <div><strong>{t('events.dateLabel')}:</strong> {s.formatFriendlyDate(ev.eventDate || ev.date, s.lang)} • {s.formatEventTimeRange(ev)}</div>
                                <div><strong>{t('events.venueLabel')}:</strong> {ev.venueName || ev.venue} {displayAddr ? `(${displayAddr})` : ''}</div>
                                {s.isNonEmpty(ev.dressCode) && <div className="text-[var(--ka-olive)] font-semibold">🪷 {ev.dressCode}</div>}
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-2 pt-3">
                              {canShowMap && <a href={mapsHref} target="_blank" rel="noopener noreferrer" className="ka-btn ka-btn-indigo py-2 px-4 text-[10px]">{t('events.openMaps')}</a>}
                              <button type="button" onClick={() => s.downloadIcs(ev)} className="ka-btn ka-btn-outline py-2 px-4 text-[10px]">{t('events.addCalendar')}</button>
                            </div>
                          </div>
                        </motion.article>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* Gallery — Pinboard */}
            {s.hasGallery && (
              <motion.section id="section-gallery" className="py-16 px-4" {...ATELIER_REVEAL}>
                <div className="max-w-5xl mx-auto">
                  <div className="text-center mb-6">
                    <h2 className="ka-serif text-4xl text-[var(--ka-indigo)] font-bold">{s.isNonEmpty(s.galleryCfg.gallery_title) ? s.galleryCfg.gallery_title : t('gallery.title')}</h2>
                    {s.isNonEmpty(s.galleryCfg.gallery_subtitle) && (
                      <p className="text-sm text-[var(--ka-muted)] mt-2">{s.galleryCfg.gallery_subtitle}</p>
                    )}
                  </div>
                  {s.rawAlbums.length > 0 && (
                    <div className="flex flex-wrap justify-center gap-2 mb-8">
                      <button type="button" onClick={() => s.setActiveAlbum('All')} className={`px-4 py-1.5 rounded-full text-xs font-bold ${s.activeAlbum === 'All' ? 'bg-[var(--ka-indigo)] text-white' : 'bg-[var(--ka-bg-alt)]'}`}>{t('gallery.allAlbum')}</button>
                      {s.rawAlbums.map((a, idx) => (
                        <button key={a.id || idx} type="button" onClick={() => s.setActiveAlbum(a.album_name)} className={`px-4 py-1.5 rounded-full text-xs font-bold ${s.activeAlbum === a.album_name ? 'bg-[var(--ka-indigo)] text-white' : 'bg-[var(--ka-bg-alt)]'}`}>{a.album_name}</button>
                      ))}
                    </div>
                  )}
                  <div
                    className={`grid gap-6 ${
                      s.filteredPhotos.length === 1
                        ? 'grid-cols-1 max-w-md mx-auto'
                        : s.filteredPhotos.length === 2
                        ? 'grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto'
                        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                    }`}
                  >
                    {s.filteredPhotos.map((p, idx) => (
                      <figure key={p.id || idx} tabIndex={0} role="button" onClick={() => s.setLightboxIdx(idx)} className="cursor-pointer bg-[var(--ka-surface)] p-3 border border-[var(--ka-border)] rounded-xl shadow-sm">
                        <img
                          src={p.image}
                          alt={p.caption || 'Memory'}
                          className="w-full h-56 object-cover rounded-lg"
                          style={{ objectPosition: s.getGalleryImagePosition(p, idx) }}
                          loading="lazy"
                        />
                        {s.isNonEmpty(p.caption) && <figcaption className="text-xs text-center text-[var(--ka-muted)] pt-2">{p.caption}</figcaption>}
                      </figure>
                    ))}
                  </div>
                </div>
              </motion.section>
            )}

            {/* Video */}
            {s.hasVideo && (
              <motion.section id="section-video" className="py-14 px-4 bg-[var(--ka-bg-alt)]" {...ATELIER_REVEAL}>
                <div className="max-w-5xl mx-auto">
                  <h2 className="ka-serif text-4xl text-[var(--ka-indigo)] font-bold text-center mb-2">{s.isNonEmpty(s.videoCfg.video_section_title) ? s.videoCfg.video_section_title : t('video.title')}</h2>
                  {s.isNonEmpty(s.videoCfg.video_subtitle) && (
                    <p className="text-sm text-[var(--ka-muted)] text-center mb-8">{s.videoCfg.video_subtitle}</p>
                  )}
                  <div
                    className={`${s.isNonEmpty(s.videoCfg.video_subtitle) ? '' : 'mt-6 '} ${
                      s.rawVideos.length === 1
                        ? 'max-w-xl mx-auto'
                        : 'grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto'
                    }`}
                  >
                    {s.rawVideos.map((vid, idx) => (
                      <div key={vid.id || idx} className="bg-[var(--ka-surface)] rounded-2xl overflow-hidden border border-[var(--ka-border)]">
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
                            <span className="w-12 h-12 rounded-full bg-[var(--ka-terracotta)] text-white flex items-center justify-center">▶</span>
                          </span>
                        </button>
                        <div className="p-4 ka-serif text-xl font-bold text-[var(--ka-indigo)]">{vid.video_title}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.section>
            )}

            {/* RSVP */}
            {s.hasRsvp && (
              <motion.section id="section-rsvp" className="py-16 px-4" {...ATELIER_REVEAL}>
                <div className="max-w-xl mx-auto bg-[var(--ka-surface)] border-2 border-[var(--ka-border)] rounded-3xl p-8 text-center relative">
                  <WoodblockCorners />
                  <h2 className="ka-serif text-3xl font-bold text-[var(--ka-indigo)] mb-2">{s.isNonEmpty(s.rsvpCfg.rsvp_title) ? s.rsvpCfg.rsvp_title : t('rsvp.title')}</h2>
                  {s.isNonEmpty(s.rsvpCfg.rsvp_intro) && <p className="text-sm text-[var(--ka-muted)] mb-5">{s.rsvpCfg.rsvp_intro}</p>}
                  {s.rsvpSubmitted ? (
                    <div className="space-y-3">
                      <p className="ka-serif text-2xl text-[var(--ka-olive)]">{t('rsvp.confirmedTitle')}</p>
                      <button type="button" onClick={() => s.setRsvpSubmitted(false)} className="ka-btn ka-btn-outline">{t('rsvp.modifyBtn')}</button>
                    </div>
                  ) : (
                    <form onSubmit={s.handleRsvpSubmit} className="space-y-3 text-left">
                      {s.rsvpHousehold ? (
                        <div className="p-3 bg-[var(--ka-bg-alt)] rounded-xl font-bold">{s.rsvpHousehold.householdName}</div>
                      ) : (
                        <div className="space-y-2.5">
                          <input
                            type="text"
                            required
                            value={s.rsvpGuestName}
                            onChange={(e) => s.setRsvpGuestName(e.target.value)}
                            placeholder={t('rsvp.namePlaceholder')}
                            className="w-full px-4 py-2.5 rounded-xl border border-[var(--ka-border)] bg-[var(--ka-bg)] text-sm"
                          />
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <input
                              type="tel"
                              value={s.rsvpPhone}
                              onChange={(e) => s.setRsvpPhone(e.target.value)}
                              placeholder={t('rsvp.phonePlaceholder')}
                              className="w-full px-4 py-2.5 rounded-xl border border-[var(--ka-border)] bg-[var(--ka-bg)] text-sm"
                            />
                            <input
                              type="email"
                              value={s.rsvpEmail}
                              onChange={(e) => s.setRsvpEmail(e.target.value)}
                              placeholder={t('rsvp.emailPlaceholder')}
                              className="w-full px-4 py-2.5 rounded-xl border border-[var(--ka-border)] bg-[var(--ka-bg)] text-sm"
                            />
                          </div>
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                        <button
                          type="button"
                          onClick={() => s.setRsvpAttending(true)}
                          className={`py-2 px-3 rounded-xl border transition cursor-pointer ${
                            s.rsvpAttending
                              ? 'border-[var(--ka-indigo)] bg-[var(--ka-indigo)] text-white'
                              : 'border-[var(--ka-border)] bg-[var(--ka-bg)] text-[var(--ka-indigo)]'
                          }`}
                        >
                          ✓ {t('rsvp.attendingLabel')}
                        </button>
                        <button
                          type="button"
                          onClick={() => s.setRsvpAttending(false)}
                          className={`py-2 px-3 rounded-xl border transition cursor-pointer ${
                            !s.rsvpAttending
                              ? 'border-[var(--ka-indigo)] bg-[var(--ka-indigo)] text-white'
                              : 'border-[var(--ka-border)] bg-[var(--ka-bg)] text-[var(--ka-indigo)]'
                          }`}
                        >
                          ✕ {t('rsvp.regretsLabel')}
                        </button>
                      </div>
                      {s.rsvpAttending &&
                        s.rsvpEvents.map((ev) => (
                          <div key={ev.id || ev.key} className="flex items-center justify-between p-2.5 border border-[var(--ka-border)] rounded-xl text-xs">
                            <span>{ev.name || ev.title}</span>
                            <div className="flex gap-3">
                              <label><input type="radio" checked={ev.id ? s.rsvpAttendance[ev.id] !== false : true} onChange={() => ev.id && s.setRsvpAttendance((p) => ({ ...p, [ev.id!]: true }))} /> {t('rsvp.attending')}</label>
                              <label><input type="radio" checked={ev.id ? s.rsvpAttendance[ev.id] === false : false} onChange={() => ev.id && s.setRsvpAttendance((p) => ({ ...p, [ev.id!]: false }))} /> {t('rsvp.unable')}</label>
                            </div>
                          </div>
                        ))}
                      {s.rsvpCfg.ask_message_to_couple !== false && (
                        <textarea rows={2} value={s.rsvpMessage} onChange={(e) => s.setRsvpMessage(e.target.value)} placeholder={t('rsvp.msgLabel')} className="w-full p-2.5 rounded-xl border border-[var(--ka-border)] bg-[var(--ka-bg)] text-sm" />
                      )}
                      {s.rsvpError && <p className="text-xs text-red-700 font-bold">{s.rsvpError}</p>}
                      <button type="submit" disabled={s.rsvpBusy} className="ka-btn ka-btn-terracotta w-full">{t('rsvp.submitBtn')}</button>
                    </form>
                  )}
                </div>
              </motion.section>
            )}

            {/* Guest Info & Contacts */}
            {(s.hasGuestInfo || s.hasContact) && (
              <section id="section-guest_info" className="py-16 px-4 bg-[var(--ka-bg-alt)]">
                <div className={`grid gap-8 ${s.hasGuestInfo && s.hasContact ? 'max-w-5xl mx-auto grid-cols-1 lg:grid-cols-2' : 'max-w-2xl mx-auto grid-cols-1'}`}>
                  {s.hasGuestInfo && (
                    <div>
                      <h2 className="ka-serif text-3xl font-bold text-[var(--ka-indigo)] mb-2">{s.isNonEmpty(s.giCfg.guest_info_title) ? s.giCfg.guest_info_title : t('guestInfo.title')}</h2>
                      {s.isNonEmpty(s.giCfg.guest_info_subtitle) && <p className="text-sm text-[var(--ka-muted)] mb-4">{s.giCfg.guest_info_subtitle}</p>}
                      <div className="space-y-3">
                        {s.infoBlocks.map((b, idx) => (
                          <div key={b.id || idx} className="bg-[var(--ka-surface)] border border-[var(--ka-border)] rounded-xl overflow-hidden">
                            <button type="button" onClick={() => s.setOpenAccIdx(s.openAccIdx === idx ? -1 : idx)} className="w-full px-5 py-3.5 text-left font-bold flex justify-between">
                              <span>{b.title}</span>
                              <span>{s.openAccIdx === idx ? '−' : '+'}</span>
                            </button>
                            {s.openAccIdx === idx && <p className="px-5 pb-4 text-xs sm:text-sm text-[var(--ka-muted)]">{b.body}</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {s.hasContact && (
                    <div id="section-contact">
                      <h2 className="ka-serif text-3xl font-bold text-[var(--ka-indigo)] mb-2">{s.isNonEmpty(s.contactCfg.contact_title) ? s.contactCfg.contact_title : t('contact.title')}</h2>
                      {s.isNonEmpty(s.contactCfg.contact_subtitle) && <p className="text-sm text-[var(--ka-muted)] mb-4">{s.contactCfg.contact_subtitle}</p>}
                      <div className="space-y-3">
                        {s.contacts.map((ct, i) => {
                          const tel = String(ct.phone || '').replace(/[^+\d]/g, '');
                          const wa = String(ct.whatsapp || '').replace(/\D/g, '');
                          return (
                            <div key={ct.id || i} className="bg-[var(--ka-surface)] border border-[var(--ka-border)] rounded-xl p-4 flex items-center justify-between gap-3">
                              <div>
                                <div className="text-[10px] font-bold uppercase text-[var(--ka-terracotta)]">{ct.label}</div>
                                <div className="ka-serif text-xl font-bold text-[var(--ka-indigo)]">{ct.name}</div>
                                <div className="text-xs text-[var(--ka-muted)]">{ct.phone}</div>
                              </div>
                              <div className="flex gap-2">
                                {tel && <a href={`tel:${tel}`} className="ka-btn ka-btn-outline py-1.5 px-3 text-[10px]">{t('contact.callBtn')}</a>}
                                {wa && <a href={s.safeHref(`https://wa.me/${wa}`)} target="_blank" rel="noopener noreferrer" className="ka-btn ka-btn-indigo py-1.5 px-3 text-[10px]">WA</a>}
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
                    <h2 className="ka-serif text-4xl font-bold text-[var(--ka-indigo)]">{s.isNonEmpty(s.gbCfg.guestbook_title) ? s.gbCfg.guestbook_title : t('guestbook.title')}</h2>
                    {s.isNonEmpty(s.gbCfg.guestbook_subtitle) && <p className="text-sm text-[var(--ka-muted)] mt-2">{s.gbCfg.guestbook_subtitle}</p>}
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
                          <article key={w.id || idx} className="bg-[var(--ka-surface)] border border-[var(--ka-border)] rounded-2xl p-5">
                            <p className="text-sm mb-3">&ldquo;{w.message}&rdquo;</p>
                            <div className="flex items-center justify-between">
                              <strong className="ka-serif text-lg text-[var(--ka-indigo)]">{w.name}</strong>
                              {w.pendingApproval && <span className="text-[10px] px-2 py-0.5 rounded bg-amber-100 text-amber-800">Pending</span>}
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                    {s.allowWishes && (
                      <div className="bg-[var(--ka-surface)] border border-[var(--ka-border)] rounded-2xl p-6">
                        <h3 className="ka-serif text-2xl font-bold text-[var(--ka-indigo)] mb-3">{t('guestbook.leaveTitle')}</h3>
                        <form onSubmit={s.handleWishSubmit} className="space-y-3">
                          <input value={s.wishName} onChange={(e) => s.setWishName(e.target.value)} placeholder={t('guestbook.yourName')} className="w-full p-2.5 text-sm rounded border border-[var(--ka-border)]" required />
                          <input value={s.wishRel} onChange={(e) => s.setWishRel(e.target.value)} placeholder={t('guestbook.relationOpt')} className="w-full p-2.5 text-sm rounded border border-[var(--ka-border)]" />
                          <textarea rows={3} value={s.wishMsg} onChange={(e) => s.setWishMsg(e.target.value)} placeholder={t('guestbook.yourWish')} className="w-full p-2.5 text-sm rounded border border-[var(--ka-border)]" required />
                          <button type="submit" className="ka-btn ka-btn-terracotta w-full">{t('guestbook.sendBtn')}</button>
                          {s.wishStatus && <p className="text-xs text-[var(--ka-terracotta)] font-bold">{s.wishStatus}</p>}
                        </form>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}
          </main>

          <footer id="section-footer" className="bg-[#1E3D58] text-[#FCF8EE] py-12 px-4 text-center">
            <h2 className="ka-serif text-3xl mb-1">{s.footerNames}</h2>
            {s.isNonEmpty(s.footerCfg.footer_message) && <p className="ka-serif italic opacity-80 mb-2">&ldquo;{s.footerCfg.footer_message}&rdquo;</p>}
            <FooterSocialLinks
              links={s.footerSocialLinks}
              className="flex items-center justify-center gap-3 my-4"
              itemClassName="w-9 h-9 rounded-full border border-[#FCF8EE]/35 text-[#FCF8EE] flex items-center justify-center hover:bg-white/10 transition"
            />
            {s.showBranding && <p className="text-[11px] opacity-60">{t('branding.footerLine')}</p>}
          </footer>

          {(s.safeAudioUrl || s.previewMode) && (
            <FloatingMusicButton
              playing={s.musicPlaying}
              label={s.musicPlaying ? 'Pause Bansuri' : s.musicTitle}
              musicTitle={s.musicTitle}
              onClick={() => s.toggleMusic()}
              buttonClassName="ka-btn ka-btn-indigo py-2 px-4 text-xs shadow-xl"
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
