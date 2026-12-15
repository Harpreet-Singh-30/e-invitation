import { motion } from 'framer-motion';
import type { TemplateData } from '../adapter';
import { useMasterWeddingState } from '../common/useMasterWeddingState';
import { SharedLightboxModal, SharedVideoModal } from '../common/MediaModals';
import FloatingMusicButton from '../common/FloatingMusicButton';
import FooterSocialLinks from '../common/FooterSocialLinks';
import { EVENT_DEFAULT_ARTWORK_PHOTOS } from '../royal-jaipur/RoyalOrnaments';
import { CoutureLotusRule, EditorialMonogramSeal, PrintRegistrationMarks } from './EditorialMotifs';
import './template.css';

const EDITORIAL_PRESETS = [
  'maroon-gold',
  'royal-blue-silver',
  'emerald-champagne',
  'blush-rosegold',
  'obsidian-champagne',
  'sindoor-cream',
  'sage-travertine',
  'espresso-silk',
] as const;

const ISSUE_REVEAL = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 'some' as const },
  transition: { duration: 0.65, ease: [0.16, 1, 0.3, 1] as const },
};

const HERO_DEFAULT = '/images/royal-jaipur/amber-fort-portrait.jpg';

/**
 * Udaipur Editorial — Vogue Wedding / Harper's Bazaar Collector's Issue aesthetic.
 * Minimal Swiss magazine grids, monochrome/ivory contrast, asymmetric lookbook plates,
 * and drop-cap prose built over the complete Master Wedding data schema.
 */
