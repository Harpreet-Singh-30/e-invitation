import { resolveMusicUrlWithDefault } from '@invitehub/shared';

export interface TemplateCouple {
  groom: string;
  bride: string;
  tagline?: string;
  nameOrder?: 'groom-first' | 'bride-first';
  story?: string | string[];
}

export interface TemplateEvent {
  id?: string;
  key: string;
  title: string;
  name?: string;
  subtitle?: string;
  quote?: string;
  date: string;
  eventDate?: string;
  time?: string;
  startTime?: string;
  endTime?: string;
  timeNote?: string;
  timezone?: string;
  venue: string;
  venueName?: string;
  address?: string;
  venueAddress?: string;
  venueCity?: string;
  venueAreaPublic?: string;
  hideFullAddressUntilRsvp?: boolean;
  addressLocked?: boolean;
  mapUrl?: string;
  mapLink?: string;
  description?: string;
  dressCode?: string;
  eventArtwork?: string;
  posterImageUrl?: string;
  rsvpRequiredForEvent?: boolean;
  showEvent?: boolean;
}

export interface TemplateData {
  id?: string;
  slug?: string;
  title?: string;
  language?: string;
  timezone?: string;
  themePresetKey?: string;
  visibilityMode?: string;
  rsvpDeadline?: string | null;
  couple: TemplateCouple;
  events: TemplateEvent[];
  derivedRsvpEventIds?: string[];
  gallery?: any[];
  music?: {
    enabled: boolean;
    trackId?: string;
    url?: string;
    title?: string;
    autoplay?: boolean;
  };
  message?: string;
  family?: string;
  familyInfo?: string;
  heroImage?: string;
  heroImageUrl?: string;
  story?: any;
  occasionType?: string;
  customFieldsJson?: Record<string, any>;
  guestbookWishes?: Array<{
    id?: string;
    name: string;
    relation?: string | null;
    message: string;
    createdAt?: string | Date;
    date?: string;
    approved?: boolean;
  }>;
  mediaAssets?: Array<any>;
  isPreview?: boolean;
  previewWatermark?: string | null;
  platformBrandName?: string;
  unlockedHousehold?: any;
  formChallengeToken?: string | null;
  onRefreshPublicData?: () => void | Promise<void>;
  previewOpened?: boolean;
  options?: {
    intro?: boolean;
  };
}

export interface AdaptInvitationInput {
  id?: string;
  slug?: string;
  title?: string | null;
  language?: string | null;
  timezone?: string | null;
  themePresetKey?: string | null;
  visibilityMode?: string | null;
  rsvpDeadline?: string | null;
  groomName?: string | null;
  brideName?: string | null;
  tagline?: string | null;
  welcomeMessage?: string | null;
  storyContent?: string | null;
  familyInfo?: string | null;
  events?: any[] | null;
  derivedRsvpEventIds?: string[] | null;
  occasionType?: string | null;
  musicUrl?: string | null;
  heroImageUrl?: string | null;
  customFieldsJson?: Record<string, any> | null;
  guestbookWishes?: any[] | null;
  mediaAssets?: any[] | null;
  isPreview?: boolean;
  previewWatermark?: string | null;
  platformBrandName?: string | null;
  unlockedHousehold?: any;
  formChallengeToken?: string | null;
  onRefreshPublicData?: () => void | Promise<void>;
  previewOpened?: boolean;
  options?: {
    intro?: boolean;
  };
}

/**
 * Helper to clean trailing words like 'Wedding', 'Marriage', 'Shaadi' from bride's extracted name
 */
function cleanExtractedName(raw: string): string {
  return raw
    .replace(/\s+(wedding|marriage|ceremony|shaadi|invitation|party|birthday|anniversary|shower)$/i, '')
    .trim();
}

/**
 * Extracts couple or honoree names from title or explicit inputs with full occasion awareness
 */
