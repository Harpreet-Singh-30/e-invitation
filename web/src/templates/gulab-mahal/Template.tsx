import { useEffect, useRef, useState } from 'react';
import type { TemplateData } from '../adapter';
import { useMasterWeddingState } from '../common/useMasterWeddingState';
import { SharedLightboxModal, SharedVideoModal } from '../common/MediaModals';
import './template.css';

const GULAB_PRESETS = [
  'maroon-gold',
  'royal-blue-silver',
  'emerald-champagne',
  'blush-rosegold',
] as const;

const GULAB_DEFAULTS = {
  gateScene: '/images/gulab-mahal/gate-backdrop-clean.jpg',
  gateSceneDesktop: '/images/gulab-mahal/gate-backdrop-desktop.jpg',
  heroPhoto: '/images/gulab-mahal/hero-couple.png',
  floralIvory: '/images/gulab-mahal/floral-corner.png',
  floralCrimson: '/images/gulab-mahal/floral-corner-crimson.png',
  welcomePhoto: '/images/gulab-mahal/welcome-mandap.jpg',
  storyPhoto: '/images/gulab-mahal/story-sunset.jpg',
  side1Photo: '/images/gulab-mahal/family-1.jpg',
  side2Photo: '/images/gulab-mahal/family-2.jpg',
  eventFallbackByArtwork: {
    haldi: '/images/gulab-mahal/event-haldi.jpg',
    mehendi: '/images/gulab-mahal/mehendi-hands.jpg',
    sangeet: '/images/gulab-mahal/event-wedding.jpg',
    pheras: '/images/gulab-mahal/event-wedding.jpg',
    wedding: '/images/gulab-mahal/event-wedding.jpg',
    reception: '/images/gulab-mahal/reception-decor.jpg',
    cocktail: '/images/gulab-mahal/reception-decor.jpg',
    custom: '/images/gulab-mahal/welcome-mandap.jpg',
  } as Record<string, string>,
};

const PETALS = [
  { left: '8%', size: 9, duration: '9.5s', delay: '0s' },
  { left: '21%', size: 11, duration: '11.2s', delay: '1.8s' },
  { left: '34%', size: 8, duration: '8.8s', delay: '3.4s' },
  { left: '66%', size: 10, duration: '10.6s', delay: '1.1s' },
  { left: '79%', size: 9, duration: '9.2s', delay: '2.6s' },
  { left: '91%', size: 11, duration: '12s', delay: '0.6s' },
];

/** Clean inline hairline botanical monogram wreath SVG for Gate Cover & Navbar */
function MonogramWreath({
  p1Initial,
  p2Initial,
  small = false,
}: {
  p1Initial: string;
  p2Initial: string;
  small?: boolean;
}) {
  return (
    <div className={small ? 'gm-nav-wreath' : 'gm-gate-seal'}>
      <svg
        className="gm-gate-seal-svg"
        viewBox="0 0 120 120"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="60" cy="60" r="46" stroke="#c79a4b" strokeWidth="1.2" opacity="0.78" />
        <circle cx="60" cy="60" r="41" stroke="#c79a4b" strokeWidth="0.7" opacity="0.52" />
        {/* Delicate rose/leaf sprigs around top & lower-left rim */}
        <path
          d="M28 84c-8-10-12-24-9-38m6-14c10-12 24-18 40-16m24 12c9 10 12 25 8 39"
          stroke="#9aa37b"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <circle cx="24" cy="74" r="6.5" fill="#eab3bc" opacity="0.92" />
        <circle cx="24" cy="74" r="3" fill="#c75469" opacity="0.82" />
        <circle cx="33" cy="86" r="5" fill="#f7d3d9" opacity="0.92" />
        <circle cx="94" cy="40" r="5.5" fill="#eab3bc" opacity="0.88" />
        <circle cx="94" cy="40" r="2.5" fill="#c75469" opacity="0.75" />
        <ellipse cx="18" cy="61" rx="4.5" ry="2.2" transform="rotate(-30 18 61)" fill="#899c74" opacity="0.85" />
        <ellipse cx="32" cy="96" rx="4.5" ry="2" transform="rotate(20 32 96)" fill="#899c74" opacity="0.85" />
        <ellipse cx="98" cy="54" rx="4.2" ry="2" transform="rotate(40 98 54)" fill="#899c74" opacity="0.85" />
      </svg>
      {small ? (
        <span>
          {p1Initial}&amp;{p2Initial}
        </span>
      ) : (
        <div className="gm-gate-seal-letters">
          <span>{p1Initial}</span>
          <span className="gm-gate-seal-amp">&amp;</span>
          <span>{p2Initial}</span>
        </div>
      )}
    </div>
  );
}

/** Octagonal scalloped antique medallion SVG matching 02-countdown.png */
function ScallopedTileFrame() {
  return (
    <svg
      className="gm-tile-svg"
      viewBox="0 0 132 104"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M16 4h100c2 6 6 10 12 12v72c-6 2-10 6-12 12H16c-2-6-6-10-12-12V16c6-2 10-6 12-12Z"
        fill="#fffaf3"
        stroke="#e0c292"
        strokeWidth="1.2"
      />
      <path
        d="M20 9h92c2 5 5 8 11 10v66c-6 2-9 5-11 10H20c-2-5-5-8-11-10V19c6-2 9-5 11-10Z"
        stroke="#ead4ad"
        strokeWidth="0.75"
      />
    </svg>
  );
}

/** Delicate gold olive twig divider icon flanking Countdown headline */
function GoldSprig({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      width="32"
      height="14"
      viewBox="0 0 32 14"
      fill="none"
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
      aria-hidden="true"
    >
      <path d="M2 7h27" stroke="#c79a4b" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M18 7c3-4 7-5 10-4-2 3-5 4-10 4Zm0 0c3 4 7 5 10 4-2-3-5-4-10-4Z" fill="#d7b16a" />
    </svg>
  );
}

function CalendarIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <rect x="3" y="4" width="18" height="17" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  );
}

function PinIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <path d="M12 21s-7-6.2-7-11.5a7 7 0 1 1 14 0C19 14.8 12 21 12 21Z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
  );
}

function SparkleIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z" />
    </svg>
  );
}

function AccordionTypeIcon({ type }: { type?: string }) {
  const kind = (type || '').toLowerCase();
  if (kind.includes('hotel') || kind.includes('stay') || kind.includes('accom')) {
    return (
      <svg className="gm-accordion-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <path d="M3 18v-8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v8M3 14h18M7 10V7h4v3" />
      </svg>
    );
  }
  if (kind.includes('weather') || kind.includes('attire') || kind.includes('dress') || kind.includes('climate')) {
    return (
      <svg className="gm-accordion-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41" />
      </svg>
    );
  }
  return (
    <svg className="gm-accordion-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5Z" />
    </svg>
  );
}

/**
 * Gulab Mahal — Watercolor Floral & Royal Parchment Indian Wedding Invitation.
 * Faithful React implementation of the approved Gulab Mahal artwork package with
 * dynamic household RSVP, ICS calendar export, audio controls, album lightbox, and guestbook.
 */
