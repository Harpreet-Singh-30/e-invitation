import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { INVITATION_SECTION_CONFIG } from '@invitehub/shared';
import api from '../../lib/api';
import type { TemplateData } from '../adapter';
import {
  createTranslator,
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
} from './invitationRuntime';

export interface NormalizedMember {
  id?: string;
  _origIndex?: number;
  side?: string;
  relation?: string;
  name: string;
  photo?: string;
}

export interface NormalizedMilestone {
  id?: string;
  _origIndex?: number;
  label?: string;
  date?: string;
  description?: string;
  photo?: string;
}

export interface NormalizedAlbum {
  id?: string;
  _origIndex?: number;
  album_name: string;
  cover_photo?: string;
}

export interface NormalizedPhoto {
  id?: string;
  _albumIdx?: number;
  _photoIdx?: number;
  _origIndex?: number;
  image: string;
  caption?: string;
  album_id?: string;
  album?: string;
}

export interface NormalizedVideo {
  id?: string;
  _origIndex?: number;
  video_title: string;
  video_category?: string;
  video_source?: string;
  video_url?: string;
  video_file_url?: string;
  thumbnail?: string;
  video_caption?: string;
}

export interface NormalizedInfoBlock {
  id?: string;
  type?: string;
  title: string;
  body: string;
}

export interface NormalizedContact {
  id?: string;
  label?: string;
  name: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
}

export interface UseMasterWeddingOptions {
  defaultHeroPhoto: string;
  defaultPreset?: string;
  allowedPresets?: readonly string[];
  /** Optional delay (ms) between starting door/gate animation and revealing body. */
  revealDelayMs?: number;
  occasionType?: string;
  musicalScale?: 'royal' | 'celebration' | 'lullaby' | 'devotional' | 'groovy' | 'jazz' | 'orchestral';
}

/**
 * Shared business-logic hook capturing 100% of the approved Master Wedding
 * template capabilities: section toggles, cover gate timing, timezone-aware countdown,
 * audio/synth playback, family/story/events/gallery/video normalization, ICS calendar export,
 * interactive RSVP lookup & submission, and guestbook moderation + submission.
 */