export default function UdaipurEditorialTemplate({ data }: { data: TemplateData }) {
  const s = useMasterWeddingState(data, {
    defaultHeroPhoto: HERO_DEFAULT,
    defaultPreset: 'maroon-gold',
    allowedPresets: EDITORIAL_PRESETS,
    revealDelayMs: 680,
  });

  const { t, heroCfg, coupleLine, p1, p2 } = s;

  return (
    <div
      className="ih-udaipur-editorial"
      data-theme={s.themePreset}
      lang={s.lang}
      data-entered={s.curtainOpen ? 'true' : undefined}
    >
      {s.previewMode && data.previewWatermark !== '' && (
        <div className="ue-watermark" aria-live="polite">
          {data.previewWatermark || t('preview.watermark')}
        </div>
      )}

      {/* Collector's Issue Split Magazine Cover */}
      {!s.curtainOpen && (
        <section
          className={`ue-cover ${s.isOpeningDoor ? 'is-opening' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label="Editorial Wedding Cover"
        >
          <div className="ue-cover-left flex flex-col justify-between p-8 sm:p-12 border-r border-white/10">
            <div className="flex items-center justify-between ue-mono text-[10px] tracking-[0.26em] uppercase text-[#D9C39B]">
              <span>ISSUE NO. 01</span>
              <span>{s.weddingCity || 'UDAIPUR'}</span>
            </div>

            <div className="my-auto py-8 space-y-5">
              <EditorialMonogramSeal p1Initial={s.unicodeInitial(p1, 'A')} p2Initial={s.unicodeInitial(p2, 'M')} />
              {s.isNonEmpty(heroCfg.intro_line) && (
                <p className="ue-mono text-[10px] tracking-[0.28em] uppercase text-[#D9C39B]/80">{heroCfg.intro_line}</p>
              )}
              <h1 className="ue-serif text-5xl sm:text-6xl lg:text-7xl font-normal leading-[0.95] text-[#FAF7F2]">
                {p1}
                {p2 ? (
                  <>
                    <span className="block italic text-[#D9C39B] text-4xl sm:text-5xl my-1">&amp;</span>
                    {p2}
                  </>
                ) : null}
              </h1>
              {s.isNonEmpty(heroCfg.tagline || data.couple?.tagline) && (
                <p className="ue-serif italic text-lg sm:text-xl text-white/75 max-w-sm">
                  &ldquo;{heroCfg.tagline || data.couple?.tagline}&rdquo;
                </p>
              )}
              <div className="pt-2">
                <button type="button" onClick={s.handleOpenInvitation} className="ue-cover-cta">
                  <span>{t('curtain.openCta')}</span>
                  <span>→</span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between ue-mono text-[10px] tracking-[0.22em] uppercase text-white/50">
              <span>{s.isNonEmpty(s.weddingDate) ? s.formatFriendlyDate(s.weddingDate, s.lang) : 'SPECIAL EDITION'}</span>
              <span>COLLECTOR&apos;S ARCHIVE</span>
            </div>
          </div>

          <div className="ue-cover-right hidden md:block relative overflow-hidden">
            <img
              src={s.heroPhotoSrc}
              alt={coupleLine}
              className="w-full h-full object-cover"
              style={{ objectPosition: s.heroPhotoPosition }}
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = '/images/royal-jaipur/hero-couple.jpg';
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/20" />
            <span className="ue-mono absolute bottom-6 right-8 text-[10px] tracking-[0.26em] uppercase text-[#FAF7F2]/80">
              PLATE 00 • COVER PORTRAIT
            </span>
          </div>
        </section>
      )}

      {s.curtainOpen && (
        <>
          {/* Magazine Masthead Nav */}
          <header className="ue-masthead">
            <div className="max-w-6xl mx-auto px-5 py-3 flex items-center justify-between gap-4">
              <a href="#section-hero" className="ue-serif text-xl sm:text-2xl tracking-wide text-[var(--ue-ink)]">
                {coupleLine || 'The Wedding Issue'}
              </a>
              <nav className="hidden lg:flex items-center gap-6" aria-label="Main navigation">
                {s.navItems.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className="ue-mono text-[10px] tracking-[0.2em] uppercase text-[var(--ue-muted)] hover:text-[var(--ue-ink)] transition-colors"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
              <div className="flex items-center gap-3">
                {s.hasRsvp && (
                  <a href="#section-rsvp" className="ue-btn ue-btn-ink py-2 px-4 text-[10px]">
                    {t('hero.rsvpCta')}
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => s.setMobileNavOpen((v) => !v)}
                  className="lg:hidden ue-mono text-xs px-2.5 py-1.5 border border-[var(--ue-border)]"
                  aria-label="Menu"
                >
                  {s.mobileNavOpen ? 'CLOSE' : 'INDEX'}
                </button>
              </div>
            </div>
            {s.mobileNavOpen && (
              <div className="lg:hidden border-t border-[var(--ue-border)] px-5 py-4 grid grid-cols-2 gap-3 bg-[var(--ue-bg)]">
                {s.navItems.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={() => s.setMobileNavOpen(false)}
                    className="ue-mono text-[11px] tracking-[0.16em] uppercase text-[var(--ue-ink)] py-1 border-b border-[var(--ue-border)]"
                  >
                    {item.label}
                  </a>
                ))}
              </div>
            )}
          </header>

          <main>
            {/* Asymmetric Editorial Hero Spread */}
            <section id="section-hero" className="border-b border-[var(--ue-border)]">
              <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 min-h-[calc(100vh-58px)]">
                <div className="lg:col-span-5 p-6 sm:p-12 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[var(--ue-border)] relative">
                  <PrintRegistrationMarks />
                  <div className="flex items-center justify-between ue-mono text-[10px] tracking-[0.24em] uppercase text-[var(--ue-muted)]">
                    <span>{heroCfg.blessing_line || 'SHUBH VIVAAH'}</span>
                    <span>VOL. 2027</span>
                  </div>

                  <div className="py-10 space-y-4">
                    {s.isNonEmpty(heroCfg.intro_line) && (
                      <p className="ue-mono text-[10px] tracking-[0.26em] uppercase text-[var(--ue-accent)]">{heroCfg.intro_line}</p>
                    )}
                    <h1 className="ue-serif text-5xl sm:text-6xl xl:text-7xl font-normal leading-[0.95] tracking-tight">
                      {p1}
                      {p2 ? (
                        <>
                          <span className="block italic text-[var(--ue-accent)] text-4xl sm:text-5xl my-1">&amp;</span>
                          {p2}
                        </>
                      ) : null}
                    </h1>
                    {(s.isNonEmpty(heroCfg.partner1_full_name) || s.isNonEmpty(heroCfg.partner2_full_name)) && (
                      <p className="ue-mono text-[10px] tracking-[0.18em] uppercase text-[var(--ue-muted)]">
                        {[heroCfg.partner1_full_name, heroCfg.partner2_full_name].filter(s.isNonEmpty).join('  •  ')}
                      </p>
                    )}
                    {s.isNonEmpty(heroCfg.tagline || data.couple?.tagline) && (
                      <p className="ue-serif italic text-xl text-[var(--ue-muted)] pt-2">
                        &ldquo;{heroCfg.tagline || data.couple?.tagline}&rdquo;
                      </p>
                    )}
                    {s.isNonEmpty(heroCfg.invite_line) && (
                      <p className="text-sm text-[var(--ue-muted)] leading-relaxed">{heroCfg.invite_line}</p>
                    )}
                    <div className="flex flex-wrap gap-3 pt-4">
                      {s.hasEvents && (
                        <a href="#section-events" className="ue-btn ue-btn-ink">
                          {t('hero.exploreCta')} →
                        </a>
                      )}
                      {s.hasRsvp && (
                        <a href="#section-rsvp" className="ue-btn ue-btn-outline">
                          {t('hero.rsvpCta')}
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-[var(--ue-border)] ue-mono text-[10px] tracking-[0.2em] uppercase text-[var(--ue-muted)]">
                    <span>{s.isNonEmpty(s.weddingDate) ? s.formatFriendlyDate(s.weddingDate, s.lang) : ''}</span>
                    <span>{s.weddingCity}</span>
                    {s.isNonEmpty(heroCfg.hashtag) && <span className="text-[var(--ue-accent)]">{heroCfg.hashtag}</span>}
                  </div>
                </div>

                <div className="lg:col-span-7 p-5 sm:p-10 bg-[var(--ue-bg-alt)] flex items-center justify-center relative">
                  <figure className="relative w-full max-w-xl aspect-[4/5] bg-[var(--ue-surface)] p-3 sm:p-4 border border-[var(--ue-border)] shadow-xl">
                    <PrintRegistrationMarks />
                    <img
                      src={s.heroPhotoSrc}
                      alt={coupleLine}
                      className="w-full h-full object-cover"
                      style={{ objectPosition: s.heroPhotoPosition }}
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = '/images/royal-jaipur/hero-couple.jpg';
                      }}
                    />
                    <figcaption className="ue-mono text-[9px] tracking-[0.24em] uppercase text-[var(--ue-muted)] pt-3 flex justify-between">
                      <span>FIG. 01 — PORTRAIT</span>
                      <span>{s.weddingCity || 'INDIA'}</span>
                    </figcaption>
                  </figure>
                </div>
              </div>
            </section>

            {/* Swiss Grid Timepiece Countdown */}
            {s.hasCountdown && (
              <motion.section id="section-countdown" className="border-b border-[var(--ue-border)] py-12 px-5" {...ISSUE_REVEAL}>
                <div className="max-w-4xl mx-auto text-center">
                  {s.isNonEmpty(s.countdownCfg.countdown_label) && (
                    <p className="ue-mono text-[10px] tracking-[0.28em] uppercase text-[var(--ue-accent)] mb-6">
                      {s.countdownCfg.countdown_label}
                    </p>
                  )}
                  {s.countdownParts.isPast ? (
                    <p className="ue-serif italic text-2xl">{s.countdownCfg.after_event_message || t('countdown.afterFallback')}</p>
                  ) : (
                    <div className="grid grid-cols-4 divide-x divide-[var(--ue-border)] border border-[var(--ue-border)] bg-[var(--ue-surface)]">
                      {[
                        [s.countdownParts.days, t('countdown.days')],
                        [s.countdownParts.hours, t('countdown.hours')],
                        [s.countdownParts.mins, t('countdown.mins')],
                        [s.countdownParts.secs, t('countdown.secs')],
                      ].map(([num, unit]) => (
                        <div key={String(unit)} className="py-5 sm:py-7 px-2">
                          <div className="ue-serif text-3xl sm:text-5xl font-normal">{String(num).padStart(2, '0')}</div>
                          <div className="ue-mono text-[9px] sm:text-[10px] tracking-[0.22em] uppercase text-[var(--ue-muted)] mt-1">
                            {unit}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.section>
            )}

            {/* Editor's Letter / Welcome Note with Drop Cap */}
            {s.hasWelcome && (
              <motion.section id="section-welcome" className="py-16 sm:py-24 px-5 border-b border-[var(--ue-border)]" {...ISSUE_REVEAL}>
                <div className="max-w-3xl mx-auto">
                  <p className="ue-mono text-[10px] tracking-[0.26em] uppercase text-[var(--ue-accent)] text-center mb-3">
                    01 • {t('welcome.eyebrow')}
                  </p>
                  {s.isNonEmpty(s.welcomeCfg.welcome_title) && (
                    <h2 className="ue-serif text-4xl sm:text-5xl text-center font-normal mb-6">{s.welcomeCfg.welcome_title}</h2>
                  )}
                  <CoutureLotusRule className="mb-8" />
                  {s.isNonEmpty(s.welcomeMsgFallback) && (
                    <div className="ue-dropcap text-base sm:text-lg leading-relaxed text-[var(--ue-muted)] whitespace-pre-line">
                      {s.welcomeMsgFallback}
                    </div>
                  )}
                  {s.isNonEmpty(s.welcomeCfg.closing_note) && (
                    <p className="ue-serif italic text-2xl text-[var(--ue-ink)] mt-8 text-right">— {s.welcomeCfg.closing_note}</p>
                  )}
                </div>
              </motion.section>
            )}

            {/* Families House Diptych */}
            {s.hasFamily && (
              <motion.section id="section-family" className="py-16 sm:py-24 px-5 bg-[var(--ue-bg-alt)] border-b border-[var(--ue-border)]" {...ISSUE_REVEAL}>
                <div className="max-w-6xl mx-auto">
                  <div className="text-center mb-12">
                    <p className="ue-mono text-[10px] tracking-[0.26em] uppercase text-[var(--ue-accent)] mb-2">
                      02 • {t('family.eyebrow')}
                    </p>
                    <h2 className="ue-serif text-4xl sm:text-5xl font-normal">
                      {s.isNonEmpty(s.familyCfg.family_section_title) ? s.familyCfg.family_section_title : t('family.title')}
                    </h2>
                    {s.isNonEmpty(s.familyCfg.family_section_subtitle || s.familyCfg.hosted_by) && (
                      <p className="text-sm text-[var(--ue-muted)] mt-2">
                        {s.familyCfg.family_section_subtitle || s.familyCfg.hosted_by}
                      </p>
                    )}
                    {s.isNonEmpty(s.familyCfg.request_line) && (
                      <p className="text-xs sm:text-sm text-[var(--ue-muted)] italic max-w-2xl mx-auto mt-2">
                        {s.familyCfg.request_line}
                      </p>
                    )}
                  </div>

                  {(s.hasP1 || s.hasP2) && (
                    <div
                      className={`grid border border-[var(--ue-border)] bg-[var(--ue-surface)] mb-10 ${
                        s.hasP1 && s.hasP2
                          ? 'grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[var(--ue-border)]'
                          : 'grid-cols-1 max-w-xl mx-auto text-center'
                      }`}
                    >
                      {s.hasP1 && (
                        <div className="p-8 sm:p-10 relative">
                          <PrintRegistrationMarks />
                          <p className="ue-mono text-[10px] tracking-[0.22em] uppercase text-[var(--ue-accent)] mb-3">
                            {s.isNonEmpty(s.familyCfg.side1_heading) ? s.familyCfg.side1_heading : t('family.side1')}
                          </p>
                          <h3 className="ue-serif text-3xl mb-1">{s.familyCfg.partner1_family_name}</h3>
                          <p className="ue-mono text-[10px] tracking-[0.18em] uppercase text-[var(--ue-muted)] mb-4">
                            {s.familyCfg.partner1_family_city}
                          </p>
                          {s.isNonEmpty(s.p1Parents) && <p className="ue-serif text-xl italic">{s.p1Parents}</p>}
                        </div>
                      )}
                      {s.hasP2 && (
                        <div className="p-8 sm:p-10 relative">
                          <PrintRegistrationMarks />
                          <p className="ue-mono text-[10px] tracking-[0.22em] uppercase text-[var(--ue-accent)] mb-3">
                            {s.isNonEmpty(s.familyCfg.side2_heading) ? s.familyCfg.side2_heading : t('family.side2')}
                          </p>
                          <h3 className="ue-serif text-3xl mb-1">{s.familyCfg.partner2_family_name}</h3>
                          <p className="ue-mono text-[10px] tracking-[0.18em] uppercase text-[var(--ue-muted)] mb-4">
                            {s.familyCfg.partner2_family_city}
                          </p>
                          {s.isNonEmpty(s.p2Parents) && <p className="ue-serif text-xl italic">{s.p2Parents}</p>}
                        </div>
                      )}
                    </div>
                  )}

                  {s.familyMembers.length > 0 && (
                    <div
                      className={`grid gap-6 mb-8 ${
                        s.familyMembers.length === 1
                          ? 'grid-cols-1 max-w-md mx-auto'
                          : s.familyMembers.length === 2
                          ? 'grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto'
                          : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                      }`}
                    >
                      {s.familyMembers.map((m, i) => (
                        <div key={m.id || i} className="bg-[var(--ue-surface)] border border-[var(--ue-border)] p-4 flex items-center gap-4">
                          {s.isNonEmpty(m.photo) && (
                            <img src={m.photo} alt={m.name} className="w-16 h-20 object-cover border border-[var(--ue-border)]" style={{ objectPosition: s.getImagePosition(`family.family_members.${i}.photo`, m.photo, '50% 20%') }} />
                          )}
                          <div>
                            <p className="ue-mono text-[9px] tracking-[0.2em] uppercase text-[var(--ue-accent)]">{m.side}</p>
                            <h4 className="ue-serif text-xl font-medium">{m.name}</h4>
                            <p className="text-xs text-[var(--ue-muted)]">{m.relation}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {s.compliments.length > 0 && (
                    <div className="border-t border-[var(--ue-border)] pt-6 text-center">
                      <p className="ue-mono text-[10px] tracking-[0.22em] uppercase text-[var(--ue-accent)] mb-2">
                        {s.isNonEmpty(s.familyCfg.compliments_heading) ? s.familyCfg.compliments_heading : t('family.compliments')}
                      </p>
                      <p className="ue-serif italic text-lg text-[var(--ue-muted)]">{s.compliments.join('  •  ')}</p>
                    </div>
                  )}
                </div>
              </motion.section>
            )}

            {/* Story — Numbered Archival Plates */}
            {s.hasStory && (
              <motion.section id="section-story" className="py-16 sm:py-24 px-5 border-b border-[var(--ue-border)]" {...ISSUE_REVEAL}>
                <div className="max-w-5xl mx-auto">
                  <div className="text-center mb-12">
                    <p className="ue-mono text-[10px] tracking-[0.26em] uppercase text-[var(--ue-accent)] mb-2">
                      03 • {t('story.eyebrow')}
                    </p>
                    <h2 className="ue-serif text-4xl sm:text-5xl font-normal">
                      {s.isNonEmpty(s.storyCfg.story_title) ? s.storyCfg.story_title : t('story.title')}
                    </h2>
                    {s.isNonEmpty(s.storyCfg.story_subtitle) && (
                      <p className="text-sm text-[var(--ue-muted)] mt-2">{s.storyCfg.story_subtitle}</p>
                    )}
                    <CoutureLotusRule className="mt-5" />
                  </div>

                  {s.storyParas.length > 0 && (
                    <div
                      className={`grid gap-8 text-sm sm:text-base text-[var(--ue-muted)] leading-relaxed mb-14 ${
                        s.storyParas.length === 1 ? 'grid-cols-1 max-w-2xl mx-auto' : 'grid-cols-1 md:grid-cols-2'
                      }`}
                    >
                      {s.storyParas.map((para, i) => (
                        <p key={i} className={i === 0 ? 'ue-dropcap' : ''}>
                          {para}
                        </p>
                      ))}
                    </div>
                  )}

                  {s.milestones.length > 0 && (
                    <>
                      {s.isNonEmpty(s.storyCfg.milestones_heading) && (
                        <p className="ue-mono text-[10px] tracking-[0.26em] uppercase text-[var(--ue-accent)] text-center mb-6">
                          {s.storyCfg.milestones_heading}
                        </p>
                      )}
                      <div className="space-y-8">
                        {s.milestones.map((m, idx) => (
                          <div
                            key={m.id || idx}
                            className="grid grid-cols-1 md:grid-cols-12 border border-[var(--ue-border)] bg-[var(--ue-surface)]"
                          >
                            <div className={`md:col-span-5 ${idx % 2 === 1 ? 'md:order-2' : ''} overflow-hidden bg-[var(--ue-bg-alt)]`}>
                              {s.isNonEmpty(m.photo) && (
                                <img src={m.photo} alt={m.label || 'Milestone'} className="w-full h-64 md:h-full object-cover" style={{ objectPosition: s.getImagePosition(`story.milestones.${idx}.photo`, m.photo, '50% 25%') }} />
                              )}
                            </div>
                            <div className="md:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
                              <span className="ue-mono text-[10px] tracking-[0.24em] uppercase text-[var(--ue-accent)] mb-2">
                                PLATE 0{idx + 1} • {m.date}
                              </span>
                              <h3 className="ue-serif text-3xl mb-3">{m.label}</h3>
                              <p className="text-sm text-[var(--ue-muted)] leading-relaxed">{m.description}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </motion.section>
            )}

            {/* Events — Magazine Programme Index & Lookbook Spread */}
            {s.hasEvents && (
              <section id="section-events" className="border-b border-[var(--ue-border)]">
                <div className="max-w-6xl mx-auto px-5 py-16 sm:py-24">
                  <div className="text-center mb-12">
                    <p className="ue-mono text-[10px] tracking-[0.26em] uppercase text-[var(--ue-accent)] mb-2">
                      04 • {t('events.eyebrow')}
                    </p>
                    <h2 className="ue-serif text-4xl sm:text-5xl font-normal">
                      {s.isNonEmpty(s.custom.events_section?.events_title)
                        ? s.custom.events_section.events_title
                        : t('events.title')}
                    </h2>
                    {s.isNonEmpty(s.custom.events_section?.events_subtitle) && (
                      <p className="text-sm text-[var(--ue-muted)] mt-2">{s.custom.events_section.events_subtitle}</p>
                    )}
                  </div>

                  {/* Horizontal Programme Index */}
                  <div
                    className={`grid border border-[var(--ue-border)] divide-y sm:divide-y-0 sm:divide-x divide-[var(--ue-border)] bg-[var(--ue-surface)] mb-16 ${
                      s.visibleEvents.length === 1
                        ? 'grid-cols-1 max-w-md mx-auto'
                        : s.visibleEvents.length === 2
                        ? 'grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto'
                        : s.visibleEvents.length === 3
                        ? 'grid-cols-1 sm:grid-cols-3'
                        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
                    }`}
                  >
                    {s.visibleEvents.map((ev, i) => (
                      <a key={ev.id || i} href={`#ue-ev-${i}`} className="p-5 hover:bg-[var(--ue-bg-alt)] transition-colors block">
                        <div className="ue-mono text-[10px] tracking-[0.22em] text-[var(--ue-accent)] mb-2">
                          0{i + 1} / {s.formatShortBadgeDate(ev.eventDate || ev.date)}
                        </div>
                        <div className="ue-serif text-xl font-medium mb-1">{ev.name || ev.title}</div>
                        <div className="text-xs text-[var(--ue-muted)]">{s.formatFriendlyTime(ev.startTime || ev.time)}</div>
                      </a>
                    ))}
                  </div>

                  {/* Individual Runway Event Spreads */}
                  <div className="space-y-16">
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
                        <motion.article
                          key={ev.id || i}
                          id={`ue-ev-${i}`}
                          className="grid grid-cols-1 lg:grid-cols-12 border border-[var(--ue-border)] bg-[var(--ue-surface)]"
                          {...ISSUE_REVEAL}
                        >
                          <div className={`lg:col-span-6 p-8 sm:p-12 flex flex-col justify-between ${i % 2 === 1 ? 'lg:order-2' : ''}`}>
                            <div className="space-y-4">
                              <div className="ue-mono text-[10px] tracking-[0.24em] uppercase text-[var(--ue-accent)]">
                                CHAPTER 0{i + 1} {s.isNonEmpty(ev.subtitle) ? `• ${ev.subtitle}` : ''}
                              </div>
                              <h3 className="ue-serif text-3xl sm:text-4xl font-normal">{ev.name || ev.title}</h3>
                              {s.isNonEmpty(ev.quote) && <p className="ue-serif italic text-lg text-[var(--ue-muted)]">&ldquo;{ev.quote}&rdquo;</p>}
                              {s.isNonEmpty(ev.description) && <p className="text-sm text-[var(--ue-muted)] leading-relaxed">{ev.description}</p>}

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[var(--ue-border)] text-xs">
                                <div>
                                  <div className="ue-mono text-[9px] tracking-[0.2em] uppercase text-[var(--ue-muted)]">{t('events.dateLabel')}</div>
                                  <div className="font-medium mt-0.5">{s.formatFriendlyDate(ev.eventDate || ev.date, s.lang)}</div>
                                </div>
                                <div>
                                  <div className="ue-mono text-[9px] tracking-[0.2em] uppercase text-[var(--ue-muted)]">{t('events.timeLabel')}</div>
                                  <div className="font-medium mt-0.5">{s.formatEventTimeRange(ev)}</div>
                                </div>
                                <div className="sm:col-span-2">
                                  <div className="ue-mono text-[9px] tracking-[0.2em] uppercase text-[var(--ue-muted)]">{t('events.venueLabel')}</div>
                                  <div className="font-medium mt-0.5">{ev.venueName || ev.venue}</div>
                                  {s.isNonEmpty(displayAddr) && <div className="text-[var(--ue-muted)]">{displayAddr}</div>}
                                </div>
                                {s.isNonEmpty(ev.dressCode) && (
                                  <div className="sm:col-span-2">
                                    <div className="ue-mono text-[9px] tracking-[0.2em] uppercase text-[var(--ue-muted)]">{t('events.dressCodeLabel')}</div>
                                    <div className="mt-0.5 italic ue-serif text-base">{ev.dressCode}</div>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-3 pt-6">
                              {canShowMap && (
                                <a href={mapsHref} target="_blank" rel="noopener noreferrer" className="ue-btn ue-btn-ink">
                                  {t('events.openMaps')}
                                </a>
                              )}
                              <button type="button" onClick={() => s.downloadIcs(ev)} className="ue-btn ue-btn-outline">
                                {t('events.addCalendar')}
                              </button>
                            </div>
                          </div>

                          <div className="lg:col-span-6 relative min-h-[340px] bg-[var(--ue-bg-alt)] overflow-hidden">
                            <img
                              src={posterSrc}
                              alt={ev.name || ev.title}
                              className="w-full h-full object-cover"
                              style={{ objectPosition: s.getEventImagePosition(ev, i, posterSrc, '50% 25%') }}
                            />
                          </div>
                        </motion.article>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* Gallery — Lookbook Plates */}
            {s.hasGallery && (
              <motion.section id="section-gallery" className="py-16 sm:py-24 px-5 bg-[var(--ue-bg-alt)] border-b border-[var(--ue-border)]" {...ISSUE_REVEAL}>
                <div className="max-w-6xl mx-auto">
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
                    <div>
                      <p className="ue-mono text-[10px] tracking-[0.26em] uppercase text-[var(--ue-accent)] mb-2">05 • {t('gallery.eyebrow')}</p>
                      <h2 className="ue-serif text-4xl sm:text-5xl font-normal">
                        {s.isNonEmpty(s.galleryCfg.gallery_title) ? s.galleryCfg.gallery_title : t('gallery.title')}
                      </h2>
                      {s.isNonEmpty(s.galleryCfg.gallery_subtitle) && (
                        <p className="text-sm text-[var(--ue-muted)] mt-2">{s.galleryCfg.gallery_subtitle}</p>
                      )}
                    </div>
                    {s.rawAlbums.length > 0 && (
                      <div className="flex flex-wrap gap-4 border-b border-[var(--ue-border)] pb-2">
                        <button
                          type="button"
                          onClick={() => s.setActiveAlbum('All')}
                          className={`ue-mono text-[10px] tracking-[0.2em] uppercase pb-1 ${s.activeAlbum === 'All' ? 'text-[var(--ue-ink)] border-b-2 border-[var(--ue-ink)]' : 'text-[var(--ue-muted)]'}`}
                        >
                          {t('gallery.allAlbum')}
                        </button>
                        {s.rawAlbums.map((a, idx) => (
                          <button
                            key={a.id || idx}
                            type="button"
                            onClick={() => s.setActiveAlbum(a.album_name)}
                            className={`ue-mono text-[10px] tracking-[0.2em] uppercase pb-1 ${s.activeAlbum === a.album_name ? 'text-[var(--ue-ink)] border-b-2 border-[var(--ue-ink)]' : 'text-[var(--ue-muted)]'}`}
                          >
                            {a.album_name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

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
                        className="group cursor-pointer bg-[var(--ue-surface)] p-3 border border-[var(--ue-border)]"
                      >
                        <div className="overflow-hidden aspect-[4/5]">
                          <img
                            src={p.image}
                            alt={p.caption || 'Lookbook photo'}
                            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                            style={{ objectPosition: s.getGalleryImagePosition(p, idx) }}
                            loading="lazy"
                          />
                        </div>
                        <figcaption className="pt-3 flex items-center justify-between text-xs text-[var(--ue-muted)]">
                          <span className="truncate">{p.caption || p.album || 'Editorial'}</span>
                          <span className="ue-mono text-[9px] text-[var(--ue-accent)]">PL.0{idx + 1}</span>
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                </div>
              </motion.section>
            )}

            {/* Video Films */}
            {s.hasVideo && (
              <motion.section id="section-video" className="py-16 px-5 border-b border-[var(--ue-border)]" {...ISSUE_REVEAL}>
                <div className="max-w-5xl mx-auto">
                  <div className="text-center mb-10">
                    <p className="ue-mono text-[10px] tracking-[0.26em] uppercase text-[var(--ue-accent)] mb-2">{t('video.eyebrow')}</p>
                    <h2 className="ue-serif text-4xl">{s.isNonEmpty(s.videoCfg.video_section_title) ? s.videoCfg.video_section_title : t('video.title')}</h2>
                    {s.isNonEmpty(s.videoCfg.video_subtitle) && (
                      <p className="text-sm text-[var(--ue-muted)] mt-2">{s.videoCfg.video_subtitle}</p>
                    )}
                  </div>
                  <div
                    className={
                      s.rawVideos.length === 1
                        ? 'max-w-xl mx-auto'
                        : 'grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto'
                    }
                  >
                    {s.rawVideos.map((vid, idx) => (
                      <div key={vid.id || idx} className="border border-[var(--ue-border)] bg-[var(--ue-surface)]">
                        <button
                          type="button"
                          className="relative w-full aspect-video block overflow-hidden bg-black"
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
                            <span className="w-12 h-12 rounded-full border border-white/80 bg-black/50 text-white flex items-center justify-center">▶</span>
                          </span>
                        </button>
                        <div className="p-4">
                          <h3 className="ue-serif text-2xl">{vid.video_title}</h3>
                          {s.isNonEmpty(vid.video_caption) && <p className="text-xs text-[var(--ue-muted)] mt-1">{vid.video_caption}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.section>
            )}

            {/* RSVP */}
            {s.hasRsvp && (
              <motion.section id="section-rsvp" className="py-16 sm:py-24 px-5 bg-[var(--ue-bg-alt)] border-b border-[var(--ue-border)]" {...ISSUE_REVEAL}>
                <div className="max-w-2xl mx-auto bg-[var(--ue-surface)] border border-[var(--ue-border)] p-8 sm:p-12 relative">
                  <PrintRegistrationMarks />
                  <p className="ue-mono text-[10px] tracking-[0.26em] uppercase text-[var(--ue-accent)] text-center mb-2">06 • ATTENDANCE</p>
                  <h2 className="ue-serif text-4xl text-center mb-2">{s.isNonEmpty(s.rsvpCfg.rsvp_title) ? s.rsvpCfg.rsvp_title : t('rsvp.title')}</h2>
                  {s.isNonEmpty(s.rsvpCfg.rsvp_intro) && <p className="text-sm text-[var(--ue-muted)] text-center mb-6">{s.rsvpCfg.rsvp_intro}</p>}

                  {s.rsvpSubmitted ? (
                    <div className="text-center py-6 space-y-4">
                      <p className="ue-serif text-2xl">{t('rsvp.confirmedTitle')}</p>
                      <button type="button" onClick={() => s.setRsvpSubmitted(false)} className="ue-btn ue-btn-outline">{t('rsvp.modifyBtn')}</button>
                    </div>
                  ) : (
                    <form onSubmit={s.handleRsvpSubmit} className="space-y-4">
                      {s.rsvpHousehold ? (
                        <div className="p-3 bg-[var(--ue-bg-alt)] border border-[var(--ue-border)] ue-serif text-lg">
                          {s.rsvpHousehold.householdName}
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <input
                            type="text"
                            required
                            value={s.rsvpGuestName}
                            onChange={(e) => s.setRsvpGuestName(e.target.value)}
                            placeholder={t('rsvp.namePlaceholder')}
                            className="w-full px-4 py-2.5 border border-[var(--ue-border)] bg-[var(--ue-bg)] text-sm"
                          />
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <input
                              type="tel"
                              value={s.rsvpPhone}
                              onChange={(e) => s.setRsvpPhone(e.target.value)}
                              placeholder={t('rsvp.phonePlaceholder')}
                              className="w-full px-4 py-2.5 border border-[var(--ue-border)] bg-[var(--ue-bg)] text-sm"
                            />
                            <input
                              type="email"
                              value={s.rsvpEmail}
                              onChange={(e) => s.setRsvpEmail(e.target.value)}
                              placeholder={t('rsvp.emailPlaceholder')}
                              className="w-full px-4 py-2.5 border border-[var(--ue-border)] bg-[var(--ue-bg)] text-sm"
                            />
                          </div>
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <button
                          type="button"
                          onClick={() => s.setRsvpAttending(true)}
                          className={`py-2.5 px-3 border font-medium transition cursor-pointer ${
                            s.rsvpAttending
                              ? 'border-[var(--ue-ink)] bg-[var(--ue-ink)] text-[#FAF7F2]'
                              : 'border-[var(--ue-border)] bg-[var(--ue-bg)] text-[var(--ue-ink)]'
                          }`}
                        >
                          {t('rsvp.attendingLabel')}
                        </button>
                        <button
                          type="button"
                          onClick={() => s.setRsvpAttending(false)}
                          className={`py-2.5 px-3 border font-medium transition cursor-pointer ${
                            !s.rsvpAttending
                              ? 'border-[var(--ue-ink)] bg-[var(--ue-ink)] text-[#FAF7F2]'
                              : 'border-[var(--ue-border)] bg-[var(--ue-bg)] text-[var(--ue-ink)]'
                          }`}
                        >
                          {t('rsvp.regretsLabel')}
                        </button>
                      </div>
                      {s.rsvpAttending &&
                        s.rsvpEvents.map((ev) => (
                          <div key={ev.id || ev.key} className="flex items-center justify-between p-3 border border-[var(--ue-border)] text-sm">
                            <span>{ev.name || ev.title}</span>
                            <div className="flex gap-4 text-xs">
                              <label><input type="radio" checked={ev.id ? s.rsvpAttendance[ev.id] !== false : true} onChange={() => ev.id && s.setRsvpAttendance((p) => ({ ...p, [ev.id!]: true }))} /> {t('rsvp.attending')}</label>
                              <label><input type="radio" checked={ev.id ? s.rsvpAttendance[ev.id] === false : false} onChange={() => ev.id && s.setRsvpAttendance((p) => ({ ...p, [ev.id!]: false }))} /> {t('rsvp.unable')}</label>
                            </div>
                          </div>
                        ))}
                      {s.rsvpCfg.ask_message_to_couple !== false && (
                        <textarea rows={2} value={s.rsvpMessage} onChange={(e) => s.setRsvpMessage(e.target.value)} placeholder={t('rsvp.msgLabel')} className="w-full p-3 border border-[var(--ue-border)] text-sm" />
                      )}
                      <button type="submit" disabled={s.rsvpBusy} className="ue-btn ue-btn-ink w-full">{t('rsvp.submitBtn')}</button>
                      {s.rsvpError && <p className="text-xs text-red-700">{s.rsvpError}</p>}
                    </form>
                  )}
                </div>
              </motion.section>
            )}

            {/* Guest Info & Concierge Contacts */}
            {(s.hasGuestInfo || s.hasContact) && (
              <section id="section-guest_info" className="py-16 sm:py-24 px-5 border-b border-[var(--ue-border)]">
                <div
                  className={
                    s.hasGuestInfo && s.hasContact
                      ? 'max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10'
                      : 'max-w-3xl mx-auto grid grid-cols-1 gap-10'
                  }
                >
                  {s.hasGuestInfo && (
                    <div className={s.hasContact ? 'lg:col-span-7' : ''}>
                      <p className="ue-mono text-[10px] tracking-[0.24em] uppercase text-[var(--ue-accent)] mb-2">{t('guestInfo.eyebrow')}</p>
                      <h2 className="ue-serif text-3xl sm:text-4xl mb-2">{s.isNonEmpty(s.giCfg.guest_info_title) ? s.giCfg.guest_info_title : t('guestInfo.title')}</h2>
                      {s.isNonEmpty(s.giCfg.guest_info_subtitle) && (
                        <p className="text-sm text-[var(--ue-muted)] mb-6">{s.giCfg.guest_info_subtitle}</p>
                      )}
                      <div className={`divide-y divide-[var(--ue-border)] border-y border-[var(--ue-border)] ${s.isNonEmpty(s.giCfg.guest_info_subtitle) ? '' : 'mt-6'}`}>
                        {s.infoBlocks.map((b, idx) => (
                          <div key={b.id || idx}>
                            <button type="button" onClick={() => s.setOpenAccIdx(s.openAccIdx === idx ? -1 : idx)} className="w-full py-4 flex justify-between items-center text-left font-medium">
                              <span>{b.title}</span>
                              <span className="ue-mono text-xs">{s.openAccIdx === idx ? '—' : '+'}</span>
                            </button>
                            {s.openAccIdx === idx && <p className="pb-4 text-sm text-[var(--ue-muted)]">{b.body}</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {s.hasContact && (
                    <div id="section-contact" className={s.hasGuestInfo ? 'lg:col-span-5' : ''}>
                      <p className="ue-mono text-[10px] tracking-[0.24em] uppercase text-[var(--ue-accent)] mb-2">{t('contact.eyebrow')}</p>
                      <h2 className="ue-serif text-3xl sm:text-4xl mb-2">{s.isNonEmpty(s.contactCfg.contact_title) ? s.contactCfg.contact_title : t('contact.title')}</h2>
                      {s.isNonEmpty(s.contactCfg.contact_subtitle) && (
                        <p className="text-sm text-[var(--ue-muted)] mb-6">{s.contactCfg.contact_subtitle}</p>
                      )}
                      <div className={`space-y-4 ${s.isNonEmpty(s.contactCfg.contact_subtitle) ? '' : 'mt-6'}`}>
                        {s.contacts.map((ct, i) => {
                          const tel = String(ct.phone || '').replace(/[^+\d]/g, '');
                          const wa = String(ct.whatsapp || '').replace(/\D/g, '');
                          return (
                            <div key={ct.id || i} className="p-4 border border-[var(--ue-border)] bg-[var(--ue-surface)] flex items-center justify-between gap-4">
                              <div>
                                <div className="ue-mono text-[9px] tracking-[0.2em] uppercase text-[var(--ue-accent)]">{ct.label}</div>
                                <div className="ue-serif text-xl">{ct.name}</div>
                                <div className="text-xs text-[var(--ue-muted)]">{ct.phone}</div>
                              </div>
                              <div className="flex gap-2">
                                {tel && <a href={`tel:${tel}`} className="ue-btn ue-btn-outline py-1.5 px-3 text-[10px]">{t('contact.callBtn')}</a>}
                                {wa && <a href={s.safeHref(`https://wa.me/${wa}`)} target="_blank" rel="noopener noreferrer" className="ue-btn ue-btn-ink py-1.5 px-3 text-[10px]">WA</a>}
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
              <motion.section id="section-guestbook" className="py-16 sm:py-24 px-5 bg-[var(--ue-bg-alt)]" {...ISSUE_REVEAL}>
                <div className="max-w-6xl mx-auto">
                  <div className="text-center mb-10">
                    <p className="ue-mono text-[10px] tracking-[0.24em] uppercase text-[var(--ue-accent)] mb-2">{t('guestbook.eyebrow')}</p>
                    <h2 className="ue-serif text-4xl">{s.isNonEmpty(s.gbCfg.guestbook_title) ? s.gbCfg.guestbook_title : t('guestbook.title')}</h2>
                    {s.isNonEmpty(s.gbCfg.guestbook_subtitle) && (
                      <p className="text-sm text-[var(--ue-muted)] mt-2">{s.gbCfg.guestbook_subtitle}</p>
                    )}
                  </div>
                  <div
                    className={`grid gap-8 ${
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
                          <article key={w.id || idx} className="bg-[var(--ue-surface)] border border-[var(--ue-border)] p-6">
                            <p className="ue-serif italic text-lg mb-4">&ldquo;{w.message}&rdquo;</p>
                            <div className="flex items-center justify-between">
                              <div>
                                <div className="font-medium text-sm">{w.name}</div>
                                {s.isNonEmpty(w.relation) && <div className="text-xs text-[var(--ue-muted)]">{w.relation}</div>}
                              </div>
                              {w.pendingApproval && (
                                <span className="ue-mono text-[9px] uppercase px-2 py-0.5 border border-[var(--ue-accent)] text-[var(--ue-accent)]">
                                  Pending
                                </span>
                              )}
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                    {s.allowWishes && (
                      <div className="bg-[var(--ue-surface)] border border-[var(--ue-border)] p-6">
                        <h3 className="ue-serif text-2xl mb-4">{t('guestbook.leaveTitle')}</h3>
                        <form onSubmit={s.handleWishSubmit} className="space-y-3">
                          <input value={s.wishName} onChange={(e) => s.setWishName(e.target.value)} placeholder={t('guestbook.yourName')} className="w-full p-2.5 text-sm border border-[var(--ue-border)]" required />
                          <input value={s.wishRel} onChange={(e) => s.setWishRel(e.target.value)} placeholder={t('guestbook.relationOpt')} className="w-full p-2.5 text-sm border border-[var(--ue-border)]" />
                          <textarea rows={3} value={s.wishMsg} onChange={(e) => s.setWishMsg(e.target.value)} placeholder={t('guestbook.yourWish')} className="w-full p-2.5 text-sm border border-[var(--ue-border)]" required />
                          <button type="submit" className="ue-btn ue-btn-ink w-full">{t('guestbook.sendBtn')}</button>
                          {s.wishStatus && <p className="text-xs text-[var(--ue-accent)]">{s.wishStatus}</p>}
                        </form>
                      </div>
                    )}
                  </div>
                </div>
              </motion.section>
            )}
          </main>

          {/* Footer */}
          <footer id="section-footer" className="bg-[var(--ue-cover-bg)] text-[#FAF7F2] py-14 px-5 text-center">
            <h2 className="ue-serif text-4xl font-normal mb-2">{s.footerNames}</h2>
            {s.isNonEmpty(s.footerCfg.footer_message) && <p className="ue-serif italic opacity-80 mb-4">&ldquo;{s.footerCfg.footer_message}&rdquo;</p>}
            <FooterSocialLinks
              links={s.footerSocialLinks}
              className="flex items-center justify-center gap-3 my-4"
              itemClassName="w-9 h-9 rounded-full border border-[#FAF7F2]/35 text-[#FAF7F2] flex items-center justify-center hover:bg-white/10 transition"
            />
            {s.showBranding && <p className="ue-mono text-[10px] tracking-[0.22em] uppercase opacity-50 pt-4">{t('branding.footerLine')}</p>}
          </footer>

          {/* Audio Pill */}
          {(s.safeAudioUrl || s.previewMode) && (
            <FloatingMusicButton
              playing={s.musicPlaying}
              label={s.musicPlaying ? 'PAUSE' : s.musicTitle}
              musicTitle={s.musicTitle}
              onClick={() => s.toggleMusic()}
              buttonClassName="ue-mono text-[10px] tracking-[0.18em] uppercase px-4 py-2 bg-[var(--ue-ink)] text-[#FAF7F2] border border-[var(--ue-accent)] shadow-lg"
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