export default function GulabMahalTemplate({ data }: { data: TemplateData }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const isThumbnail = Boolean((data as any)?._isThumbnail);

  const s = useMasterWeddingState(data, {
    defaultHeroPhoto: GULAB_DEFAULTS.heroPhoto,
    defaultPreset: 'maroon-gold',
    allowedPresets: GULAB_PRESETS,
    revealDelayMs: 650,
  });

  const { t, heroCfg, coupleLine, p1, p2 } = s;

  // Local toggle for "Read More" expandable story/welcome on compact mobile screens & View All photos
  const [mobileWelcomeExpanded, setMobileWelcomeExpanded] = useState(false);
  const [mobileStoryExpanded, setMobileStoryExpanded] = useState(false);
  const [allPhotosOpen, setAllPhotosOpen] = useState(false);
  const [localRsvpNote, setLocalRsvpNote] = useState('');

  const p1Initial = s.unicodeInitial(p1, 'A');
  const p2Initial = s.unicodeInitial(p2, 'R');
  const p1FullName =
    (s.isNonEmpty(heroCfg.partner1_full_name) ? heroCfg.partner1_full_name : '') || p1;
  const p2FullName =
    (s.isNonEmpty(heroCfg.partner2_full_name) ? heroCfg.partner2_full_name : '') || p2;

  const welcomePhoto =
    s.isNonEmpty(s.welcomeCfg.welcome_photo) && s.safeHref(s.welcomeCfg.welcome_photo) !== '#'
      ? s.welcomeCfg.welcome_photo
      : GULAB_DEFAULTS.welcomePhoto;
  const storyPhoto =
    s.isNonEmpty(s.storyCfg.story_photo) && s.safeHref(s.storyCfg.story_photo) !== '#'
      ? s.storyCfg.story_photo
      : GULAB_DEFAULTS.storyPhoto;

  const side1Photo =
    s.isNonEmpty(s.familyCfg.partner1_photo) && s.safeHref(s.familyCfg.partner1_photo) !== '#'
      ? s.familyCfg.partner1_photo
      : GULAB_DEFAULTS.side1Photo;
  const side2Photo =
    s.isNonEmpty(s.familyCfg.partner2_photo) && s.safeHref(s.familyCfg.partner2_photo) !== '#'
      ? s.familyCfg.partner2_photo
      : GULAB_DEFAULTS.side2Photo;

  const backDeckPhoto1 =
    s.rawGalleryPhotos[1]?.image || GULAB_DEFAULTS.eventFallbackByArtwork.reception;
  const backDeckPhoto2 =
    s.rawGalleryPhotos[2]?.image || GULAB_DEFAULTS.eventFallbackByArtwork.wedding;

  const blessingLine =
    heroCfg.blessing_line || '|| Shree Ganeshaya Namah ||';
  const introLine = heroCfg.intro_line || 'Together Forever';
  const tagline = heroCfg.tagline || 'Two Hearts... One Beautiful Journey...';
  const inviteLine =
    heroCfg.invite_line || 'We cordially invite you to celebrate our wedding';
  const hashtag =
    heroCfg.hashtag !== undefined
      ? heroCfg.hashtag
      : heroCfg.wedding_hashtag !== undefined
      ? heroCfg.wedding_hashtag
      : `#${p1}${p2}Forever`;
  const friendlyDate = s.weddingDate
    ? s.formatFriendlyDate(s.weddingDate) || s.weddingDate
    : '';
  const friendlyDeadline = s.rsvpDeadline
    ? s.formatFriendlyDate(s.rsvpDeadline) || s.rsvpDeadline
    : '';

  const mealOptions: string[] = Array.isArray(s.rsvpCfg.meal_options)
    ? s.rsvpCfg.meal_options.filter((m: unknown): m is string => typeof m === 'string' && m.trim().length > 0)
    : s.rsvpCfg.meal_options === undefined
    ? ['Vegetarian', 'Non-Vegetarian', 'Jain', 'Vegan']
    : [];

  const eventsCountClass =
    s.visibleEvents.length === 1
      ? 'gm-events-grid--count-1'
      : s.visibleEvents.length === 2
      ? 'gm-events-grid--count-2'
      : s.visibleEvents.length === 3
      ? 'gm-events-grid--count-3'
      : '';

  const videoCountClass =
    s.rawVideos.length === 1
      ? 'gm-video-grid--count-1'
      : s.rawVideos.length === 2
      ? 'gm-video-grid--count-2'
      : '';

  const contactCountClass =
    s.contacts.length === 1
      ? 'gm-contact-grid--count-1'
      : s.contacts.length === 2
      ? 'gm-contact-grid--count-2'
      : '';

  const handleAttendanceToggle = (choice: 'yes' | 'no') => {
    s.setRsvpAttending(choice === 'yes');
    const next: Record<string, boolean> = {};
    s.rsvpEvents.forEach((ev) => {
      if (ev.id) next[ev.id] = choice === 'yes';
    });
    s.setRsvpAttendance(next);
  };

  const onRsvpSubmitClick = (e: React.FormEvent) => {
    setLocalRsvpNote('');
    s.handleRsvpSubmit(e);
  };

  // Sync mobile nav drawer clean on hash navigation
  useEffect(() => {
    if (!s.curtainOpen) {
      s.setMobileNavOpen(false);
    }
  }, [s.curtainOpen]);

  // Ensure initial rsvp event checkboxes appear pleasantly pre-populated on first load
  const initializedEventsRef = useRef(false);
  useEffect(() => {
    if (!initializedEventsRef.current && s.rsvpEvents.length > 0 && Object.keys(s.rsvpAttendance).length === 0) {
      initializedEventsRef.current = true;
      const defaults: Record<string, boolean> = {};
      s.rsvpEvents.slice(0, Math.max(1, s.rsvpEvents.length - 1)).forEach((ev) => {
        if (ev.id) defaults[ev.id] = true;
      });
      s.setRsvpAttendance(defaults);
    }
  }, [s.rsvpEvents]);

  const galleryPreviewPhotos = s.filteredPhotos.slice(0, 6);
  const milestoneList = s.milestones.slice(0, 4);

  const sectionOrderList =
    s.sectionOrder.length > 0
      ? s.sectionOrder
      : [
          'countdown',
          'welcome',
          'family',
          'story',
          'events',
          'gallery',
          'video',
          'rsvp',
          'guest_info',
          'guestbook',
        ];

  return (
    <div
      ref={rootRef}
      className="gm-root ih-gulab-mahal"
      data-theme={s.themePreset}
      lang={s.lang}
    >
      {/* ====================================================================
          0. ENTRANCE COVER / PALACE MANDAP GATE (#section-gate)
          ==================================================================== */}
      {!isThumbnail && !s.curtainOpen && (
        <section
          id="section-gate"
          className={`gm-gate ${s.isOpeningDoor ? 'gm-gate--hidden' : ''}`}
          aria-label="Wedding Invitation Entrance Cover"
        >
          <picture className="gm-gate-bg">
            <source
              media="(min-width: 768px) and (min-aspect-ratio: 1/1)"
              srcSet={GULAB_DEFAULTS.gateSceneDesktop}
            />
            <img
              src={GULAB_DEFAULTS.gateScene}
              alt=""
              className="gm-gate-bg"
            />
          </picture>
          <div className="gm-gate-veil" aria-hidden="true" />

          {/* Floating rose petals */}
          <div className="gm-gate-petals" aria-hidden="true">
            {PETALS.map((pt, i) => (
              <span
                key={i}
                className="gm-petal"
                style={{
                  left: pt.left,
                  width: pt.size,
                  height: Math.round(pt.size * 1.2),
                  animationDuration: pt.duration,
                  animationDelay: pt.delay,
                }}
              />
            ))}
          </div>

          <div className="gm-gate-content">
            <MonogramWreath p1Initial={p1Initial} p2Initial={p2Initial} />

            {s.isNonEmpty(blessingLine) && (
              <p className="gm-blessing">{blessingLine}</p>
            )}

            <div className="gm-intro-line">
              <span className="gm-intro-script">{introLine}</span>
            </div>
            <div className="gm-gate-heart" aria-hidden="true">
              ♥
            </div>

            <h1 className="gm-couple-script">
              <span>{p1}</span>
              {p2 && (
                <>
                  <span className="gm-couple-amp">&amp;</span>
                  <span>{p2}</span>
                </>
              )}
            </h1>

            {(s.isNonEmpty(p1FullName) || s.isNonEmpty(p2FullName)) && (
              <p className="gm-fullnames">
                {p1FullName}
                {s.isNonEmpty(p2FullName) && (
                  <>
                    <span className="gm-fullnames-amp">&amp;</span>
                    {p2FullName}
                  </>
                )}
              </p>
            )}

            {s.isNonEmpty(tagline) && <p className="gm-tagline">{tagline}</p>}

            <p className="gm-invite-text">{inviteLine}</p>

            {(friendlyDate || s.weddingCity) && (
              <div className="gm-meta-row">
                {friendlyDate && (
                  <span className="gm-meta-item">
                    <CalendarIcon size={15} />
                    <span>{friendlyDate}</span>
                  </span>
                )}
                {friendlyDate && s.weddingCity && (
                  <span className="gm-meta-sep" aria-hidden="true">
                    |
                  </span>
                )}
                {s.weddingCity && (
                  <span className="gm-meta-item">
                    <PinIcon size={15} />
                    <span>{s.weddingCity}</span>
                  </span>
                )}
              </div>
            )}

            <button
              type="button"
              className="gm-open-btn"
              onClick={s.handleOpenInvitation}
            >
              <span>Open Invitation</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>

          <button
            type="button"
            className="gm-gate-scroll-cue"
            onClick={s.handleOpenInvitation}
            aria-label="Enter Invitation"
          >
            <span className="gm-mouse-icon" aria-hidden="true">
              <span className="gm-mouse-dot" />
            </span>
            <span className="gm-scroll-label">Scroll to Explore</span>
          </button>
        </section>
      )}

      {/* ====================================================================
          MAIN INVITATION PAGE BODY
          ==================================================================== */}
      <main
        className={`gm-main ${
          !isThumbnail && !s.curtainOpen ? 'gm-main--locked' : ''
        }`}
      >
        {/* Top Frosted Navbar (#section-navbar) */}
        <header id="section-navbar" className="gm-navbar">
          <div className="gm-nav-inner">
            <a href="#section-hero" className="gm-nav-brand" aria-label={coupleLine}>
              <MonogramWreath p1Initial={p1Initial} p2Initial={p2Initial} small />
            </a>

            <nav className="gm-nav-links" aria-label="Invitation sections">
              {s.navItems.map((item) => (
                <a key={item.id} href={`#section-${item.id}`}>
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="gm-nav-actions">
              {s.hasRsvp && (
                <a href="#section-rsvp" className="gm-pill-primary gm-pill-primary--sm">
                  RSVP →
                </a>
              )}
              <button
                type="button"
                className="gm-mobile-menu-btn"
                aria-label="Toggle Menu"
                aria-expanded={s.mobileNavOpen}
                onClick={() => s.setMobileNavOpen(!s.mobileNavOpen)}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
              </button>
            </div>
          </div>

          {s.mobileNavOpen && (
            <nav className="gm-mobile-drawer gm-mobile-drawer--open" aria-label="Mobile navigation">
              {s.navItems.map((item) => (
                <a
                  key={item.id}
                  href={`#section-${item.id}`}
                  onClick={() => s.setMobileNavOpen(false)}
                >
                  {item.label}
                </a>
              ))}
            </nav>
          )}
        </header>

        {/* Top-Right Music Dock matching 01-hero.png */}
        {!isThumbnail && (s.safeAudioUrl || Boolean(data.isPreview)) && (
          <div className="gm-music-dock">
            <button
              type="button"
              className="gm-music-orb"
              onClick={() => s.toggleMusic()}
              aria-pressed={s.musicPlaying}
              aria-label={s.musicPlaying ? 'Pause Wedding Music' : 'Play Wedding Music'}
              title={s.musicTitle || 'Wedding Vibes'}
            >
              {s.musicPlaying ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M8 5.5v13l11-6.5-11-6.5Z" />
                </svg>
              )}
            </button>
            <span className="gm-music-label">
              {s.musicTitle || 'Wedding Vibes'}
            </span>
          </div>
        )}

        {/* ==================================================================
            1. HERO SECTION (#section-hero)
            ================================================================== */}
        <section id="section-hero" className="gm-hero">
          {/* Watercolor Floral Corner Clusters */}
          <img
            src={GULAB_DEFAULTS.floralIvory}
            alt=""
            className="gm-floral-corner gm-floral-corner--tl gm-floral-hero-tl"
            aria-hidden="true"
          />
          <img
            src={GULAB_DEFAULTS.floralIvory}
            alt=""
            className="gm-floral-corner gm-floral-corner--bl gm-floral-hero-bl"
            aria-hidden="true"
          />

          {/* Seamless Feathered Portrait on Right */}
          <div className="gm-hero-portrait-wrap" aria-hidden="true">
            <img
              src={s.heroPhotoSrc}
              alt={coupleLine}
              className="gm-hero-portrait-img"
              style={{ objectPosition: s.heroPhotoPosition }}
            />
          </div>

          <img
            src={GULAB_DEFAULTS.floralIvory}
            alt=""
            className="gm-floral-corner gm-floral-corner--br gm-floral-hero-br"
            aria-hidden="true"
          />

          <div className="gm-hero-inner">
            <div className="gm-hero-copy">
              {s.isNonEmpty(blessingLine) && (
                <p className="gm-blessing">{blessingLine}</p>
              )}

              <div className="gm-intro-script" style={{ marginBottom: 4 }}>
                {introLine}
              </div>

              <h1 className="gm-couple-script">
                <span>{p1}</span>
                {p2 && (
                  <>
                    <span className="gm-couple-amp">&amp;</span>
                    <span>{p2}</span>
                  </>
                )}
              </h1>

              {(s.isNonEmpty(p1FullName) || s.isNonEmpty(p2FullName)) && (
                <p className="gm-fullnames">
                  {p1FullName}
                  {s.isNonEmpty(p2FullName) && (
                    <>
                      <span className="gm-fullnames-amp">&amp;</span>
                      {p2FullName}
                    </>
                  )}
                </p>
              )}

              {s.isNonEmpty(tagline) && (
                <p className="gm-tagline">{tagline}</p>
              )}

              <p className="gm-invite-text">{inviteLine}</p>

              {(friendlyDate || s.weddingCity) && (
                <div className="gm-meta-row" style={{ marginBottom: 16 }}>
                  {friendlyDate && (
                    <span className="gm-meta-item">
                      <CalendarIcon size={14} />
                      <span>{friendlyDate}</span>
                    </span>
                  )}
                  {friendlyDate && s.weddingCity && (
                    <span className="gm-meta-sep" aria-hidden="true">
                      •
                    </span>
                  )}
                  {s.weddingCity && (
                    <span className="gm-meta-item">
                      <PinIcon size={14} />
                      <span>{s.weddingCity}</span>
                    </span>
                  )}
                </div>
              )}

              <div className="gm-hero-ctas">
                {s.hasEvents && (
                  <a href="#section-events" className="gm-pill-primary">
                    Explore Celebrations →
                  </a>
                )}
                {s.hasRsvp && (
                  <a href="#section-rsvp" className="gm-pill-outline">
                    RSVP Now →
                  </a>
                )}
              </div>

              {s.isNonEmpty(hashtag) && (
                <div className="gm-hashtag-row">{hashtag}</div>
              )}
            </div>
          </div>
        </section>

        {/* ==================================================================
            DYNAMIC / ORDERED CONTENT SECTIONS
            ================================================================== */}
        {sectionOrderList.map((secKey) => {
          /* ---------------- 2. COUNTDOWN ---------------- */
          if (secKey === 'countdown' && s.hasCountdown) {
            return (
              <section key="countdown" id="section-countdown" className="gm-countdown-band">
                <div className="gm-damask-wash" aria-hidden="true" />
                <img
                  src={GULAB_DEFAULTS.floralIvory}
                  alt=""
                  className="gm-floral-corner gm-floral-corner--br"
                  style={{ width: 148, height: 148, opacity: 0.78 }}
                  aria-hidden="true"
                />
                <div className="gm-container">
                  <div className="gm-countdown-layout">
                    <div>
                      <div className="gm-countdown-heading">
                        <GoldSprig />
                        <h2>
                          {s.countdownCfg.countdown_label ||
                            s.countdownCfg.countdown_title ||
                            (s.countdownParts.isPast
                              ? 'Forever Begins Today'
                              : 'Our Big Day is Almost Here!')}
                        </h2>
                        <GoldSprig flip />
                      </div>

                      <div className="gm-tiles-grid">
                        {[
                          { v: String(s.countdownParts.days).padStart(2, '0'), l: 'Days' },
                          { v: String(s.countdownParts.hours).padStart(2, '0'), l: 'Hours' },
                          { v: String(s.countdownParts.mins).padStart(2, '0'), l: 'Minutes' },
                          { v: String(s.countdownParts.secs).padStart(2, '0'), l: 'Seconds' },
                        ].map((unit) => (
                          <div key={unit.l} className="gm-tile">
                            <ScallopedTileFrame />
                            <span className="gm-tile-num">{unit.v}</span>
                            <span className="gm-tile-lbl">{unit.l}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="gm-vert-ornament" aria-hidden="true" />

                    <div className="gm-after-note">
                      <svg
                        width="22"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#c79a4b"
                        strokeWidth="1.4"
                        aria-hidden="true"
                      >
                        <path d="M12 21s-7.5-4.7-9.5-9.2C.9 8.2 3.1 4.5 6.8 4.5c2 0 3.7 1 5.2 2.9 1.5-1.9 3.2-2.9 5.2-2.9 3.7 0 5.9 3.7 4.3 7.3C19.5 16.3 12 21 12 21Z" />
                      </svg>
                      <p>
                        {s.countdownCfg.after_event_message ||
                          'After the wedding, this page will hold our special memories forever ♥'}
                      </p>
                    </div>
                  </div>
                </div>
              </section>
            );
          }

          /* ---------------- 3. WELCOME ---------------- */
          if (secKey === 'welcome' && s.hasWelcome) {
            const rawWelcomeText = String(s.welcomeMsgFallback || '');
            const paragraphs = rawWelcomeText
              .split(/\n{2,}|\r\n\r\n/)
              .map((line) => line.trim())
              .filter(Boolean);

            return (
              <section key="welcome" id="section-welcome" className="gm-welcome">
                <img
                  src={GULAB_DEFAULTS.floralIvory}
                  alt=""
                  className="gm-floral-corner gm-floral-corner--bl"
                  style={{ width: 175, height: 175, opacity: 0.88 }}
                  aria-hidden="true"
                />
                <img
                  src={GULAB_DEFAULTS.floralIvory}
                  alt=""
                  className="gm-floral-corner gm-floral-corner--br"
                  style={{ width: 175, height: 175, opacity: 0.88 }}
                  aria-hidden="true"
                />

                <div className="gm-container">
                  <div className="gm-welcome-grid">
                    {/* Stacked 3-layer Postcard Deck */}
                    <div className="gm-photo-deck">
                      <div className="gm-deck-card gm-deck-card--back1">
                        <img
                          src={backDeckPhoto1}
                          alt=""
                          style={{
                            objectPosition: s.rawGalleryPhotos[1]
                              ? s.getGalleryImagePosition(s.rawGalleryPhotos[1], 1)
                              : s.getImagePosition(undefined, backDeckPhoto1, '50% 25%'),
                          }}
                        />
                      </div>
                      <div className="gm-deck-card gm-deck-card--back2">
                        <img
                          src={backDeckPhoto2}
                          alt=""
                          style={{
                            objectPosition: s.rawGalleryPhotos[2]
                              ? s.getGalleryImagePosition(s.rawGalleryPhotos[2], 2)
                              : s.getImagePosition(undefined, backDeckPhoto2, '50% 25%'),
                          }}
                        />
                      </div>
                      <div className="gm-deck-card gm-deck-card--front">
                        <img
                          src={welcomePhoto}
                          alt={s.welcomeCfg.welcome_title || 'Welcome to our wedding'}
                          style={{
                            objectPosition: s.getImagePosition(
                              'welcome.welcome_photo',
                              welcomePhoto,
                              '50% 50%'
                            ),
                          }}
                        />
                      </div>
                    </div>

                    <div className="gm-welcome-copy">
                      <h2>
                        {s.welcomeCfg.welcome_title || 'Welcome to Our Wedding!'}
                      </h2>

                      {(mobileWelcomeExpanded
                        ? paragraphs
                        : paragraphs.slice(0, 3)
                      ).map((para, idx) => (
                        <p key={idx}>{para}</p>
                      ))}

                      {paragraphs.length > 3 && !mobileWelcomeExpanded && (
                        <button
                          type="button"
                          onClick={() => setMobileWelcomeExpanded(true)}
                          className="text-xs font-semibold text-[#731426] underline cursor-pointer mb-2"
                        >
                          Read More ↓
                        </button>
                      )}

                      <p className="gm-welcome-sig-label">
                        {s.welcomeCfg.closing_note || 'Lots of love,'}
                      </p>
                      <div className="gm-welcome-sig-names">
                        {coupleLine} <span style={{ fontSize: '0.72em' }}>♥</span>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            );
          }

          /* ---------------- 4. OUR FAMILIES ---------------- */
          if (secKey === 'family' && s.hasFamily) {
            const p1City = s.familyCfg.partner1_family_city || s.familyCfg.partner1_city;
            const p2City = s.familyCfg.partner2_family_city || s.familyCfg.partner2_city;
            const familyRowClass =
              s.hasP1 && s.hasP2 && s.compliments.length > 0
                ? ''
                : s.hasP1 && s.hasP2
                ? 'gm-families-row--two'
                : (s.hasP1 || s.hasP2) && s.compliments.length > 0
                ? 'gm-families-row--two-asym'
                : 'gm-families-row--single';
            return (
              <section key="family" id="section-family" className="gm-families">
                <div className="gm-container">
                  <div className="gm-sec-head">
                    <h2 className="gm-sec-title">
                      {s.familyCfg.family_section_title || s.familyCfg.section_title || 'Our Families'}
                    </h2>
                    {(s.familyCfg.family_section_subtitle !== undefined
                      ? s.isNonEmpty(s.familyCfg.family_section_subtitle)
                      : true) && (
                      <p className="gm-sec-sub">
                        {s.familyCfg.family_section_subtitle ||
                          s.familyCfg.section_subtitle ||
                          'With blessings and best wishes'}
                      </p>
                    )}
                    {s.isNonEmpty(s.familyCfg.request_line) && (
                      <p className="gm-family-request">{s.familyCfg.request_line}</p>
                    )}
                  </div>

                  {(s.hasP1 || s.hasP2 || s.compliments.length > 0) && (
                    <div className={`gm-families-row ${familyRowClass}`}>
                      {s.hasP1 && (
                        <article className="gm-family-card">
                          <div className="gm-family-photo">
                            <img
                              src={side1Photo}
                              alt={s.familyCfg.partner1_family_name || `${p1} Family`}
                              style={{
                                objectPosition: s.getImagePosition(
                                  'family.partner1_photo',
                                  side1Photo,
                                  '50% 25%'
                                ),
                              }}
                            />
                          </div>
                          <div className="gm-family-info">
                            {s.isNonEmpty(s.familyCfg.side1_heading) && (
                              <span className="gm-family-side-tag">
                                {s.familyCfg.side1_heading}
                              </span>
                            )}
                            <h3>
                              {s.familyCfg.partner1_family_name || `${p1}'s Family`}
                            </h3>
                            {s.isNonEmpty(p1City) && (
                              <div className="gm-family-city">{p1City}</div>
                            )}
                            <p className="gm-family-parents">
                              {s.isNonEmpty(s.familyCfg.partner1_mother_name) && (
                                <span className="block">
                                  <strong>Mother:</strong> {s.familyCfg.partner1_mother_name}
                                </span>
                              )}
                              {s.isNonEmpty(s.familyCfg.partner1_father_name) && (
                                <span className="block">
                                  <strong>Father:</strong> {s.familyCfg.partner1_father_name}
                                </span>
                              )}
                            </p>
                          </div>
                        </article>
                      )}

                      {s.hasP1 && s.hasP2 && (
                        <div className="gm-vert-ornament" aria-hidden="true" />
                      )}

                      {s.hasP2 && (
                        <article className="gm-family-card">
                          <div className="gm-family-photo">
                            <img
                              src={side2Photo}
                              alt={s.familyCfg.partner2_family_name || `${p2} Family`}
                              style={{
                                objectPosition: s.getImagePosition(
                                  'family.partner2_photo',
                                  side2Photo,
                                  '50% 25%'
                                ),
                              }}
                            />
                          </div>
                          <div className="gm-family-info">
                            {s.isNonEmpty(s.familyCfg.side2_heading) && (
                              <span className="gm-family-side-tag">
                                {s.familyCfg.side2_heading}
                              </span>
                            )}
                            <h3>
                              {s.familyCfg.partner2_family_name || `${p2}'s Family`}
                            </h3>
                            {s.isNonEmpty(p2City) && (
                              <div className="gm-family-city">{p2City}</div>
                            )}
                            <p className="gm-family-parents">
                              {s.isNonEmpty(s.familyCfg.partner2_mother_name) && (
                                <span className="block">
                                  <strong>Mother:</strong> {s.familyCfg.partner2_mother_name}
                                </span>
                              )}
                              {s.isNonEmpty(s.familyCfg.partner2_father_name) && (
                                <span className="block">
                                  <strong>Father:</strong> {s.familyCfg.partner2_father_name}
                                </span>
                              )}
                            </p>
                          </div>
                        </article>
                      )}

                      {s.compliments.length > 0 && (
                        <>
                          {(s.hasP1 || s.hasP2) && (
                            <div className="gm-vert-ornament" aria-hidden="true" />
                          )}
                          <div className="gm-compliments-col">
                            <h4>
                              {s.familyCfg.compliments_heading || 'With Best Compliments From'}
                            </h4>
                            <ul className="gm-compliments-list">
                              {s.compliments.map((cName, ci) => (
                                <li key={ci}>{cName}</li>
                              ))}
                            </ul>
                            <p className="gm-compliments-note">
                              and all our well-wishers... ♥
                            </p>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {s.familyMembers.length > 0 && (
                    <div className="gm-vip-row">
                      {s.familyMembers.map((mem, mi) => (
                        <div key={mem.id || mi} className="gm-vip-chip">
                          {s.isNonEmpty(mem.photo) && (
                            <img
                              src={mem.photo}
                              alt={mem.name}
                              style={{ objectPosition: s.getMemberImagePosition(mem, mi, '50% 20%') }}
                            />
                          )}
                          <div>
                            <div className="text-xs font-bold text-[#3c2828]">
                              {mem.name}
                            </div>
                            {s.isNonEmpty(mem.relation) && (
                              <div className="text-[10.5px] text-[#755e5c]">
                                {mem.relation}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            );
          }

          /* ---------------- 5. OUR STORY & MILESTONES ---------------- */
          if (secKey === 'story' && s.hasStory) {
            const paras = s.storyParas;
            const hasProse = paras.length > 0 || s.isNonEmpty(s.storyCfg.story_closing);
            const hasMilestones = milestoneList.length > 0;
            const storyGridClass = !hasMilestones
              ? 'gm-story-grid--no-milestones'
              : !hasProse
              ? 'gm-story-grid--milestones-only'
              : '';
            const milestoneCountClass =
              milestoneList.length === 1
                ? 'gm-milestones-track--count-1'
                : milestoneList.length === 2
                ? 'gm-milestones-track--count-2'
                : milestoneList.length === 3
                ? 'gm-milestones-track--count-3'
                : '';
            const storySubText =
              s.storyCfg.story_subtitle !== undefined
                ? s.storyCfg.story_subtitle
                : 'From strangers to soulmates...';
            return (
              <section key="story" id="section-story" className="gm-story">
                <div className="gm-container">
                  <div className="gm-sec-head">
                    <h2 className="gm-sec-title">
                      {s.storyCfg.story_title || 'Our Story'}
                    </h2>
                    {s.isNonEmpty(storySubText) && (
                      <p className="gm-sec-sub">{storySubText}</p>
                    )}
                  </div>

                  <div className={`gm-story-grid ${storyGridClass}`}>
                    <div className="gm-story-photo-wrap">
                      <img
                        src={storyPhoto}
                        alt={`${p1} & ${p2} Love Story`}
                        style={{
                          objectPosition: s.getImagePosition(
                            'story.story_photo',
                            storyPhoto,
                            '25% center'
                          ),
                        }}
                      />
                    </div>

                    {hasProse && (
                      <div className="gm-story-prose">
                        {(mobileStoryExpanded ? paras : paras.slice(0, 2)).map(
                          (para, pi) => (
                            <p key={pi}>{para}</p>
                          )
                        )}
                        {paras.length > 2 && !mobileStoryExpanded && (
                          <button
                            type="button"
                            className="gm-pill-outline"
                            style={{ padding: '5px 14px', fontSize: '11.5px', marginTop: 6 }}
                            onClick={() => setMobileStoryExpanded(true)}
                          >
                            Read More →
                          </button>
                        )}
                        {s.isNonEmpty(s.storyCfg.story_closing) && (
                          <p className="gm-story-closing">{s.storyCfg.story_closing}</p>
                        )}
                      </div>
                    )}

                    {hasMilestones && (
                      <div className="gm-milestones-col">
                        <h3 className="gm-milestones-heading">
                          {s.storyCfg.milestones_heading || 'Our Milestones'}
                        </h3>
                        <div className={`gm-milestones-track ${milestoneCountClass}`}>
                          {milestoneList.map((ms, mi) => {
                            const fallbackMs =
                              s.rawGalleryPhotos[mi]?.image ||
                              GULAB_DEFAULTS.welcomePhoto;
                            const msImg =
                              s.isNonEmpty(ms.photo) && s.safeHref(ms.photo) !== '#'
                                ? ms.photo
                                : fallbackMs;
                            return (
                              <div key={ms.id || mi} className="gm-milestone-node">
                                <div className="gm-milestone-circle">
                                  <img
                                    src={msImg}
                                    alt={ms.label || `Milestone ${mi + 1}`}
                                    style={{
                                      objectPosition: s.getMilestoneImagePosition(ms, mi, msImg, '50% 25%'),
                                    }}
                                  />
                                </div>
                                <div className="gm-milestone-title">
                                  {ms.label}
                                </div>
                                {s.isNonEmpty(ms.date) && (
                                  <div className="gm-milestone-year">{ms.date}</div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            );
          }

          /* ---------------- 6. WEDDING CELEBRATIONS / EVENTS ---------------- */
          if (secKey === 'events' && s.hasEvents) {
            const eventsSecTitle =
              s.custom.events_section?.events_title || 'Wedding Celebrations';
            const eventsSecSubtitle =
              s.custom.events_section?.events_subtitle !== undefined
                ? s.custom.events_section.events_subtitle
                : 'Join us for the festivities';
            return (
              <section key="events" id="section-events" className="gm-events">
                <div className="gm-container">
                  <div className="gm-sec-head">
                    <h2 className="gm-sec-title">{eventsSecTitle}</h2>
                    {s.isNonEmpty(eventsSecSubtitle) && (
                      <p className="gm-sec-sub">{eventsSecSubtitle}</p>
                    )}
                  </div>

                  <div className={`gm-events-grid ${eventsCountClass}`}>
                    {s.visibleEvents.map((ev, ei) => {
                      const artworkKey = (ev.eventArtwork || ev.name || 'custom').toLowerCase();
                      const evImg =
                        s.isNonEmpty(ev.posterImageUrl) && s.safeHref(ev.posterImageUrl) !== '#'
                          ? ev.posterImageUrl
                          : Object.entries(GULAB_DEFAULTS.eventFallbackByArtwork).find(
                              ([k]) => artworkKey.includes(k)
                            )?.[1] || GULAB_DEFAULTS.welcomePhoto;

                      const timeStr = s.formatEventTimeRange(ev);
                      const shortDate = ev.eventDate
                        ? s.formatShortBadgeDate(ev.eventDate) || ev.eventDate
                        : '';
                      const venueDisplay =
                        [ev.venueName, ev.venueCity].filter(s.isNonEmpty).join(', ') ||
                        ev.venueName ||
                        '';
                      const explicitMap =
                        s.safeHref(ev.mapLink) !== '#'
                          ? ev.mapLink
                          : s.safeHref(ev.mapUrl) !== '#'
                          ? ev.mapUrl
                          : '';
                      const mapUrl = s.safeHref(
                        explicitMap ||
                          (venueDisplay
                            ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venueDisplay)}`
                            : '')
                      );

                      return (
                        <article key={ev.id || ei} className="gm-event-card">
                          <div className="gm-event-photo">
                            <img
                              src={evImg}
                              alt={ev.name || ev.title}
                              style={{
                                objectPosition: s.getEventImagePosition(ev, ei, evImg, '50% 25%'),
                              }}
                            />
                          </div>

                          <div className="gm-event-head">
                            <h3>{ev.name || ev.title}</h3>
                            {s.isNonEmpty(ev.subtitle) && (
                              <p className="gm-event-quote">&ldquo;{ev.subtitle}&rdquo;</p>
                            )}
                          </div>

                          <div className="gm-event-meta">
                            {(shortDate || timeStr) && (
                              <div className="gm-event-meta-line">
                                <CalendarIcon size={13} />
                                <span>
                                  {[shortDate, timeStr].filter(Boolean).join(' • ')}
                                </span>
                              </div>
                            )}
                            {venueDisplay && (
                              <div className="gm-event-meta-line">
                                <PinIcon size={13} />
                                <span>{venueDisplay}</span>
                              </div>
                            )}
                            {s.isNonEmpty(ev.dressCode) && (
                              <div className="gm-event-meta-line">
                                <SparkleIcon size={13} />
                                <span>{ev.dressCode}</span>
                              </div>
                            )}
                          </div>

                          <div className="gm-event-btns">
                            {mapUrl !== '#' ? (
                              <a
                                href={mapUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="gm-ev-btn-map"
                              >
                                <PinIcon size={11} />
                                <span>View Map</span>
                              </a>
                            ) : (
                              <span className="gm-ev-btn-map" aria-disabled="true">
                                Venue TBA
                              </span>
                            )}
                            <button
                              type="button"
                              className="gm-ev-btn-cal"
                              onClick={() => s.downloadIcs(ev)}
                            >
                              <CalendarIcon size={11} />
                              <span>Add to Calendar</span>
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              </section>
            );
          }

          /* ---------------- 7. PHOTO GALLERY ---------------- */
          if (secKey === 'gallery' && s.hasGallery) {
            const galleryTitle =
              s.galleryCfg.gallery_title || s.galleryCfg.section_title || 'Our Gallery';
            const gallerySubtitle =
              s.galleryCfg.gallery_subtitle !== undefined
                ? s.galleryCfg.gallery_subtitle
                : s.galleryCfg.section_subtitle || 'Moments that matter';
            const galleryCountClass =
              galleryPreviewPhotos.length > 0 && galleryPreviewPhotos.length < 6
                ? `gm-gallery-strip--count-${galleryPreviewPhotos.length}`
                : '';
            return (
              <section key="gallery" id="section-gallery" className="gm-gallery">
                <div className="gm-container">
                  <div className="gm-sec-head">
                    <h2 className="gm-sec-title">{galleryTitle}</h2>
                    {s.isNonEmpty(gallerySubtitle) && (
                      <p className="gm-sec-sub">{gallerySubtitle}</p>
                    )}
                  </div>

                  {s.rawAlbums.length > 1 && (
                    <div className="gm-album-tabs">
                      <button
                        type="button"
                        className={`gm-album-tab ${
                          s.activeAlbum === 'All' ? 'gm-album-tab--active' : ''
                        }`}
                        onClick={() => s.setActiveAlbum('All')}
                      >
                        All
                      </button>
                      {s.rawAlbums.map((al) => (
                        <button
                          key={al.id || al.album_name}
                          type="button"
                          className={`gm-album-tab ${
                            s.activeAlbum === al.album_name ? 'gm-album-tab--active' : ''
                          }`}
                          onClick={() => s.setActiveAlbum(al.album_name)}
                        >
                          {al.album_name}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="gm-gallery-wrap">
                    <div className={`gm-gallery-strip ${galleryCountClass}`}>
                      {galleryPreviewPhotos.map((ph, idx) => (
                        <button
                          key={ph.id || idx}
                          type="button"
                          className="gm-gallery-tile"
                          onClick={() => s.setLightboxIdx(idx)}
                          aria-label={ph.caption || `View wedding photo ${idx + 1}`}
                        >
                          <img
                            src={ph.image}
                            alt={ph.caption || 'Wedding memory'}
                            style={{ objectPosition: s.getGalleryImagePosition(ph, idx) }}
                          />
                        </button>
                      ))}
                    </div>

                    {s.filteredPhotos.length > 0 && (
                      <div className="gm-gallery-actions">
                        <button
                          type="button"
                          className="gm-gallery-viewall gm-gallery-viewall--inline"
                          onClick={() => setAllPhotosOpen(true)}
                        >
                          View All Photos ({s.filteredPhotos.length}) →
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            );
          }

          /* ---------------- 8. OUR WEDDING FILMS ---------------- */
          if (secKey === 'video' && s.hasVideo) {
            const videoTitle =
              s.videoCfg.video_section_title || s.videoCfg.section_title || 'Our Wedding Films';
            const videoSubtitle =
              s.videoCfg.video_subtitle !== undefined
                ? s.videoCfg.video_subtitle
                : s.videoCfg.section_subtitle || 'Relive the magic';
            return (
              <section key="video" id="section-video" className="gm-videos">
                <div className="gm-container">
                  <div className="gm-sec-head">
                    <h2 className="gm-sec-title">{videoTitle}</h2>
                    {s.isNonEmpty(videoSubtitle) && (
                      <p className="gm-sec-sub">{videoSubtitle}</p>
                    )}
                  </div>

                  <div className={`gm-video-grid ${videoCountClass}`}>
                    {s.rawVideos.map((vid, vi) => {
                      const thumb =
                        s.isNonEmpty(vid.thumbnail) && s.safeHref(vid.thumbnail) !== '#'
                          ? vid.thumbnail
                          : storyPhoto;
                      return (
                        <button
                          key={vid.id || vi}
                          type="button"
                          className="gm-video-card"
                          onClick={() => s.setActiveVideo(vid)}
                          aria-label={`Play ${vid.video_title}`}
                        >
                          <img
                            src={thumb}
                            alt={vid.video_title}
                            style={{ objectPosition: s.getVideoImagePosition(vid, vi, thumb) }}
                          />
                          <span className="gm-video-scrim">
                            <span className="gm-video-play" aria-hidden="true">
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M8 5.5v13l11-6.5-11-6.5Z" />
                              </svg>
                            </span>
                            <h3 className="gm-video-title">{vid.video_title}</h3>
                            {s.isNonEmpty(vid.video_caption || vid.video_category) && (
                              <p className="gm-video-sub">
                                {vid.video_caption || vid.video_category}
                              </p>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>
            );
          }

          /* ---------------- 9. RSVP BAND ---------------- */
          if (secKey === 'rsvp' && s.hasRsvp) {
            const rsvpIntroText =
              s.rsvpCfg.rsvp_intro !== undefined
                ? s.rsvpCfg.rsvp_intro
                : s.rsvpCfg.rsvp_subtitle !== undefined
                ? s.rsvpCfg.rsvp_subtitle
                : "We'd love to hear from you!";
            const showGuestCount = s.rsvpCfg.ask_guest_count !== false;
            const showMealPref = s.rsvpCfg.ask_meal_preference !== false && mealOptions.length > 0;
            const showAccom = Boolean(s.rsvpCfg.ask_accommodation);
            const gmPrefCount = [showGuestCount, showMealPref, showAccom].filter(Boolean).length;
            const showCustomQuestion = s.isNonEmpty(s.rsvpCfg.custom_question);
            const showMessageBox = s.rsvpCfg.ask_message_to_couple !== false;

            return (
              <section key="rsvp" id="section-rsvp" className="gm-rsvp">
                <img
                  src={GULAB_DEFAULTS.floralIvory}
                  alt=""
                  className="gm-floral-corner gm-floral-corner--bl"
                  style={{ width: 145, height: 145, opacity: 0.9 }}
                  aria-hidden="true"
                />

                <div className="gm-container">
                  <div className="gm-rsvp-grid">
                    {/* Left Zone: Ornate Blush Cartouche Heading + Optional Deadline */}
                    <div className="gm-rsvp-side">
                      <div className="gm-rsvp-cartouche">
                        <h2>{s.isNonEmpty(s.rsvpCfg.rsvp_title) ? s.rsvpCfg.rsvp_title : 'RSVP'}</h2>
                        {s.isNonEmpty(rsvpIntroText) && <p>{rsvpIntroText}</p>}
                      </div>

                      {friendlyDeadline && (
                        <div className="gm-rsvp-deadline-box">
                          <p className="gm-rsvp-deadline-kicker">
                            {t('rsvp.deadlinePrefix')}
                          </p>
                          <p className="gm-rsvp-deadline-date">{friendlyDeadline}</p>
                        </div>
                      )}
                    </div>

                    {/* Right Zone: Adaptive Form Panel / Confirmation View */}
                    <div className="gm-rsvp-panel">
                      {s.rsvpSubmitted ? (
                        <div className="gm-rsvp-confirmed">
                          <div className="gm-rsvp-confirmed-seal" aria-hidden="true">
                            ✓
                          </div>
                          <h3>{t('rsvp.confirmedTitle')}</h3>
                          <p>
                            {s.isNonEmpty(s.rsvpCfg.confirmation_message)
                              ? s.rsvpCfg.confirmation_message
                              : 'Thank you! Your RSVP has been saved.'}
                          </p>
                          <button
                            type="button"
                            onClick={() => s.setRsvpSubmitted(false)}
                            className="gm-pill-outline"
                          >
                            {t('rsvp.modifyBtn')}
                          </button>
                        </div>
                      ) : (
                        <form className="gm-rsvp-form" onSubmit={onRsvpSubmitClick}>
                          {/* Identity */}
                          {s.rsvpHousehold ? (
                            <div className="gm-rsvp-household-badge">
                              <span>
                                Welcome, {s.rsvpHousehold.householdName || s.rsvpHousehold.name}!
                              </span>
                              {s.rsvpHousehold.maxGuests && (
                                <span className="opacity-75 font-medium">
                                  Max {s.rsvpHousehold.maxGuests} {t('rsvp.guestPlural')}
                                </span>
                              )}
                            </div>
                          ) : (
                            <div className="space-y-2.5 text-left">
                              <div>
                                <label className="gm-rsvp-field-label">
                                  {t('rsvp.nameLabel')} *
                                </label>
                                <input
                                  type="text"
                                  required
                                  className="gm-input"
                                  placeholder={t('rsvp.namePlaceholder')}
                                  value={s.rsvpGuestName}
                                  onChange={(e) => s.setRsvpGuestName(e.target.value)}
                                />
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <input
                                  type="tel"
                                  className="gm-input"
                                  placeholder={t('rsvp.phonePlaceholder')}
                                  value={s.rsvpPhone}
                                  onChange={(e) => s.setRsvpPhone(e.target.value)}
                                  aria-label={t('rsvp.phonePlaceholder')}
                                />
                                <input
                                  type="email"
                                  className="gm-input"
                                  placeholder={t('rsvp.emailPlaceholder')}
                                  value={s.rsvpEmail}
                                  onChange={(e) => s.setRsvpEmail(e.target.value)}
                                  aria-label={t('rsvp.emailPlaceholder')}
                                />
                              </div>
                            </div>
                          )}

                          {/* Attendance Segmented Toggle */}
                          <div className="gm-rsvp-toggle-grid">
                            <button
                              type="button"
                              onClick={() => handleAttendanceToggle('yes')}
                              className={`gm-rsvp-toggle-btn ${
                                s.rsvpAttending ? 'is-active' : ''
                              }`}
                            >
                              ✓ {t('rsvp.attendingLabel')}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAttendanceToggle('no')}
                              className={`gm-rsvp-toggle-btn ${
                                !s.rsvpAttending ? 'is-active' : ''
                              }`}
                            >
                              ✕ {t('rsvp.regretsLabel')}
                            </button>
                          </div>

                          {/* Events Checklist (all RSVP-enabled visible events, adaptive 1/2 col) */}
                          {s.rsvpAttending && s.rsvpEvents.length > 0 && (
                            <div className="space-y-1.5 text-left">
                              <span className="gm-rsvp-field-label">
                                {t('rsvp.selectEvents')}
                              </span>
                              <div
                                className={`gm-rsvp-events-grid ${
                                  s.rsvpEvents.length === 1 ? 'gm-rsvp-events-grid--single' : ''
                                }`}
                              >
                                {s.rsvpEvents.map((ev, idx) => {
                                  const evId = ev.id || ev.name || String(idx);
                                  const checked = evId ? s.rsvpAttendance[evId] !== false : true;
                                  const spanFull =
                                    s.rsvpEvents.length > 2 &&
                                    s.rsvpEvents.length % 2 === 1 &&
                                    idx === s.rsvpEvents.length - 1;
                                  return (
                                    <label
                                      key={evId}
                                      className={`gm-check-card ${
                                        spanFull ? 'gm-check-card--span' : ''
                                      }`}
                                    >
                                      <span className="min-w-0 break-words">
                                        {ev.name || ev.title}
                                      </span>
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={(e) => {
                                          if (!evId) return;
                                          s.setRsvpAttendance({
                                            ...s.rsvpAttendance,
                                            [evId]: e.target.checked,
                                          });
                                        }}
                                      />
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* Dynamic Preferences Grid */}
                          {s.rsvpAttending && gmPrefCount > 0 && (
                            <div
                              className={`gm-rsvp-prefs-grid ${
                                gmPrefCount >= 2 ? 'gm-rsvp-prefs-grid--two' : ''
                              }`}
                            >
                              {showGuestCount && (
                                <div className="text-left">
                                  <label className="gm-rsvp-field-label">
                                    {t('rsvp.guestsLabel')}
                                  </label>
                                  <select
                                    className="gm-input"
                                    value={s.rsvpGuests}
                                    onChange={(e) => s.setRsvpGuests(Number(e.target.value))}
                                  >
                                    {Array.from(
                                      { length: Math.max(1, s.rsvpHousehold?.maxGuests || 6) },
                                      (_, n) => n + 1
                                    ).map((num) => (
                                      <option key={num} value={num}>
                                        {num} {num === 1 ? t('rsvp.guestSingular') : t('rsvp.guestPlural')}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              )}

                              {showMealPref && (
                                <div className="text-left">
                                  <label className="gm-rsvp-field-label">
                                    {t('rsvp.mealLabel')}
                                  </label>
                                  <select
                                    className="gm-input"
                                    value={mealOptions.includes(s.rsvpMeal) ? s.rsvpMeal : ''}
                                    onChange={(e) => s.setRsvpMeal(e.target.value)}
                                  >
                                    <option value="">{t('rsvp.mealLabel')}</option>
                                    {mealOptions.map((m) => (
                                      <option key={m} value={m}>
                                        {m}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              )}

                              {showAccom && (
                                <div
                                  className={`text-left ${
                                    gmPrefCount === 3 ? 'gm-rsvp-pref-span' : ''
                                  }`}
                                >
                                  <label className="gm-rsvp-field-label">
                                    {t('rsvp.accomLabel')}
                                  </label>
                                  <select
                                    className="gm-input"
                                    value={s.rsvpAccom}
                                    onChange={(e) =>
                                      s.setRsvpAccom(e.target.value === 'yes' ? 'yes' : 'no')
                                    }
                                  >
                                    <option value="no">{t('rsvp.accomNo')}</option>
                                    <option value="yes">{t('rsvp.accomYes')}</option>
                                  </select>
                                </div>
                              )}
                            </div>
                          )}

                          {showCustomQuestion && (
                            <div className="text-left">
                              <label className="gm-rsvp-field-label">
                                {s.rsvpCfg.custom_question}
                              </label>
                              <input
                                type="text"
                                className="gm-input"
                                placeholder="Your response..."
                                value={s.rsvpQuestionAns}
                                onChange={(e) => s.setRsvpQuestionAns(e.target.value)}
                              />
                            </div>
                          )}

                          {showMessageBox && (
                            <div className="text-left">
                              <label className="gm-rsvp-field-label">
                                {t('rsvp.msgLabel')}
                              </label>
                              <textarea
                                rows={2}
                                className="gm-input"
                                style={{ resize: 'vertical' }}
                                placeholder="Share your best wishes (Optional)..."
                                value={s.rsvpMessage}
                                onChange={(e) => s.setRsvpMessage(e.target.value)}
                              />
                            </div>
                          )}

                          {(s.rsvpError || localRsvpNote) && (
                            <p className="gm-rsvp-feedback gm-rsvp-feedback--err">
                              {s.rsvpError || localRsvpNote}
                            </p>
                          )}

                          <div className="gm-rsvp-msg-footer">
                            <button
                              type="submit"
                              className="gm-pill-primary w-full justify-center"
                              disabled={s.rsvpBusy}
                            >
                              {s.rsvpBusy ? 'Submitting...' : t('rsvp.submitBtn')} →
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            );
          }

          /* ---------------- 10. GUEST INFO & CONTACT US ---------------- */
          if (secKey === 'guest_info' && (s.hasGuestInfo || s.hasContact)) {
            const giTitle = s.giCfg.guest_info_title || 'Guest Information';
            const giSubtitle =
              s.giCfg.guest_info_subtitle !== undefined
                ? s.giCfg.guest_info_subtitle
                : 'Helpful details for your visit';
            const contactTitle = s.contactCfg.contact_title || 'Contact Us';
            const contactSubtitle =
              s.contactCfg.contact_subtitle !== undefined
                ? s.contactCfg.contact_subtitle
                : 'Need any assistance?';
            const splitClass =
              s.hasGuestInfo && s.hasContact ? '' : 'gm-split-row--single';
            return (
              <section key="guest_info" id="section-guest_info" className="gm-info-contact">
                <div className="gm-container">
                  <div className={`gm-split-row ${splitClass}`}>
                    {/* Left: Guest Information */}
                    {s.hasGuestInfo && (
                      <div>
                        <div className="gm-sec-head" style={{ marginBottom: 16 }}>
                          <h2 className="gm-sec-title" style={{ fontSize: 30 }}>
                            {giTitle}
                          </h2>
                          {s.isNonEmpty(giSubtitle) && (
                            <p className="gm-sec-sub">{giSubtitle}</p>
                          )}
                        </div>

                        <div className="gm-accordion-list">
                          {s.infoBlocks.map((blk, bi) => {
                            const isOpen = s.openAccIdx === bi;
                            return (
                              <div key={blk.id || bi} className="gm-accordion-card">
                                <button
                                  type="button"
                                  className="gm-accordion-btn"
                                  aria-expanded={isOpen}
                                  onClick={() => s.setOpenAccIdx(isOpen ? -1 : bi)}
                                >
                                  <span className="gm-accordion-left">
                                    <AccordionTypeIcon type={blk.type || blk.title} />
                                    <span>{blk.title}</span>
                                  </span>
                                  <svg
                                    width="16"
                                    height="16"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="#755e5c"
                                    strokeWidth="2"
                                    style={{
                                      transform: isOpen ? 'rotate(180deg)' : undefined,
                                      transition: 'transform 0.2s ease',
                                    }}
                                  >
                                    <path d="M6 9l6 6 6-6" />
                                  </svg>
                                </button>
                                {isOpen && (
                                  <div className="gm-accordion-body">{blk.body}</div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {s.hasGuestInfo && s.hasContact && (
                      <div className="gm-split-divider" aria-hidden="true" />
                    )}

                    {/* Right: Contact Us */}
                    {s.hasContact && (
                      <div id="section-contact">
                        <div className="gm-sec-head" style={{ marginBottom: 16 }}>
                          <h2 className="gm-sec-title" style={{ fontSize: 30 }}>
                            {contactTitle}
                          </h2>
                          {s.isNonEmpty(contactSubtitle) && (
                            <p className="gm-sec-sub">{contactSubtitle}</p>
                          )}
                        </div>

                        <div className={`gm-contact-grid ${contactCountClass}`}>
                          {s.contacts.map((ct, ci) => {
                            const phoneRaw = String(ct.phone || '').trim();
                            const waDigits = String(ct.whatsapp || phoneRaw).replace(/\D/g, '');
                            const telHref = phoneRaw ? `tel:${phoneRaw.replace(/\s+/g, '')}` : '#';
                            const waHref = waDigits ? `https://wa.me/${waDigits}` : '#';
                            return (
                              <article key={ct.id || ci} className="gm-contact-card">
                                <div className="gm-contact-top">
                                  <span className="gm-contact-avatar" aria-hidden="true">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                                      <circle cx="12" cy="8" r="4" />
                                      <path d="M5 20a7 7 0 0 1 14 0" />
                                    </svg>
                                  </span>
                                  <div>
                                    <h3 className="gm-contact-name">{ct.name}</h3>
                                    {s.isNonEmpty(ct.label) && (
                                      <p className="gm-contact-role">({ct.label})</p>
                                    )}
                                  </div>
                                </div>

                                {phoneRaw && <p className="gm-contact-phone">{phoneRaw}</p>}

                                <div className="gm-contact-pills">
                                  {telHref !== '#' && (
                                    <a
                                      href={telHref}
                                      className="gm-call-pill"
                                      aria-label={`Call ${ct.name}`}
                                    >
                                      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M6.6 10.8a15.2 15.2 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.2c1.1.4 2.3.6 3.6.6a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.6 21 3 13.4 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.3.2 2.5.6 3.6a1 1 0 0 1-.2 1l-2.3 2.2Z" />
                                      </svg>
                                    </a>
                                  )}
                                  {waHref !== '#' && (
                                    <a
                                      href={waHref}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="gm-wa-pill"
                                    >
                                      WhatsApp
                                    </a>
                                  )}
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            );
          }

          /* ---------------- 11. WISHES & GUESTBOOK ---------------- */
          if (secKey === 'guestbook' && s.hasGuestbook) {
            const gbTitle = s.gbCfg.guestbook_title || 'Wishes & Guestbook';
            const gbSubtitle =
              s.gbCfg.guestbook_subtitle !== undefined
                ? s.gbCfg.guestbook_subtitle
                : 'Your kind wishes mean the world to us!';
            const wishesVisibleCount = Math.min(6, s.localWishes.length);
            const wishesLayoutClass =
              wishesVisibleCount === 0
                ? 'gm-wishes-layout--form-only'
                : !s.allowWishes
                ? 'gm-wishes-layout--wishes-only'
                : '';
            const wishesCardsCountClass =
              wishesVisibleCount === 1
                ? 'gm-wishes-cards--count-1'
                : wishesVisibleCount === 2
                ? 'gm-wishes-cards--count-2'
                : '';
            return (
              <section key="guestbook" id="section-guestbook" className="gm-wishes">
                <img
                  src={GULAB_DEFAULTS.floralIvory}
                  alt=""
                  className="gm-floral-corner gm-floral-corner--bl"
                  style={{ width: 175, height: 175, opacity: 0.92 }}
                  aria-hidden="true"
                />
                <img
                  src={GULAB_DEFAULTS.floralIvory}
                  alt=""
                  className="gm-floral-corner gm-floral-corner--br"
                  style={{ width: 175, height: 175, opacity: 0.92 }}
                  aria-hidden="true"
                />

                <div className="gm-container">
                  <div className="gm-sec-head">
                    <h2 className="gm-sec-title">{gbTitle}</h2>
                    {s.isNonEmpty(gbSubtitle) && (
                      <p className="gm-sec-sub">{gbSubtitle}</p>
                    )}
                  </div>

                  <div className={`gm-wishes-layout ${wishesLayoutClass}`}>
                    {wishesVisibleCount > 0 && (
                      <div className={`gm-wishes-cards ${wishesCardsCountClass}`}>
                        {s.localWishes.slice(0, 6).map((w, wi) => {
                          const fallbackPortrait =
                            wi === 0
                              ? side1Photo
                              : wi === 1
                              ? side2Photo
                              : s.rawGalleryPhotos[0]?.image || welcomePhoto;
                          return (
                            <article key={w.id || wi} className="gm-wish-card">
                              <div className="gm-wish-avatar">
                                {fallbackPortrait ? (
                                  <img src={fallbackPortrait} alt={w.name} />
                                ) : (
                                  s.unicodeInitial(w.name, 'G')
                                )}
                              </div>
                              <div>
                                <p className="gm-wish-quote">{w.message}</p>
                                <p className="gm-wish-author">
                                  — {w.name}
                                  {s.isNonEmpty(w.relationship || w.relation)
                                    ? ` (${w.relationship || w.relation})`
                                    : ''}
                                </p>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}

                    {s.allowWishes && (
                      <form className="gm-leave-wish-card" onSubmit={s.handleWishSubmit}>
                        <h3>Leave a Wish</h3>
                        <input
                          type="text"
                          required
                          className="gm-input"
                          placeholder="Your Name *"
                          value={s.wishName}
                          onChange={(e) => s.setWishName(e.target.value)}
                        />
                        <input
                          type="text"
                          className="gm-input"
                          placeholder="Relation (Optional)"
                          value={s.wishRel}
                          onChange={(e) => s.setWishRel(e.target.value)}
                        />
                        <textarea
                          rows={2}
                          required
                          className="gm-input"
                          placeholder="Your Wish *"
                          value={s.wishMsg}
                          onChange={(e) => s.setWishMsg(e.target.value)}
                        />
                        <div className="flex justify-center pt-1">
                          <button type="submit" className="gm-pill-primary gm-pill-primary--sm">
                            Send Message →
                          </button>
                        </div>
                        {s.wishStatus && (
                          <p className="text-[11px] font-medium text-[#731426] m-0">
                            {s.wishStatus}
                          </p>
                        )}
                      </form>
                    )}
                  </div>
                </div>
              </section>
            );
          }

          return null;
        })}

        {/* ==================================================================
            12. FOOTER (#section-footer)
            ================================================================== */}
        <footer id="section-footer" className="gm-footer">
          <img
            src={GULAB_DEFAULTS.floralCrimson}
            alt=""
            className="gm-footer-floral-bl"
            aria-hidden="true"
          />
          <img
            src={GULAB_DEFAULTS.floralCrimson}
            alt=""
            className="gm-footer-floral-br"
            aria-hidden="true"
          />

          <div className="gm-container">
            <div className={`gm-footer-grid ${s.footerSocialLinks.length === 0 ? 'gm-footer-grid--no-social' : ''}`}>
              {s.footerSocialLinks.length > 0 && (
                <>
                  <div className="gm-footer-socials">
                    {[
                      { key: 'instagram', label: 'Instagram', path: 'M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Zm5 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm5.2-.8a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z' },
                      { key: 'facebook', label: 'Facebook', path: 'M14 8h2.5V4.5H14c-2.2 0-3.5 1.3-3.5 3.5v2H8v3h2.5v7H14v-7h2.5l.5-3H14V8Z' },
                      { key: 'youtube', label: 'YouTube', path: 'M21 8.2a2.5 2.5 0 0 0-1.8-1.8C17.6 6 12 6 12 6s-5.6 0-7.2.4A2.5 2.5 0 0 0 3 8.2 26 26 0 0 0 2.6 12a26 26 0 0 0 .4 3.8 2.5 2.5 0 0 0 1.8 1.8c1.6.4 7.2.4 7.2.4s5.6 0 7.2-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 21.4 12a26 26 0 0 0-.4-3.8ZM10 15V9l5 3-5 3Z' },
                      { key: 'location', label: 'Venue Map', path: 'M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10Zm0-8a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z' },
                    ]
                      .filter((icon) => s.footerSocialLinks.some((sl) => sl.key === icon.key))
                      .map((icon) => {
                        const match = s.footerSocialLinks.find((sl) => sl.key === icon.key)!;
                        return (
                          <a
                            key={icon.key}
                            href={match.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={icon.label}
                            title={icon.label}
                            className="gm-social-circle"
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                              <path d={icon.path} />
                            </svg>
                          </a>
                        );
                      })}
                  </div>

                  <div className="gm-footer-vline" aria-hidden="true" />
                </>
              )}

              <div className="gm-footer-center">
                <h2 className="gm-footer-script">{s.footerNames || coupleLine}</h2>
                <p className="gm-footer-thanks">
                  {s.footerCfg.footer_message ||
                    s.footerCfg.footer_text ||
                    'Thank you for being a part of our special day!'}
                </p>
                {(friendlyDate || s.weddingCity) && (
                  <div className="gm-footer-meta">
                    {friendlyDate && (
                      <span className="gm-meta-item">
                        <CalendarIcon size={12} />
                        <span>{friendlyDate}</span>
                      </span>
                    )}
                    {friendlyDate && s.weddingCity && <span aria-hidden="true">•</span>}
                    {s.weddingCity && (
                      <span className="gm-meta-item">
                        <PinIcon size={12} />
                        <span>{s.weddingCity}</span>
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="gm-footer-vline" aria-hidden="true" />

              <div className="gm-footer-right">
                <p className="gm-footer-withlove">With love,</p>
                <p className="gm-footer-sign">
                  {s.footerNames || coupleLine} ♥
                </p>
                {s.showBranding && (
                  <p className="text-[10px] text-white/55 mt-1.5 mb-0">
                    {t('branding.footerLine')}
                  </p>
                )}
              </div>
            </div>
          </div>
        </footer>
      </main>

      {/* Album "View All Photos" Modal Grid */}
      {allPhotosOpen && (
        <div
          className="fixed inset-0 z-[94] bg-black/85 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setAllPhotosOpen(false)}
        >
          <div
            className="bg-[#fffaf4] rounded-2xl max-w-4xl w-full max-h-[85vh] overflow-y-auto p-5 sm:p-6 border border-[#e0c292]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-[#731426]" style={{ fontFamily: 'Cormorant Garamond, serif' }}>
                {s.galleryCfg.gallery_title || s.galleryCfg.section_title || 'Our Gallery'} ({s.filteredPhotos.length})
              </h3>
              <button
                type="button"
                className="px-3 py-1 rounded-full border border-[#731426]/25 text-xs font-semibold text-[#731426]"
                onClick={() => setAllPhotosOpen(false)}
              >
                Close ×
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {s.filteredPhotos.map((ph, idx) => (
                <button
                  key={ph.id || idx}
                  type="button"
                  className="aspect-square rounded-lg overflow-hidden border border-[#e6d2c0]"
                  onClick={() => {
                    setAllPhotosOpen(false);
                    s.setLightboxIdx(idx);
                  }}
                >
                  <img
                    src={ph.image}
                    alt={ph.caption || `Photo ${idx + 1}`}
                    className="w-full h-full object-cover hover:scale-105 transition-transform"
                    style={{ objectPosition: s.getGalleryImagePosition(ph, idx) }}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <SharedLightboxModal
        photo={s.lightboxIdx !== null ? s.filteredPhotos[s.lightboxIdx] : null}
        onClose={() => s.setLightboxIdx(null)}
      />

      <SharedVideoModal
        video={s.activeVideo}
        previewMode={Boolean(data.isPreview)}
        fallbackThumb={storyPhoto}
        thumbPosition={
          s.activeVideo
            ? s.getVideoImagePosition(
                s.activeVideo,
                s.rawVideos.indexOf(s.activeVideo),
                s.activeVideo.thumbnail || storyPhoto
              )
            : undefined
        }
        onClose={() => s.setActiveVideo(null)}
      />
    </div>
  );
}