export function useMasterWeddingState(data: TemplateData, opts: UseMasterWeddingOptions) {
  const custom = (data.customFieldsJson || {}) as Record<string, any>;
  const previewMode = Boolean(data.isPreview);
  const lang = getNormalizedLanguage(data.language || custom.settings?.language);
  const brandName = (data.platformBrandName || custom.platform?.brand_name || 'InviteHub').trim() || 'InviteHub';
  const defaultTimezone = (data.timezone || custom.settings?.timezone || 'Asia/Kolkata').trim() || 'Asia/Kolkata';

  const occasion = (opts.occasionType || data.occasionType || 'wedding').toLowerCase().trim();
  const isPairOccasion =
    occasion === 'wedding' ||
    occasion === 'engagement' ||
    occasion === 'anniversary' ||
    occasion === 'baby_shower';
  const heroCfg = (custom.hero || {}) as Record<string, any>;
  const p1 = (isNonEmpty(heroCfg.partner1_name) ? heroCfg.partner1_name : data.couple?.groom) || '';
  const p2 = (isNonEmpty(heroCfg.partner2_name) ? heroCfg.partner2_name : data.couple?.bride) || '';
  const coupleLine = isPairOccasion
    ? [p1, p2].filter(isNonEmpty).join(' & ')
    : [p1, p2].filter(isNonEmpty).join(' • ');
  const heroPhotoSrc = heroCfg.hero_photo || data.heroImageUrl || opts.defaultHeroPhoto;
  const imagePositions = (custom.image_positions && typeof custom.image_positions === 'object'
    ? custom.image_positions
    : {}) as Record<string, string>;
  const getImagePosition = useCallback(
    (key?: string | null, url?: string | null, fallback = '50% 25%'): string => {
      if (key && typeof imagePositions[key] === 'string' && imagePositions[key].trim()) {
        return imagePositions[key].trim();
      }
      if (url && typeof imagePositions[url] === 'string' && imagePositions[url].trim()) {
        return imagePositions[url].trim();
      }
      return fallback;
    },
    [imagePositions]
  );
  const resolveFirstImagePosition = useCallback(
    (keys: Array<string | null | undefined>, fallback = '50% 25%'): string => {
      for (const k of keys) {
        if (k && typeof imagePositions[k] === 'string' && imagePositions[k].trim()) {
          return imagePositions[k].trim();
        }
      }
      return fallback;
    },
    [imagePositions]
  );
  const getEventImagePosition = useCallback(
    (ev: any, visibleIdx: number, imgUrl?: string | null, fallback = '50% 25%'): string => {
      const origIdx = typeof ev?._origIndex === 'number' ? ev._origIndex : visibleIdx;
      return resolveFirstImagePosition(
        [
          ev?.id ? `events.id.${ev.id}.event_poster_image` : null,
          `events.${origIdx}.event_poster_image`,
          `events.${visibleIdx}.event_poster_image`,
          `events.${origIdx}.event_image`,
          imgUrl,
          ev?.posterImageUrl,
        ],
        fallback
      );
    },
    [resolveFirstImagePosition]
  );
  const getMemberImagePosition = useCallback(
    (mem: any, visibleIdx: number, fallback = '50% 20%'): string => {
      const origIdx = typeof mem?._origIndex === 'number' ? mem._origIndex : visibleIdx;
      return resolveFirstImagePosition(
        [
          mem?.id ? `family.family_members.id.${mem.id}.photo` : null,
          `family.family_members.${origIdx}.photo`,
          `family.family_members.${visibleIdx}.photo`,
          mem?.photo,
        ],
        fallback
      );
    },
    [resolveFirstImagePosition]
  );
  const getMilestoneImagePosition = useCallback(
    (ms: any, visibleIdx: number, imgUrl?: string | null, fallback = '50% 25%'): string => {
      const origIdx = typeof ms?._origIndex === 'number' ? ms._origIndex : visibleIdx;
      return resolveFirstImagePosition(
        [
          ms?.id ? `story.milestones.id.${ms.id}.photo` : null,
          `story.milestones.${origIdx}.photo`,
          `story.milestones.${visibleIdx}.photo`,
          imgUrl,
          ms?.photo,
        ],
        fallback
      );
    },
    [resolveFirstImagePosition]
  );
  const getGalleryImagePosition = useCallback(
    (ph: any, visibleIdx: number, fallback = '50% 25%'): string => {
      const origIdx = typeof ph?._origIndex === 'number' ? ph._origIndex : visibleIdx;
      return resolveFirstImagePosition(
        [
          ph?.id ? `gallery.photos.id.${ph.id}.image` : null,
          typeof ph?._albumIdx === 'number' && typeof ph?._photoIdx === 'number'
            ? `gallery.albums.${ph._albumIdx}.photos.${ph._photoIdx}.image`
            : null,
          `gallery.photos.${origIdx}.image`,
          `gallery.photos.${visibleIdx}.image`,
          ph?.image,
        ],
        fallback
      );
    },
    [resolveFirstImagePosition]
  );
  const getVideoImagePosition = useCallback(
    (vid: any, visibleIdx: number, imgUrl?: string | null, fallback = '50% 25%'): string => {
      const origIdx = typeof vid?._origIndex === 'number' ? vid._origIndex : visibleIdx;
      return resolveFirstImagePosition(
        [
          vid?.id ? `video.videos.id.${vid.id}.thumbnail` : null,
          `video.videos.${origIdx}.thumbnail`,
          `video.videos.${visibleIdx}.thumbnail`,
          imgUrl,
          vid?.thumbnail,
        ],
        fallback
      );
    },
    [resolveFirstImagePosition]
  );
  const heroPhotoPosition = getImagePosition('hero.hero_photo', heroPhotoSrc, '50% 20%');
  const t = useMemo(() => createTranslator(lang, brandName, coupleLine || 'the Couple'), [lang, brandName, coupleLine]);

  const rawPreset = String(data.themePresetKey || custom.settings?.theme_color || opts.defaultPreset || 'default');
  const themePreset =
    opts.allowedPresets && opts.allowedPresets.length > 0
      ? opts.allowedPresets.includes(rawPreset)
        ? rawPreset
        : opts.defaultPreset || opts.allowedPresets[0]
      : rawPreset;

  const celebrationAge: string = isNonEmpty(custom.settings?.celebration_age)
    ? String(custom.settings.celebration_age).trim()
    : '';
  const candleCount: number = Math.max(
    1,
    Math.min(12, Math.round(Number(custom.settings?.candle_count) || 5))
  );
  const soundEffectsEnabled: boolean = custom.settings?.sound_effects !== false;
  const sectionOrder: string[] = Array.isArray(custom.settings?.section_order)
    ? custom.settings.section_order.filter((k: unknown) => typeof k === 'string' && k.trim().length > 0)
    : [];

  const visibleFlags = (custom.visible_sections || {}) as Record<string, boolean>;
  const dbKeyBySection = useMemo(() => {
    const map: Record<string, string | null> = {};
    for (const sec of INVITATION_SECTION_CONFIG) {
      map[sec.key] = sec.dbSectionKey;
    }
    return map;
  }, []);

  const isSectionToggleEnabled = useCallback(
    (key: string) => {
      const dbKey = dbKeyBySection[key];
      return visibleFlags[key] !== false && (!dbKey || visibleFlags[dbKey] !== false);
    },
    [dbKeyBySection, visibleFlags]
  );

  // Gate / Cover state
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

  // Audio player state
  const [musicPlaying, setMusicPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeAudioUrlRef = useRef<string>('');
  const audioCtxRef = useRef<AudioContext | null>(null);
  const chimeTimerRef = useRef<number | null>(null);

  const musicUrl = (custom.settings?.music_url || data.music?.url || '').trim();
  const safeAudioUrl = musicUrl && safeHref(musicUrl) !== '#' ? safeHref(musicUrl) : '';
  const musicAutoplay = Boolean(custom.settings?.music_autoplay || data.music?.autoplay);
  const musicTitle =
    custom.settings?.music_title ||
    data.music?.title ||
    (occasion === 'wedding' ? 'Wedding Music' : 'Celebration Suite');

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
          activeAudioUrlRef.current = safeAudioUrl;
        } else if (activeAudioUrlRef.current !== safeAudioUrl) {
          audioRef.current.pause();
          audioRef.current.src = safeAudioUrl;
          activeAudioUrlRef.current = safeAudioUrl;
        }
        audioRef.current.play().catch(() => setMusicPlaying(false));
      } else if (previewMode) {
        try {
          const AC = window.AudioContext || (window as any).webkitAudioContext;
          if (AC) {
            if (!audioCtxRef.current) audioCtxRef.current = new AC();
            if (audioCtxRef.current.state === 'suspended') void audioCtxRef.current.resume();
            const scaleMap: Record<string, number[]> = {
              royal: [261.63, 293.66, 329.63, 392.0, 493.88, 523.25],
              celebration: [293.66, 369.99, 440.0, 587.33, 659.25, 440.0],
              lullaby: [523.25, 440.0, 392.0, 329.63, 392.0, 523.25],
              devotional: [220.0, 293.66, 329.63, 440.0, 329.63, 293.66],
              groovy: [246.94, 311.13, 369.99, 440.0, 493.88, 369.99],
              jazz: [233.08, 293.66, 349.23, 440.0, 523.25, 349.23],
              orchestral: [196.0, 246.94, 293.66, 369.99, 440.0, 369.99],
            };
            const scale = scaleMap[opts.musicalScale || 'royal'] || scaleMap.royal;
            let step = 0;
            const playNote = () => {
              const ctx = audioCtxRef.current;
              if (!ctx) return;
              const now = ctx.currentTime;
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.type = opts.musicalScale === 'groovy' ? 'triangle' : 'sine';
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
            chimeTimerRef.current = window.setInterval(playNote, opts.musicalScale === 'celebration' || opts.musicalScale === 'groovy' ? 1150 : 1550);
          }
        } catch {
          setMusicPlaying(false);
        }
      }
    },
    [musicPlaying, previewMode, safeAudioUrl, stopAudio]
  );

  const handleOpenInvitation = useCallback(() => {
    if (isOpeningDoor || curtainOpen) return;
    setIsOpeningDoor(true);
    if (musicAutoplay && (safeAudioUrl || previewMode) && !musicPlaying) {
      toggleMusic(true);
    }
    const delay = opts.revealDelayMs ?? 650;
    openTimerRef.current = window.setTimeout(() => {
      setCurtainOpen(true);
      setIsOpeningDoor(false);
    }, delay);
  }, [isOpeningDoor, curtainOpen, musicAutoplay, safeAudioUrl, previewMode, musicPlaying, toggleMusic, opts.revealDelayMs]);

  // Events
  const visibleEvents = useMemo(
    () =>
      (Array.isArray(data.events) ? data.events : [])
        .map((e, origIndex) => (e ? { ...e, _origIndex: typeof (e as any)?._origIndex === 'number' ? (e as any)._origIndex : origIndex } : e))
        .filter((e) => e && e.showEvent !== false && isNonEmpty(e.name || e.title)),
    [data.events]
  );
  const hasEvents = isSectionToggleEnabled('events') && visibleEvents.length > 0;
  const weddingDate = heroCfg.wedding_date || visibleEvents[0]?.eventDate || '';
  const weddingCity = heroCfg.wedding_city || visibleEvents[0]?.venueCity || '';

  // Countdown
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

  const countdownDiff = !Number.isNaN(countdownTargetMs) ? Math.max(0, countdownTargetMs - nowMs) : 0;
  const countdownParts = {
    days: Math.floor(countdownDiff / 86400000),
    hours: Math.floor((countdownDiff / 3600000) % 24),
    mins: Math.floor((countdownDiff / 60000) % 60),
    secs: Math.floor((countdownDiff / 1000) % 60),
    isPast: Number.isNaN(countdownTargetMs) || countdownTargetMs <= nowMs,
  };

  // Welcome
  const welcomeCfg = (custom.welcome || {}) as Record<string, any>;
  const welcomeMsgFallback = !custom.welcome && isNonEmpty(data.message) ? data.message : welcomeCfg.welcome_message;
  const hasWelcome = isSectionToggleEnabled('welcome') && (isNonEmpty(welcomeCfg.welcome_title) || isNonEmpty(welcomeMsgFallback) || isNonEmpty(welcomeCfg.closing_note));

  // Family
  const familyCfg = (custom.family || {}) as Record<string, any>;
  const familyMembers: NormalizedMember[] = (Array.isArray(familyCfg.family_members) ? familyCfg.family_members : [])
    .map((m: any, _origIndex: number) => (m ? { ...m, _origIndex } : m))
    .filter((m: any) => m && isNonEmpty(m.name));
  const compliments: string[] = (Array.isArray(familyCfg.with_best_compliments_from) ? familyCfg.with_best_compliments_from : []).filter(isNonEmpty);
  const p1Parents = [familyCfg.partner1_mother_name, familyCfg.partner1_father_name].filter(isNonEmpty).join(' & ');
  const p2Parents = [familyCfg.partner2_mother_name, familyCfg.partner2_father_name].filter(isNonEmpty).join(' & ');
  const hasP1 = isNonEmpty(familyCfg.partner1_family_name) || isNonEmpty(p1Parents);
  const hasP2 = isNonEmpty(familyCfg.partner2_family_name) || isNonEmpty(p2Parents);
  const hasFamily = isSectionToggleEnabled('family') && (hasP1 || hasP2 || isNonEmpty(familyCfg.request_line) || familyMembers.length > 0 || compliments.length > 0 || isNonEmpty(data.familyInfo));

  // Story
  const storyCfg = (custom.story || {}) as Record<string, any>;
  const storyParas = splitStoryParagraphs(storyCfg.story_text !== undefined ? storyCfg.story_text : data.couple?.story);
  const milestones: NormalizedMilestone[] = (Array.isArray(storyCfg.milestones) ? storyCfg.milestones : [])
    .map((m: any, _origIndex: number) => (m ? { ...m, _origIndex } : m))
    .filter((m: any) => m && (isNonEmpty(m.label) || isNonEmpty(m.description)));
  const hasStory = isSectionToggleEnabled('story') && (storyParas.length > 0 || milestones.length > 0);

  // Gallery
  const [activeAlbum, setActiveAlbum] = useState<string>('All');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const galleryCfg = (custom.gallery || {}) as Record<string, any>;
  const rawAlbums: NormalizedAlbum[] = (Array.isArray(galleryCfg.albums) ? galleryCfg.albums : [])
    .map((a: any, _origIndex: number) => (a ? { ...a, _origIndex } : a))
    .filter((a: any) => a && isNonEmpty(a.album_name));
  const albumNestedPhotos: NormalizedPhoto[] = (Array.isArray(galleryCfg.albums) ? galleryCfg.albums : []).flatMap((album: any, _albumIdx: number) =>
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
  const legacyOrFlatPhotos: NormalizedPhoto[] = (
    Array.isArray(galleryCfg.photos) && galleryCfg.photos.length
      ? galleryCfg.photos
      : Array.isArray(data.gallery)
      ? data.gallery.map((g: any) => ({ id: g.id, image: g.url, caption: g.alt, album: g.album }))
      : []
  )
    .map((p: any, _origIndex: number) => (p ? { ...p, _origIndex } : p))
    .filter((p: any) => p && isNonEmpty(p.image));
  const rawGalleryPhotos: NormalizedPhoto[] = (
    albumNestedPhotos.length > 0 ? albumNestedPhotos : legacyOrFlatPhotos
  ).map((p: NormalizedPhoto, idx: number) => ({
    ...p,
    _origIndex: typeof p._origIndex === 'number' ? p._origIndex : idx,
  }));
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

  // Videos
  const [activeVideo, setActiveVideo] = useState<NormalizedVideo | null>(null);
  const videoCfg = (custom.video || {}) as Record<string, any>;
  const rawVideos: NormalizedVideo[] = (Array.isArray(videoCfg.videos) ? videoCfg.videos : [])
    .map((v: any, _origIndex: number) => (v ? { ...v, _origIndex } : v))
    .filter((v: any) => {
      if (!v || !isNonEmpty(v.video_title)) return false;
      const mode = resolveVideoPlayback(v, previewMode).mode;
      return previewMode || mode !== 'none';
    });
  const hasVideo = isSectionToggleEnabled('video') && rawVideos.length > 0;

  // RSVP
  const [rsvpCode, setRsvpCode] = useState('');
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
  const rsvpCfg = (custom.rsvp || {}) as Record<string, any>;
  const rsvpDeadline = data.rsvpDeadline ?? rsvpCfg.rsvp_deadline ?? null;
  const hasRsvp = isSectionToggleEnabled('rsvp');
  const rsvpEvents = useMemo(() => visibleEvents.filter((ev) => ev.rsvpRequiredForEvent !== false), [visibleEvents]);

  useEffect(() => {
    if (data.unlockedHousehold) {
      setRsvpHousehold(data.unlockedHousehold);
      if (data.unlockedHousehold.householdName && !rsvpGuestName) {
        setRsvpGuestName(data.unlockedHousehold.householdName);
      }
    }
  }, [data.unlockedHousehold]);

  useEffect(() => {
    if (!rsvpEvents.length) return;
    setRsvpAttendance((prev) => {
      let changed = false;
      const next = { ...prev };
      rsvpEvents.forEach((ev) => {
        const k = ev.id || ev.name;
        if (k && next[k] === undefined) {
          next[k] = true;
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [rsvpEvents]);

  const mealOptionsKey = Array.isArray(rsvpCfg.meal_options)
    ? rsvpCfg.meal_options.join('\u0000')
    : '';
  useEffect(() => {
    if (!rsvpMeal) return;
    const validMeals = Array.isArray(rsvpCfg.meal_options)
      ? rsvpCfg.meal_options.filter((m: unknown) => typeof m === 'string' && m.trim().length > 0)
      : [];
    if (!validMeals.includes(rsvpMeal)) {
      setRsvpMeal('');
    }
  }, [mealOptionsKey, rsvpMeal]);

  const handleRsvpLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (previewMode) {
      setRsvpError('Preview mode is read-only. Publish invitation to test guest RSVP submissions.');
      return;
    }
    if (!data.slug) return;
    setRsvpBusy(true);
    setRsvpError('');
    try {
      const res = await api.post(`/api/public/invitations/${encodeURIComponent(data.slug)}/rsvp/lookup`, {
        code: rsvpCode.trim().toUpperCase(),
      });
      const hh = res.data.household;
      setRsvpHousehold(hh);
      setRsvpGuests(Math.max(1, hh?.maxGuests || 1));
      const initialAtt: Record<string, boolean> = {};
      rsvpEvents.forEach((ev) => {
        if (ev.id) initialAtt[ev.id] = true;
      });
      setRsvpAttendance(initialAtt);
    } catch (err: any) {
      setRsvpError(err?.response?.data?.message || t('gate.invalidError'));
    } finally {
      setRsvpBusy(false);
    }
  };

  const handleRsvpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedGuestName = (rsvpGuestName || rsvpHousehold?.householdName || '').trim();
    if (!resolvedGuestName && !rsvpHousehold) {
      setRsvpError('Please enter your full name to confirm your RSVP.');
      return;
    }
    if (previewMode) {
      setRsvpError('Preview mode is read-only. Publish your invitation to accept live guest RSVPs.');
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

  // Guest Info, Contacts, Guestbook, Footer
  const [openAccIdx, setOpenAccIdx] = useState<number>(0);
  const giCfg = (custom.guest_info || {}) as Record<string, any>;
  const infoBlocks: NormalizedInfoBlock[] = (Array.isArray(giCfg.info_blocks) ? giCfg.info_blocks : []).filter((b: any) => b && isNonEmpty(b.title) && isNonEmpty(b.body));
  const hasGuestInfo = isSectionToggleEnabled('guest_info') && infoBlocks.length > 0;

  const contactCfg = (custom.contact || {}) as Record<string, any>;
  const contacts: NormalizedContact[] = (Array.isArray(contactCfg.contacts) ? contactCfg.contacts : []).filter((c: any) => c && isNonEmpty(c.name));
  const hasContact = isSectionToggleEnabled('contact') && contacts.length > 0;

  const gbCfg = (custom.guestbook || {}) as Record<string, any>;
  const allowWishes = gbCfg.allow_guest_wishes !== false;

  const [wishName, setWishName] = useState('');
  const [wishRel, setWishRel] = useState('');
  const [wishMsg, setWishMsg] = useState('');
  const [wishStatus, setWishStatus] = useState('');
  const [localWishes, setLocalWishes] = useState<any[]>(() =>
    (Array.isArray(data.guestbookWishes) ? data.guestbookWishes : Array.isArray(custom.guestbook?.wishes) ? custom.guestbook.wishes : []).filter(
      (w: any) => w && w.approved !== false && isNonEmpty(w.message) && isNonEmpty(w.name)
    )
  );

  useEffect(() => {
    const incoming = Array.isArray(data.guestbookWishes)
      ? data.guestbookWishes
      : Array.isArray(custom.guestbook?.wishes)
      ? custom.guestbook.wishes
      : [];
    setLocalWishes(incoming.filter((w: any) => w && w.approved !== false && isNonEmpty(w.message) && isNonEmpty(w.name)));
  }, [data.guestbookWishes, custom.guestbook?.wishes]);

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

  const hasGuestbook = isSectionToggleEnabled('guestbook') && (allowWishes || localWishes.length > 0);
  const footerCfg = (custom.footer || {}) as Record<string, any>;
  const footerNames = isNonEmpty(footerCfg.footer_names) ? footerCfg.footer_names : coupleLine;
  const showBranding = footerCfg.show_platform_branding !== false;
  const footerSocialLinks = [
    { key: 'instagram', label: 'Instagram', url: safeHref(footerCfg.instagram_url) },
    { key: 'facebook', label: 'Facebook', url: safeHref(footerCfg.facebook_url) },
    { key: 'youtube', label: 'YouTube', url: safeHref(footerCfg.youtube_url) },
    { key: 'location', label: 'Venue Map', url: safeHref(footerCfg.location_url) },
  ].filter((item) => item.url !== '#');

  const baseNavItems = [
    hasWelcome ? { key: 'welcome', id: 'section-welcome', label: t('nav.welcome') } : null,
    hasFamily ? { key: 'family', id: 'section-family', label: t('nav.family') } : null,
    hasStory ? { key: 'story', id: 'section-story', label: t('nav.story') } : null,
    hasEvents ? { key: 'events', id: 'section-events', label: t('nav.events') } : null,
    hasGallery ? { key: 'gallery', id: 'section-gallery', label: t('nav.gallery') } : null,
    hasVideo ? { key: 'video', id: 'section-video', label: t('nav.video') } : null,
    hasRsvp ? { key: 'rsvp', id: 'section-rsvp', label: t('nav.rsvp') } : null,
    hasGuestInfo ? { key: 'guest_info', id: 'section-guest_info', label: t('nav.guest_info') } : null,
    hasContact ? { key: 'contact', id: 'section-contact', label: t('nav.contact') } : null,
    hasGuestbook ? { key: 'guestbook', id: 'section-guestbook', label: t('nav.guestbook') } : null,
  ].filter(Boolean) as Array<{ key: string; id: string; label: string }>;

  const navItems = useMemo(() => {
    if (!sectionOrder.length) return baseNavItems;
    const rank = new Map(sectionOrder.map((k, idx) => [k, idx]));
    return [...baseNavItems].sort((a, b) => {
      const ra = rank.has(a.key) ? rank.get(a.key)! : 999;
      const rb = rank.has(b.key) ? rank.get(b.key)! : 999;
      return ra - rb;
    });
  }, [baseNavItems, sectionOrder]);

  // Keyboard modal navigation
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

  const downloadIcs = (ev: any) =>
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
    });

  return {
    custom,
    brandName,
    previewMode,
    lang,
    t,
    themePreset,
    defaultTimezone,
    heroCfg,
    p1,
    p2,
    coupleLine,
    heroPhotoSrc,
    heroPhotoPosition,
    getImagePosition,
    getEventImagePosition,
    getMemberImagePosition,
    getMilestoneImagePosition,
    getGalleryImagePosition,
    getVideoImagePosition,
    curtainOpen,
    isOpeningDoor,
    handleOpenInvitation,
    mobileNavOpen,
    setMobileNavOpen,
    musicPlaying,
    toggleMusic,
    safeAudioUrl,
    musicTitle,
    visibleEvents,
    hasEvents,
    weddingDate,
    weddingCity,
    countdownCfg,
    countdownTargetMs,
    countdownParts,
    hasCountdown,
    welcomeCfg,
    welcomeMsgFallback,
    hasWelcome,
    familyCfg,
    familyMembers,
    compliments,
    p1Parents,
    p2Parents,
    hasP1,
    hasP2,
    hasFamily,
    storyCfg,
    storyParas,
    milestones,
    hasStory,
    galleryCfg,
    rawGalleryPhotos,
    rawAlbums,
    activeAlbum,
    setActiveAlbum,
    filteredPhotos,
    lightboxIdx,
    setLightboxIdx,
    hasGallery,
    videoCfg,
    rawVideos,
    activeVideo,
    setActiveVideo,
    hasVideo,
    rsvpCfg,
    rsvpDeadline,
    hasRsvp,
    rsvpEvents,
    rsvpCode,
    setRsvpCode,
    rsvpError,
    setRsvpError,
    rsvpBusy,
    rsvpHousehold,
    rsvpGuestName,
    setRsvpGuestName,
    rsvpEmail,
    setRsvpEmail,
    rsvpPhone,
    setRsvpPhone,
    rsvpAttending,
    setRsvpAttending,
    rsvpAttendance,
    setRsvpAttendance,
    rsvpGuests,
    setRsvpGuests,
    rsvpMeal,
    setRsvpMeal,
    rsvpAccom,
    setRsvpAccom,
    rsvpQuestionAns,
    setRsvpQuestionAns,
    rsvpMessage,
    setRsvpMessage,
    rsvpSubmitted,
    setRsvpSubmitted,
    handleRsvpLookup,
    handleRsvpSubmit,
    giCfg,
    infoBlocks,
    hasGuestInfo,
    openAccIdx,
    setOpenAccIdx,
    contactCfg,
    contacts,
    hasContact,
    gbCfg,
    allowWishes,
    wishName,
    setWishName,
    wishRel,
    setWishRel,
    wishMsg,
    setWishMsg,
    wishStatus,
    localWishes,
    handleWishSubmit,
    hasGuestbook,
    footerCfg,
    footerNames,
    showBranding,
    footerSocialLinks,
    navItems,
    downloadIcs,
    formatFriendlyDate,
    formatFriendlyTime,
    formatShortBadgeDate,
    formatEventTimeRange,
    resolveVideoPlayback,
    safeHref,
    isNonEmpty,
    unicodeInitial,
    occasion,
    isPairOccasion,
    celebrationAge,
    candleCount,
    soundEffectsEnabled,
    sectionOrder,
    isScrollableThumbnail: Boolean((data as any)?._thumbnailScrollable),
  };
}

export const useCelebrationState = useMasterWeddingState;

