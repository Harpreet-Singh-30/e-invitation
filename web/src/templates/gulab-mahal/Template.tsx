import { useEffect, useRef } from 'react';
import type { TemplateData } from '../adapter';
import { useMasterWeddingState } from '../common/useMasterWeddingState';
import { SharedLightboxModal, SharedVideoModal } from '../common/MediaModals';
import FloatingMusicButton from '../common/FloatingMusicButton';
import './template.css';

const GULAB_PRESETS = [
  'maroon-gold',
  'royal-blue-silver',
  'emerald-champagne',
  'blush-rosegold',
] as const;

const GULAB_DEFAULTS = {
  gateScene: '/images/gulab-mahal/gate-scene.jpg',
  heroPhoto: '/images/gulab-mahal/hero-couple.jpg',
  welcomePhoto: '/images/gulab-mahal/welcome-venue.jpg',
  storyPhoto: '/images/gulab-mahal/story-couple.jpg',
  side1Photo: '/images/gulab-mahal/family-1.jpg',
  side2Photo: '/images/gulab-mahal/family-2.jpg',
  eventFallbackByArtwork: {
    haldi: '/images/gulab-mahal/event-haldi.jpg',
    mehendi: '/images/gulab-mahal/mehendi-hands.jpg',
    sangeet: '/images/gulab-mahal/mehendi-hands.jpg',
    pheras: '/images/gulab-mahal/gate-scene.jpg',
    wedding: '/images/gulab-mahal/gate-scene.jpg',
    reception: '/images/gulab-mahal/reception-decor.jpg',
    cocktail: '/images/gulab-mahal/reception-decor.jpg',
    custom: '/images/gulab-mahal/event-haldi.jpg',
  } as Record<string, string>,
};

function parseBadgeParts(rawDate?: string): { day: string; month: string } {
  const clean = String(rawDate || '').split('T')[0];
  const m = clean.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return { day: '25', month: 'Jan' };
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthIdx = Math.max(0, Math.min(11, Number(m[2]) - 1));
  return { day: m[3], month: months[monthIdx] || 'Jan' };
}

/**
 * Gulab Mahal (Ivory Floral Romance) — Master Wedding template combining floral arched editorial frames,
 * dual-door petal gate cover, warm ivory & burgundy luxury palette, and full Master Wedding functionality.
 */