export function extractCoupleNames(
  title?: string | null,
  explicitGroom?: string | null,
  explicitBride?: string | null,
  occasionType?: string | null
): { groom: string; bride: string } {
  const isCoupleOccasion = !occasionType || occasionType === 'wedding' || occasionType === 'anniversary';

  // If both are explicitly provided, use them
  if (explicitGroom?.trim() && explicitBride?.trim()) {
    return {
      groom: explicitGroom.trim(),
      bride: explicitBride.trim(),
    };
  }

  if (explicitGroom?.trim()) {
    return {
      groom: explicitGroom.trim(),
      bride: explicitBride?.trim() || '', // Never fallback to 'Bride' for single celebrants!
    };
  }

  if (explicitBride?.trim()) {
    return {
      groom: explicitGroom?.trim() || '',
      bride: explicitBride.trim(),
    };
  }

  // Attempt extraction from title
  if (title?.trim()) {
    const trimmedTitle = title.trim();

    // Check for " & "
    if (trimmedTitle.includes('&')) {
      const parts = trimmedTitle.split('&');
      const groom = parts[0]?.trim();
      const bride = parts[1] ? cleanExtractedName(parts[1].trim()) : '';
      if (groom && bride) {
        return { groom, bride };
      }
    }

    // Check for " and "
    const andMatch = trimmedTitle.match(/\s+and\s+/i);
    if (andMatch && andMatch.index !== undefined) {
      const groom = trimmedTitle.substring(0, andMatch.index).trim();
      const bride = cleanExtractedName(trimmedTitle.substring(andMatch.index + andMatch[0].length).trim());
      if (groom && bride) {
        return { groom, bride };
      }
    }

    // Single name in title
    return {
      groom: cleanExtractedName(trimmedTitle),
      bride: '',
    };
  }

  return {
    groom: occasionType === 'wedding' ? 'Groom Name' : isCoupleOccasion ? 'Partner 1' : 'Host / Honoree',
    bride: occasionType === 'wedding' ? 'Bride Name' : isCoupleOccasion ? 'Partner 2' : '',
  };
}

/**
 * Adapts raw invitation / editor form state to the exact contract expected by wedding and multi-occasion templates
 */
