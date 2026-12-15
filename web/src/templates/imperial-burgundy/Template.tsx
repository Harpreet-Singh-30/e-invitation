import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import '@fontsource/cinzel/400.css';
import '@fontsource/cinzel/600.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/600.css';
import api from '../../lib/api';
import './styles/template.css';
import royalEvening from './assets/royal-evening.wav';
import type { TemplateData, TemplateEvent } from './types';
import FooterSocialLinks, { extractFooterSocialLinks } from '../common/FooterSocialLinks';
import {
  createTranslator,
  deriveYearFromDate,
  downloadEventIcsFile,
  formatEventTimeRange,
  formatFriendlyDate,
  getNormalizedLanguage,
  isNonEmpty,
  resolveTemplateImagePosition,
  resolveVideoPlayback,
  resolveZonedTimestamp,
  safeHref,
  splitStoryParagraphs,
  unicodeInitial,
} from '../common/invitationRuntime';

export type { TemplateData, TemplateEvent } from './types';

/* ---------- local music registry ---------- */
const TRACKS: Record<string, string> = { 'royal-evening': royalEvening };
const PRESET_IDS = new Set(['maroon-gold', 'royal-blue-silver', 'emerald-champagne', 'blush-rosegold']);

function resolveEventTimestamp(e: TemplateEvent, defaultTz: string): number {
  const raw: unknown = e.eventDate || e.date;
  const tz = isNonEmpty(e.timezone) ? e.timezone : defaultTz;
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? NaN : raw.getTime();
  if (!isNonEmpty(raw)) return NaN;
  const str = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const t = e.startTime || e.time || '17:00';
    const match = t.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
    if (match) {
      let hh = parseInt(match[1], 10);
      const mm = match[2] ? parseInt(match[2], 10) : 0;
      const ap = match[3]?.toLowerCase();
      if (ap === 'pm' && hh < 12) hh += 12;
      if (ap === 'am' && hh === 12) hh = 0;
      return resolveZonedTimestamp(`${str}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00`, tz);
    }
    return resolveZonedTimestamp(`${str}T17:00:00`, tz);
  }
  return resolveZonedTimestamp(str, tz);
}

const fmt = (d: Date, o: Intl.DateTimeFormatOptions, locale = 'en-IN', timeZone?: string) =>
  new Intl.DateTimeFormat(locale, timeZone ? { ...o, timeZone } : o).format(d);
const pad = (n: number) => String(Math.max(0, n)).padStart(2, '0');

function useReducedMotion(): boolean {
  const [r, setR] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const q = window.matchMedia('(prefers-reduced-motion: reduce)');
    const f = () => setR(q.matches);
    q.addEventListener('change', f);
    return () => q.removeEventListener('change', f);
  }, []);
  return r;
}

/* ---------- SVG ornaments ---------- */
function Mandala({ className }: { className?: string }) {
  const ring = (n: number, r: number, len: number, w: number) =>
    Array.from({ length: n }, (_, i) => (
      <path key={`${n}-${i}`} transform={`rotate(${(360 / n) * i} 200 200)`}
        d={`M200 ${200 - r} Q${200 + w} ${200 - r - len / 2} 200 ${200 - r - len} Q${200 - w} ${200 - r - len / 2} 200 ${200 - r}Z`} />
    ));
  return (
    <svg className={className} viewBox="0 0 400 400" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1">
      <circle cx="200" cy="200" r="196" strokeDasharray="1 5" />
      <circle cx="200" cy="200" r="186" />
      <g>{ring(32, 140, 46, 9)}</g>
      <g>{ring(16, 100, 62, 18)}</g>
      <g>{ring(8, 56, 56, 22)}</g>
      <circle cx="200" cy="200" r="141" />
      <circle cx="200" cy="200" r="101" />
      <circle cx="200" cy="200" r="30" />
      {Array.from({ length: 32 }, (_, i) => (
        <circle key={i} cx={200 + 168 * Math.sin((i * Math.PI) / 16)} cy={200 - 168 * Math.cos((i * Math.PI) / 16)} r="2.2" fill="currentColor" stroke="none" />
      ))}
    </svg>
  );
}

function Corner({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1">
      <path d="M4 116 V30 Q4 4 30 4 H116" />
      <path d="M14 116 V34 Q14 14 34 14 H116" strokeOpacity=".5" />
      <path d="M26 26 q18 2 24 20 q-18 4 -24 -20z M26 26 q2 18 20 24 q4 -18 -20 -24z" />
      <circle cx="26" cy="26" r="3" fill="currentColor" />
      <path d="M60 14 q6 10 0 18 q-6 -8 0 -18z M14 60 q10 6 18 0 q-8 -6 -18 0z" />
    </svg>
  );
}

function Divider() {
  return (
    <svg className="ib-divider" viewBox="0 0 240 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1">
      <path d="M0 12 H96 M144 12 H240" />
      <path d="M120 2 q8 8 0 20 q-8 -12 0 -20z M108 12 q6 -6 12 0 q-6 6 -12 0z M132 12 q-6 -6 -12 0 q6 6 12 0z" />
      <circle cx="100" cy="12" r="1.8" fill="currentColor" />
      <circle cx="140" cy="12" r="1.8" fill="currentColor" />
    </svg>
  );
}

function Seal({ initials, className }: { initials: string; className?: string }) {
  return (
    <div className={`ib-seal ${className ?? ''}`} aria-hidden="true">
      <Mandala className="ib-seal-mandala" />
      <div className="ib-seal-core"><span>{initials}</span></div>
    </div>
  );
}

function Section({ id, children, className, dataSection }: { id: string; children: ReactNode; className?: string; dataSection?: string }) {
  return <section id={id} data-section={dataSection} className={`ib-section ${className ?? ''}`}>{children}</section>;
}

