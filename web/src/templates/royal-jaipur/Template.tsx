import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import api from '../../lib/api';
import type { TemplateData } from '../adapter';
import FloatingMusicButton from '../common/FloatingMusicButton';
import FooterSocialLinks, { extractFooterSocialLinks } from '../common/FooterSocialLinks';
import { INVITATION_SECTION_CONFIG } from '@invitehub/shared';
import {
  createTranslator,
  deriveYearFromDate,
  formatEventTimeRange,
  formatFriendlyDate,
  formatFriendlyTime,
  formatShortBadgeDate,
  getNormalizedLanguage,
  isNonEmpty,
  resolveVideoPlayback,
  resolveZonedTimestamp,
  safeHref,
  splitStoryParagraphs,
  unicodeInitial,
  downloadEventIcsFile,
} from '../common/invitationRuntime';
import {
  FloatingRoyalPetals,
  JharokhaCorners,
  PalaceToranDivider,
  RotatingMandala,
  RoyalEventPoster,
  RoyalKalashCrest,
  RoyalTiltCard,
} from './RoyalOrnaments';
import './template.css';

interface NormalizedMember {
  id?: string;
  side?: string;
  relation?: string;
  name: string;
  photo?: string;
}

interface NormalizedMilestone {
  id?: string;
  label?: string;
  date?: string;
  description?: string;
  photo?: string;
}

interface NormalizedAlbum {
  id?: string;
  album_name: string;
  cover_photo?: string;
}

interface NormalizedPhoto {
  id?: string;
  image: string;
  caption?: string;
  album_id?: string;
  album?: string;
}

interface NormalizedVideo {
  id?: string;
  video_title: string;
  video_category?: string;
  video_source?: string;
  video_url?: string;
  video_file_url?: string;
  thumbnail?: string;
  video_caption?: string;
}

interface NormalizedInfoBlock {
  id?: string;
  type?: string;
  title: string;
  body: string;
}

interface NormalizedContact {
  id?: string;
  label?: string;
  name: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
}

const PRESET_IDS = new Set(['maroon-gold', 'royal-blue-silver', 'emerald-champagne', 'blush-rosegold']);

const ROYAL_REVEAL = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 'some' as const },
  transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const },
};