export function adaptInvitationToTemplateData(input: AdaptInvitationInput): TemplateData {
  const custom = input.customFieldsJson || {};
  const heroObj = custom.hero || {};
  const { groom, bride } = extractCoupleNames(
    input.title,
    input.groomName || heroObj.partner1_name,
    input.brideName || heroObj.partner2_name,
    input.occasionType
  );
  const resolvedTz =
    input.timezone ||
    custom.settings?.timezone ||
    'Asia/Kolkata';

  // Combine message fields so that welcome message, story, and family info are all represented
  const messageParts: string[] = [];
  if (input.welcomeMessage?.trim()) {
    messageParts.push(input.welcomeMessage.trim());
  }
  if (input.storyContent?.trim()) {
    messageParts.push(input.storyContent.trim());
  }
  if (input.familyInfo?.trim()) {
    messageParts.push(`With love and blessings from: ${input.familyInfo.trim()}`);
  }

  const message = messageParts.length > 0
    ? messageParts.join('\n\n')
    : 'Join us in celebrating our special day! Your presence will make our celebration complete.';

  // Format events: preserve explicit arrays (including empty [] so 0 visible events collapses UI cleanly)
  let events: TemplateEvent[] = [];
  if (Array.isArray(input.events)) {
    events = input.events.map((e, idx) => {
      const rawDate = e.eventDate || e.date;
      let isoDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      if (rawDate) {
        const ymdMatch = /^(\d{4}-\d{2}-\d{2})/.exec(String(rawDate).trim());
        if (ymdMatch) {
          isoDate = `${ymdMatch[1]}T00:00:00.000Z`;
        } else {
          try {
            const parsed = new Date(rawDate);
            if (!isNaN(parsed.getTime())) {
              isoDate = parsed.toISOString();
            }
          } catch {
            // keep fallback
          }
        }
      }

      let timeStr = e.time;
      if (!timeStr && e.startTime) {
        if (typeof e.startTime === 'string') {
          if (e.startTime.includes('T')) {
            try {
              timeStr = new Date(e.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            } catch {
              timeStr = e.startTime;
            }
          } else {
            timeStr = e.startTime;
          }
        }
      }

      const rawName = e.name || e.title || `Celebration ${idx + 1}`;
      const slugKey = rawName.toLowerCase().replace(/[^a-z0-9]/g, '-');

      const venueStr = e.venueName || e.venue || 'Celebration Venue';
      const addressStr = e.venueAddress ?? e.address ?? undefined;
      const mapStr = e.mapLink || e.mapUrl || '#';

      return {
        id: e.id,
        key: slugKey || (idx === 0 ? 'wedding' : `event-${idx}`),
        title: rawName,
        name: rawName,
        subtitle: e.subtitle || undefined,
        quote: e.quote || undefined,
        date: isoDate,
        eventDate: isoDate.slice(0, 10),
        time: timeStr || undefined,
        startTime: timeStr || undefined,
        endTime: e.endTime || undefined,
        timeNote: e.timeNote || undefined,
        timezone: e.timezone || resolvedTz,
        venue: venueStr,
        venueName: venueStr,
        address: addressStr,
        venueAddress: addressStr,
        venueCity: e.venueCity || undefined,
        venueAreaPublic: e.venueAreaPublic || undefined,
        hideFullAddressUntilRsvp: Boolean(e.hideFullAddressUntilRsvp),
        addressLocked: Boolean(e.addressLocked),
        mapUrl: mapStr,
        mapLink: mapStr,
        description: e.description || undefined,
        dressCode: e.dressCode || undefined,
        eventArtwork: e.eventArtwork || 'wedding',
        posterImageUrl: e.posterImageUrl || e.event_poster_image || undefined,
        rsvpRequiredForEvent: e.rsvpRequiredForEvent !== false,
        showEvent: e.showEvent !== false,
        _origIndex: idx,
      } as TemplateEvent & { _origIndex?: number };
    });

    // For wedding templates, ensure at least one event has key 'wedding'
    if (!input.occasionType || input.occasionType === 'wedding') {
      const hasWeddingKey = events.some(e => e.key === 'wedding' || e.key.includes('wedding'));
      if (!hasWeddingKey && events.length > 0) {
        events[0].key = 'wedding';
      }
    }
  } else {
    // Default fallback event with future date
    const fallbackIso = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const isWedding = !input.occasionType || input.occasionType === 'wedding';
    const defaultTitle = input.occasionType === 'birthday'
      ? 'Birthday Celebration'
      : input.occasionType === 'anniversary'
      ? 'Anniversary Gala'
      : input.occasionType === 'party'
      ? 'Party Celebration'
      : input.occasionType === 'baby_shower'
      ? 'Baby Shower Ceremony'
      : input.occasionType === 'housewarming'
      ? 'Griha Pravesh & Housewarming'
      : 'Celebration Event';

    events = [
      {
        key: isWedding ? 'wedding' : (input.occasionType || 'main-event'),
        title: isWedding ? 'Wedding Ceremony' : defaultTitle,
        name: isWedding ? 'Wedding Ceremony' : defaultTitle,
        date: fallbackIso,
        eventDate: fallbackIso.slice(0, 10),
        time: '6:00 PM',
        startTime: '6:00 PM',
        venue: 'The Grand Ballroom',
        venueName: 'The Grand Ballroom',
        address: '456 Grand Avenue',
        venueAddress: '456 Grand Avenue',
        mapUrl: '#',
        mapLink: '#',
      },
    ];
  }

  const storyStr = input.storyContent?.trim() || undefined;
  const storyObj = storyStr
    ? {
        title: input.occasionType === 'birthday' ? 'The Journey' : 'Our Story',
        body: storyStr,
        text: storyStr,
        paragraphs: storyStr.split(/\n+/).map(p => p.trim()).filter(Boolean),
        chapters: [
          {
            title: input.occasionType === 'birthday' ? 'The Journey' : 'Our Story',
            date: '',
            text: storyStr,
          },
        ],
      }
    : undefined;

  const defaultTagline = input.occasionType === 'birthday'
    ? 'Celebrating another wonderful year of life, laughter & adventure'
    : input.occasionType === 'anniversary'
    ? 'Celebrating a journey of timeless love and togetherness'
    : input.occasionType === 'baby_shower'
    ? 'Welcoming our sweetest bundle of joy with love'
    : input.occasionType === 'housewarming'
    ? 'New home, new memories, auspicious beginnings'
    : input.occasionType === 'party'
    ? 'Join us for a night of music, cocktails & celebration'
    : bride && groom
    ? 'Two hearts, one love'
    : 'Join us in celebrating this special milestone';

  const rawCustomPhotos = Array.isArray(custom.gallery?.photos) ? custom.gallery.photos : [];
  const adaptedGallery = rawCustomPhotos
    .map((p: any, _origIndex: number) => {
      const src = typeof p === 'string' ? p : (p?.image || p?.src || p?.url || '');
      if (!src || typeof src !== 'string') return null;
      const caption = typeof p === 'object' ? (p.caption || p.alt || '') : '';
      return {
        id: typeof p === 'object' ? p.id : undefined,
        _origIndex,
        src,
        url: src,
        image: src,
        alt: caption,
        caption,
        album: typeof p === 'object' ? (p.album || '') : '',
      };
    })
    .filter(Boolean);

  return {
    id: input.id,
    slug: input.slug,
    title: input.title?.trim() || undefined,
    language: input.language || custom.settings?.language || 'en',
    timezone: resolvedTz,
    themePresetKey: input.themePresetKey || custom.settings?.theme_color || 'maroon-gold',
    visibilityMode: input.visibilityMode || 'PUBLIC_LINK',
    rsvpDeadline: input.rsvpDeadline ?? custom.rsvp?.rsvp_deadline ?? null,
    couple: {
      groom,
      bride,
      tagline: input.tagline?.trim() || heroObj.tagline?.trim() || defaultTagline,
      story: storyStr,
    },
    events,
    derivedRsvpEventIds: input.derivedRsvpEventIds || undefined,
    gallery: adaptedGallery as any[],
    music: (() => {
      const hasExplicitEmpty =
        input.musicUrl === '' ||
        (custom.settings && 'music_url' in custom.settings && !custom.settings.music_url && !input.musicUrl);
      const rawMusic = input.musicUrl ?? custom.settings?.music_url;
      const url = resolveMusicUrlWithDefault(
        rawMusic,
        input.slug || input.themePresetKey,
        { fillEmpty: !hasExplicitEmpty }
      );
      return url
        ? {
            enabled: true,
            trackId: url,
            url,
            title: custom.settings?.music_title || undefined,
            autoplay: Boolean(custom.settings?.music_autoplay),
          }
        : { enabled: false };
    })(),
    message,
    family: input.familyInfo?.trim() || undefined,
    familyInfo: input.familyInfo?.trim() || undefined,
    heroImage: input.heroImageUrl?.trim() || heroObj.hero_photo?.trim() || undefined,
    heroImageUrl: input.heroImageUrl?.trim() || heroObj.hero_photo?.trim() || undefined,
    story: storyObj,
    occasionType: input.occasionType || undefined,
    customFieldsJson: input.customFieldsJson || undefined,
    guestbookWishes: input.guestbookWishes || undefined,
    mediaAssets: input.mediaAssets || undefined,
    isPreview: Boolean(input.isPreview),
    previewWatermark: input.previewWatermark ?? null,
    platformBrandName: input.platformBrandName || 'InviteHub',
    unlockedHousehold: input.unlockedHousehold ?? null,
    formChallengeToken: input.formChallengeToken ?? null,
    onRefreshPublicData: input.onRefreshPublicData,
    ...(input.previewOpened !== undefined ? { previewOpened: input.previewOpened } : {}),
    ...(input.options !== undefined ? { options: input.options } : {}),
  };
}