export default function GulabMahalTemplate({ data }: { data: TemplateData }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const isThumbnail = Boolean((data as any)?._isThumbnail);

  const s = useMasterWeddingState(data, {
    defaultHeroPhoto: GULAB_DEFAULTS.heroPhoto,
    defaultPreset: 'maroon-gold',
    allowedPresets: GULAB_PRESETS,
    revealDelayMs: 1150,
  });

  const { t, heroCfg, coupleLine, p1, p2 } = s;

  // Scroll-reveal observer (immediate reveal in thumbnails / reduced-motion environments)
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (
      isThumbnail ||
      typeof window === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
      !('IntersectionObserver' in window)
    ) {
      targets.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -6% 0px' }
    );
    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [isThumbnail, s.curtainOpen, s.visibleEvents.length, s.filteredPhotos.length]);

  const p1Initial = s.unicodeInitial(p1, 'A');
  const p2Initial = s.unicodeInitial(p2, 'R');
  const welcomePhoto =
    (s.isNonEmpty(s.welcomeCfg.welcome_photo) && s.safeHref(s.welcomeCfg.welcome_photo) !== '#'
      ? s.welcomeCfg.welcome_photo
      : GULAB_DEFAULTS.welcomePhoto);
  const storyPhoto =
    (s.isNonEmpty(s.storyCfg.story_photo) && s.safeHref(s.storyCfg.story_photo) !== '#'
      ? s.storyCfg.story_photo
      : GULAB_DEFAULTS.storyPhoto);

  const mealOptions: string[] =
    Array.isArray(s.rsvpCfg.meal_options) && s.rsvpCfg.meal_options.length > 0
      ? s.rsvpCfg.meal_options
      : ['Vegetarian', 'Non-Vegetarian', 'Jain', 'Vegan'];

  const eventsGridModifier =
    s.visibleEvents.length === 1
      ? 'is-single'
      : s.visibleEvents.length === 2 || s.visibleEvents.length === 4
      ? 'is-pair'
      : '';
  const videoGridModifier =
    s.rawVideos.length === 1 ? 'is-single' : s.rawVideos.length === 2 ? 'is-pair' : '';

  return (
    <div
      ref={rootRef}
      className="ih-gulab-mahal"
      data-theme={s.themePreset}
      lang={s.lang}
      data-entered={s.curtainOpen ? 'true' : undefined}
    >
      {s.previewMode && !isThumbnail && data.previewWatermark !== '' && (
        <div className="gm-watermark" aria-live="polite">
          {data.previewWatermark || t('preview.watermark')}
        </div>
      )}

      {/* 0. ENTRANCE COVER / FLORAL GATE */}
      {!s.curtainOpen && (
        <section
          id="section-gate"
          className={`gm-gate ${s.isOpeningDoor ? 'is-opening' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label="Wedding invitation entrance"
        >
          <div
            className="gm-gate-scene"
            aria-hidden="true"
            style={{ backgroundImage: `url("${GULAB_DEFAULTS.gateScene}")` }}
          />
          <div className="gm-gate-border" aria-hidden="true" />
          <div className="gm-gate-petals" aria-hidden="true">
            <i className="gm-petal" />
            <i className="gm-petal" />
            <i className="gm-petal" />
            <i className="gm-petal" />
            <i className="gm-petal" />
            <i className="gm-petal" />
            <i className="gm-petal" />
          </div>

          <div className="gm-gate-content">
            <div className="gm-gate-monogram" aria-label={`${coupleLine} monogram`}>
              {p1Initial}
              <span>&amp;</span>
              {p2Initial}
            </div>
            {s.isNonEmpty(heroCfg.blessing_line) && (
              <p className="gm-gate-blessing">{heroCfg.blessing_line}</p>
            )}
            <p className="gm-gate-overline">{heroCfg.intro_line || 'Together Forever'}</p>
            <h1 className="gm-gate-names">
              {p1} {p2 ? <><span>&amp;</span> {p2}</> : null}
            </h1>
            {(s.isNonEmpty(heroCfg.partner1_full_name) || s.isNonEmpty(heroCfg.partner2_full_name)) && (
              <p className="gm-gate-full-names">
                {[heroCfg.partner1_full_name, heroCfg.partner2_full_name].filter(s.isNonEmpty).join(' & ')}
              </p>
            )}
            {s.isNonEmpty(heroCfg.tagline || data.couple?.tagline) && (
              <p className="gm-gate-tagline">{heroCfg.tagline || data.couple?.tagline}</p>
            )}
            {(s.isNonEmpty(s.weddingDate) || s.isNonEmpty(s.weddingCity)) && (
              <div className="gm-gate-date">
                {s.isNonEmpty(s.weddingDate) && (
                  <span>
                    <b aria-hidden="true">▦</b>
                    <time dateTime={String(s.weddingDate).split('T')[0]}>
                      {s.formatFriendlyDate(s.weddingDate, s.lang)}
                    </time>
                  </span>
                )}
                {s.isNonEmpty(s.weddingCity) && (
                  <span>
                    <b aria-hidden="true">⌖</b>
                    <span>{s.weddingCity}</span>
                  </span>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={s.handleOpenInvitation}
              data-action="open-gate"
              className="gm-gate-open"
            >
              {t('curtain.openCta')} <span aria-hidden="true">→</span>
            </button>
          </div>

          <div className="gm-gate-door gm-gate-door--left" aria-hidden="true" />
          <div className="gm-gate-door gm-gate-door--right" aria-hidden="true" />
        </section>
      )}

      {s.curtainOpen && (
        <>
          {/* 1. TOP STICKY NAVBAR */}
          {!isThumbnail && (
            <nav id="section-navbar" className="gm-navbar" aria-label="Main invitation navigation">
              <div className="gm-container gm-nav-inner">
                <a className="gm-brand-mark" href="#section-hero" aria-label={`${coupleLine} home`}>
                  <span className="gm-brand-seal">
                    {p1Initial}&amp;{p2Initial}
                  </span>
                  <span className="gm-brand-name">
                    {p1} {p2 ? <><span>&amp;</span> {p2}</> : null}
                  </span>
                </a>

                <ul className="gm-nav-links">
                  {s.navItems.slice(0, 10).map((item) => (
                    <li key={item.id}>
                      <a href={`#${item.id}`}>{item.label}</a>
                    </li>
                  ))}
                </ul>

                <div className="gm-nav-actions">
                  {s.hasRsvp && (
                    <a className="gm-btn gm-btn--small" href="#section-rsvp">
                      {t('nav.rsvpBtn')} <span aria-hidden="true">→</span>
                    </a>
                  )}
                  <button
                    type="button"
                    className="gm-mobile-toggle"
                    aria-label="Toggle navigation menu"
                    aria-expanded={s.mobileNavOpen}
                    onClick={() => s.setMobileNavOpen((v) => !v)}
                  >
                    <span aria-hidden="true">{s.mobileNavOpen ? '✕' : '☰'}</span>
                  </button>
                </div>
              </div>

              {s.mobileNavOpen && (
                <div className="gm-mobile-drawer">
                  {s.navItems.map((item) => (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      onClick={() => s.setMobileNavOpen(false)}
                    >
                      {item.label}
                    </a>
                  ))}
                </div>
              )}
            </nav>
          )}

          <main id="main-content">
            {/* 2. HERO BANNER */}
            <section id="section-hero" className="gm-hero gm-section--ornament">
              <div className="gm-container gm-hero-grid">
                <div className="gm-hero-copy" data-reveal>
                  {s.isNonEmpty(heroCfg.blessing_line) && (
                    <p className="gm-blessing">{heroCfg.blessing_line}</p>
                  )}
                  {s.isNonEmpty(heroCfg.intro_line) && (
                    <p className="gm-hero-intro">{heroCfg.intro_line}</p>
                  )}
                  <h2 className="gm-hero-title">
                    {p1} {p2 ? <><span>&amp;</span> {p2}</> : null}
                  </h2>
                  {(s.isNonEmpty(heroCfg.partner1_full_name) || s.isNonEmpty(heroCfg.partner2_full_name)) && (
                    <p className="gm-hero-full-names">
                      {[heroCfg.partner1_full_name, heroCfg.partner2_full_name].filter(s.isNonEmpty).join(' • ')}
                    </p>
                  )}
                  {s.isNonEmpty(heroCfg.tagline || data.couple?.tagline) && (
                    <p className="gm-hero-tagline">{heroCfg.tagline || data.couple?.tagline}</p>
                  )}
                  {s.isNonEmpty(heroCfg.invite_line) && (
                    <p className="gm-hero-invite">{heroCfg.invite_line}</p>
                  )}
                  {(s.isNonEmpty(s.weddingDate) || s.isNonEmpty(s.weddingCity)) && (
                    <div className="gm-hero-meta">
                      {s.isNonEmpty(s.weddingDate) && (
                        <span>
                          <b aria-hidden="true">▦</b>
                          <time dateTime={String(s.weddingDate).split('T')[0]}>
                            {s.formatFriendlyDate(s.weddingDate, s.lang)}
                          </time>
                        </span>
                      )}
                      {s.isNonEmpty(s.weddingCity) && (
                        <span>
                          <b aria-hidden="true">⌖</b>
                          <span>{s.weddingCity}</span>
                        </span>
                      )}
                    </div>
                  )}
                  <div className="gm-hero-actions">
                    {s.hasEvents && (
                      <a className="gm-btn" href="#section-events">
                        {t('hero.exploreCta')} <span aria-hidden="true">→</span>
                      </a>
                    )}
                    {s.hasRsvp && (
                      <a className="gm-btn gm-btn--outline" href="#section-rsvp">
                        {t('hero.rsvpCta')} <span aria-hidden="true">→</span>
                      </a>
                    )}
                  </div>
                  {s.isNonEmpty(heroCfg.hashtag) && <p className="gm-hashtag">{heroCfg.hashtag}</p>}
                </div>

                <div className="gm-hero-photo-wrap" data-reveal>
                  <span className="gm-sparkle gm-sparkle--one" aria-hidden="true">✧</span>
                  <figure className="gm-hero-photo-frame m-0">
                    <img
                      src={s.heroPhotoSrc}
                      alt={coupleLine}
                      style={{ objectPosition: s.heroPhotoPosition }}
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = GULAB_DEFAULTS.heroPhoto;
                      }}
                    />
                  </figure>
                  <span className="gm-hero-photo-caption" aria-hidden="true">
                    Made<br />for<br />forever
                  </span>
                  <span className="gm-sparkle gm-sparkle--two" aria-hidden="true">✧</span>
                </div>
              </div>
            </section>

            {/* 3. COUNTDOWN TIMER */}
            {s.hasCountdown && (
              <section id="section-countdown" className="gm-countdown" aria-label="Wedding countdown">
                <div className="gm-container gm-countdown-layout" data-reveal>
                  <div className="gm-countdown-main">
                    <h2 className="gm-countdown-title">
                      {s.isNonEmpty(s.countdownCfg.countdown_label)
                        ? s.countdownCfg.countdown_label
                        : 'Countdown to Celebrations'}
                    </h2>
                    {s.countdownParts.isPast ? (
                      <p className="text-lg italic" style={{ fontFamily: 'var(--gm-font-display)' }}>
                        {s.countdownCfg.after_event_message || t('countdown.afterFallback')}
                      </p>
                    ) : (
                      <div className="gm-countdown-units">
                        {[
                          { val: s.countdownParts.days, label: t('countdown.days') },
                          { val: s.countdownParts.hours, label: t('countdown.hours') },
                          { val: s.countdownParts.mins, label: t('countdown.mins') },
                          { val: s.countdownParts.secs, label: t('countdown.secs') },
                        ].map((unit) => (
                          <div key={unit.label} className="gm-count-unit">
                            <strong>{String(unit.val).padStart(2, '0')}</strong>
                            <span>{unit.label}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <aside className="gm-countdown-note">
                    <b aria-hidden="true">♡</b>
                    Every moment brings us closer to a lifetime of memories together.
                  </aside>
                </div>
              </section>
            )}

            {/* 4. WELCOME MESSAGE */}
            {s.hasWelcome && (
              <section id="section-welcome" className="gm-welcome gm-section gm-section--ornament">
                <div className="gm-container gm-welcome-grid">
                  <figure className="gm-welcome-image m-0" data-reveal>
                    <img
                      src={welcomePhoto}
                      alt={`${coupleLine} wedding venue`}
                      loading="lazy"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = GULAB_DEFAULTS.welcomePhoto;
                      }}
                    />
                  </figure>
                  <div className="gm-welcome-copy" data-reveal>
                    <span className="gm-eyebrow">{t('welcome.eyebrow')}</span>
                    <h2>
                      {s.isNonEmpty(s.welcomeCfg.welcome_title)
                        ? s.welcomeCfg.welcome_title
                        : 'Welcome to Our Wedding'}
                    </h2>
                    {s.isNonEmpty(s.welcomeMsgFallback) && (
                      <div className="whitespace-pre-line">{s.welcomeMsgFallback}</div>
                    )}
                    {s.isNonEmpty(s.welcomeCfg.closing_note) && (
                      <p className="gm-welcome-closing">{s.welcomeCfg.closing_note}</p>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* 5. FAMILIES */}
            {s.hasFamily && (
              <section id="section-family" className="gm-family gm-section gm-section--compact gm-section--ornament">
                <div className="gm-container">
                  <header className="gm-heading" data-reveal>
                    <span className="gm-eyebrow">{t('family.eyebrow')}</span>
                    <h2>
                      {s.isNonEmpty(s.familyCfg.family_section_title)
                        ? s.familyCfg.family_section_title
                        : t('family.title')}
                    </h2>
                    {s.isNonEmpty(s.familyCfg.request_line || s.familyCfg.hosted_by) && (
                      <p>{s.familyCfg.request_line || s.familyCfg.hosted_by}</p>
                    )}
                    <div className="gm-flourish" aria-hidden="true">
                      <span>❦</span>
                    </div>
                  </header>

                  {(s.hasP1 || s.hasP2) && (
                    <div className="gm-family-grid">
                      {s.hasP1 && (
                        <article className="gm-family-card gm-ornate-card" data-reveal>
                          <img
                            src={GULAB_DEFAULTS.side1Photo}
                            alt={s.familyCfg.partner1_family_name || 'Family Side 1'}
                            loading="lazy"
                          />
                          <div>
                            <span className="gm-eyebrow">
                              {s.isNonEmpty(s.familyCfg.side1_heading) ? s.familyCfg.side1_heading : t('family.side1')}
                            </span>
                            <h3>{s.familyCfg.partner1_family_name}</h3>
                            {s.isNonEmpty(s.familyCfg.partner1_family_city) && (
                              <p className="gm-family-city">{s.familyCfg.partner1_family_city}</p>
                            )}
                            {s.isNonEmpty(s.familyCfg.partner1_mother_name) && (
                              <p><strong>Mother:</strong> {s.familyCfg.partner1_mother_name}</p>
                            )}
                            {s.isNonEmpty(s.familyCfg.partner1_father_name) && (
                              <p><strong>Father:</strong> {s.familyCfg.partner1_father_name}</p>
                            )}
                          </div>
                        </article>
                      )}

                      {s.hasP2 && (
                        <article className="gm-family-card gm-ornate-card" data-reveal>
                          <img
                            src={GULAB_DEFAULTS.side2Photo}
                            alt={s.familyCfg.partner2_family_name || 'Family Side 2'}
                            loading="lazy"
                          />
                          <div>
                            <span className="gm-eyebrow">
                              {s.isNonEmpty(s.familyCfg.side2_heading) ? s.familyCfg.side2_heading : t('family.side2')}
                            </span>
                            <h3>{s.familyCfg.partner2_family_name}</h3>
                            {s.isNonEmpty(s.familyCfg.partner2_family_city) && (
                              <p className="gm-family-city">{s.familyCfg.partner2_family_city}</p>
                            )}
                            {s.isNonEmpty(s.familyCfg.partner2_mother_name) && (
                              <p><strong>Mother:</strong> {s.familyCfg.partner2_mother_name}</p>
                            )}
                            {s.isNonEmpty(s.familyCfg.partner2_father_name) && (
                              <p><strong>Father:</strong> {s.familyCfg.partner2_father_name}</p>
                            )}
                          </div>
                        </article>
                      )}
                    </div>
                  )}

                  {(s.familyMembers.length > 0 || s.compliments.length > 0) && (
                    <div
                      className={`gm-family-lower ${
                        s.familyMembers.length === 0 || s.compliments.length === 0 ? 'is-single-col' : ''
                      }`}
                    >
                      {s.familyMembers.length > 0 && (
                        <div data-reveal>
                          <h3 className="gm-subheading">Our Loved Ones</h3>
                          <div className="gm-members-grid">
                            {s.familyMembers.map((m, idx) => (
                              <article key={m.id || idx} className="gm-member-card">
                                {s.isNonEmpty(m.photo) ? (
                                  <img
                                    src={m.photo}
                                    alt={m.name}
                                    loading="lazy"
                                    style={{
                                      objectPosition: s.getImagePosition(
                                        `family.family_members.${idx}.photo`,
                                        m.photo,
                                        '50% 20%'
                                      ),
                                    }}
                                    onError={(e) => {
                                      (e.currentTarget as HTMLImageElement).src =
                                        idx % 2 === 0
                                          ? '/images/gulab-mahal/member-1.jpg'
                                          : '/images/gulab-mahal/member-2.jpg';
                                    }}
                                  />
                                ) : (
                                  <div className="gm-member-initial" aria-hidden="true">
                                    {s.unicodeInitial(m.name, 'F')}
                                  </div>
                                )}
                                <strong>{m.name}</strong>
                                <span>{m.relation}</span>
                              </article>
                            ))}
                          </div>
                        </div>
                      )}

                      {s.compliments.length > 0 && (
                        <aside className="gm-compliments" data-reveal>
                          <h3>
                            {s.isNonEmpty(s.familyCfg.compliments_heading)
                              ? s.familyCfg.compliments_heading
                              : t('family.compliments')}
                          </h3>
                          <ul>
                            {s.compliments.map((c, idx) => (
                              <li key={idx}>{c}</li>
                            ))}
                          </ul>
                          <p className="gm-compliments-signoff">and all our well-wishers ♥</p>
                        </aside>
                      )}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* 6. OUR STORY */}
            {s.hasStory && (
              <section id="section-story" className="gm-story gm-section gm-section--ornament">
                <div className="gm-container">
                  <header className="gm-heading" data-reveal>
                    <span className="gm-eyebrow">{t('story.eyebrow')}</span>
                    <h2>
                      {s.isNonEmpty(s.storyCfg.story_title) ? s.storyCfg.story_title : t('story.title')}
                    </h2>
                    <p>From a chance spark to forever...</p>
                    <div className="gm-flourish" aria-hidden="true">
                      <span>♡</span>
                    </div>
                  </header>

                  <div className="gm-story-grid">
                    <figure className="gm-story-photo m-0" data-reveal>
                      <img
                        src={storyPhoto}
                        alt={coupleLine}
                        loading="lazy"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = GULAB_DEFAULTS.storyPhoto;
                        }}
                      />
                      <figcaption>And so our forever began...</figcaption>
                    </figure>
                    <div className="gm-story-copy" data-reveal>
                      <span className="gm-eyebrow">The beginning of forever</span>
                      {s.storyParas.map((para, i) => (
                        <p key={i}>{para}</p>
                      ))}
                    </div>
                  </div>

                  {s.milestones.length > 0 && (
                    <div className="gm-milestones-wrap" data-reveal>
                      <h3>
                        {s.isNonEmpty(s.storyCfg.milestones_heading)
                          ? s.storyCfg.milestones_heading
                          : 'Our Milestones'}
                      </h3>
                      <div className="gm-timeline">
                        {s.milestones.map((m, idx) => (
                          <article key={m.id || idx} className="gm-milestone">
                            <img
                              src={
                                s.isNonEmpty(m.photo)
                                  ? m.photo!
                                  : `/images/gulab-mahal/milestone-${(idx % 3) + 1}.jpg`
                              }
                              alt={m.label || 'Milestone'}
                              loading="lazy"
                              style={{
                                objectPosition: s.getImagePosition(
                                  `story.milestones.${idx}.photo`,
                                  m.photo,
                                  '50% 25%'
                                ),
                              }}
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).src =
                                  `/images/gulab-mahal/milestone-${(idx % 3) + 1}.jpg`;
                              }}
                            />
                            <time>{m.date}</time>
                            <h4>{m.label}</h4>
                            <p>{m.description}</p>
                          </article>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* 7. WEDDING CELEBRATIONS / EVENTS */}
            {s.hasEvents && (
              <section id="section-events" className="gm-events gm-section">
                <div className="gm-container">
                  <header className="gm-heading" data-reveal>
                    <span className="gm-eyebrow">{t('events.eyebrow')}</span>
                    <h2>
                      {s.isNonEmpty(s.custom.events_section?.events_title)
                        ? s.custom.events_section.events_title
                        : t('events.title')}
                    </h2>
                    {s.isNonEmpty(s.custom.events_section?.events_subtitle) && (
                      <p>{s.custom.events_section.events_subtitle}</p>
                    )}
                    <div className="gm-flourish" aria-hidden="true">
                      <span>✧</span>
                    </div>
                  </header>

                  <div className={`gm-events-grid ${eventsGridModifier}`}>
                    {s.visibleEvents.map((ev, idx) => {
                      const artKey = (ev.eventArtwork || 'custom').toLowerCase();
                      const fallbackPoster =
                        GULAB_DEFAULTS.eventFallbackByArtwork[artKey] || GULAB_DEFAULTS.heroPhoto;
                      const posterSrc =
                        (s.isNonEmpty(ev.posterImageUrl) && s.safeHref(ev.posterImageUrl) !== '#'
                          ? s.safeHref(ev.posterImageUrl)
                          : undefined) || fallbackPoster;
                      const badge = parseBadgeParts(ev.eventDate || ev.date);
                      const displayVenueAddr = ev.addressLocked
                        ? ev.venueAreaPublic || ev.venueCity || s.weddingCity
                        : [ev.venueAddress || ev.venueAreaPublic, ev.venueCity].filter(s.isNonEmpty).join(', ');
                      const mapsHref = s.safeHref(ev.mapLink || ev.mapUrl);
                      const canShowMap = !ev.addressLocked && mapsHref !== '#';

                      return (
                        <article key={ev.id || idx} className="gm-event-card gm-ornate-card" data-reveal>
                          <div className="gm-event-poster">
                            <img
                              src={posterSrc}
                              alt={ev.name || ev.title}
                              loading="lazy"
                              style={{
                                objectPosition: s.getImagePosition(
                                  `events.${idx}.event_poster_image`,
                                  posterSrc,
                                  '50% 25%'
                                ),
                              }}
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).src = fallbackPoster;
                              }}
                            />
                            <div className="gm-event-date-badge">
                              <strong>{badge.day}</strong>
                              <span>{badge.month}</span>
                            </div>
                          </div>

                          <div className="gm-event-content">
                            <h3>{ev.name || ev.title}</h3>
                            {s.isNonEmpty(ev.subtitle) && <p className="gm-event-subtitle">{ev.subtitle}</p>}
                            {s.isNonEmpty(ev.quote) && (
                              <p className="gm-event-quote">&ldquo;{ev.quote}&rdquo;</p>
                            )}
                            {s.isNonEmpty(ev.description) && (
                              <p className="gm-event-description">{ev.description}</p>
                            )}

                            <ul className="gm-event-details">
                              <li>
                                <b aria-hidden="true">▦</b>
                                <span>{s.formatFriendlyDate(ev.eventDate || ev.date, s.lang)}</span>
                              </li>
                              <li>
                                <b aria-hidden="true">◷</b>
                                <span>
                                  {s.formatEventTimeRange(ev)}
                                  {s.isNonEmpty(ev.timeNote) ? ` (${ev.timeNote})` : ''}
                                </span>
                              </li>
                              <li>
                                <b aria-hidden="true">⌖</b>
                                <span>
                                  <strong>{ev.venueName || ev.venue}</strong>
                                  {s.isNonEmpty(displayVenueAddr) ? `, ${displayVenueAddr}` : ''}
                                </span>
                              </li>
                              {s.isNonEmpty(ev.dressCode) && (
                                <li>
                                  <b aria-hidden="true">✧</b>
                                  <span>{ev.dressCode}</span>
                                </li>
                              )}
                            </ul>

                            <div className="gm-event-actions">
                              {canShowMap && (
                                <a
                                  className="gm-btn gm-btn--small"
                                  href={mapsHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  {t('events.openMaps')} ↗
                                </a>
                              )}
                              <button
                                type="button"
                                className="gm-btn gm-btn--small gm-btn--outline"
                                onClick={() => s.downloadIcs(ev)}
                              >
                                {t('events.addCalendar')} +
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* 8. PHOTO GALLERY */}
            {s.hasGallery && (
              <section id="section-gallery" className="gm-gallery gm-section">
                <div className="gm-container">
                  <header className="gm-heading" data-reveal>
                    <span className="gm-eyebrow">{t('gallery.eyebrow')}</span>
                    <h2>
                      {s.isNonEmpty(s.galleryCfg.gallery_title)
                        ? s.galleryCfg.gallery_title
                        : t('gallery.title')}
                    </h2>
                    {s.isNonEmpty(s.galleryCfg.gallery_subtitle) && (
                      <p>{s.galleryCfg.gallery_subtitle}</p>
                    )}
                    <div className="gm-flourish" aria-hidden="true">
                      <span>❀</span>
                    </div>
                  </header>

                  {s.rawAlbums.length > 0 && (
                    <div className="gm-album-tabs" role="tablist" aria-label="Filter photo albums">
                      <button
                        type="button"
                        className="gm-album-tab"
                        aria-pressed={s.activeAlbum === 'All'}
                        onClick={() => s.setActiveAlbum('All')}
                      >
                        {t('gallery.allAlbum')}
                      </button>
                      {s.rawAlbums.map((alb, idx) => (
                        <button
                          key={alb.id || idx}
                          type="button"
                          className="gm-album-tab"
                          aria-pressed={s.activeAlbum === alb.album_name}
                          onClick={() => s.setActiveAlbum(alb.album_name)}
                        >
                          {alb.album_name}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="gm-gallery-grid">
                    {s.filteredPhotos.map((photo, idx) => (
                      <figure
                        key={photo.id || idx}
                        tabIndex={0}
                        role="button"
                        className="gm-gallery-item m-0"
                        data-reveal
                        onClick={() => s.setLightboxIdx(idx)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            s.setLightboxIdx(idx);
                          }
                        }}
                      >
                        <img
                          src={photo.image}
                          alt={photo.caption || 'Wedding moment'}
                          loading="lazy"
                        />
                        {s.isNonEmpty(photo.caption) && <figcaption>{photo.caption}</figcaption>}
                      </figure>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* 9. WEDDING FILMS / VIDEOS */}
            {s.hasVideo && (
              <section id="section-video" className="gm-video gm-section gm-section--compact">
                <div className="gm-container">
                  <header className="gm-heading" data-reveal>
                    <span className="gm-eyebrow">{t('video.eyebrow')}</span>
                    <h2>
                      {s.isNonEmpty(s.videoCfg.video_section_title)
                        ? s.videoCfg.video_section_title
                        : t('video.title')}
                    </h2>
                    {s.isNonEmpty(s.videoCfg.video_subtitle) && <p>{s.videoCfg.video_subtitle}</p>}
                    <div className="gm-flourish" aria-hidden="true">
                      <span>▶</span>
                    </div>
                  </header>

                  <div className={`gm-video-grid ${videoGridModifier}`}>
                    {s.rawVideos.map((vid, idx) => (
                      <article key={vid.id || idx} className="gm-video-card" data-reveal>
                        <button
                          type="button"
                          className="gm-video-thumb"
                          aria-label={`Play ${vid.video_title}`}
                          onClick={() => {
                            const res = s.resolveVideoPlayback(vid, s.previewMode);
                            if (res.mode === 'external') {
                              window.open(res.url, '_blank', 'noopener,noreferrer');
                            } else {
                              s.setActiveVideo(vid);
                            }
                          }}
                        >
                          <img
                            src={vid.thumbnail || s.heroPhotoSrc}
                            alt={vid.video_title}
                            loading="lazy"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = GULAB_DEFAULTS.heroPhoto;
                            }}
                          />
                          <span className="gm-play-btn" aria-hidden="true">▶</span>
                        </button>
                        <div className="gm-video-copy">
                          {s.isNonEmpty(vid.video_category) && <span>{vid.video_category}</span>}
                          <h3>{vid.video_title}</h3>
                          {s.isNonEmpty(vid.video_caption) && <p>{vid.video_caption}</p>}
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* 10. RSVP FORM */}
            {s.hasRsvp && (
              <section id="section-rsvp" className="gm-rsvp gm-section">
                <div className="gm-container">
                  <div className="gm-rsvp-panel" data-reveal>
                    <aside className="gm-rsvp-intro">
                      <span className="gm-eyebrow">Save your seat</span>
                      <h2>
                        {s.isNonEmpty(s.rsvpCfg.rsvp_title) ? s.rsvpCfg.rsvp_title : t('rsvp.title')}
                      </h2>
                      <p>
                        {s.isNonEmpty(s.rsvpCfg.rsvp_intro)
                          ? s.rsvpCfg.rsvp_intro
                          : 'We would be honoured to celebrate this beautiful beginning with you.'}
                      </p>
                      {s.isNonEmpty(s.rsvpCfg.rsvp_deadline) && (
                        <div className="gm-rsvp-deadline">
                          Kindly reply by<br />
                          <strong>{s.formatFriendlyDate(s.rsvpCfg.rsvp_deadline, s.lang)}</strong>
                        </div>
                      )}
                    </aside>

                    <div className="gm-rsvp-body">
                      {s.rsvpSubmitted ? (
                        <div className="text-center py-6 space-y-4">
                          <h3
                            className="text-3xl font-semibold"
                            style={{ fontFamily: 'var(--gm-font-display)', color: 'var(--gm-primary)' }}
                          >
                            {t('rsvp.confirmedTitle')}
                          </h3>
                          <p className="text-sm" style={{ color: 'var(--gm-text-soft)' }}>
                            {s.rsvpCfg.confirmation_message || 'Thank you! Your response has been recorded.'}
                          </p>
                          <button
                            type="button"
                            onClick={() => s.setRsvpSubmitted(false)}
                            className="gm-btn gm-btn--outline"
                          >
                            {t('rsvp.modifyBtn')}
                          </button>
                        </div>
                      ) : !s.rsvpHousehold ? (
                        <form onSubmit={s.handleRsvpLookup} className="space-y-4">
                          <div className="gm-field">
                            <label htmlFor="gm-rsvp-code">Guest / Household Code</label>
                            <div className="flex flex-col sm:flex-row gap-2.5">
                              <input
                                id="gm-rsvp-code"
                                type="text"
                                value={s.rsvpCode}
                                onChange={(e) => s.setRsvpCode(e.target.value)}
                                placeholder={t('rsvp.placeholder')}
                                className="flex-1 uppercase"
                                required
                              />
                              <button
                                type="submit"
                                disabled={s.rsvpBusy}
                                className="gm-btn gm-btn--small shrink-0"
                              >
                                {t('rsvp.unlockBtn')} →
                              </button>
                            </div>
                          </div>
                          {s.rsvpError && (
                            <p className="text-xs font-semibold text-red-700">{s.rsvpError}</p>
                          )}
                        </form>
                      ) : (
                        <form onSubmit={s.handleRsvpSubmit} className="space-y-4">
                          <div
                            className="p-3.5 rounded-xl border font-semibold text-base"
                            style={{
                              borderColor: 'var(--gm-line)',
                              background: 'var(--gm-rose-soft)',
                              color: 'var(--gm-primary)',
                            }}
                          >
                            {s.rsvpHousehold.householdName}
                          </div>

                          {s.rsvpEvents.length > 0 && (
                            <div className="space-y-2">
                              <p className="text-xs font-bold" style={{ color: 'var(--gm-primary)' }}>
                                Which celebrations will you attend?
                              </p>
                              {s.rsvpEvents.map((ev) => (
                                <div
                                  key={ev.id || ev.key}
                                  className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border text-xs"
                                  style={{ borderColor: 'var(--gm-line)' }}
                                >
                                  <span className="font-semibold">{ev.name || ev.title}</span>
                                  <div className="flex gap-4">
                                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                      <input
                                        type="radio"
                                        checked={ev.id ? s.rsvpAttendance[ev.id] !== false : true}
                                        onChange={() =>
                                          ev.id && s.setRsvpAttendance((prev) => ({ ...prev, [ev.id!]: true }))
                                        }
                                      />
                                      {t('rsvp.attending')}
                                    </label>
                                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                      <input
                                        type="radio"
                                        checked={ev.id ? s.rsvpAttendance[ev.id] === false : false}
                                        onChange={() =>
                                          ev.id && s.setRsvpAttendance((prev) => ({ ...prev, [ev.id!]: false }))
                                        }
                                      />
                                      {t('rsvp.unable')}
                                    </label>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            {s.rsvpCfg.ask_guest_count !== false && (
                              <div className="gm-field">
                                <label htmlFor="gm-rsvp-guests">Number of Guests</label>
                                <input
                                  id="gm-rsvp-guests"
                                  type="number"
                                  min={1}
                                  max={12}
                                  value={s.rsvpGuests}
                                  onChange={(e) => s.setRsvpGuests(Number(e.target.value) || 1)}
                                />
                              </div>
                            )}

                            {s.rsvpCfg.ask_meal_preference !== false && (
                              <div className="gm-field">
                                <label htmlFor="gm-rsvp-meal">Meal Preference</label>
                                <select
                                  id="gm-rsvp-meal"
                                  value={s.rsvpMeal}
                                  onChange={(e) => s.setRsvpMeal(e.target.value)}
                                >
                                  {mealOptions.map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </div>

                          {s.rsvpCfg.ask_accommodation && (
                            <label className="flex items-center gap-2.5 text-xs cursor-pointer" style={{ color: 'var(--gm-text-soft)' }}>
                              <input
                                type="checkbox"
                                checked={s.rsvpAccom === 'yes'}
                                onChange={(e) => s.setRsvpAccom(e.target.checked ? 'yes' : 'no')}
                              />
                              I would appreciate hotel / accommodation assistance
                            </label>
                          )}

                          {s.isNonEmpty(s.rsvpCfg.custom_question) && (
                            <div className="gm-field">
                              <label htmlFor="gm-rsvp-custom">{s.rsvpCfg.custom_question}</label>
                              <input
                                id="gm-rsvp-custom"
                                type="text"
                                value={s.rsvpQuestionAns}
                                onChange={(e) => s.setRsvpQuestionAns(e.target.value)}
                              />
                            </div>
                          )}

                          {s.rsvpCfg.ask_message_to_couple !== false && (
                            <div className="gm-field">
                              <label htmlFor="gm-rsvp-msg">Message for {coupleLine}</label>
                              <textarea
                                id="gm-rsvp-msg"
                                rows={2}
                                value={s.rsvpMessage}
                                onChange={(e) => s.setRsvpMessage(e.target.value)}
                                placeholder={t('rsvp.msgLabel')}
                              />
                            </div>
                          )}

                          <button type="submit" disabled={s.rsvpBusy} className="gm-btn w-full sm:w-auto">
                            {t('rsvp.submitBtn')} <span aria-hidden="true">→</span>
                          </button>
                          {s.rsvpError && <p className="text-xs text-red-700">{s.rsvpError}</p>}
                        </form>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* 11. GUEST INFORMATION */}
            {s.hasGuestInfo && (
              <section id="section-guest_info" className="gm-guest-info gm-section gm-section--compact">
                <div className="gm-container">
                  <header className="gm-heading" data-reveal>
                    <span className="gm-eyebrow">{t('guestInfo.eyebrow')}</span>
                    <h2>
                      {s.isNonEmpty(s.giCfg.guest_info_title)
                        ? s.giCfg.guest_info_title
                        : t('guestInfo.title')}
                    </h2>
                    {s.isNonEmpty(s.giCfg.guest_info_subtitle) && <p>{s.giCfg.guest_info_subtitle}</p>}
                    <div className="gm-flourish" aria-hidden="true">
                      <span>✧</span>
                    </div>
                  </header>

                  <div className="gm-info-grid">
                    {s.infoBlocks.map((block, idx) => {
                      const isOpen = s.openAccIdx === idx;
                      return (
                        <article key={block.id || idx} className="gm-info-card" data-reveal>
                          <button
                            type="button"
                            className="gm-info-trigger"
                            aria-expanded={isOpen}
                            onClick={() => s.setOpenAccIdx(isOpen ? -1 : idx)}
                          >
                            {s.isNonEmpty(block.type) && (
                              <span className="gm-info-badge">{block.type}</span>
                            )}
                            <span>{block.title}</span>
                            <span
                              className="gm-info-chevron"
                              style={{ transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}
                              aria-hidden="true"
                            >
                              ⌄
                            </span>
                          </button>
                          {isOpen && (
                            <div className="gm-info-body">
                              <p className="m-0">{block.body}</p>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* 12. HOSPITALITY & CONTACTS */}
            {s.hasContact && (
              <section id="section-contact" className="gm-contact gm-section gm-section--compact">
                <div className="gm-container">
                  <header className="gm-heading" data-reveal>
                    <span className="gm-eyebrow">{t('contact.eyebrow')}</span>
                    <h2>
                      {s.isNonEmpty(s.contactCfg.contact_title)
                        ? s.contactCfg.contact_title
                        : t('contact.title')}
                    </h2>
                    <p>For any assistance before or during the celebrations, please reach out.</p>
                    <div className="gm-flourish" aria-hidden="true">
                      <span>♡</span>
                    </div>
                  </header>

                  <div className="gm-contacts-grid">
                    {s.contacts.map((ct, idx) => {
                      const tel = String(ct.phone || '').replace(/[^+\d]/g, '');
                      const wa = String(ct.whatsapp || '').replace(/\D/g, '');
                      return (
                        <article key={ct.id || idx} className="gm-contact-card gm-ornate-card" data-reveal>
                          <div className="gm-contact-avatar" aria-hidden="true">
                            {s.unicodeInitial(ct.name, 'C')}
                          </div>
                          {s.isNonEmpty(ct.label) && <p className="gm-contact-role">{ct.label}</p>}
                          <h3>{ct.name}</h3>
                          {s.isNonEmpty(ct.phone) && (
                            <p>
                              <a href={`tel:${tel}`}>{ct.phone}</a>
                            </p>
                          )}
                          {s.isNonEmpty(ct.email) && (
                            <p>
                              <a href={`mailto:${ct.email}`}>{ct.email}</a>
                            </p>
                          )}
                          {(tel || wa) && (
                            <div className="gm-contact-actions">
                              {tel && (
                                <a className="gm-btn gm-btn--small" href={`tel:${tel}`}>
                                  {t('contact.callBtn')}
                                </a>
                              )}
                              {wa && (
                                <a
                                  className="gm-btn gm-btn--small gm-btn--outline"
                                  href={s.safeHref(`https://wa.me/${wa}`)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  WhatsApp
                                </a>
                              )}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* 13. WISHES & GUESTBOOK */}
            {s.hasGuestbook && (
              <section id="section-guestbook" className="gm-guestbook gm-section">
                <div className="gm-container">
                  <header className="gm-heading" data-reveal>
                    <span className="gm-eyebrow">{t('guestbook.eyebrow')}</span>
                    <h2>
                      {s.isNonEmpty(s.gbCfg.guestbook_title)
                        ? s.gbCfg.guestbook_title
                        : t('guestbook.title')}
                    </h2>
                    {s.isNonEmpty(s.gbCfg.guestbook_subtitle) && <p>{s.gbCfg.guestbook_subtitle}</p>}
                    <div className="gm-flourish" aria-hidden="true">
                      <span>♡</span>
                    </div>
                  </header>

                  <div className={`gm-guestbook-grid ${!s.allowWishes ? 'is-single-col' : ''}`}>
                    <div className="gm-wishes-grid">
                      {s.localWishes.length > 0 ? (
                        s.localWishes.map((w: any, idx: number) => (
                          <article key={w.id || idx} className="gm-wish-card" data-reveal>
                            <span className="gm-wish-avatar" aria-hidden="true">
                              {s.unicodeInitial(w.name, 'G')}
                            </span>
                            <p>&ldquo;{w.message}&rdquo;</p>
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <strong className="block">{w.name}</strong>
                                {s.isNonEmpty(w.relation) && (
                                  <span className="text-xs" style={{ color: 'var(--gm-text-soft)' }}>
                                    {w.relation}
                                  </span>
                                )}
                              </div>
                              {w.pendingApproval && (
                                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border border-amber-400 text-amber-800 bg-amber-50">
                                  Pending
                                </span>
                              )}
                            </div>
                          </article>
                        ))
                      ) : (
                        <div className="sm:col-span-2 p-8 text-center gm-ornate-card">
                          <p
                            className="text-2xl mb-1"
                            style={{ fontFamily: 'var(--gm-font-display)', color: 'var(--gm-primary)' }}
                          >
                            Leave the First Blessing
                          </p>
                          <p className="text-xs" style={{ color: 'var(--gm-text-soft)' }}>
                            Share your warm wishes for {coupleLine}.
                          </p>
                        </div>
                      )}
                    </div>

                    {s.allowWishes && (
                      <aside className="gm-wish-form-card gm-ornate-card" data-reveal>
                        <h3>{t('guestbook.leaveTitle')}</h3>
                        <form onSubmit={s.handleWishSubmit} className="space-y-3.5">
                          <div className="gm-field">
                            <label htmlFor="gm-wish-name">{t('guestbook.yourName')}</label>
                            <input
                              id="gm-wish-name"
                              type="text"
                              value={s.wishName}
                              onChange={(e) => s.setWishName(e.target.value)}
                              placeholder={t('guestbook.yourName')}
                              required
                            />
                          </div>
                          <div className="gm-field">
                            <label htmlFor="gm-wish-rel">{t('guestbook.relationOpt')}</label>
                            <input
                              id="gm-wish-rel"
                              type="text"
                              value={s.wishRel}
                              onChange={(e) => s.setWishRel(e.target.value)}
                              placeholder={t('guestbook.relationOpt')}
                            />
                          </div>
                          <div className="gm-field">
                            <label htmlFor="gm-wish-msg">{t('guestbook.yourWish')}</label>
                            <textarea
                              id="gm-wish-msg"
                              rows={3}
                              value={s.wishMsg}
                              onChange={(e) => s.setWishMsg(e.target.value)}
                              placeholder={t('guestbook.yourWish')}
                              required
                            />
                          </div>
                          <button type="submit" className="gm-btn w-full">
                            {t('guestbook.sendBtn')} <span aria-hidden="true">→</span>
                          </button>
                          {s.wishStatus && (
                            <p className="text-xs font-semibold" style={{ color: 'var(--gm-primary)' }}>
                              {s.wishStatus}
                            </p>
                          )}
                        </form>
                      </aside>
                    )}
                  </div>
                </div>
              </section>
            )}
          </main>

          {/* 14. FOOTER */}
          <footer id="section-footer" className="gm-footer">
            <div className="gm-container">
              <div className="gm-footer-monogram">
                {p1Initial}&amp;{p2Initial}
              </div>
              <p className="gm-footer-names">{s.footerNames || coupleLine}</p>
              {s.isNonEmpty(s.footerCfg.footer_message) && (
                <p className="gm-footer-message">{s.footerCfg.footer_message}</p>
              )}
              {(s.isNonEmpty(s.weddingDate) || s.isNonEmpty(s.weddingCity)) && (
                <div className="gm-footer-meta">
                  {s.isNonEmpty(s.weddingDate) && (
                    <span>
                      <b aria-hidden="true">▦</b>
                      <time dateTime={String(s.weddingDate).split('T')[0]}>
                        {s.formatFriendlyDate(s.weddingDate, s.lang)}
                      </time>
                    </span>
                  )}
                  {s.isNonEmpty(s.weddingCity) && (
                    <span>
                      <b aria-hidden="true">⌖</b>
                      <span>{s.weddingCity}</span>
                    </span>
                  )}
                </div>
              )}
              {s.showBranding && (
                <p className="gm-footer-platform">{t('branding.footerLine')}</p>
              )}
            </div>
          </footer>

          {/* FLOATING MUSIC TOGGLE */}
          {!isThumbnail && (s.safeAudioUrl || s.previewMode) && (
            <FloatingMusicButton
              playing={s.musicPlaying}
              label={s.musicPlaying ? t('audio.playing') : s.musicTitle || t('audio.play')}
              musicTitle={s.musicTitle}
              onClick={() => s.toggleMusic()}
              buttonClassName="px-4 py-2 rounded-full text-xs font-bold shadow-xl border border-[#f6d58e]/60 text-[#fff8ed] bg-[#641424]/95"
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