/* ---------- Main ---------- */
export default function ImperialBurgundyTemplate({ data }: { data: TemplateData }) {
  const reduce = useReducedMotion();
  const custom = (data.customFieldsJson || {}) as Record<string, any>;
  const settings = (custom.settings || {}) as Record<string, any>;
  const heroCfg = (custom.hero || {}) as Record<string, any>;
  const welcomeCfg = (custom.welcome || {}) as Record<string, any>;
  const coupleCfg = (custom.couple || {}) as Record<string, any>;
  const storyCfg = (custom.story || {}) as Record<string, any>;
  const evSecCfg = (custom.events_section || {}) as Record<string, any>;
  const countdownCfg = (custom.countdown || {}) as Record<string, any>;
  const galCfg = (custom.gallery || custom.gallery_section || {}) as Record<string, any>;
  const vidCfg = (custom.video || custom.videos || {}) as Record<string, any>;
  const famCfg = (custom.family || {}) as Record<string, any>;
  const rsvpCfg = (custom.rsvp || {}) as Record<string, any>;
  const giCfg = (custom.guest_info || {}) as Record<string, any>;
  const contactCfg = (custom.contact || {}) as Record<string, any>;
  const gbCfg = (custom.guestbook || {}) as Record<string, any>;
  const footerCfg = (custom.footer || {}) as Record<string, any>;

  const lang = getNormalizedLanguage(data.language);
  const locale = lang === 'hi' ? 'hi-IN' : lang === 'pa' ? 'pa-IN' : 'en-IN';
  const settingsTz = String(data.timezone || settings.timezone || 'Asia/Kolkata');

  // Server-only preview mode (never controlled by URL query or client toggle)
  const previewMode = Boolean(data.isPreview);

  const showIntro = settings.show_intro !== false && !data.previewOpened && data.options?.intro !== false;
  const [entered, setEntered] = useState(() => !showIntro);
  const [opening, setOpening] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [activeAlbumId, setActiveAlbumId] = useState('all');
  const [activeVideo, setActiveVideo] = useState<any | null>(null);
  const [openAcc, setOpenAcc] = useState<Record<number, boolean>>({ 0: true });
  const [playing, setPlaying] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const rootRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const chimeCtxRef = useRef<AudioContext | null>(null);
  const chimeTimerRef = useRef<number | null>(null);

  // RSVP & Guestbook state
  const [rsvpHousehold, setRsvpHousehold] = useState<any>(data.unlockedHousehold || null);
  const [rsvpGuestName, setRsvpGuestName] = useState<string>(() => data.unlockedHousehold?.householdName || '');
  const [rsvpEmail, setRsvpEmail] = useState('');
  const [rsvpPhone, setRsvpPhone] = useState('');
  const [rsvpAttending, setRsvpAttending] = useState<boolean>(true);
  const [rsvpAttendance, setRsvpAttendance] = useState<Record<string, boolean>>({});
  const [rsvpGuests, setRsvpGuests] = useState(1);
  const [rsvpMeal, setRsvpMeal] = useState('');
  const [rsvpAccom, setRsvpAccom] = useState('no');
  const [rsvpQuestionAns, setRsvpQuestionAns] = useState('');
  const [rsvpMessage, setRsvpMessage] = useState('');
  const [rsvpError, setRsvpError] = useState('');
  const [rsvpBusy, setRsvpBusy] = useState(false);
  const [rsvpSubmitted, setRsvpSubmitted] = useState(false);

  const [wishName, setWishName] = useState('');
  const [wishRel, setWishRel] = useState('');
  const [wishMsg, setWishMsg] = useState('');
  const [wishStatus, setWishStatus] = useState('');
  const [localWishes, setLocalWishes] = useState<any[]>(() =>
    (data.guestbookWishes || []).filter((w) => w && w.approved !== false && isNonEmpty(w.name) && isNonEmpty(w.message))
  );

  useEffect(() => {
    setLocalWishes(
      (data.guestbookWishes || []).filter((w) => w && w.approved !== false && isNonEmpty(w.name) && isNonEmpty(w.message))
    );
  }, [data.guestbookWishes]);

  useEffect(() => {
    if (data.unlockedHousehold) {
      setRsvpHousehold(data.unlockedHousehold);
      if (data.unlockedHousehold.householdName && !rsvpGuestName) {
        setRsvpGuestName(data.unlockedHousehold.householdName);
      }
      if (data.unlockedHousehold.maxGuests) {
        setRsvpGuests((g) => Math.min(Math.max(1, g), data.unlockedHousehold.maxGuests));
      }
    }
  }, [data.unlockedHousehold]);

  const rawP1 = heroCfg.partner1_name || data.couple.groom || '';
  const rawP2 = heroCfg.partner2_name || data.couple.bride || '';
  const nameOrder = data.couple.nameOrder || (heroCfg.name_order === 'partner2_first' ? 'bride-first' : 'groom-first');
  const firstName = nameOrder === 'bride-first' && isNonEmpty(rawP2) ? rawP2 : rawP1;
  const secondName = nameOrder === 'bride-first' && isNonEmpty(rawP2) ? rawP1 : rawP2;
  const hasBoth = isNonEmpty(firstName) && isNonEmpty(secondName);
  const displayName = hasBoth ? `${firstName} & ${secondName}` : firstName || secondName || 'Celebration';
  const customMonogram = heroCfg.couple_monogram;
  const initials = isNonEmpty(customMonogram)
    ? String(customMonogram).trim()
    : hasBoth
    ? `${unicodeInitial(firstName)}${unicodeInitial(secondName)}`
    : unicodeInitial(displayName, 'C');

  const t = useMemo(() => createTranslator(lang, data.platformBrandName || 'InviteHub', displayName), [lang, data.platformBrandName, displayName]);
  const rawPreset = data.themePresetKey || settings.theme_color || heroCfg.theme_preset || 'maroon-gold';
  const themePreset = PRESET_IDS.has(rawPreset) ? rawPreset : 'maroon-gold';
  const visibleMap = (settings.visible_sections && typeof settings.visible_sections === 'object' ? settings.visible_sections : {}) as Record<string, boolean>;
  const isSectionEnabled = (key: string) => visibleMap[key] !== false;

  const tagline = heroCfg.tagline ?? data.couple.tagline;
  const heroImageUrl = data.heroImageUrl || data.heroImage || heroCfg.hero_photo;
  const heroAlt = heroCfg.hero_photo_alt || `${displayName} portrait`;

  const visibleEvents = useMemo(() => {
    return (data.events || [])
      .map((e, origIndex) => ({ e, origIndex }))
      .filter(({ e }) => e && e.showEvent !== false && isNonEmpty(e.name || e.title))
      .map(({ e, origIndex }) => {
        const ts = resolveEventTimestamp(e, settingsTz);
        return {
          e,
          origIndex,
          ts,
          d: Number.isNaN(ts) ? null : new Date(ts),
          tz: isNonEmpty(e.timezone) ? String(e.timezone) : settingsTz,
        };
      })
      .sort((a, b) => (Number.isNaN(a.ts) ? Infinity : a.ts) - (Number.isNaN(b.ts) ? Infinity : b.ts));
  }, [data.events, settingsTz]);

  const targetItem = useMemo(() => {
    const manualIso = countdownCfg.countdown_target || settings.countdown_target_iso;
    if (isNonEmpty(manualIso)) {
      const manualTs = resolveZonedTimestamp(manualIso, settingsTz);
      if (!Number.isNaN(manualTs) && manualTs > now) {
        return { ts: manualTs, name: visibleEvents[0]?.e.name || visibleEvents[0]?.e.title || t('hero.rsvpCta') };
      }
    }
    const next = visibleEvents.find((x) => !Number.isNaN(x.ts) && x.ts > now);
    return next ? { ts: next.ts, name: next.e.name || next.e.title } : null;
  }, [visibleEvents, countdownCfg.countdown_target, settings.countdown_target_iso, settingsTz, now, t]);

  const firstEvent = visibleEvents.find((x) => x.d) ?? null;
  const lastEvent = [...visibleEvents].reverse().find((x) => x.d) ?? null;
  const weddingYear = deriveYearFromDate(heroCfg.wedding_date_iso || visibleEvents[0]?.e.eventDate || visibleEvents[0]?.e.date || new Date().toISOString());

  const venues = useMemo(() => {
    const map = new Map<string, { name?: string; address: string; area?: string; link?: string; locked: boolean; events: string[] }>();
    visibleEvents.forEach(({ e }) => {
      const locked = Boolean(e.addressLocked && !rsvpHousehold);
      const addr = locked ? e.venueAreaPublic || e.venueCity || '' : e.venueAddress || e.address || e.venueAreaPublic || '';
      if (!isNonEmpty(addr) && !isNonEmpty(e.venueName)) return;
      const k = `${(e.venueName || '').toLowerCase()}|${addr.toLowerCase()}|${locked ? 'L' : 'U'}`;
      const cur = map.get(k) ?? {
        name: e.venueName,
        address: addr,
        area: e.venueAreaPublic,
        link: locked ? undefined : e.mapLink || e.mapUrl,
        locked,
        events: [],
      };
      cur.events.push(e.name || e.title || '');
      map.set(k, cur);
    });
    return [...map.values()];
  }, [visibleEvents, rsvpHousehold]);

  const welcomeParagraphs = splitStoryParagraphs(data.message);
  const storyParagraphs = splitStoryParagraphs(storyCfg.story_text ?? data.couple.story ?? data.story);
  const milestones: Array<{ id?: string; label?: string; date?: string; description?: string }> = (
    Array.isArray(storyCfg.milestones) ? storyCfg.milestones : []
  ).filter((m: any) => m && (isNonEmpty(m.label) || isNonEmpty(m.description)));

  const albums = (Array.isArray(galCfg.albums) ? galCfg.albums : Array.isArray(galCfg.gallery_albums) ? galCfg.gallery_albums : []).filter(
    (a: any) => a && isNonEmpty(a.album_name)
  );
  const rawGallery = useMemo(() => {
    const rawList = Array.isArray(galCfg.photos) ? galCfg.photos : Array.isArray(galCfg.gallery) ? galCfg.gallery : [];
    const fromGal = rawList.map((g: any, origIndex: number) => ({
      id: g?.id || '',
      origIndex,
      url: g?.image || g?.url || '',
      alt: g?.caption || g?.alt || '',
      albumId: g?.album_id || '',
      album: g?.album || '',
    }));
    const fromProp = (data.gallery || []).map((g: any, origIndex: number) => ({
      id: g?.id || '',
      origIndex,
      url: g?.url || g?.image || '',
      alt: g?.alt || g?.caption || '',
      albumId: g?.album_id || '',
      album: g?.album || '',
    }));
    return (fromGal.length ? fromGal : fromProp).filter((g) => isNonEmpty(g.url));
  }, [galCfg.photos, galCfg.gallery, data.gallery]);

  const filteredGallery = useMemo(() => {
    if (activeAlbumId === 'all') return rawGallery;
    const activeAlbum = albums.find((a: any) => (a.id || a.album_name) === activeAlbumId);
    return rawGallery.filter(
      (p) => p.albumId === activeAlbumId || (activeAlbum && p.album === activeAlbum.album_name)
    );
  }, [rawGallery, activeAlbumId, albums]);

  const videos = (
    Array.isArray(vidCfg.videos) ? vidCfg.videos : Array.isArray(vidCfg.video_items) ? vidCfg.video_items : Array.isArray(custom.videos) ? custom.videos : []
  ).filter((v: any) => v && isNonEmpty(v.video_title || v.title));
  const familyMembers = (Array.isArray(famCfg.family_members) ? famCfg.family_members : []).filter(
    (m: any) => m && isNonEmpty(m.name)
  );
  const infoBlocks = (Array.isArray(giCfg.info_blocks) ? giCfg.info_blocks : []).filter(
    (b: any) => b && isNonEmpty(b.title) && isNonEmpty(b.body)
  );
  const contacts = (Array.isArray(contactCfg.contacts) ? contactCfg.contacts : []).filter(
    (c: any) => c && isNonEmpty(c.name)
  );

  // Audio source resolution: real URL if uploaded/configured, else WebAudio chime fallback
  const trackSrc = useMemo(() => {
    if (data.music && data.music.enabled === false) return undefined;
    if (isNonEmpty(data.music?.url)) return data.music!.url;
    const tid = data.music?.trackId;
    if (isNonEmpty(tid)) {
      return TRACKS[tid!] ?? (/^(https?:)?\/\/|^\//.test(tid!) ? tid : undefined);
    }
    return undefined;
  }, [data.music]);

  const stopChime = useCallback(() => {
    if (chimeTimerRef.current) {
      window.clearInterval(chimeTimerRef.current);
      chimeTimerRef.current = null;
    }
    if (chimeCtxRef.current && chimeCtxRef.current.state === 'running') {
      void chimeCtxRef.current.suspend().catch(() => {});
    }
  }, []);

  const startChimeFallback = useCallback(() => {
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) return;
      if (!chimeCtxRef.current) chimeCtxRef.current = new Ctx();
      const ctx = chimeCtxRef.current;
      if (ctx.state === 'suspended') void ctx.resume();
      const notes = [261.63, 329.63, 392.0, 523.25];
      let step = 0;
      const playTone = () => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = notes[step % notes.length];
        gain.gain.setValueAtTime(0.001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.03, ctx.currentTime + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.4);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 1.45);
        step += 1;
      };
      playTone();
      chimeTimerRef.current = window.setInterval(playTone, 1700);
      setPlaying(true);
    } catch {
      setPlaying(false);
    }
  }, []);

  const toggleMusic = useCallback(() => {
    if (playing) {
      audioRef.current?.pause();
      stopChime();
      setPlaying(false);
      return;
    }
    if (trackSrc) {
      if (!audioRef.current || audioRef.current.src !== trackSrc) {
        audioRef.current?.pause();
        audioRef.current = new Audio(trackSrc);
        audioRef.current.loop = true;
        audioRef.current.volume = 0.5;
      }
      audioRef.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    } else if (data.music?.enabled !== false) {
      startChimeFallback();
    }
  }, [playing, trackSrc, data.music?.enabled, stopChime, startChimeFallback]);

  const handleOpenIntro = () => {
    if (data.music?.enabled && data.music?.autoplay && !playing) {
      if (trackSrc) {
        if (!audioRef.current) {
          audioRef.current = new Audio(trackSrc);
          audioRef.current.loop = true;
          audioRef.current.volume = 0.5;
        }
        audioRef.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
      } else {
        startChimeFallback();
      }
    }
    if (reduce) {
      setEntered(true);
      return;
    }
    setOpening(true);
    window.setTimeout(() => setEntered(true), 1700);
  };

  useEffect(() => () => { audioRef.current?.pause(); stopChime(); }, [stopChime]);

  useEffect(() => {
    if (!targetItem) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [targetItem]);

  /* scroll reveal */
  useEffect(() => {
    if (!entered || !rootRef.current) return;
    const ownerDoc = rootRef.current.ownerDocument;
    const isInsidePreview =
      typeof window !== 'undefined' &&
      (window.location.pathname.includes('/edit') ||
        window.location.pathname.includes('/invitations/') ||
        ownerDoc.body.classList.contains('mobile-preview-body') ||
        ownerDoc.body.classList.contains('desktop-preview-body') ||
        document.body.classList.contains('mobile-preview-body') ||
        Boolean(rootRef.current.closest('.template-preview-container')));
    const els = rootRef.current.querySelectorAll('.ib-reveal');
    if (reduce || isInsidePreview) {
      els.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver(
      (es) => es.forEach((x) => {
        if (x.isIntersecting) {
          x.target.classList.add('is-in');
          io.unobserve(x.target);
        }
      }),
      { threshold: 0.05, rootMargin: '50px' }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [entered, reduce, visibleEvents.length, welcomeParagraphs.length, storyParagraphs.length, venues.length, filteredGallery.length, videos.length, familyMembers.length, infoBlocks.length, contacts.length, localWishes.length]);

  /* lightbox + video modal keyboard */
  useEffect(() => {
    const k = (ev: KeyboardEvent) => {
      if (lightbox !== null && filteredGallery.length > 0) {
        if (ev.key === 'Escape') setLightbox(null);
        if (ev.key === 'ArrowRight') setLightbox((i) => (i === null ? i : (i + 1) % filteredGallery.length));
        if (ev.key === 'ArrowLeft') setLightbox((i) => (i === null ? i : (i - 1 + filteredGallery.length) % filteredGallery.length));
      } else if (activeVideo && ev.key === 'Escape') {
        setActiveVideo(null);
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [lightbox, filteredGallery.length, activeVideo]);

  const go = (id: string) => rootRef.current?.querySelector(`#${id}`)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const doc = rootRef.current?.ownerDocument ?? document;
      const ta = doc.createElement('textarea'); ta.value = text; doc.body.appendChild(ta); ta.select();
      try { doc.execCommand('copy'); } catch { /* ignore */ }
      ta.remove();
    }
    setCopied(text); window.setTimeout(() => setCopied(null), 2000);
  };

  const hasWelcome = welcomeParagraphs.length > 0;
  const hasStory = isSectionEnabled('story') && (storyParagraphs.length > 0 || milestones.length > 0);
  const hasFamily = isSectionEnabled('family') && (familyMembers.length > 0 || isNonEmpty(data.familyInfo) || isNonEmpty(famCfg.family_intro));
  const hasEvents = isSectionEnabled('events') && visibleEvents.length > 0;
  const hasGallery = isSectionEnabled('gallery') && rawGallery.length > 0;
  const hasVideo = isSectionEnabled('video') && videos.length > 0;
  const hasRsvp = isSectionEnabled('rsvp');
  const hasGuestInfo = isSectionEnabled('guest_info') && infoBlocks.length > 0;
  const hasContact = isSectionEnabled('contact') && contacts.length > 0;
  const allowWishes = gbCfg.allow_guest_wishes !== false;
  const hasGuestbook = isSectionEnabled('guestbook') && (allowWishes || localWishes.length > 0);
  const rsvpEvents = useMemo(() => visibleEvents.filter((x) => x.e.rsvpRequiredForEvent !== false), [visibleEvents]);

  const diff = targetItem ? Math.max(0, targetItem.ts - now) : 0;
  const cd = [
    [t('countdown.days'), Math.floor(diff / 864e5)],
    [t('countdown.hours'), Math.floor(diff / 36e5) % 24],
    [t('countdown.mins'), Math.floor(diff / 6e4) % 60],
    [t('countdown.secs'), Math.floor(diff / 1e3) % 60],
  ] as const;

  const nav = [
    ['hero', 'Home', true],
    ['welcome', t('nav.welcome'), hasWelcome],
    ['couple', t('nav.story'), hasStory],
    ['family', t('nav.family'), hasFamily],
    ['countdown', 'Countdown', Boolean(targetItem) && settings.show_countdown !== false],
    ['itinerary', t('nav.events'), hasEvents],
    ['venue', t('events.venueLabel'), venues.length > 0],
    ['gallery', t('nav.gallery'), hasGallery],
    ['video', t('nav.video'), hasVideo],
    ['rsvp', t('nav.rsvp'), hasRsvp],
    ['guest_info', t('nav.guest_info'), hasGuestInfo],
    ['contact', t('nav.contact'), hasContact],
    ['guestbook', t('nav.guestbook'), hasGuestbook],
  ].filter((n) => n[2]) as [string, string, boolean][];

  const dateRange = isNonEmpty(heroCfg.wedding_date_display)
    ? heroCfg.wedding_date_display
    : firstEvent?.d && lastEvent?.d
    ? firstEvent.d.toDateString() === lastEvent.d.toDateString()
      ? fmt(firstEvent.d, { day: 'numeric', month: 'long', year: 'numeric' }, locale, firstEvent.tz)
      : `${fmt(firstEvent.d, { day: 'numeric', month: 'long' }, locale, firstEvent.tz)} – ${fmt(lastEvent.d, { day: 'numeric', month: 'long', year: 'numeric' }, locale, lastEvent.tz)}`
    : null;

  const occasionScript = isNonEmpty(heroCfg.eyebrow)
    ? heroCfg.eyebrow
    : data.occasionType
    ? `${data.occasionType.replace('_', ' ')} celebration`
    : t('curtain.invitedLine');

  const handleRsvpSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    const resolvedGuestName = (rsvpGuestName || rsvpHousehold?.householdName || '').trim();
    if (!resolvedGuestName && !rsvpHousehold) {
      setRsvpError('Please enter your full name to confirm your RSVP.');
      return;
    }
    if (previewMode) {
      setRsvpError('Preview mode is read-only. Publish invitation to accept live guest RSVPs.');
      return;
    }
    if (!data.slug) return;
    setRsvpBusy(true);
    setRsvpError('');
    try {
      await api.post(
        `/api/public/invitations/${encodeURIComponent(data.slug)}/rsvp`,
        {
          ...(rsvpHousehold?.id ? { guestPartyId: rsvpHousehold.id } : {}),
          guestName: resolvedGuestName || 'Honored Guest',
          email: rsvpEmail.trim() || undefined,
          phone: rsvpPhone.trim() || undefined,
          attending: rsvpAttending,
          isAttending: rsvpAttending,
          attendeeCount: rsvpAttending ? rsvpGuests : 0,
          attendingCount: rsvpAttending ? rsvpGuests : 0,
          mealPreference: rsvpMeal || undefined,
          accommodationNeeded: rsvpAccom === 'yes',
          customAnswer: rsvpQuestionAns || undefined,
          message: rsvpMessage || undefined,
          eventAttendance: rsvpEvents.map(({ e }) => ({
            eventId: e.id,
            isAttending: Boolean(rsvpAttending && (e.id ? rsvpAttendance[e.id] !== false : true)),
            attendingCount: rsvpGuests,
          })),
          _formToken: data.formChallengeToken || undefined,
          _hp: '',
        },
        { withCredentials: true }
      );
      setRsvpSubmitted(true);
      await data.onRefreshPublicData?.();
    } catch (err: any) {
      setRsvpError(err?.response?.data?.message || 'Unable to submit RSVP right now.');
    } finally {
      setRsvpBusy(false);
    }
  };

  const handleWishSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!wishName.trim() || !wishMsg.trim()) return;
    if (previewMode) {
      setWishStatus('Preview mode is read-only — guestbook wishes are disabled.');
      return;
    }
    if (!data.slug) return;
    try {
      const res = await api.post(
        `/api/public/invitations/${encodeURIComponent(data.slug)}/guestbook`,
        {
          name: wishName.trim(),
          relation: wishRel.trim() || undefined,
          message: wishMsg.trim(),
          _formToken: data.formChallengeToken || undefined,
          _hp: '',
        },
        { withCredentials: true }
      );
      const pending = res.data?.wish?.status === 'PENDING' || gbCfg.require_approval !== false;
      setWishStatus(pending ? t('guestbook.pendingNotice') : t('guestbook.approvedNotice'));
      if (!pending && res.data?.wish) {
        setLocalWishes((prev) => [{ id: res.data.wish.id, name: wishName.trim(), relation: wishRel.trim(), message: wishMsg.trim(), approved: true }, ...prev]);
      }
      setWishName('');
      setWishRel('');
      setWishMsg('');
    } catch (err: any) {
      setWishStatus(err?.response?.data?.message || 'Could not post blessing.');
    }
  };

  const footerNames = isNonEmpty(footerCfg.footer_names) ? footerCfg.footer_names : displayName;
  const showBranding = footerCfg.show_platform_branding !== false;
  const footerQuote = isNonEmpty(footerCfg.footer_message || footerCfg.closing_quote) ? (footerCfg.footer_message || footerCfg.closing_quote) : 'With love and gratitude, we look forward to celebrating with you.';
  const footerSocialLinks = useMemo(() => extractFooterSocialLinks(footerCfg, safeHref), [footerCfg]);

  return (
    <div
      className="ih-imperial-burgundy"
      ref={rootRef}
      data-theme={themePreset}
      lang={lang}
      data-motion={reduce ? 'reduced' : 'full'}
      data-entered={entered ? 'true' : undefined}
    >
      {previewMode && data.previewWatermark !== '' && (
        <div className="ib-watermark" aria-live="polite">
          {data.previewWatermark || t('preview.watermark')}
        </div>
      )}

      {!entered && (
        <div className={`ib-intro ${opening ? 'is-opening' : ''}`} role="dialog" aria-label="Invitation cover">
          <div className="ib-door ib-door-l" /><div className="ib-door ib-door-r" />
          <Corner className="ib-intro-corner c1" /><Corner className="ib-intro-corner c2" />
          <Corner className="ib-intro-corner c3" /><Corner className="ib-intro-corner c4" />
          <div className="ib-intro-body">
            {isNonEmpty(heroCfg.blessing_line) && <p className="ib-script">{heroCfg.blessing_line}</p>}
            <p className="ib-script capitalize">{occasionScript}</p>
            <Seal initials={initials} />
            <h1 className="ib-intro-names">
              {hasBoth ? (
                <>
                  {firstName} <i>&amp;</i> {secondName}
                </>
              ) : (
                <span>{displayName}</span>
              )}
            </h1>
            <button className="ib-btn" onClick={handleOpenIntro} autoFocus>
              {isNonEmpty(settings.intro_button_text) ? settings.intro_button_text : t('curtain.openCta')}
            </button>
            <button className="ib-skip" onClick={() => setEntered(true)}>Skip intro</button>
          </div>
        </div>
      )}

      {entered && (
        <main className="ib-main">
          {isSectionEnabled('hero') && (
            <Section id="hero" dataSection="hero" className="ib-hero">
              <Corner className="ib-corner tl" /><Corner className="ib-corner tr" />
              <div className="ib-hero-copy">
                {isNonEmpty(heroCfg.pre_title) && <p className="ib-script">{heroCfg.pre_title}</p>}
                <p className="ib-script capitalize">{occasionScript}</p>
                <h1 className="ib-names">
                  {hasBoth ? (
                    <>
                      <span>{firstName}</span><i>&amp;</i><span>{secondName}</span>
                    </>
                  ) : (
                    <span>{displayName}</span>
                  )}
                </h1>
                <Divider />
                {dateRange && <p className="ib-hero-date">{dateRange}</p>}
                {isNonEmpty(heroCfg.hashtag) && <p className="ib-meta" style={{ color: 'var(--gold)', marginTop: '.35rem' }}>{heroCfg.hashtag}</p>}
                {isNonEmpty(tagline) && <p className="ib-tagline">{tagline}</p>}
                {(hasWelcome || hasEvents) && (
                  <button className="ib-btn ghost" onClick={() => go(hasEvents ? 'itinerary' : 'welcome')}>
                    {isNonEmpty(heroCfg.cta_text) ? heroCfg.cta_text : hasEvents ? t('hero.exploreCta') : t('hero.rsvpCta')}
                  </button>
                )}
              </div>
              <figure className="ib-arch-wrap">
                <Mandala className="ib-arch-mandala" />
                <div className="ib-arch">
                  {isNonEmpty(heroImageUrl) ? (
                    <img
                      src={heroImageUrl}
                      alt={heroAlt}
                      style={{
                        objectPosition: resolveTemplateImagePosition(
                          custom,
                          ['hero.hero_photo', heroImageUrl],
                          '50% 20%'
                        ),
                      }}
                    />
                  ) : (
                    <Seal initials={initials} className="in-arch" />
                  )}
                </div>
              </figure>
            </Section>
          )}

          {hasWelcome && (
            <Section id="welcome" dataSection="welcome" className="ib-welcome">
              <div className="ib-card ib-reveal">
                <Corner className="ib-corner tl" /><Corner className="ib-corner br" />
                <h2 className="ib-h">{isNonEmpty(welcomeCfg.welcome_title || coupleCfg.welcome_heading) ? (welcomeCfg.welcome_title || coupleCfg.welcome_heading) : t('welcome.eyebrow')}</h2>
                <Divider />
                {welcomeParagraphs.map((p, i) => <p key={i} className={i === 0 ? 'ib-script big' : 'ib-msg'}>{p}</p>)}
                {(isNonEmpty(coupleCfg.bride_bio) || isNonEmpty(coupleCfg.groom_bio) || isNonEmpty(coupleCfg.bride_parents) || isNonEmpty(coupleCfg.groom_parents)) && (
                  <div className="ib-subgrid">
                    {(isNonEmpty(coupleCfg.groom_bio) || isNonEmpty(coupleCfg.groom_parents)) && (
                      <div className="ib-panel">
                        <h3>{rawP1}</h3>
                        {isNonEmpty(coupleCfg.groom_parents) && <p className="ib-meta">{coupleCfg.groom_parents}</p>}
                        {isNonEmpty(coupleCfg.groom_bio) && <p className="ib-event-desc">{coupleCfg.groom_bio}</p>}
                      </div>
                    )}
                    {(isNonEmpty(coupleCfg.bride_bio) || isNonEmpty(coupleCfg.bride_parents)) && (
                      <div className="ib-panel">
                        <h3>{rawP2}</h3>
                        {isNonEmpty(coupleCfg.bride_parents) && <p className="ib-meta">{coupleCfg.bride_parents}</p>}
                        {isNonEmpty(coupleCfg.bride_bio) && <p className="ib-event-desc">{coupleCfg.bride_bio}</p>}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </Section>
          )}

          {hasStory && (
            <Section id="couple" dataSection="story" className="ib-couple">
              <div className="ib-couple-grid ib-reveal">
                <div className="ib-pair">
                  {hasBoth ? (
                    <>
                      <span>{firstName}</span><Seal initials={initials} /><span>{secondName}</span>
                    </>
                  ) : (
                    <span>{displayName}</span>
                  )}
                </div>
                <div>
                  <h2 className="ib-h left">{isNonEmpty(storyCfg.story_title || storyCfg.story_heading) ? (storyCfg.story_title || storyCfg.story_heading) : t('story.title')}</h2>
                  {isNonEmpty(storyCfg.story_subtitle) && <p className="ib-script" style={{ textAlign: 'left', marginBottom: '.8rem' }}>{storyCfg.story_subtitle}</p>}
                  {storyParagraphs.map((p, idx) => (
                    <p key={idx} className="ib-story" style={{ marginTop: idx > 0 ? '.9rem' : undefined }}>{p}</p>
                  ))}
                  {milestones.length > 0 && (
                    <div className="ib-subgrid">
                      {milestones.map((m, idx) => (
                        <div key={m.id || idx} className="ib-panel">
                          {isNonEmpty(m.date) && <p className="ib-meta">{m.date}</p>}
                          {isNonEmpty(m.label) && <h3>{m.label}</h3>}
                          {isNonEmpty(m.description) && <p className="ib-event-desc">{m.description}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </Section>
          )}

          {hasFamily && (
            <Section id="family" dataSection="family">
              <h2 className="ib-h ib-reveal">{isNonEmpty(famCfg.family_section_title || famCfg.family_heading) ? (famCfg.family_section_title || famCfg.family_heading) : t('family.title')}</h2>
              {isNonEmpty(famCfg.family_section_subtitle) && <p className="ib-script">{famCfg.family_section_subtitle}</p>}
              <Divider />
              {isNonEmpty(famCfg.family_intro || data.familyInfo) && (
                <p className="ib-msg ib-reveal">{famCfg.family_intro || data.familyInfo}</p>
              )}
              {familyMembers.length > 0 && (
                <div className="ib-subgrid">
                  {familyMembers.map((m: any, idx: number) => (
                    <div key={m.id || idx} className="ib-panel ib-reveal">
                      {isNonEmpty(m.relation) && <p className="ib-meta">{m.relation}</p>}
                      <h3>{m.name}</h3>
                    </div>
                  ))}
                </div>
              )}
            </Section>
          )}

          {targetItem && settings.show_countdown !== false && (
            <Section id="countdown" dataSection="countdown" className="ib-countdown">
              <h2 className="ib-h ib-reveal">{isNonEmpty(countdownCfg.countdown_label) ? countdownCfg.countdown_label : targetItem.name}</h2>
              <div className="ib-count ib-reveal" role="timer" aria-label={targetItem.name}>
                {cd.map(([l, v]) => (
                  <div key={l} className="ib-count-cell"><b>{pad(v)}</b><small>{l}</small></div>
                ))}
              </div>
            </Section>
          )}

          {hasEvents && (
            <Section id="itinerary" dataSection="events" className="ib-events">
              <h2 className="ib-h ib-reveal">{isNonEmpty(evSecCfg.events_title || evSecCfg.events_heading) ? (evSecCfg.events_title || evSecCfg.events_heading) : t('events.title')}</h2>
              {isNonEmpty(evSecCfg.events_subtitle) && <p className="ib-script">{evSecCfg.events_subtitle}</p>}
              <Divider />
              <ol className="ib-timeline">
                {visibleEvents.map(({ e, origIndex, d, tz }, i) => {
                  const locked = Boolean(e.addressLocked && !rsvpHousehold);
                  const evName = e.name || e.title || '';
                  const locText = locked
                    ? e.venueAreaPublic || e.venueCity || t('events.addressLocked')
                    : [e.venueName, e.venueAddress || e.address].filter(isNonEmpty).join(', ');
                  const timeRange = formatEventTimeRange(e);
                  return (
                    <li key={`${e.id || e.key}-${i}`} className="ib-event ib-reveal" style={{ '--i': i % 3 } as CSSProperties}>
                      <div className="ib-stamp">
                        {d ? (
                          <>
                            <b>{Number(fmt(d, { day: 'numeric' }, 'en-US', tz))}</b>
                            <span>{fmt(d, { month: 'short' }, locale, tz)}</span>
                            <small>{fmt(d, { weekday: 'short' }, locale, tz)}</small>
                          </>
                        ) : (
                          <b>{unicodeInitial(evName)}</b>
                        )}
                      </div>
                      <div className="ib-event-body">
                        <h3>{evName}</h3>
                        {e.subtitle && <p className="ib-event-title">{e.subtitle}</p>}
                        <p className="ib-meta">
                          {[formatFriendlyDate(e.eventDate || e.date, lang), timeRange, locText].filter(isNonEmpty).join('  ·  ')}
                        </p>
                        {isNonEmpty(e.dressCode) && <p className="ib-meta">{t('events.dressCodeLabel')}: {e.dressCode}</p>}
                        {isNonEmpty(e.description) && <p className="ib-event-desc">{e.description}</p>}
                        {isNonEmpty(e.posterImageUrl) && safeHref(e.posterImageUrl) !== '#' && (
                          <div className="ib-event-art">
                            <img
                              src={e.posterImageUrl}
                              alt={`${evName} artwork`}
                              style={{
                                objectPosition: resolveTemplateImagePosition(
                                  custom,
                                  [
                                    e.id ? `events.id.${e.id}.event_poster_image` : null,
                                    `events.${origIndex}.event_poster_image`,
                                    `events.${i}.event_poster_image`,
                                    e.posterImageUrl,
                                  ],
                                  '50% 25%'
                                ),
                              }}
                              loading="lazy"
                            />
                          </div>
                        )}
                        <div className="ib-actions" style={{ justifyContent: 'flex-start', marginTop: '.8rem' }}>
                          <button
                            type="button"
                            className="ib-btn ghost ib-btn-sm"
                            onClick={() =>
                              downloadEventIcsFile({
                                id: e.id || e.key,
                                eventName: evName,
                                eventDate: e.eventDate ? String(e.eventDate) : e.date,
                                startTime: e.startTime || e.time,
                                endTime: e.endTime,
                                timezone: e.timezone,
                                defaultTimezone: settingsTz,
                                description: e.description,
                                venueName: e.venueName || e.venue,
                                venueAddress: e.venueAddress || e.address,
                                venueAreaPublic: e.venueAreaPublic,
                                addressLocked: locked,
                                coupleLine: displayName,
                                prodId: `-//${data.platformBrandName || 'InviteHub'}//Wedding//EN`,
                              })
                            }
                          >
                            {t('events.addCalendar')}
                          </button>
                          {!locked && isNonEmpty(e.mapLink || e.mapUrl) && (
                            <a className="ib-btn ghost ib-btn-sm" target="_blank" rel="noopener noreferrer" href={safeHref(e.mapLink || e.mapUrl)}>
                              {t('events.openMaps')}
                            </a>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </Section>
          )}

          {venues.length > 0 && (
            <Section id="venue" dataSection="venue" className="ib-venue">
              <h2 className="ib-h ib-reveal">{t('events.venueLabel')}</h2>
              <Divider />
              <div className="ib-venues">
                {venues.map((v, idx) => (
                  <div className="ib-card ib-reveal" key={`${v.address}-${idx}`}>
                    <Corner className="ib-corner tl" /><Corner className="ib-corner br" />
                    {v.name && <h3 className="ib-venue-name">{v.name}</h3>}
                    {isNonEmpty(v.address) && <p className="ib-address">{v.address}</p>}
                    {v.locked && <p className="ib-meta">{t('events.addressLocked')}</p>}
                    <p className="ib-meta">{v.events.join(', ')}</p>
                    {!v.locked && isNonEmpty(v.address) && (
                      <div className="ib-actions">
                        <a
                          className="ib-btn"
                          target="_blank"
                          rel="noopener noreferrer"
                          href={safeHref(v.link) !== '#' ? safeHref(v.link) : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${v.name ?? ''} ${v.address}`.trim())}`}
                        >
                          {t('events.openMaps')}
                        </a>
                        <button className="ib-btn ghost" onClick={() => copy(v.address)} aria-live="polite">
                          {copied === v.address ? 'Copied' : 'Copy address'}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Section>
          )}

          {hasGallery && (
            <Section id="gallery" dataSection="gallery" className="ib-gallery">
              <h2 className="ib-h ib-reveal">{isNonEmpty(galCfg.gallery_title || galCfg.gallery_heading) ? (galCfg.gallery_title || galCfg.gallery_heading) : t('gallery.title')}</h2>
              {isNonEmpty(galCfg.gallery_subtitle) && <p className="ib-script">{galCfg.gallery_subtitle}</p>}
              <Divider />
              {albums.length > 0 && (
                <div className="ib-album-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeAlbumId === 'all'}
                    className={`ib-album-tab ${activeAlbumId === 'all' ? 'active' : ''}`}
                    onClick={() => setActiveAlbumId('all')}
                  >
                    {t('gallery.allAlbum')}
                  </button>
                  {albums.map((al: any, alIdx: number) => {
                    const key = al.id || al.album_name;
                    return (
                      <button
                        type="button"
                        role="tab"
                        key={key}
                        aria-selected={activeAlbumId === key}
                        className={`ib-album-tab ${activeAlbumId === key ? 'active' : ''}`}
                        onClick={() => setActiveAlbumId(key)}
                      >
                        {isNonEmpty(al.cover_photo) && (
                          <img
                            src={al.cover_photo}
                            alt=""
                            className="ib-album-thumb"
                            style={{
                              objectPosition: resolveTemplateImagePosition(
                                custom,
                                [`gallery.albums.${alIdx}.cover_photo`, al.cover_photo],
                                '50% 25%'
                              ),
                            }}
                          />
                        )}
                        <span>{al.album_name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              <div
                className={`ib-grid${
                  filteredGallery.length === 1
                    ? ' ib-grid--count-1'
                    : filteredGallery.length === 2
                    ? ' ib-grid--count-2'
                    : filteredGallery.length === 3
                    ? ' ib-grid--count-3'
                    : ''
                }`}
              >
                {filteredGallery.map((g, i) => (
                  <button key={g.url + i} className={`ib-frame f${i % 4} ib-reveal`} onClick={() => setLightbox(i)} aria-label={`Open photo ${i + 1}${g.alt ? `: ${g.alt}` : ''}`}>
                    <img
                      src={g.url}
                      alt={g.alt ?? ''}
                      style={{
                        objectPosition: resolveTemplateImagePosition(
                          custom,
                          [
                            g.id ? `gallery.photos.id.${g.id}.image` : null,
                            `gallery.photos.${g.origIndex}.image`,
                            `gallery.photos.${i}.image`,
                            g.url,
                          ],
                          '50% 25%'
                        ),
                      }}
                      loading="lazy"
                    />
                  </button>
                ))}
              </div>
            </Section>
          )}

          {hasVideo && (
            <Section id="video" dataSection="video">
              <h2 className="ib-h ib-reveal">{isNonEmpty(vidCfg.video_section_title || vidCfg.video_heading) ? (vidCfg.video_section_title || vidCfg.video_heading) : t('video.title')}</h2>
              {isNonEmpty(vidCfg.video_subtitle) && <p className="ib-script">{vidCfg.video_subtitle}</p>}
              <Divider />
              <div className="ib-subgrid">
                {videos.map((v: any, idx: number) => (
                  <div key={v.id || idx} className="ib-panel ib-reveal">
                    {isNonEmpty(v.video_category) && <p className="ib-meta">{v.video_category}</p>}
                    <h3>{v.video_title || v.title}</h3>
                    {isNonEmpty(v.video_caption) && <p className="ib-event-desc">{v.video_caption}</p>}
                    <div className="ib-actions" style={{ justifyContent: 'flex-start', marginTop: '.8rem' }}>
                      <button type="button" className="ib-btn ghost ib-btn-sm" onClick={() => setActiveVideo(v)}>
                        {t('video.playPreview')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {hasRsvp && (
            <Section id="rsvp" dataSection="rsvp">
              <div className="ib-card ib-reveal">
                <Corner className="ib-corner tl" /><Corner className="ib-corner br" />
                <h2 className="ib-h">{isNonEmpty(rsvpCfg.rsvp_title || rsvpCfg.rsvp_heading) ? (rsvpCfg.rsvp_title || rsvpCfg.rsvp_heading) : t('rsvp.title')}</h2>
                {isNonEmpty(rsvpCfg.rsvp_intro || rsvpCfg.rsvp_subtitle) && <p className="ib-script">{rsvpCfg.rsvp_intro || rsvpCfg.rsvp_subtitle}</p>}
                <Divider />
                <form onSubmit={handleRsvpSubmit} style={{ maxWidth: 520, margin: '0 auto', display: 'grid', gap: '1rem', textAlign: 'left' }}>
                  {rsvpHousehold ? (
                    <p className="ib-script">{rsvpHousehold.householdName}</p>
                  ) : (
                    <>
                      <div>
                        <label className="ib-field-label" htmlFor="ib-rsvp-name">{t('rsvp.nameLabel')}</label>
                        <input
                          id="ib-rsvp-name"
                          type="text"
                          required
                          className="ib-input"
                          placeholder={t('rsvp.namePlaceholder')}
                          value={rsvpGuestName}
                          onChange={(e) => setRsvpGuestName(e.target.value)}
                        />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '.75rem' }}>
                        <input
                          type="tel"
                          className="ib-input"
                          placeholder={t('rsvp.phonePlaceholder')}
                          value={rsvpPhone}
                          onChange={(e) => setRsvpPhone(e.target.value)}
                        />
                        <input
                          type="email"
                          className="ib-input"
                          placeholder={t('rsvp.emailPlaceholder')}
                          value={rsvpEmail}
                          onChange={(e) => setRsvpEmail(e.target.value)}
                        />
                      </div>
                    </>
                  )}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.65rem' }}>
                    <button
                      type="button"
                      className={`ib-btn ib-btn-sm ${rsvpAttending ? '' : 'ghost'}`}
                      onClick={() => setRsvpAttending(true)}
                    >
                      {t('rsvp.attendingLabel')}
                    </button>
                    <button
                      type="button"
                      className={`ib-btn ib-btn-sm ${!rsvpAttending ? '' : 'ghost'}`}
                      onClick={() => setRsvpAttending(false)}
                    >
                      {t('rsvp.regretsLabel')}
                    </button>
                  </div>
                  <div>
                    <label className="ib-field-label" htmlFor="ib-rsvp-count">{t('rsvp.guestsLabel')}</label>
                    <input
                      id="ib-rsvp-count"
                      type="number"
                      min={1}
                      max={rsvpHousehold?.maxGuests || 10}
                      className="ib-input"
                      value={rsvpGuests}
                      onChange={(e) => setRsvpGuests(Number(e.target.value) || 1)}
                    />
                  </div>
                  {rsvpAttending && rsvpEvents.length > 0 && (
                    <div>
                      <span className="ib-field-label">{t('rsvp.selectEvents')}</span>
                      <div style={{ display: 'grid', gap: '.45rem' }}>
                        {rsvpEvents.map(({ e }) => (
                          <label key={e.id || e.key} style={{ display: 'flex', alignItems: 'center', gap: '.5rem', fontSize: '.92rem' }}>
                            <input
                              type="checkbox"
                              checked={e.id ? rsvpAttendance[e.id] !== false : true}
                              onChange={(ev) => e.id && setRsvpAttendance((prev) => ({ ...prev, [e.id!]: ev.target.checked }))}
                            />
                            <span>{e.name || e.title}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                  <div>
                    <label className="ib-field-label" htmlFor="ib-rsvp-meal">{t('rsvp.mealLabel')}</label>
                    <input id="ib-rsvp-meal" type="text" className="ib-input" value={rsvpMeal} onChange={(e) => setRsvpMeal(e.target.value)} />
                  </div>
                  {rsvpCfg.ask_accommodation && (
                    <div>
                      <label className="ib-field-label" htmlFor="ib-rsvp-accom">{t('rsvp.accomLabel')}</label>
                      <select id="ib-rsvp-accom" className="ib-input" value={rsvpAccom} onChange={(e) => setRsvpAccom(e.target.value)}>
                        <option value="no">{t('rsvp.accomNo')}</option>
                        <option value="yes">{t('rsvp.accomYes')}</option>
                      </select>
                    </div>
                  )}
                  {isNonEmpty(rsvpCfg.custom_question) && (
                    <div>
                      <label className="ib-field-label" htmlFor="ib-rsvp-q">{rsvpCfg.custom_question}</label>
                      <input id="ib-rsvp-q" type="text" className="ib-input" value={rsvpQuestionAns} onChange={(e) => setRsvpQuestionAns(e.target.value)} />
                    </div>
                  )}
                  <div>
                    <label className="ib-field-label" htmlFor="ib-rsvp-msg">{t('rsvp.msgLabel')}</label>
                    <textarea id="ib-rsvp-msg" rows={2} className="ib-input" value={rsvpMessage} onChange={(e) => setRsvpMessage(e.target.value)} />
                  </div>
                  {rsvpError && <p className="ib-meta" style={{ color: '#fda4af' }}>{rsvpError}</p>}
                  {rsvpSubmitted && <p className="ib-meta" style={{ color: '#86efac' }}>{t('rsvp.confirmedTitle')}</p>}
                  <button type="submit" className="ib-btn" disabled={rsvpBusy}>
                    {rsvpSubmitted ? t('rsvp.modifyBtn') : t('rsvp.submitBtn')}
                  </button>
                </form>
              </div>
            </Section>
          )}

          {hasGuestInfo && (
            <Section id="guest_info" dataSection="guest_info">
              <h2 className="ib-h ib-reveal">{isNonEmpty(giCfg.guest_info_title || giCfg.guest_info_heading) ? (giCfg.guest_info_title || giCfg.guest_info_heading) : t('guestInfo.title')}</h2>
              {isNonEmpty(giCfg.guest_info_subtitle) && <p className="ib-script">{giCfg.guest_info_subtitle}</p>}
              <Divider />
              <div style={{ display: 'grid', gap: '.8rem', maxWidth: 740, margin: '2rem auto 0' }}>
                {infoBlocks.map((b: any, idx: number) => (
                  <div key={b.id || idx} className="ib-acc-item ib-reveal">
                    <button type="button" className="ib-acc-btn" onClick={() => setOpenAcc((prev) => ({ ...prev, [idx]: !prev[idx] }))}>
                      <span>{b.title}</span>
                      <span>{openAcc[idx] ? '−' : '+'}</span>
                    </button>
                    {openAcc[idx] && <div className="ib-acc-body">{b.body}</div>}
                  </div>
                ))}
              </div>
            </Section>
          )}

          {hasContact && (
            <Section id="contact" dataSection="contact">
              <h2 className="ib-h ib-reveal">{isNonEmpty(contactCfg.contact_title || contactCfg.contact_heading) ? (contactCfg.contact_title || contactCfg.contact_heading) : t('contact.title')}</h2>
              {isNonEmpty(contactCfg.contact_subtitle) && <p className="ib-script">{contactCfg.contact_subtitle}</p>}
              <Divider />
              <div className="ib-subgrid">
                {contacts.map((c: any, idx: number) => (
                  <div key={c.id || idx} className="ib-panel ib-reveal">
                    {isNonEmpty(c.label) && <p className="ib-meta">{c.label}</p>}
                    <h3>{c.name}</h3>
                    <div className="ib-actions" style={{ justifyContent: 'flex-start', marginTop: '.7rem' }}>
                      {isNonEmpty(c.phone) && <a className="ib-btn ghost ib-btn-sm" href={safeHref(`tel:${c.phone}`)}>{t('contact.callBtn')}</a>}
                      {isNonEmpty(c.whatsapp) && (
                        <a
                          className="ib-btn ghost ib-btn-sm"
                          target="_blank"
                          rel="noopener noreferrer"
                          href={safeHref(`https://wa.me/${String(c.whatsapp).replace(/[^\d]/g, '')}`)}
                        >
                          {t('contact.whatsappBtn')}
                        </a>
                      )}
                      {isNonEmpty(c.email) && <a className="ib-btn ghost ib-btn-sm" href={safeHref(`mailto:${c.email}`)}>Email</a>}
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {hasGuestbook && (
            <Section id="guestbook" dataSection="guestbook">
              <div className="ib-card ib-reveal">
                <Corner className="ib-corner tl" /><Corner className="ib-corner br" />
                <h2 className="ib-h">{isNonEmpty(gbCfg.guestbook_title || gbCfg.guestbook_heading) ? (gbCfg.guestbook_title || gbCfg.guestbook_heading) : t('guestbook.title')}</h2>
                {isNonEmpty(gbCfg.guestbook_subtitle) && <p className="ib-script">{gbCfg.guestbook_subtitle}</p>}
                <Divider />
                {allowWishes && (
                  <form onSubmit={handleWishSubmit} style={{ display: 'grid', gap: '.75rem', maxWidth: 500, margin: '0 auto 1.6rem', textAlign: 'left' }}>
                    <input className="ib-input" placeholder={t('guestbook.yourName')} value={wishName} onChange={(e) => setWishName(e.target.value)} />
                    <input className="ib-input" placeholder={t('guestbook.relationOpt')} value={wishRel} onChange={(e) => setWishRel(e.target.value)} />
                    <textarea rows={2} className="ib-input" placeholder={t('guestbook.yourWish')} value={wishMsg} onChange={(e) => setWishMsg(e.target.value)} />
                    {wishStatus && <p className="ib-meta">{wishStatus}</p>}
                    <button type="submit" className="ib-btn">{t('guestbook.sendBtn')}</button>
                  </form>
                )}
                {localWishes.length > 0 && (
                  <div className="ib-subgrid">
                    {localWishes.map((w, idx) => (
                      <div key={w.id || idx} className="ib-panel">
                        <h3>{w.name}</h3>
                        {isNonEmpty(w.relation) && <p className="ib-meta">{w.relation}</p>}
                        <p className="ib-event-desc">{w.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Section>
          )}

          <Section id="closing" dataSection="footer" className="ib-closing">
            <Seal initials={initials} className="ib-reveal" />
            <h2 className="ib-closing-names ib-reveal">{footerNames}</h2>
            <p className="ib-script big ib-reveal">{footerQuote}</p>
            <FooterSocialLinks
              links={footerSocialLinks}
              className="flex items-center justify-center gap-3 my-4"
              itemClassName="w-9 h-9 rounded-full border border-[#c6a56b]/45 text-[#c6a56b] flex items-center justify-center hover:bg-white/10 transition"
            />
            <Divider />
            <p className="ib-meta" style={{ marginTop: '1.2rem' }}>
              {isNonEmpty(footerCfg.footer_copyright_text) ? footerCfg.footer_copyright_text : `© ${weddingYear} ${footerNames}`}
            </p>
            {showBranding && (
              <p className="ib-meta" style={{ opacity: 0.65, marginTop: '.4rem' }}>{t('branding.footerLine')}</p>
            )}
          </Section>

          <nav className="ib-nav" aria-label="Sections">
            {nav.map(([id, label]) => <button key={id} onClick={() => go(id)}>{label}</button>)}
          </nav>

          {(Boolean(trackSrc) || data.music?.enabled !== false) && (
            <button className={`ib-music ${playing ? 'on' : ''}`} onClick={toggleMusic} aria-pressed={playing} aria-label={playing ? 'Pause music' : 'Play music'}>
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                {playing ? <path d="M7 5h3v14H7zM14 5h3v14h-3z" /> : <path d="M8 5v14l11-7z" />}
              </svg>
            </button>
          )}

          {lightbox !== null && filteredGallery[lightbox] && (
            <div className="ib-lightbox" role="dialog" aria-modal="true" aria-label="Photo viewer" onClick={() => setLightbox(null)}>
              <button className="ib-lb-close" aria-label="Close" onClick={() => setLightbox(null)}>×</button>
              <button className="ib-lb-nav prev" aria-label="Previous photo" onClick={(e) => { e.stopPropagation(); setLightbox((lightbox - 1 + filteredGallery.length) % filteredGallery.length); }}>‹</button>
              <img src={filteredGallery[lightbox].url} alt={filteredGallery[lightbox].alt ?? ''} onClick={(e) => e.stopPropagation()} />
              <button className="ib-lb-nav next" aria-label="Next photo" onClick={(e) => { e.stopPropagation(); setLightbox((lightbox + 1) % filteredGallery.length); }}>›</button>
            </div>
          )}

          {activeVideo && (() => {
            const playback = resolveVideoPlayback(
              {
                video_source: activeVideo.video_source,
                video_url: activeVideo.video_url,
                video_file_url: activeVideo.video_file_url,
              },
              previewMode
            );
            return (
              <div className="ib-video-modal" role="dialog" aria-modal="true" aria-label={activeVideo.video_title || 'Video player'} onClick={() => setActiveVideo(null)}>
                <div className="ib-video-dialog" onClick={(e) => e.stopPropagation()}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '.8rem' }}>
                    <h3 className="ib-h" style={{ fontSize: '1.1rem' }}>{activeVideo.video_title || activeVideo.title}</h3>
                    <button type="button" className="ib-btn ghost ib-btn-sm" onClick={() => setActiveVideo(null)}>×</button>
                  </div>
                  {playback.mode === 'embed' && (
                    <iframe
                      src={playback.embedUrl}
                      title={activeVideo.video_title || 'Video'}
                      style={{ width: '100%', aspectRatio: '16/9', border: 0, borderRadius: 4 }}
                      allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  )}
                  {playback.mode === 'native' && (
                    <video src={playback.url} controls playsInline muted style={{ width: '100%', maxHeight: '70vh', borderRadius: 4 }} />
                  )}
                  {playback.mode === 'external' && (
                    <a className="ib-btn" target="_blank" rel="noopener noreferrer" href={playback.url}>
                      Open Video
                    </a>
                  )}
                  {(playback.mode === 'mock' || playback.mode === 'none') && (
                    <div style={{ padding: '2rem', textAlign: 'center', border: '1px dashed rgba(198,165,107,.4)' }}>
                      <p className="ib-meta">
                        {previewMode && playback.mode === 'mock' ? 'Sample preview video' : 'Video unavailable'}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </main>
      )}
    </div>
  );
}