function fallbackSvgUri(label: string): string {
  const safe = Array.from(String(label || 'Wedding Memory')).slice(0, 26).join('').replace(/[<>&"']/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#6E2336"/><stop offset="100%" stop-color="#C9A66B"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/><rect x="18" y="18" width="364" height="364" rx="16" fill="none" stroke="#EAD39E" stroke-width="2" opacity="0.65"/><text x="200" y="210" text-anchor="middle" fill="#FFFDF9" font-family="Georgia, serif" font-size="22">${safe}</text></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

/**
 * Production React port of the Royal Jaipur Wedding template.
 * Server-driven previewMode (`data.isPreview`) strictly; no URL override or client toggle.
 */
export default function RoyalJaipurTemplate({ data }: { data: TemplateData }) {
  const custom = (data.customFieldsJson || {}) as Record<string, any>;
  const previewMode = Boolean(data.isPreview);
  const lang = getNormalizedLanguage(data.language || custom.settings?.language);
  const brandName = (data.platformBrandName || custom.platform?.brand_name || 'InviteHub').trim() || 'InviteHub';
  const defaultTimezone = (data.timezone || custom.settings?.timezone || 'Asia/Kolkata').trim() || 'Asia/Kolkata';

  const heroCfg = (custom.hero || {}) as Record<string, any>;
  const p1 = (isNonEmpty(heroCfg.partner1_name) ? heroCfg.partner1_name : data.couple?.groom) || '';
  const p2 = (isNonEmpty(heroCfg.partner2_name) ? heroCfg.partner2_name : data.couple?.bride) || '';
  const coupleLine = [p1, p2].filter(isNonEmpty).join(' & ');
  const t = useMemo(() => createTranslator(lang, brandName, coupleLine || 'the Couple'), [lang, brandName, coupleLine]);

  const rawPreset = String(data.themePresetKey || custom.settings?.theme_color || 'maroon-gold');
  const themePreset = PRESET_IDS.has(rawPreset) ? rawPreset : 'maroon-gold';

  const visibleFlags = (custom.visible_sections || {}) as Record<string, boolean>;
  const dbKeyBySection = useMemo(() => {
    const map: Record<string, string | null> = {};
    for (const sec of INVITATION_SECTION_CONFIG) {
      map[sec.key] = sec.dbSectionKey;
    }
    return map;
  }, []);
  const isSectionToggleEnabled = (key: string) => {
    const dbKey = dbKeyBySection[key];
    return visibleFlags[key] !== false && (!dbKey || visibleFlags[dbKey] !== false);
  };

  const [curtainOpen, setCurtainOpen] = useState(() => Boolean(data.previewOpened || data.options?.intro === false));
  const [isOpeningDoor, setIsOpeningDoor] = useState(false);
  const openTimerRef = useRef<number | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (data.previewOpened !== undefined) {
      setIsOpeningDoor(false);
      setCurtainOpen(Boolean(data.previewOpened || data.options?.intro === false));
    }
  }, [data.previewOpened, data.options?.intro]);

  useEffect(() => {
    return () => {
      if (openTimerRef.current !== null) window.clearTimeout(openTimerRef.current);
    };
  }, []);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const chimeTimerRef = useRef<number | null>(null);

  const [activeAlbum, setActiveAlbum] = useState<string>('All');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [activeVideo, setActiveVideo] = useState<NormalizedVideo | null>(null);
  const [openAccIdx, setOpenAccIdx] = useState<number>(0);

  const [rsvpError, setRsvpError] = useState('');
  const [rsvpBusy, setRsvpBusy] = useState(false);
  const [rsvpHousehold, setRsvpHousehold] = useState<any>(() => data.unlockedHousehold || null);
  const [rsvpGuestName, setRsvpGuestName] = useState<string>(() => data.unlockedHousehold?.householdName || '');
  const [rsvpEmail, setRsvpEmail] = useState('');
  const [rsvpPhone, setRsvpPhone] = useState('');
  const [rsvpAttending, setRsvpAttending] = useState<boolean>(true);
  const [rsvpAttendance, setRsvpAttendance] = useState<Record<string, boolean>>({});
  const [rsvpGuests, setRsvpGuests] = useState<number>(1);
  const [rsvpMeal, setRsvpMeal] = useState<string>('');
  const [rsvpAccom, setRsvpAccom] = useState<'yes' | 'no'>('no');
  const [rsvpQuestionAns, setRsvpQuestionAns] = useState('');
  const [rsvpMessage, setRsvpMessage] = useState('');
  const [rsvpSubmitted, setRsvpSubmitted] = useState(false);

  const [wishName, setWishName] = useState('');
  const [wishRel, setWishRel] = useState('');
  const [wishMsg, setWishMsg] = useState('');
  const [wishStatus, setWishStatus] = useState('');
  const [localWishes, setLocalWishes] = useState<any[]>(() =>
    (Array.isArray(data.guestbookWishes) ? data.guestbookWishes : Array.isArray(custom.guestbook?.wishes) ? custom.guestbook.wishes : []).filter(
      (w: any) => w && w.approved !== false && isNonEmpty(w.message) && isNonEmpty(w.name)
    )
  );

  // Sync household / wishes cleanly if parent refreshes after gate unlock
  useEffect(() => {
    if (data.unlockedHousehold) {
      setRsvpHousehold(data.unlockedHousehold);
      if (data.unlockedHousehold.householdName && !rsvpGuestName) {
        setRsvpGuestName(data.unlockedHousehold.householdName);
      }
    }
  }, [data.unlockedHousehold]);

  useEffect(() => {
    const incoming = Array.isArray(data.guestbookWishes)
      ? data.guestbookWishes
      : Array.isArray(custom.guestbook?.wishes)
      ? custom.guestbook.wishes
      : [];
    setLocalWishes(incoming.filter((w: any) => w && w.approved !== false && isNonEmpty(w.message) && isNonEmpty(w.name)));
  }, [data.guestbookWishes, custom.guestbook?.wishes]);

  const musicUrl = (custom.settings?.music_url || data.music?.url || '').trim();
  const safeAudioUrl = musicUrl && safeHref(musicUrl) !== '#' ? safeHref(musicUrl) : '';
  const musicAutoplay = Boolean(custom.settings?.music_autoplay || data.music?.autoplay);
  const musicTitle = custom.settings?.music_title || data.music?.title || 'Wedding Music';

  const stopAudio = useCallback(() => {
    setMusicPlaying(false);
    if (audioRef.current && !audioRef.current.paused) audioRef.current.pause();
    if (chimeTimerRef.current !== null) {
      window.clearInterval(chimeTimerRef.current);
      chimeTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => stopAudio(), [stopAudio]);

  const toggleMusic = useCallback(
    (forceOn?: boolean) => {
      const next = typeof forceOn === 'boolean' ? forceOn : !musicPlaying;
      if (!safeAudioUrl && !previewMode) {
        stopAudio();
        return;
      }
      if (!next) {
        stopAudio();
        return;
      }
      setMusicPlaying(true);
      if (safeAudioUrl) {
        if (!audioRef.current) {
          audioRef.current = new Audio(safeAudioUrl);
          audioRef.current.loop = true;
        } else if (audioRef.current.src !== safeAudioUrl) {
          audioRef.current.src = safeAudioUrl;
        }
        audioRef.current.play().catch(() => setMusicPlaying(false));
      } else if (previewMode) {
        try {
          const AC = window.AudioContext || (window as any).webkitAudioContext;
          if (AC) {
            if (!audioCtxRef.current) audioCtxRef.current = new AC();
            if (audioCtxRef.current.state === 'suspended') void audioCtxRef.current.resume();
            const scale = [261.63, 293.66, 329.63, 392.0, 493.88, 523.25];
            let step = 0;
            const playNote = () => {
              const ctx = audioCtxRef.current;
              if (!ctx) return;
              const now = ctx.currentTime;
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.type = 'sine';
              osc.frequency.setValueAtTime(scale[step % scale.length], now);
              gain.gain.setValueAtTime(0.001, now);
              gain.gain.exponentialRampToValueAtTime(0.025, now + 0.08);
              gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.8);
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.start(now);
              osc.stop(now + 1.85);
              step++;
            };
            playNote();
            if (chimeTimerRef.current !== null) window.clearInterval(chimeTimerRef.current);
            chimeTimerRef.current = window.setInterval(playNote, 1550);
          }
        } catch {
          setMusicPlaying(false);
        }
      }
    },
    [musicPlaying, previewMode, safeAudioUrl, stopAudio]
  );

  // Events & Sections
  const visibleEvents = useMemo(
    () =>
      (Array.isArray(data.events) ? data.events : [])
        .map((e, _origIndex) => (e ? { ...e, _origIndex } : e))
        .filter((e) => e && e.showEvent !== false && isNonEmpty(e.name || e.title)),
    [data.events]
  );
  const hasEvents = isSectionToggleEnabled('events') && visibleEvents.length > 0;

  const weddingDate = heroCfg.wedding_date || visibleEvents[0]?.eventDate || '';
  const weddingCity = heroCfg.wedding_city || visibleEvents[0]?.venueCity || '';

  // Countdown (timezone aware via P4)
  const countdownCfg = (custom.countdown || {}) as Record<string, any>;
  const rawCountdownTarget = isNonEmpty(countdownCfg.countdown_target)
    ? countdownCfg.countdown_target
    : isNonEmpty(weddingDate)
    ? `${String(weddingDate).split('T')[0]}T17:00:00`
    : '';
  const countdownTargetMs = useMemo(() => resolveZonedTimestamp(rawCountdownTarget, defaultTimezone), [rawCountdownTarget, defaultTimezone]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const hasCountdown = isSectionToggleEnabled('countdown') && (!Number.isNaN(countdownTargetMs) || isNonEmpty(countdownCfg.after_event_message));

  useEffect(() => {
    if (!hasCountdown || Number.isNaN(countdownTargetMs) || countdownTargetMs <= Date.now()) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasCountdown, countdownTargetMs]);

  const welcomeCfg = (custom.welcome || {}) as Record<string, any>;
  const welcomeMsgFallback = !custom.welcome && isNonEmpty(data.message) ? data.message : welcomeCfg.welcome_message;
  const hasWelcome = isSectionToggleEnabled('welcome') && (isNonEmpty(welcomeCfg.welcome_title) || isNonEmpty(welcomeMsgFallback) || isNonEmpty(welcomeCfg.closing_note));

  const familyCfg = (custom.family || {}) as Record<string, any>;
  const familyMembers: (NormalizedMember & { _origIndex?: number })[] = (
    Array.isArray(familyCfg.family_members) ? familyCfg.family_members : []
  )
    .map((m: any, _origIndex: number) => (m ? { ...m, _origIndex } : m))
    .filter((m: any) => m && isNonEmpty(m.name));
  const compliments: string[] = (Array.isArray(familyCfg.with_best_compliments_from) ? familyCfg.with_best_compliments_from : []).filter(isNonEmpty);
  const p1Parents = [familyCfg.partner1_mother_name, familyCfg.partner1_father_name].filter(isNonEmpty).join(' & ');
  const p2Parents = [familyCfg.partner2_mother_name, familyCfg.partner2_father_name].filter(isNonEmpty).join(' & ');
  const hasP1 = isNonEmpty(familyCfg.partner1_family_name) || isNonEmpty(p1Parents);
  const hasP2 = isNonEmpty(familyCfg.partner2_family_name) || isNonEmpty(p2Parents);
  const hasFamily = isSectionToggleEnabled('family') && (hasP1 || hasP2 || isNonEmpty(familyCfg.request_line) || familyMembers.length > 0 || compliments.length > 0 || isNonEmpty(data.familyInfo));

  const storyCfg = (custom.story || {}) as Record<string, any>;
  const storyParas = splitStoryParagraphs(storyCfg.story_text !== undefined ? storyCfg.story_text : data.couple?.story);
  const milestones: (NormalizedMilestone & { _origIndex?: number })[] = (
    Array.isArray(storyCfg.milestones) ? storyCfg.milestones : []
  )
    .map((m: any, _origIndex: number) => (m ? { ...m, _origIndex } : m))
    .filter((m: any) => m && (isNonEmpty(m.label) || isNonEmpty(m.description)));
  const hasStory = isSectionToggleEnabled('story') && (storyParas.length > 0 || milestones.length > 0);

  const galleryCfg = (custom.gallery || {}) as Record<string, any>;
  const rawAlbums: NormalizedAlbum[] = (Array.isArray(galleryCfg.albums) ? galleryCfg.albums : [])
    .map((a: any, _origIndex: number) => (a ? { ...a, _origIndex } : a))
    .filter((a: any) => a && isNonEmpty(a.album_name));
  const albumNestedPhotos: (NormalizedPhoto & { _albumIdx?: number; _photoIdx?: number; _origIndex?: number })[] = (
    Array.isArray(galleryCfg.albums) ? galleryCfg.albums : []
  ).flatMap((album: any, _albumIdx: number) =>
    album && isNonEmpty(album.album_name) && Array.isArray(album.photos)
      ? album.photos
          .map((p: any, _photoIdx: number) => ({ p, _photoIdx }))
          .filter(({ p }: any) => p && isNonEmpty(p.image || p.url))
          .map(({ p, _photoIdx }: any) => ({
            id: p.id,
            _albumIdx,
            _photoIdx,
            image: p.image || p.url,
            caption: isNonEmpty(p.caption) ? p.caption : album.caption || '',
            album_id: album.id,
            album: album.album_name,
          }))
      : []
  );
  const legacyFlatPhotos: (NormalizedPhoto & { _origIndex?: number })[] = (
    Array.isArray(galleryCfg.photos) && galleryCfg.photos.length
      ? galleryCfg.photos
      : Array.isArray(data.gallery)
      ? data.gallery.map((g: any) => ({ id: g.id, image: g.url, caption: g.alt, album: g.album }))
      : []
  )
    .map((p: any, _origIndex: number) => (p ? { ...p, _origIndex } : p))
    .filter((p: any) => p && isNonEmpty(p.image));
  const rawGalleryPhotos: (NormalizedPhoto & { _albumIdx?: number; _photoIdx?: number; _origIndex?: number })[] = (
    albumNestedPhotos.length > 0 ? albumNestedPhotos : legacyFlatPhotos
  ).map((p, idx) => ({ ...p, _origIndex: typeof p._origIndex === 'number' ? p._origIndex : idx }));
  const imagePositions = (custom.image_positions && typeof custom.image_positions === 'object' ? custom.image_positions : {}) as Record<string, string>;
  const getRjImagePos = (key?: string | null, url?: string | null, fallback = '50% 25%') =>
    (key && imagePositions[key]) || (url && imagePositions[url]) || fallback;
  const resolveRjFirstPos = (keys: Array<string | null | undefined>, fallback = '50% 25%') => {
    for (const k of keys) {
      if (k && typeof imagePositions[k] === 'string' && imagePositions[k].trim()) {
        return imagePositions[k].trim();
      }
    }
    return fallback;
  };
  const hasGallery = isSectionToggleEnabled('gallery') && rawGalleryPhotos.length > 0;
  const filteredPhotos = useMemo(() => {
    if (activeAlbum === 'All') return rawGalleryPhotos;
    const matchAlbum = rawAlbums.find((a) => a.album_name === activeAlbum || a.id === activeAlbum);
    return rawGalleryPhotos.filter((p) => (p.album_id && matchAlbum?.id && p.album_id === matchAlbum.id) || p.album === activeAlbum);
  }, [activeAlbum, rawGalleryPhotos, rawAlbums]);

  useEffect(() => {
    if (activeAlbum !== 'All' && !rawAlbums.some((a) => a.album_name === activeAlbum || a.id === activeAlbum)) {
      setActiveAlbum('All');
    }
  }, [activeAlbum, rawAlbums]);

  const videoCfg = (custom.video || {}) as Record<string, any>;
  const rawVideos: NormalizedVideo[] = (Array.isArray(videoCfg.videos) ? videoCfg.videos : []).filter((v: any) => {
    if (!v || !isNonEmpty(v.video_title)) return false;
    const mode = resolveVideoPlayback(v, previewMode).mode;
    return previewMode || mode !== 'none';
  });
  const hasVideo = isSectionToggleEnabled('video') && rawVideos.length > 0;

  const rsvpCfg = (custom.rsvp || {}) as Record<string, any>;
  const hasRsvp = isSectionToggleEnabled('rsvp');
  const rsvpEvents = useMemo(() => visibleEvents.filter((ev) => ev.rsvpRequiredForEvent !== false), [visibleEvents]);

  const giCfg = (custom.guest_info || {}) as Record<string, any>;
  const infoBlocks: NormalizedInfoBlock[] = (Array.isArray(giCfg.info_blocks) ? giCfg.info_blocks : []).filter((b: any) => b && isNonEmpty(b.title) && isNonEmpty(b.body));
  const hasGuestInfo = isSectionToggleEnabled('guest_info') && infoBlocks.length > 0;

  const contactCfg = (custom.contact || {}) as Record<string, any>;
  const contacts: NormalizedContact[] = (Array.isArray(contactCfg.contacts) ? contactCfg.contacts : []).filter((c: any) => c && isNonEmpty(c.name));
  const hasContact = isSectionToggleEnabled('contact') && contacts.length > 0;

  const gbCfg = (custom.guestbook || {}) as Record<string, any>;
  const allowWishes = gbCfg.allow_guest_wishes !== false;
  const hasGuestbook = isSectionToggleEnabled('guestbook') && (allowWishes || localWishes.length > 0);

  const footerCfg = (custom.footer || {}) as Record<string, any>;
  const footerNames = isNonEmpty(footerCfg.footer_names) ? footerCfg.footer_names : coupleLine;
  const showBranding = footerCfg.show_platform_branding !== false;
  const footerSocialLinks = useMemo(() => extractFooterSocialLinks(footerCfg, safeHref), [footerCfg]);

  const navItems = [
    hasWelcome ? { id: 'section-welcome', label: t('nav.welcome') } : null,
    hasFamily ? { id: 'section-family', label: t('nav.family') } : null,
    hasStory ? { id: 'section-story', label: t('nav.story') } : null,
    hasEvents ? { id: 'section-events', label: t('nav.events') } : null,
    hasGallery ? { id: 'section-gallery', label: t('nav.gallery') } : null,
    hasVideo ? { id: 'section-video', label: t('nav.video') } : null,
    hasRsvp ? { id: 'section-rsvp', label: t('nav.rsvp') } : null,
    hasGuestInfo ? { id: 'section-guest_info', label: t('nav.guest_info') } : null,
    hasContact ? { id: 'section-contact', label: t('nav.contact') } : null,
    hasGuestbook ? { id: 'section-guestbook', label: t('nav.guestbook') } : null,
  ].filter(Boolean) as Array<{ id: string; label: string }>;

  // Keyboard navigation for modals
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (lightboxIdx !== null && filteredPhotos.length) {
        if (e.key === 'Escape') setLightboxIdx(null);
        if (e.key === 'ArrowLeft') setLightboxIdx((lightboxIdx - 1 + filteredPhotos.length) % filteredPhotos.length);
        if (e.key === 'ArrowRight') setLightboxIdx((lightboxIdx + 1) % filteredPhotos.length);
      } else if (activeVideo && e.key === 'Escape') {
        setActiveVideo(null);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [lightboxIdx, filteredPhotos.length, activeVideo]);

  const handleRsvpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
      await api.post(`/api/public/invitations/${encodeURIComponent(data.slug)}/rsvp`, {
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
        eventAttendance: rsvpEvents.map((ev) => ({
          eventId: ev.id,
          isAttending: Boolean(rsvpAttending && (ev.id ? rsvpAttendance[ev.id] !== false : true)),
          attendingCount: rsvpGuests,
        })),
        _formToken: data.formChallengeToken || undefined,
        _hp: '',
      });
      setRsvpSubmitted(true);
      await data.onRefreshPublicData?.();
    } catch (err: any) {
      setRsvpError(err?.response?.data?.message || 'Unable to submit RSVP right now.');
    } finally {
      setRsvpBusy(false);
    }
  };

  const handleWishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
      if (res.data?.wish) {
        setLocalWishes((prev) => [
          {
            id: res.data.wish.id,
            name: wishName.trim(),
            relation: wishRel.trim(),
            message: wishMsg.trim(),
            approved: !pending,
            pendingApproval: pending,
          },
          ...prev,
        ]);
      }
      setWishName('');
      setWishRel('');
      setWishMsg('');
    } catch (err: any) {
      const detail = err?.response?.data?.details?.[0]?.message;
      const rawMsg = err?.response?.data?.message;
      const readableMsg = typeof rawMsg === 'string' && !rawMsg.trim().startsWith('[') ? rawMsg : detail;
      setWishStatus(readableMsg || 'Could not post blessing.');
    }
  };

  const countdownDiff = !Number.isNaN(countdownTargetMs) ? Math.max(0, countdownTargetMs - nowMs) : 0;
  const stripCols = visibleEvents.length <= 5 ? visibleEvents.length : visibleEvents.length === 6 ? 3 : 4;
  const stripColsSm = Math.min(3, Math.max(1, visibleEvents.length));

  const handleOpenInvitation = () => {
    if (isOpeningDoor || curtainOpen) return;
    setIsOpeningDoor(true);
    if (musicAutoplay && (safeAudioUrl || previewMode)) toggleMusic(true);
    openTimerRef.current = window.setTimeout(() => {
      setCurtainOpen(true);
      setIsOpeningDoor(false);
    }, 680);
  };

  return (
    <div
      className="ih-royal-jaipur"
      data-theme={themePreset}
      lang={lang}
      data-entered={curtainOpen ? 'true' : undefined}
    >
      {previewMode && data.previewWatermark !== '' && (
        <div className="rj-watermark" aria-live="polite">
          {data.previewWatermark || t('preview.watermark')}
        </div>
      )}

      {!curtainOpen && (
        <section
          className={`rj-curtain ${isOpeningDoor ? 'is-opening' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label="Wedding Invitation Cover"
        >
          <div className="rj-gate-door is-left" aria-hidden="true" />
          <div className="rj-gate-door is-right" aria-hidden="true" />
          <FloatingRoyalPetals />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="rj-curtain-frame"
          >
            <JharokhaCorners light />
            <div className="rj-seal-ring">
              <RotatingMandala />
              <div className="rj-seal-core rj-cinzel text-2xl text-[#EAD39E] font-semibold">
                {unicodeInitial(p1, 'A')} <span className="mx-1 italic text-base opacity-80">&amp;</span> {unicodeInitial(p2, 'M')}
              </div>
            </div>
            {isNonEmpty(heroCfg.blessing_line) && <p className="text-lg text-[#EAD39E] mb-1.5 tracking-wide">{heroCfg.blessing_line}</p>}
            <p className="rj-cinzel text-[11px] sm:text-xs tracking-[0.28em] uppercase text-[#F5E7C6]/85 mb-2">{t('curtain.invitedLine')}</p>
            <h1 className="rj-serif text-4xl sm:text-6xl text-white mb-2 leading-tight [text-shadow:0_4px_20px_rgba(0,0,0,0.45)]">
              {p1} <span className="italic text-[#EAD39E]">&amp;</span> {p2}
            </h1>
            {(isNonEmpty(weddingCity) || isNonEmpty(weddingDate)) && (
              <p className="inline-block px-4 py-1 rounded-full border border-[#EAD39E]/35 bg-black/25 text-[11px] sm:text-xs tracking-[0.2em] uppercase text-[#EAD39E] mb-6">
                {[weddingCity, [formatShortBadgeDate(weddingDate), deriveYearFromDate(weddingDate)].filter(Boolean).join(' ')].filter(Boolean).join(' • ')}
              </p>
            )}
            <div>
              <button
                type="button"
                className="rj-btn rj-btn-gold px-7 py-3 text-xs sm:text-sm"
                onClick={handleOpenInvitation}
              >
                {t('curtain.openCta')} ✨
              </button>
            </div>
          </motion.div>
        </section>
      )}

      {curtainOpen && (
        <>
      <header className="rj-nav">
        <div className="rj-container rj-nav-inner">
          <a href="#section-hero" className="rj-serif font-semibold text-lg text-[var(--rj-primary)]">
            {coupleLine || data.title}
          </a>
          <ul className="rj-nav-links">
            {navItems.map((item) => (
              <li key={item.id}>
                <a href={`#${item.id}`}>{item.label}</a>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-2">
            {(hasEvents || hasRsvp) && (
              <a href={hasEvents ? '#section-events' : '#section-rsvp'} className="rj-btn rj-btn-gold text-xs py-2 px-4">
                {hasEvents ? t('nav.eventsBtn') : t('nav.rsvpBtn')}
              </a>
            )}
            {navItems.length > 0 && (
              <button type="button" className="rj-mobile-toggle p-2 border rounded-lg" onClick={() => setMobileNavOpen((o) => !o)} aria-label="Toggle Menu">
                ☰
              </button>
            )}
          </div>
        </div>
        {mobileNavOpen && (
          <div className="rj-container pb-3 flex flex-wrap gap-3 text-xs uppercase font-semibold">
            {navItems.map((item) => (
              <a key={item.id} href={`#${item.id}`} onClick={() => setMobileNavOpen(false)}>
                {item.label}
              </a>
            ))}
          </div>
        )}
      </header>

      <main>
        {/* Hero (Always On) */}
        <section id="section-hero" className="rj-hero-wrap">
          <FloatingRoyalPetals />
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10"
          >
            <RoyalTiltCard className="rj-hero-card" intensity={4}>
              <JharokhaCorners />
              <RoyalKalashCrest />
              {isNonEmpty(heroCfg.blessing_line) && <p className="text-base text-[var(--rj-accent-dark)] mb-1">{heroCfg.blessing_line}</p>}
              {isNonEmpty(heroCfg.intro_line) && <p className="rj-cinzel text-xs tracking-[0.22em] uppercase text-[var(--rj-muted)] mb-2">{heroCfg.intro_line}</p>}
              <h1 className="rj-serif text-4xl sm:text-6xl text-[var(--rj-primary)] font-medium mb-2">
                {p1} {p2 ? <><span className="italic text-[var(--rj-accent-dark)]">&amp;</span> {p2}</> : null}
              </h1>
              {(isNonEmpty(heroCfg.partner1_full_name) || isNonEmpty(heroCfg.partner2_full_name)) && (
                <p className="text-sm text-[var(--rj-muted)] mb-3">
                  {[heroCfg.partner1_full_name, heroCfg.partner2_full_name].filter(isNonEmpty).join(' • ')}
                </p>
              )}
              <div className="rj-hero-arch-frame">
                <RotatingMandala className="rj-hero-mandala-bg" />
                <RoyalTiltCard className="rj-hero-arch" intensity={8}>
                  <img
                    src={heroCfg.hero_photo || data.heroImageUrl || '/images/royal-jaipur/hero-couple.jpg'}
                    alt={coupleLine}
                    style={{ objectPosition: getRjImagePos('hero.hero_photo', heroCfg.hero_photo || data.heroImageUrl, '50% 20%') }}
                    onError={(e) => { (e.currentTarget as HTMLImageElement).src = fallbackSvgUri(coupleLine); }}
                  />
                </RoyalTiltCard>
              </div>
              {isNonEmpty(heroCfg.tagline || data.couple?.tagline) && (
                <p className="rj-serif italic text-xl sm:text-2xl text-[var(--rj-primary)] my-3">&ldquo;{heroCfg.tagline || data.couple?.tagline}&rdquo;</p>
              )}
              {isNonEmpty(heroCfg.invite_line) && <p className="text-sm text-[var(--rj-muted)] max-w-xl mx-auto mb-4">{heroCfg.invite_line}</p>}
              {(isNonEmpty(weddingDate) || isNonEmpty(weddingCity)) && (
                <div className="flex flex-wrap justify-center gap-2 text-xs font-semibold mb-4">
                  {isNonEmpty(weddingDate) && <span className="px-3.5 py-1.5 rounded-full bg-[var(--rj-bg-alt)] border border-[var(--rj-border)] shadow-sm">📅 {formatFriendlyDate(weddingDate, lang)}</span>}
                  {isNonEmpty(weddingCity) && <span className="px-3.5 py-1.5 rounded-full bg-[var(--rj-bg-alt)] border border-[var(--rj-border)] shadow-sm">📍 {weddingCity}</span>}
                </div>
              )}
              {isNonEmpty(heroCfg.hashtag) && <p className="rj-cinzel text-xs tracking-widest text-[var(--rj-accent-dark)] mb-4">{heroCfg.hashtag}</p>}
              {(hasEvents || hasRsvp) && (
                <div className="flex flex-wrap justify-center gap-3 mt-4">
                  {hasEvents && <a href="#section-events" className="rj-btn rj-btn-gold">{t('hero.exploreCta')} ✨</a>}
                  {hasRsvp && <a href="#section-rsvp" className="rj-btn rj-btn-outline">{t('hero.rsvpCta')}</a>}
                </div>
              )}
            </RoyalTiltCard>
          </motion.div>
          {hasEvents && (
            <a href="#section-events" className="relative z-10 inline-flex flex-col items-center gap-1 mt-6 text-xs uppercase tracking-widest text-[var(--rj-accent-dark)] hover:translate-y-0.5 transition-transform">
              <span>{t('hero.scrollCue')}</span>
              <span>↓</span>
            </a>
          )}
        </section>

        {/* Countdown */}
        {hasCountdown && (
          <motion.section id="section-countdown" className="rj-section rj-reveal" {...ROYAL_REVEAL}>
            <div className="rj-container text-center">
              {isNonEmpty(countdownCfg.countdown_label) && <p className="rj-eyebrow mb-4">{countdownCfg.countdown_label}</p>}
              {Number.isNaN(countdownTargetMs) || countdownTargetMs <= nowMs ? (
                <div className="rj-welcome-card py-6 text-base font-medium">{countdownCfg.after_event_message || t('countdown.afterFallback')}</div>
              ) : (
                <div className="rj-countdown-grid" aria-live="polite">
                  {[
                    [Math.floor(countdownDiff / 86400000), t('countdown.days')],
                    [Math.floor((countdownDiff / 3600000) % 24), t('countdown.hours')],
                    [Math.floor((countdownDiff / 60000) % 60), t('countdown.mins')],
                    [Math.floor((countdownDiff / 1000) % 60), t('countdown.secs')],
                  ].map(([num, unit]) => (
                    <div key={String(unit)} className="rj-countdown-box">
                      <div className="rj-serif text-3xl sm:text-4xl font-semibold text-[var(--rj-primary)]">{String(num).padStart(2, '0')}</div>
                      <div className="text-[11px] uppercase tracking-wider text-[var(--rj-muted)]">{unit}</div>
                    </div>
                  ))}
                </div>
              )}
              <PalaceToranDivider className="mt-8" />
            </div>
          </motion.section>
        )}

        {/* Welcome */}
        {hasWelcome && (
          <motion.section id="section-welcome" className="rj-section rj-section-alt rj-reveal" {...ROYAL_REVEAL}>
            <div className="rj-container">
              <RoyalTiltCard className="rj-welcome-card" intensity={4}>
                <JharokhaCorners />
                <RoyalKalashCrest />
                <p className="rj-eyebrow">{t('welcome.eyebrow')}</p>
                {isNonEmpty(welcomeCfg.welcome_title) && <h2 className="rj-title">{welcomeCfg.welcome_title}</h2>}
                <PalaceToranDivider className="mb-5" />
                {isNonEmpty(welcomeMsgFallback) && <p className="text-sm sm:text-base text-[var(--rj-muted)] whitespace-pre-line">{welcomeMsgFallback}</p>}
                {isNonEmpty(welcomeCfg.closing_note) && <p className="rj-serif italic text-xl sm:text-2xl text-[var(--rj-primary)] mt-5">{welcomeCfg.closing_note}</p>}
              </RoyalTiltCard>
            </div>
          </motion.section>
        )}

        {/* Family */}
        {hasFamily && (
          <motion.section id="section-family" className="rj-section rj-reveal" {...ROYAL_REVEAL}>
            <div className="rj-container">
              <div className="rj-section-header">
                <p className="rj-eyebrow">{t('family.eyebrow')}</p>
                <h2 className="rj-title">{isNonEmpty(familyCfg.family_section_title) ? familyCfg.family_section_title : t('family.title')}</h2>
                {isNonEmpty(familyCfg.family_section_subtitle || familyCfg.hosted_by) && (
                  <p className="rj-subtitle">{familyCfg.family_section_subtitle || familyCfg.hosted_by}</p>
                )}
                <PalaceToranDivider />
              </div>
              {(hasP1 || hasP2) && (
                <div className={`grid gap-6 mb-8 ${hasP1 && hasP2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 max-w-xl mx-auto'}`}>
                  {hasP1 && (
                    <RoyalTiltCard className="bg-[var(--rj-surface)] border border-[var(--rj-border)] rounded-2xl p-7 text-center shadow-[var(--rj-shadow-sm)]" intensity={5}>
                      <JharokhaCorners />
                      <p className="rj-eyebrow">{isNonEmpty(familyCfg.side1_heading) ? familyCfg.side1_heading : t('family.side1')}</p>
                      {isNonEmpty(familyCfg.partner1_family_name) && <h3 className="rj-serif text-2xl sm:text-3xl text-[var(--rj-primary)]">{familyCfg.partner1_family_name}</h3>}
                      {isNonEmpty(familyCfg.partner1_family_city) && <p className="text-xs uppercase tracking-widest text-[var(--rj-accent-dark)] mb-2">{familyCfg.partner1_family_city}</p>}
                      {isNonEmpty(familyCfg.partner1_relation_label) && <p className="text-xs italic text-[var(--rj-muted)]">{p1} — {familyCfg.partner1_relation_label}</p>}
                      {isNonEmpty(p1Parents) && <p className="rj-serif text-xl font-semibold mt-1">{p1Parents}</p>}
                    </RoyalTiltCard>
                  )}
                  {hasP2 && (
                    <RoyalTiltCard className="bg-[var(--rj-surface)] border border-[var(--rj-border)] rounded-2xl p-7 text-center shadow-[var(--rj-shadow-sm)]" intensity={5}>
                      <JharokhaCorners />
                      <p className="rj-eyebrow">{isNonEmpty(familyCfg.side2_heading) ? familyCfg.side2_heading : t('family.side2')}</p>
                      {isNonEmpty(familyCfg.partner2_family_name) && <h3 className="rj-serif text-2xl sm:text-3xl text-[var(--rj-primary)]">{familyCfg.partner2_family_name}</h3>}
                      {isNonEmpty(familyCfg.partner2_family_city) && <p className="text-xs uppercase tracking-widest text-[var(--rj-accent-dark)] mb-2">{familyCfg.partner2_family_city}</p>}
                      {isNonEmpty(familyCfg.partner2_relation_label) && <p className="text-xs italic text-[var(--rj-muted)]">{p2} — {familyCfg.partner2_relation_label}</p>}
                      {isNonEmpty(p2Parents) && <p className="rj-serif text-xl font-semibold mt-1">{p2Parents}</p>}
                    </RoyalTiltCard>
                  )}
                </div>
              )}
              {isNonEmpty(familyCfg.request_line || data.familyInfo) && (
                <p className="rj-serif italic text-xl text-center text-[var(--rj-primary)] max-w-2xl mx-auto mb-8">
                  &ldquo;{familyCfg.request_line || data.familyInfo}&rdquo;
                </p>
              )}
              {familyMembers.length > 0 && (
                <div
                  className={`grid gap-5 mb-8 ${
                    familyMembers.length === 1
                      ? 'grid-cols-1 max-w-sm mx-auto'
                      : familyMembers.length === 2
                      ? 'grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto'
                      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                  }`}
                >
                  {familyMembers.map((m, idx) => (
                    <RoyalTiltCard key={m.id || idx} className="bg-[var(--rj-surface)] border border-[var(--rj-border)] rounded-2xl p-6 text-center shadow-[var(--rj-shadow-sm)]" intensity={6}>
                      <div className="w-24 h-24 rounded-full p-1 bg-gradient-to-br from-[#EAD39E] via-[#C9A66B] to-[#9B783C] mx-auto mb-3 shadow-md">
                        <img
                          src={isNonEmpty(m.photo) ? m.photo : fallbackSvgUri(m.name)}
                          alt={m.name}
                          className="w-full h-full rounded-full object-cover border-2 border-[var(--rj-surface)]"
                          style={{
                            objectPosition: resolveRjFirstPos(
                              [
                                m.id ? `family.family_members.id.${m.id}.photo` : null,
                                `family.family_members.${m._origIndex ?? idx}.photo`,
                                `family.family_members.${idx}.photo`,
                                m.photo,
                              ],
                              '50% 20%'
                            ),
                          }}
                          onError={(e) => { (e.currentTarget as HTMLImageElement).src = fallbackSvgUri(m.name); }}
                        />
                      </div>
                      <div className="rj-serif text-xl font-semibold text-[var(--rj-primary)]">{m.name}</div>
                      {isNonEmpty(m.relation) && <div className="text-xs text-[var(--rj-muted)]">{m.relation}</div>}
                      {isNonEmpty(m.side) && <span className="inline-block mt-2 text-[11px] uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[var(--rj-bg-alt)] border border-[var(--rj-border)]">{m.side}</span>}
                    </RoyalTiltCard>
                  ))}
                </div>
              )}
              {compliments.length > 0 && (
                <div className="text-center bg-[var(--rj-bg-alt)] border border-[var(--rj-border)] rounded-2xl p-5 shadow-sm">
                  <p className="rj-eyebrow mb-1">{isNonEmpty(familyCfg.compliments_heading) ? familyCfg.compliments_heading : t('family.compliments')}</p>
                  <p className="text-sm text-[var(--rj-muted)]">{compliments.join(' • ')}</p>
                </div>
              )}
            </div>
          </motion.section>
        )}

        {/* Story */}
        {hasStory && (
          <motion.section id="section-story" className="rj-section rj-section-alt rj-reveal" {...ROYAL_REVEAL}>
            <div className="rj-container">
              <div className="rj-section-header">
                <p className="rj-eyebrow">{t('story.eyebrow')}</p>
                <h2 className="rj-title">{isNonEmpty(storyCfg.story_title) ? storyCfg.story_title : t('story.title')}</h2>
                {isNonEmpty(storyCfg.story_subtitle) && <p className="rj-subtitle">{storyCfg.story_subtitle}</p>}
                <PalaceToranDivider />
              </div>
              {storyParas.length > 0 && (
                <div className="max-w-2xl mx-auto space-y-4 text-center text-sm sm:text-base text-[var(--rj-muted)] mb-8">
                  {storyParas.map((para, i) => <p key={i}>{para}</p>)}
                </div>
              )}
              {milestones.length > 0 && (
                <>
                  <p className="rj-eyebrow text-center mb-5">{isNonEmpty(storyCfg.milestones_heading) ? storyCfg.milestones_heading : t('story.milestones')}</p>
                  <div className={`grid gap-6 ${milestones.length === 1 ? 'grid-cols-1 max-w-xl mx-auto' : 'grid-cols-1 md:grid-cols-2'}`}>
                    {milestones.map((m, i) => (
                      <RoyalTiltCard key={m.id || i} className="group bg-[var(--rj-surface)] border border-[var(--rj-border)] rounded-2xl overflow-hidden flex flex-col sm:flex-row shadow-[var(--rj-shadow-sm)]" intensity={5}>
                        {isNonEmpty(m.photo) && (
                          <div className="w-full sm:w-44 h-48 sm:h-auto overflow-hidden shrink-0">
                            <img
                              src={m.photo}
                              alt={m.label || 'Milestone'}
                              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                              style={{
                                objectPosition: resolveRjFirstPos(
                                  [
                                    m.id ? `story.milestones.id.${m.id}.photo` : null,
                                    `story.milestones.${m._origIndex ?? i}.photo`,
                                    `story.milestones.${i}.photo`,
                                    m.photo,
                                  ],
                                  '50% 25%'
                                ),
                              }}
                              onError={(e) => { (e.currentTarget as HTMLImageElement).src = fallbackSvgUri(m.label || 'Milestone'); }}
                            />
                          </div>
                        )}
                        <div className="p-5 flex flex-col justify-center">
                          {isNonEmpty(m.date) && <p className="rj-eyebrow">{m.date}</p>}
                          {isNonEmpty(m.label) && <h3 className="rj-serif text-xl font-semibold text-[var(--rj-primary)] mb-1">{m.label}</h3>}
                          {isNonEmpty(m.description) && <p className="text-xs sm:text-sm text-[var(--rj-muted)]">{m.description}</p>}
                        </div>
                      </RoyalTiltCard>
                    ))}
                  </div>
                </>
              )}
            </div>
          </motion.section>
        )}

        {/* Events */}
        {hasEvents && (
          <section id="section-events">
            <motion.div className="rj-section rj-reveal" {...ROYAL_REVEAL}>
              <div className="rj-container">
                <div className="rj-section-header">
                  <p className="rj-eyebrow">{t('events.eyebrow')}</p>
                  <h2 className="rj-title">{isNonEmpty(custom.events_section?.events_title) ? custom.events_section.events_title : t('events.title')}</h2>
                  {isNonEmpty(custom.events_section?.events_subtitle) && <p className="rj-subtitle">{custom.events_section.events_subtitle}</p>}
                  <PalaceToranDivider />
                </div>
                <div
                  className="rj-strip-grid"
                  data-count={visibleEvents.length}
                  style={{ ['--rj-strip-cols' as any]: stripCols, ['--rj-strip-cols-sm' as any]: stripColsSm }}
                >
                  {visibleEvents.map((ev, i) => {
                    const num = String(i + 1).padStart(2, '0');
                    return (
                      <a key={ev.id || i} href={`#rj-ev-${i}`} className="rj-strip-card">
                        <span className="text-[11px] uppercase tracking-wider text-[var(--rj-muted)]">{t('events.functionPrefix')} {num}</span>
                        <span className="rj-serif text-xl font-bold text-[var(--rj-primary)]">{formatShortBadgeDate(ev.eventDate || ev.date)}</span>
                        <span className="rj-serif font-semibold">{ev.name || ev.title}</span>
                        <span className="text-xs text-[var(--rj-muted)]">{formatFriendlyTime(ev.startTime || ev.time)}</span>
                      </a>
                    );
                  })}
                </div>
              </div>
            </motion.div>

            {visibleEvents.map((ev, i) => {
              const num = String(i + 1).padStart(2, '0');
              const art = (ev.eventArtwork || 'custom').toLowerCase();
              const cls = ['haldi', 'mehendi', 'sangeet', 'wedding', 'reception'].includes(art) ? art : 'custom';
              const isLightChapter = cls === 'haldi' || cls === 'mehendi';
              const displayAddr = ev.addressLocked ? ev.venueAreaPublic || ev.venueCity || weddingCity : ev.venueAddress || ev.venueAreaPublic || ev.venueCity || '';
              const mapsHref = safeHref(ev.mapLink || ev.mapUrl);
              const canShowMap = !ev.addressLocked && mapsHref !== '#';
              const customPoster = isNonEmpty(ev.posterImageUrl) && safeHref(ev.posterImageUrl) !== '#' ? safeHref(ev.posterImageUrl) : undefined;

              return (
                <motion.article
                  key={ev.id || i}
                  id={`rj-ev-${i}`}
                  className={`rj-chapter rj-chapter-${cls} rj-reveal`}
                  {...ROYAL_REVEAL}
                >
                  {!isLightChapter && <FloatingRoyalPetals />}
                  <div className="rj-container relative z-10">
                    <div className="text-center mb-9">
                      <span className="inline-block px-3.5 py-1 rounded-full border border-current/30 text-xs uppercase tracking-widest mb-2.5 backdrop-blur-sm">
                        ✨ {t('events.functionPrefix')} {num}{isNonEmpty(ev.subtitle) ? ` • ${ev.subtitle}` : ''}
                      </span>
                      <h2 className="rj-serif text-4xl sm:text-5xl font-medium">{ev.name || ev.title}</h2>
                      <div className="rj-gold-rule" />
                    </div>
                    <div className="rj-chapter-grid">
                      <RoyalTiltCard
                        className={`p-6 sm:p-8 rounded-3xl backdrop-blur-md border space-y-4 shadow-xl ${
                          isLightChapter
                            ? 'bg-white/75 border-[#B7791F]/35 text-[#3A2511]'
                            : 'bg-black/25 border-white/20 text-[#FFFDF9]'
                        }`}
                        intensity={4}
                      >
                        <JharokhaCorners light={!isLightChapter} />
                        {isNonEmpty(ev.quote) && <p className="rj-serif italic text-lg sm:text-xl">&ldquo;{ev.quote}&rdquo;</p>}
                        {isNonEmpty(ev.description) && <p className="text-sm opacity-90">{ev.description}</p>}
                        {isNonEmpty(ev.eventDate || ev.date) && (
                          <div>
                            <div className="text-[11px] uppercase tracking-wider opacity-75">{t('events.dateLabel')}</div>
                            <div className="font-semibold">{formatFriendlyDate(ev.eventDate || ev.date, lang)}</div>
                          </div>
                        )}
                        {isNonEmpty(formatEventTimeRange(ev)) && (
                          <div>
                            <div className="text-[11px] uppercase tracking-wider opacity-75">{t('events.timeLabel')}</div>
                            <div className="font-semibold">{formatEventTimeRange(ev)}</div>
                            {isNonEmpty(ev.timeNote) && ev.timeNote?.toLowerCase() !== 'onwards' && <div className="text-xs opacity-80">{ev.timeNote}</div>}
                          </div>
                        )}
                        {(isNonEmpty(ev.venueName || ev.venue) || isNonEmpty(displayAddr)) && (
                          <div>
                            <div className="text-[11px] uppercase tracking-wider opacity-75">{t('events.venueLabel')}</div>
                            <div className="font-semibold">{ev.venueName || ev.venue}</div>
                            {isNonEmpty(displayAddr) && <div className="text-sm opacity-85">{displayAddr}</div>}
                            {ev.addressLocked && <div className="text-xs mt-1 font-semibold">🔒 {t('events.addressLocked')}</div>}
                          </div>
                        )}
                        {isNonEmpty(ev.dressCode) && (
                          <div className="text-xs pt-2 border-t border-current/20">
                            <strong>{t('events.dressCodeLabel')}</strong> {ev.dressCode}
                          </div>
                        )}
                        <div className="flex flex-wrap gap-3 pt-2">
                          {ev.addressLocked && hasRsvp ? (
                            <a href="#section-rsvp" className="rj-btn rj-btn-gold flex-1">{t('events.rsvpForAddress')}</a>
                          ) : canShowMap ? (
                            <a href={mapsHref} target="_blank" rel="noopener noreferrer" className="rj-btn rj-btn-gold flex-1">{t('events.openMaps')}</a>
                          ) : null}
                          <button
                            type="button"
                            className={`rj-btn flex-1 ${isLightChapter ? 'border-[#5C3D12]/40 text-[#3A2511] bg-white/60' : 'border-white/40 text-white bg-white/10'}`}
                            onClick={() =>
                              downloadEventIcsFile({
                                id: ev.id,
                                eventName: ev.name || ev.title,
                                eventDate: ev.eventDate || ev.date,
                                startTime: ev.startTime || ev.time,
                                endTime: ev.endTime,
                                timezone: ev.timezone,
                                defaultTimezone,
                                description: ev.description,
                                venueName: ev.venueName || ev.venue,
                                venueAddress: ev.venueAddress || ev.address,
                                venueAreaPublic: ev.venueAreaPublic,
                                addressLocked: ev.addressLocked,
                                coupleLine,
                                prodId: t('ics.prodId'),
                              })
                            }
                          >
                            {t('events.addCalendar')}
                          </button>
                        </div>
                      </RoyalTiltCard>

                      <RoyalEventPoster
                        ev={ev}
                        coupleLine={coupleLine}
                        posterKicker={t('events.posterKicker')}
                        safePosterUrl={customPoster}
                        posterPosition={resolveRjFirstPos(
                          [
                            ev.id ? `events.id.${ev.id}.event_poster_image` : null,
                            `events.${(ev as any)._origIndex ?? i}.event_poster_image`,
                            `events.${i}.event_poster_image`,
                            customPoster,
                          ],
                          '50% 25%'
                        )}
                        fallbackImg={fallbackSvgUri(ev.name || ev.title)}
                      />
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </section>
        )}

        {/* Gallery */}
        {hasGallery && (
          <motion.section id="section-gallery" className="rj-section rj-section-alt rj-reveal" {...ROYAL_REVEAL}>
            <div className="rj-container">
              <div className="rj-section-header">
                <p className="rj-eyebrow">{t('gallery.eyebrow')}</p>
                <h2 className="rj-title">{isNonEmpty(galleryCfg.gallery_title) ? galleryCfg.gallery_title : t('gallery.title')}</h2>
                {isNonEmpty(galleryCfg.gallery_subtitle) && <p className="rj-subtitle">{galleryCfg.gallery_subtitle}</p>}
                <PalaceToranDivider />
              </div>
              {rawAlbums.length > 0 && (
                <div className="flex flex-wrap justify-center gap-2 mb-6" role="tablist">
                  <button
                    type="button"
                    className={`rj-album-tab ${activeAlbum === 'All' ? 'is-active' : ''}`}
                    onClick={() => setActiveAlbum('All')}
                  >
                    <span>{t('gallery.allAlbum')}</span>
                  </button>
                  {rawAlbums.map((a, idx) => (
                    <button
                      key={a.id || idx}
                      type="button"
                      className={`rj-album-tab ${activeAlbum === a.album_name ? 'is-active' : ''}`}
                      onClick={() => setActiveAlbum(a.album_name)}
                    >
                      {isNonEmpty(a.cover_photo) && safeHref(a.cover_photo) !== '#' && (
                        <img
                          src={safeHref(a.cover_photo)}
                          alt=""
                          className="rj-album-thumb"
                          style={{
                            objectPosition: resolveRjFirstPos(
                              [
                                `gallery.albums.${idx}.cover_photo`,
                                a.cover_photo,
                              ],
                              '50% 25%'
                            ),
                          }}
                          onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                        />
                      )}
                      <span>{a.album_name}</span>
                    </button>
                  ))}
                </div>
              )}
              <div
                className={
                  filteredPhotos.length === 1
                    ? 'max-w-xl mx-auto'
                    : filteredPhotos.length === 2
                    ? 'grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-4xl mx-auto'
                    : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6'
                }
              >
                {filteredPhotos.map((p, idx) => (
                  <RoyalTiltCard key={p.id || idx} className="group bg-[var(--rj-surface)] border border-[var(--rj-border)] rounded-2xl p-2.5 shadow-[var(--rj-shadow-sm)]" intensity={6}>
                    <figure
                      tabIndex={0}
                      role="button"
                      className="cursor-pointer overflow-hidden rounded-xl"
                      onClick={() => setLightboxIdx(idx)}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setLightboxIdx(idx); } }}
                    >
                      <div className="overflow-hidden rounded-xl">
                        <img
                          src={p.image}
                          alt={p.caption || p.album || 'Photo'}
                          className="w-full h-64 object-cover transition-transform duration-500 group-hover:scale-105"
                          style={{
                            objectPosition: resolveRjFirstPos(
                              [
                                p.id ? `gallery.photos.id.${p.id}.image` : null,
                                typeof p._albumIdx === 'number' && typeof p._photoIdx === 'number'
                                  ? `gallery.albums.${p._albumIdx}.photos.${p._photoIdx}.image`
                                  : null,
                                `gallery.photos.${p._origIndex ?? idx}.image`,
                                `gallery.photos.${idx}.image`,
                                p.image,
                              ],
                              '50% 25%'
                            ),
                          }}
                          loading="lazy"
                          onError={(e) => { (e.currentTarget as HTMLImageElement).src = fallbackSvgUri(p.album || 'Memory'); }}
                        />
                      </div>
                      {isNonEmpty(p.caption) && <figcaption className="text-xs text-[var(--rj-muted)] p-2.5 text-center">{p.caption}</figcaption>}
                    </figure>
                  </RoyalTiltCard>
                ))}
              </div>
            </div>
          </motion.section>
        )}

        {/* Video */}
        {hasVideo && (
          <motion.section id="section-video" className="rj-section rj-reveal" {...ROYAL_REVEAL}>
            <div className="rj-container">
              <div className="rj-section-header">
                <p className="rj-eyebrow">{t('video.eyebrow')}</p>
                <h2 className="rj-title">{isNonEmpty(videoCfg.video_section_title) ? videoCfg.video_section_title : t('video.title')}</h2>
                {isNonEmpty(videoCfg.video_subtitle) && <p className="rj-subtitle">{videoCfg.video_subtitle}</p>}
                <PalaceToranDivider />
              </div>
              <div
                className={
                  rawVideos.length === 1
                    ? 'max-w-xl mx-auto'
                    : rawVideos.length === 2
                    ? 'grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-4xl mx-auto'
                    : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6'
                }
              >
                {rawVideos.map((vid, idx) => (
                  <RoyalTiltCard key={vid.id || idx} className="group bg-[var(--rj-surface)] border border-[var(--rj-border)] rounded-2xl overflow-hidden shadow-[var(--rj-shadow-sm)]" intensity={6}>
                    <button
                      type="button"
                      className="relative w-full aspect-video block bg-black overflow-hidden"
                      onClick={() => {
                        const res = resolveVideoPlayback(vid, previewMode);
                        if (res.mode === 'external') window.open(res.url, '_blank', 'noopener,noreferrer');
                        else setActiveVideo(vid);
                      }}
                    >
                      <img
                        src={isNonEmpty(vid.thumbnail) ? vid.thumbnail : fallbackSvgUri(vid.video_title)}
                        alt={vid.video_title}
                        className="w-full h-full object-cover opacity-90 transition-transform duration-500 group-hover:scale-105"
                        style={{
                          objectPosition: resolveRjFirstPos(
                            [
                              vid.id ? `video.videos.id.${vid.id}.thumbnail` : null,
                              `video.videos.${idx}.thumbnail`,
                              vid.thumbnail,
                            ],
                            '50% 25%'
                          ),
                        }}
                        onError={(e) => { (e.currentTarget as HTMLImageElement).src = fallbackSvgUri(vid.video_title); }}
                      />
                      <span className="absolute inset-0 flex items-center justify-center">
                        <span className="w-14 h-14 rounded-full bg-black/65 border-2 border-[#EAD39E] text-[#EAD39E] flex items-center justify-center text-xl shadow-lg group-hover:scale-110 transition-transform">▶</span>
                      </span>
                    </button>
                    <div className="p-4">
                      {isNonEmpty(vid.video_category) && <p className="rj-eyebrow">{vid.video_category}</p>}
                      <h3 className="rj-serif text-xl text-[var(--rj-primary)]">{vid.video_title}</h3>
                      {isNonEmpty(vid.video_caption) && <p className="text-xs text-[var(--rj-muted)] mt-1">{vid.video_caption}</p>}
                    </div>
                  </RoyalTiltCard>
                ))}
              </div>
            </div>
          </motion.section>
        )}

        {/* RSVP */}
        {hasRsvp && (
          <motion.section id="section-rsvp" className="rj-section rj-section-alt rj-reveal" {...ROYAL_REVEAL}>
            <div className="rj-container max-w-2xl">
              <RoyalTiltCard className="bg-[var(--rj-surface)] border border-[var(--rj-border)] rounded-3xl p-6 sm:p-10 text-center shadow-[var(--rj-shadow)]" intensity={3}>
                <JharokhaCorners />
                <RoyalKalashCrest />
                <h2 className="rj-title">{isNonEmpty(rsvpCfg.rsvp_title) ? rsvpCfg.rsvp_title : t('rsvp.title')}</h2>
                {isNonEmpty(rsvpCfg.rsvp_intro) && <p className="rj-serif italic text-[var(--rj-muted)] mb-4">{rsvpCfg.rsvp_intro}</p>}
                {isNonEmpty(data.rsvpDeadline) && (
                  <p className="rj-eyebrow mb-4">{t('rsvp.deadlinePrefix')} {formatFriendlyDate(data.rsvpDeadline, lang)}</p>
                )}

                {rsvpSubmitted ? (
                  <div className="py-4">
                    <p className="rj-serif text-2xl text-[var(--rj-primary)] mb-2">{t('rsvp.confirmedTitle')}</p>
                    {isNonEmpty(rsvpCfg.confirmation_message) && <p className="text-sm text-[var(--rj-muted)] mb-4">{rsvpCfg.confirmation_message}</p>}
                    <button type="button" className="rj-btn rj-btn-outline" onClick={() => setRsvpSubmitted(false)}>{t('rsvp.modifyBtn')}</button>
                  </div>
                ) : (
                  <form onSubmit={handleRsvpSubmit} className="text-left space-y-4">
                    {rsvpHousehold ? (
                      <div className="p-4 rounded-xl bg-[var(--rj-bg-alt)] border border-[var(--rj-border)]">
                        <strong className="rj-serif text-lg text-[var(--rj-primary)]">{rsvpHousehold.householdName}</strong>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <input
                          type="text"
                          required
                          value={rsvpGuestName}
                          onChange={(e) => setRsvpGuestName(e.target.value)}
                          placeholder={t('rsvp.namePlaceholder')}
                          className="w-full px-4 py-2.5 rounded-xl border border-[var(--rj-border)] bg-[var(--rj-bg)] text-sm"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="tel"
                            value={rsvpPhone}
                            onChange={(e) => setRsvpPhone(e.target.value)}
                            placeholder={t('rsvp.phonePlaceholder')}
                            className="w-full px-4 py-2.5 rounded-xl border border-[var(--rj-border)] bg-[var(--rj-bg)] text-sm"
                          />
                          <input
                            type="email"
                            value={rsvpEmail}
                            onChange={(e) => setRsvpEmail(e.target.value)}
                            placeholder={t('rsvp.emailPlaceholder')}
                            className="w-full px-4 py-2.5 rounded-xl border border-[var(--rj-border)] bg-[var(--rj-bg)] text-sm"
                          />
                        </div>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2.5 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setRsvpAttending(true)}
                        className={`py-2.5 px-3 rounded-xl border transition cursor-pointer ${
                          rsvpAttending
                            ? 'border-[var(--rj-primary)] bg-[var(--rj-primary)] text-white'
                            : 'border-[var(--rj-border)] bg-[var(--rj-bg)] text-[var(--rj-primary)]'
                        }`}
                      >
                        ✓ {t('rsvp.attendingLabel')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setRsvpAttending(false)}
                        className={`py-2.5 px-3 rounded-xl border transition cursor-pointer ${
                          !rsvpAttending
                            ? 'border-[var(--rj-primary)] bg-[var(--rj-primary)] text-white'
                            : 'border-[var(--rj-border)] bg-[var(--rj-bg)] text-[var(--rj-primary)]'
                        }`}
                      >
                        ✕ {t('rsvp.regretsLabel')}
                      </button>
                    </div>
                    {rsvpAttending && rsvpEvents.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-xs uppercase font-semibold">{t('rsvp.selectEvents')}</div>
                        {rsvpEvents.map((ev) => (
                          <div key={ev.id || ev.key} className="flex items-center justify-between p-3 rounded-xl border border-[var(--rj-border)]">
                            <span className="font-medium text-sm">{ev.name || ev.title}</span>
                            <div className="flex gap-3 text-xs">
                              <label>
                                <input
                                  type="radio"
                                  checked={ev.id ? rsvpAttendance[ev.id] !== false : true}
                                  onChange={() => ev.id && setRsvpAttendance((prev) => ({ ...prev, [ev.id!]: true }))}
                                /> {t('rsvp.attending')}
                              </label>
                              <label>
                                <input
                                  type="radio"
                                  checked={ev.id ? rsvpAttendance[ev.id] === false : false}
                                  onChange={() => ev.id && setRsvpAttendance((prev) => ({ ...prev, [ev.id!]: false }))}
                                /> {t('rsvp.unable')}
                              </label>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {rsvpCfg.ask_guest_count !== false && (
                      <label className="block text-xs font-semibold">
                        {t('rsvp.guestsLabel')}
                        <select value={rsvpGuests} onChange={(e) => setRsvpGuests(Number(e.target.value))} className="w-full mt-1 p-2 rounded-lg border border-[var(--rj-border)]">
                          {Array.from({ length: Math.max(1, rsvpHousehold?.maxGuests || 6) }, (_, idx) => (
                            <option key={idx + 1} value={idx + 1}>{idx + 1}</option>
                          ))}
                        </select>
                      </label>
                    )}
                    {rsvpCfg.ask_meal_preference !== false && Array.isArray(rsvpCfg.meal_options) && rsvpCfg.meal_options.length > 0 && (
                      <label className="block text-xs font-semibold">
                        {t('rsvp.mealLabel')}
                        <select value={rsvpMeal} onChange={(e) => setRsvpMeal(e.target.value)} className="w-full mt-1 p-2 rounded-lg border border-[var(--rj-border)]">
                          {rsvpCfg.meal_options.map((m: string) => <option key={m} value={m}>{m}</option>)}
                        </select>
                      </label>
                    )}
                    {Boolean(rsvpCfg.ask_accommodation) && (
                      <label className="block text-xs font-semibold">
                        {t('rsvp.accomLabel')}
                        <select value={rsvpAccom} onChange={(e) => setRsvpAccom(e.target.value as 'yes' | 'no')} className="w-full mt-1 p-2 rounded-lg border border-[var(--rj-border)]">
                          <option value="no">{t('rsvp.accomNo')}</option>
                          <option value="yes">{t('rsvp.accomYes')}</option>
                        </select>
                      </label>
                    )}
                    {isNonEmpty(rsvpCfg.custom_question) && (
                      <label className="block text-xs font-semibold">
                        {rsvpCfg.custom_question}
                        <input value={rsvpQuestionAns} onChange={(e) => setRsvpQuestionAns(e.target.value)} className="w-full mt-1 p-2 rounded-lg border border-[var(--rj-border)]" />
                      </label>
                    )}
                    {rsvpCfg.ask_message_to_couple !== false && (
                      <label className="block text-xs font-semibold">
                        {t('rsvp.msgLabel')}
                        <textarea rows={2} value={rsvpMessage} onChange={(e) => setRsvpMessage(e.target.value)} className="w-full mt-1 p-2 rounded-lg border border-[var(--rj-border)]" />
                      </label>
                    )}
                    <button type="submit" disabled={rsvpBusy} className="rj-btn rj-btn-gold w-full">{t('rsvp.submitBtn')}</button>
                    {rsvpError && <p className="text-xs font-semibold text-red-700">{rsvpError}</p>}
                  </form>
                )}
              </RoyalTiltCard>
            </div>
          </motion.section>
        )}

        {/* Guest Info */}
        {hasGuestInfo && (
          <section id="section-guest_info" className="rj-section">
            <div className="rj-container max-w-3xl">
              <div className="rj-section-header">
                <p className="rj-eyebrow">{t('guestInfo.eyebrow')}</p>
                <h2 className="rj-title">{isNonEmpty(giCfg.guest_info_title) ? giCfg.guest_info_title : t('guestInfo.title')}</h2>
                {isNonEmpty(giCfg.guest_info_subtitle) && <p className="rj-subtitle">{giCfg.guest_info_subtitle}</p>}
                <div className="rj-gold-rule" />
              </div>
              <div className="space-y-3">
                {infoBlocks.map((b, idx) => (
                  <div key={b.id || idx} className="bg-[var(--rj-surface)] border border-[var(--rj-border)] rounded-2xl overflow-hidden">
                    <button
                      type="button"
                      className="w-full px-5 py-4 text-left font-semibold flex justify-between items-center"
                      aria-expanded={openAccIdx === idx}
                      onClick={() => setOpenAccIdx(openAccIdx === idx ? -1 : idx)}
                    >
                      <span>{b.title}</span>
                      <span>{openAccIdx === idx ? '−' : '+'}</span>
                    </button>
                    {openAccIdx === idx && <div className="px-5 pb-4 text-sm text-[var(--rj-muted)]">{b.body}</div>}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Contacts */}
        {hasContact && (
          <section id="section-contact" className="rj-section rj-section-alt">
            <div className="rj-container">
              <div className="rj-section-header">
                <p className="rj-eyebrow">{t('contact.eyebrow')}</p>
                <h2 className="rj-title">{isNonEmpty(contactCfg.contact_title) ? contactCfg.contact_title : t('contact.title')}</h2>
                {isNonEmpty(contactCfg.contact_subtitle) && <p className="rj-subtitle">{contactCfg.contact_subtitle}</p>}
                <div className="rj-gold-rule" />
              </div>
              <div
                className={`grid gap-5 ${
                  contacts.length === 1
                    ? 'grid-cols-1 max-w-sm mx-auto'
                    : contacts.length === 2
                    ? 'grid-cols-1 sm:grid-cols-2 max-w-2xl mx-auto'
                    : contacts.length === 3
                    ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                    : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
                }`}
              >
                {contacts.map((ct, idx) => {
                  const telDigits = String(ct.phone || '').replace(/[^+\d]/g, '');
                  const waDigits = String(ct.whatsapp || '').replace(/\D/g, '');
                  return (
                    <article key={ct.id || idx} className="bg-[var(--rj-surface)] border border-[var(--rj-border)] rounded-2xl p-5 flex flex-col justify-between gap-4">
                      <div>
                        {isNonEmpty(ct.label) && <p className="rj-eyebrow">{ct.label}</p>}
                        <h3 className="rj-serif text-xl text-[var(--rj-primary)] mb-1">{ct.name}</h3>
                        {isNonEmpty(ct.phone) && <p className="text-xs text-[var(--rj-muted)]">{ct.phone}</p>}
                        {isNonEmpty(ct.email) && <p className="text-xs text-[var(--rj-muted)] break-words">{ct.email}</p>}
                      </div>
                      {(telDigits || waDigits) && (
                        <div className="flex gap-2">
                          {telDigits && <a href={`tel:${telDigits}`} className="rj-btn rj-btn-primary flex-1 text-[11px] py-2">{t('contact.callBtn')}</a>}
                          {waDigits && <a href={safeHref(`https://wa.me/${waDigits}`)} target="_blank" rel="noopener noreferrer" className="rj-btn rj-btn-outline flex-1 text-[11px] py-2">{t('contact.whatsappBtn')}</a>}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* Guestbook */}
        {hasGuestbook && (
          <section id="section-guestbook" className="rj-section">
            <div className="rj-container">
              <div className="rj-section-header">
                <p className="rj-eyebrow">{t('guestbook.eyebrow')}</p>
                <h2 className="rj-title">{isNonEmpty(gbCfg.guestbook_title) ? gbCfg.guestbook_title : t('guestbook.title')}</h2>
                {isNonEmpty(gbCfg.guestbook_subtitle) && <p className="rj-subtitle">{gbCfg.guestbook_subtitle}</p>}
                <div className="rj-gold-rule" />
              </div>
              <div
                className={`grid gap-6 ${
                  localWishes.length === 0 && allowWishes
                    ? 'grid-cols-1 max-w-xl mx-auto'
                    : !allowWishes
                    ? 'grid-cols-1 max-w-4xl mx-auto'
                    : 'grid-cols-1 lg:grid-cols-3'
                }`}
              >
                {localWishes.length > 0 && (
                  <div className={`${allowWishes ? 'lg:col-span-2' : ''} grid gap-4 content-start ${localWishes.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
                    {localWishes.map((w: any, idx: number) => (
                      <article key={w.id || idx} className="bg-[var(--rj-surface)] border border-[var(--rj-border)] rounded-2xl p-5 flex flex-col justify-between">
                        <p className="text-sm mb-3">&ldquo;{w.message}&rdquo;</p>
                        <div className="flex items-end justify-between gap-2">
                          <div>
                            <div className="rj-serif font-bold text-[var(--rj-primary)]">{w.name}</div>
                            {isNonEmpty(w.relation) && <div className="text-xs text-[var(--rj-muted)]">{w.relation}</div>}
                          </div>
                          {w.pendingApproval && (
                            <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 shrink-0">
                              Awaiting Approval
                            </span>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
                {allowWishes && (
                  <div className="bg-[var(--rj-surface)] border border-[var(--rj-border)] rounded-2xl p-6">
                    <h3 className="rj-serif text-2xl text-[var(--rj-primary)] mb-1">{t('guestbook.leaveTitle')}</h3>
                    <p className="text-xs text-[var(--rj-muted)] mb-4">{t('guestbook.leaveSubtitle')}</p>
                    <form onSubmit={handleWishSubmit} className="space-y-3">
                      <input value={wishName} onChange={(e) => setWishName(e.target.value)} placeholder={t('guestbook.yourName')} className="w-full p-2.5 text-sm rounded-lg border border-[var(--rj-border)]" required />
                      <input value={wishRel} onChange={(e) => setWishRel(e.target.value)} placeholder={t('guestbook.relationOpt')} className="w-full p-2.5 text-sm rounded-lg border border-[var(--rj-border)]" />
                      <textarea rows={3} value={wishMsg} onChange={(e) => setWishMsg(e.target.value)} placeholder={t('guestbook.yourWish')} className="w-full p-2.5 text-sm rounded-lg border border-[var(--rj-border)]" required />
                      <button type="submit" className="rj-btn rj-btn-gold w-full">{t('guestbook.sendBtn')}</button>
                      {wishStatus && <p className="text-xs font-semibold text-[var(--rj-primary)]">{wishStatus}</p>}
                    </form>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Footer */}
      <footer id="section-footer" className="rj-footer">
        <div className="rj-container max-w-xl">
          {isNonEmpty(footerNames) && <h2 className="rj-serif text-3xl sm:text-4xl font-normal mb-2">{footerNames}</h2>}
          {isNonEmpty(footerCfg.footer_message) && <p className="rj-serif italic opacity-85 mb-4">&ldquo;{footerCfg.footer_message}&rdquo;</p>}
          <FooterSocialLinks
            links={footerSocialLinks}
            className="flex items-center justify-center gap-3 my-4"
            itemClassName="w-9 h-9 rounded-full border border-[#EAD39E]/45 text-[#EAD39E] flex items-center justify-center hover:bg-white/10 transition"
          />
          {(isNonEmpty(weddingDate) || isNonEmpty(weddingCity)) && (
            <p className="rj-cinzel text-xs tracking-[0.22em] opacity-80 mb-3">
              {[formatFriendlyDate(weddingDate, lang), weddingCity].filter(Boolean).join(' • ')}
            </p>
          )}
          {showBranding && <p className="text-xs opacity-60 pt-4 border-t border-[#EAD39E]/20">{t('branding.footerLine')}</p>}
        </div>
      </footer>

      {/* Audio Pill */}
      {(safeAudioUrl || previewMode) && (
        <FloatingMusicButton
          playing={musicPlaying}
          label={musicPlaying ? t('audio.playing') : t('audio.play')}
          musicTitle={musicTitle}
          onClick={() => toggleMusic()}
          buttonClassName="px-4 py-2 rounded-full bg-[var(--rj-primary-dark)] text-[#FFFDF9] border border-[#EAD39E]/60 text-xs font-semibold shadow-xl"
        />
      )}

      {/* Lightbox Modal */}
      {lightboxIdx !== null && filteredPhotos[lightboxIdx] && (
        <div className="fixed inset-0 z-[95] bg-black/90 flex items-center justify-center p-4" role="dialog" aria-modal="true" onClick={() => setLightboxIdx(null)}>
          <div className="relative max-w-4xl w-full text-center text-white" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setLightboxIdx(null)} className="absolute -top-10 right-0 text-2xl px-3">×</button>
            <img src={filteredPhotos[lightboxIdx].image} alt={filteredPhotos[lightboxIdx].caption || ''} className="max-h-[75vh] mx-auto rounded-lg" />
            {isNonEmpty(filteredPhotos[lightboxIdx].caption) && <p className="text-sm mt-3">{filteredPhotos[lightboxIdx].caption}</p>}
          </div>
        </div>
      )}

      {/* Video Modal */}
      {activeVideo && (
        <div className="fixed inset-0 z-[95] bg-black/90 flex items-center justify-center p-4" role="dialog" aria-modal="true" onClick={() => setActiveVideo(null)}>
          <div className="relative max-w-3xl w-full bg-[#150E11] rounded-2xl overflow-hidden border border-[#EAD39E]/40" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setActiveVideo(null)} className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-black/70 text-white">×</button>
            <div className="aspect-video bg-black">
              {(() => {
                const resolved = resolveVideoPlayback(activeVideo, previewMode);
                if (resolved.mode === 'embed') {
                  return <iframe src={resolved.embedUrl} title={activeVideo.video_title} className="w-full h-full border-0" allowFullScreen />;
                }
                if (resolved.mode === 'native') {
                  return <video controls playsInline preload="metadata" poster={isNonEmpty(activeVideo.thumbnail) ? activeVideo.thumbnail : undefined} src={resolved.url} className="w-full h-full" />;
                }
                if (resolved.mode === 'mock' && previewMode) {
                  return (
                    <div className="relative w-full h-full flex items-center justify-center">
                      <img
                        src={isNonEmpty(activeVideo.thumbnail) ? activeVideo.thumbnail : fallbackSvgUri(activeVideo.video_title)}
                        alt={activeVideo.video_title}
                        className="w-full h-full object-cover opacity-75"
                        style={{
                          objectPosition: resolveRjFirstPos(
                            [
                              activeVideo.id ? `video.videos.id.${activeVideo.id}.thumbnail` : null,
                              `video.videos.${rawVideos.indexOf(activeVideo)}.thumbnail`,
                              activeVideo.thumbnail,
                            ],
                            '50% 25%'
                          ),
                        }}
                      />
                      {data.previewWatermark !== '' && (
                        <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-black/70 text-[#EAD39E] text-xs">{data.previewWatermark || t('preview.watermark')}</span>
                      )}
                    </div>
                  );
                }
                return null;
              })()}
            </div>
            <div className="p-4 text-[#EAD39E] text-sm">{activeVideo.video_title}</div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
