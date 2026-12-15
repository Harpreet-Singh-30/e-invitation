import { Suspense, useEffect, useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../lib/api';
import {
  FIELD_REGISTRY,
  INVITATION_SECTION_CONFIG,
  DEFAULT_INVITATION_QUOTAS,
  InvitationQuotas,
  ROYAL_WEDDING_DEFAULT_PRESETS,
  ThemePresetDefinition,
  RegistryFieldSpec,
  VISIBILITY_TO_TEMPLATE_MAP,
  VisibilityMode,
  applyOccasionFieldOverrides,
  getOccasionSampleData,
  getOccasionSectionConfig,
  getOccasionThemePresets,
  normalizeOccasionKey,
  resolveMusicUrlWithDefault,
} from '@invitehub/shared';
import { resolveTemplate, resolveDefaultTemplateForCategory } from '../templates/registry';
import { adaptInvitationToTemplateData } from '../templates/adapter';
import MobilePhoneMockup from '../components/MobilePhoneMockup';
import DesktopBrowserMockup from '../components/DesktopBrowserMockup';
import PaymentModal from '../components/PaymentModal';
import FieldControl from '../components/FieldControl';
import SectionToggle from '../components/SectionToggle';
import RepeaterControl from '../components/RepeaterControl';
import { getRepeaterFieldSpecs } from '../lib/repeaterFieldMap';

function formatDateForInput(val: any): string {
  if (!val) return '';
  if (typeof val === 'string') {
    const m = /^(\d{4}-\d{2}-\d{2})/.exec(val.trim());
    return m ? m[1] : val.slice(0, 10);
  }
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function deriveFlattenedAlbumPhotos(albums: any[]): any[] {
  if (!Array.isArray(albums)) return [];
  return albums.flatMap((album: any) =>
    Array.isArray(album?.photos)
      ? album.photos
          .filter((p: any) => p && (p.image || p.url))
          .map((p: any) => ({
            id: p.id,
            image: p.image || p.url,
            caption: p.caption || album.caption || '',
            album_id: album.id,
            album: album.album_name || '',
          }))
      : []
  );
}

function formatTimeForInput(val: any): string {
  if (!val) return '';
  if (typeof val === 'string') {
    if (/^\d{2}:\d{2}/.test(val)) return val.slice(0, 5);
    const d = new Date(val);
    if (!Number.isNaN(d.getTime())) {
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
    return '';
  }
  const d = new Date(val);
  return Number.isNaN(d.getTime())
    ? ''
    : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function dbEventToRepeaterItem(e: any): Record<string, any> {
  return {
    ...(e.id ? { id: e.id } : {}),
    event_name: e.event_name ?? e.name ?? '',
    event_subtitle: e.event_subtitle ?? e.subtitle ?? '',
    event_quote: e.event_quote ?? e.quote ?? '',
    event_date: formatDateForInput(e.event_date ?? e.eventDate),
    start_time: formatTimeForInput(e.start_time ?? e.startTime),
    end_time: formatTimeForInput(e.end_time ?? e.endTime),
    time_note: e.time_note ?? e.timeNote ?? '',
    timezone: e.timezone ?? 'Asia/Kolkata',
    venue_name: e.venue_name ?? e.venueName ?? '',
    venue_address: e.venue_address ?? e.venueAddress ?? '',
    venue_city: e.venue_city ?? e.venueCity ?? '',
    venue_area_public: e.venue_area_public ?? e.venueAreaPublic ?? '',
    hide_full_address_until_rsvp: Boolean(e.hide_full_address_until_rsvp ?? e.hideFullAddressUntilRsvp),
    google_maps_link: e.google_maps_link ?? e.mapLink ?? '',
    dress_code: e.dress_code ?? e.dressCode ?? '',
    event_description: e.event_description ?? e.description ?? '',
    event_artwork: e.event_artwork ?? e.eventArtwork ?? 'wedding',
    event_poster_image: e.event_poster_image ?? e.posterImageUrl ?? '',
    show_event: e.show_event ?? e.showEvent ?? true,
    rsvp_required_for_event: e.rsvp_required_for_event ?? e.rsvpRequiredForEvent ?? true,
  };
}

function repeaterItemToDbEvent(e: any, idx: number): Record<string, any> {
  return {
    ...(e.id ? { id: e.id } : {}),
    name: (e.event_name ?? e.name ?? '').trim() || `Event ${idx + 1}`,
    subtitle: e.event_subtitle ?? e.subtitle ?? null,
    quote: e.event_quote ?? e.quote ?? null,
    eventDate: formatDateForInput(e.event_date ?? e.eventDate) || new Date().toISOString().slice(0, 10),
    startTime: (e.start_time ?? e.startTime) || null,
    endTime: (e.end_time ?? e.endTime) || null,
    timeNote: (e.time_note ?? e.timeNote) || null,
    timezone: e.timezone || 'Asia/Kolkata',
    venueName: (e.venue_name ?? e.venueName) || null,
    venueAddress: (e.venue_address ?? e.venueAddress) || null,
    venueCity: (e.venue_city ?? e.venueCity) || null,
    venueAreaPublic: (e.venue_area_public ?? e.venueAreaPublic) || null,
    hideFullAddressUntilRsvp: Boolean(e.hide_full_address_until_rsvp ?? e.hideFullAddressUntilRsvp),
    mapLink: (e.google_maps_link ?? e.mapLink) || null,
    dressCode: (e.dress_code ?? e.dressCode) || null,
    description: (e.event_description ?? e.description) || null,
    eventArtwork: e.event_artwork ?? e.eventArtwork ?? 'wedding',
    posterImageUrl: (e.event_poster_image ?? e.posterImageUrl) || null,
    showEvent: e.show_event !== undefined ? Boolean(e.show_event) : e.showEvent !== false,
    rsvpRequiredForEvent:
      e.rsvp_required_for_event !== undefined ? Boolean(e.rsvp_required_for_event) : e.rsvpRequiredForEvent !== false,
    orderIndex: idx,
  };
}

function replaceSampleCoupleNames(
  val: unknown,
  sampleDefault: unknown,
  sampleHero: Record<string, any> | undefined,
  liveHero: Record<string, any> | undefined,
  isPair: boolean
): any {
  if (typeof val !== 'string') return val;
  const sampleP1 = typeof sampleHero?.partner1_name === 'string' ? sampleHero.partner1_name.trim() : '';
  const sampleP2 = typeof sampleHero?.partner2_name === 'string' ? sampleHero.partner2_name.trim() : '';
  const liveP1 = typeof liveHero?.partner1_name === 'string' ? liveHero.partner1_name.trim() : '';
  const liveP2 = typeof liveHero?.partner2_name === 'string' ? liveHero.partner2_name.trim() : '';
  const sep = isPair ? ' & ' : ' • ';
  const sampleCouple = [sampleP1, sampleP2].filter(Boolean).join(sep);
  const liveCouple = [liveP1, liveP2].filter(Boolean).join(sep);
  if (!liveCouple || !sampleCouple || liveCouple === sampleCouple) {
    return val;
  }
  if (sampleDefault !== undefined && val !== sampleDefault) {
    return val;
  }
  let out = val.split(sampleCouple).join(liveCouple);
  if (sampleP1 && liveP1) {
    if (sampleP2 && liveP2) {
      out = out.split(`${sampleP1}, ${sampleP2}`).join(`${liveP1}, ${liveP2}`);
    }
    out = out.split(sampleP1).join(liveP1);
  }
  if (sampleP2 && liveP2) {
    out = out.split(sampleP2).join(liveP2);
  }
  return out;
}

function resolveFullNameIfUntouched(
  currentFullName: unknown,
  sampleFullName: unknown,
  sampleShortName: unknown,
  liveShortName: unknown
): any {
  const sShort = typeof sampleShortName === 'string' ? sampleShortName.trim() : '';
  const lShort = typeof liveShortName === 'string' ? liveShortName.trim() : '';
  if (sShort && lShort && lShort !== sShort && currentFullName === sampleFullName) {
    return lShort;
  }
  return currentFullName;
}

export default function InvitationEditorV2() {
  const { id } = useParams<{ id: string }>();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Active section tab & studio state
  const [activeSection, setActiveSection] = useState<string>('hero');
  const [studioMode, setStudioMode] = useState<'studio' | 'split'>('studio');
  const [drawerOpen, setDrawerOpen] = useState<boolean>(true);
  const [scrollSignal, setScrollSignal] = useState<number>(0);

  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const [previewMode, setPreviewMode] = useState<'mobile' | 'desktop'>(() =>
    typeof window !== 'undefined' && window.innerWidth >= 1024 ? 'desktop' : 'mobile'
  );
  const [previewGateOpen, setPreviewGateOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<'form' | 'preview'>('preview');

  useEffect(() => {
    const handleResize = () => {
      setIsMobileViewport(window.innerWidth < 640);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Publication and payment state
  const [isPublished, setIsPublished] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  // Form state: customFieldsJson structure + core fields
  const [invitationTitle, setInvitationTitle] = useState('');
  const [urlSlug, setUrlSlug] = useState('');
  const [customFieldsJson, setCustomFieldsJson] = useState<Record<string, any>>({});
  const [visibleSections, setVisibleSections] = useState<Record<string, boolean>>({});
  const [events, setEvents] = useState<any[]>([]);
  const [guestbookWishes, setGuestbookWishes] = useState<any[]>([]);

  // Template/theme data
  const [templateIdentifier, setTemplateIdentifier] = useState('');
  const [themeSlug, setThemeSlug] = useState('');
  const [occasionType, setOccasionType] = useState('wedding');
  const [quotas, setQuotas] = useState<InvitationQuotas>(DEFAULT_INVITATION_QUOTAS);
  const [themePresets, setThemePresets] = useState<ThemePresetDefinition[]>(
    ROYAL_WEDDING_DEFAULT_PRESETS
  );

  const occasionSections = useMemo(
    () => getOccasionSectionConfig(occasionType),
    [occasionType]
  );
  const occasionFields = useMemo(
    () => applyOccasionFieldOverrides(FIELD_REGISTRY, occasionType),
    [occasionType]
  );
  const occasionSample = useMemo(
    () => getOccasionSampleData(occasionType, themeSlug),
    [occasionType, themeSlug]
  );

  useEffect(() => {
    loadInvitation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const loadInvitation = async () => {
    try {
      setLoading(true);
      setError('');

      const response = await api.get(`/api/host/invitations/${id}`);
      const invitation = response.data.invitation;

      // Load core fields
      setInvitationTitle(invitation.title || '');
      setUrlSlug(invitation.slug || '');
      setIsPublished(Boolean(invitation.isPublished));
      const rawOccasion = invitation.occasionType || invitation.eventType || 'wedding';
      const normalizedOcc = normalizeOccasionKey(rawOccasion);
      const resolvedThemeSlug = invitation.theme?.slug || '';
      setOccasionType(normalizedOcc);
      setThemeSlug(resolvedThemeSlug);

      // Load customFieldsJson & hydrate top-level settings/hero fallbacks cleanly for THIS occasion
      const rawCustom = invitation.customFieldsJson || {};
      const visibilityTemplateVal =
        rawCustom.settings?.visibility ||
        (invitation.visibilityMode && VISIBILITY_TO_TEMPLATE_MAP[invitation.visibilityMode as VisibilityMode]) ||
        'public';
      const loadedSample = getOccasionSampleData(normalizedOcc, resolvedThemeSlug);
      const sampleCfLoad = loadedSample.customFields as Record<string, any>;
      const resolvedOccasionPresets =
        invitation.theme?.archetypeTokenPresetsJson?.presets ||
        getOccasionThemePresets(normalizedOcc, resolvedThemeSlug);
      const fallbackPresetId = resolvedOccasionPresets[0]?.id || 'maroon-gold';
      // Respect explicitly empty arrays (`[]`) when a host deletes all items; only use samples if unset (undefined/null).
      const resolveArr = (arr: any, fallback: any) => (Array.isArray(arr) ? arr : fallback ?? []);
      const isPairLoad =
        normalizedOcc === 'wedding' ||
        normalizedOcc === 'engagement' ||
        normalizedOcc === 'anniversary' ||
        normalizedOcc === 'baby_shower';
      const loadedHeroNames = {
        partner1_name: rawCustom.hero?.partner1_name || invitation.groomName || sampleCfLoad.hero?.partner1_name || '',
        partner2_name: rawCustom.hero?.partner2_name || invitation.brideName || sampleCfLoad.hero?.partner2_name || '',
      };
      const adaptLoadStr = (val: unknown, sampleDef?: unknown) =>
        replaceSampleCoupleNames(val, sampleDef, sampleCfLoad.hero, loadedHeroNames, isPairLoad);
      const rawWelcomeClosing =
        rawCustom.welcome?.closing_note !== undefined
          ? rawCustom.welcome.closing_note
          : sampleCfLoad.welcome?.closing_note;
      const rawStoryText =
        rawCustom.story?.story_text !== undefined
          ? rawCustom.story.story_text
          : invitation.storyContent || sampleCfLoad.story?.story_text || '';
      const rawGuestbookSub =
        rawCustom.guestbook?.guestbook_subtitle !== undefined
          ? rawCustom.guestbook.guestbook_subtitle
          : sampleCfLoad.guestbook?.guestbook_subtitle;
      const rawVideosLoad = resolveArr(rawCustom.video?.videos, sampleCfLoad.video?.videos).map(
        (v: any, idx: number) => ({
          ...v,
          video_title: adaptLoadStr(v?.video_title, sampleCfLoad.video?.videos?.[idx]?.video_title),
        })
      );
      const loadedFull1 =
        rawCustom.hero?.partner1_full_name !== undefined
          ? rawCustom.hero.partner1_full_name
          : sampleCfLoad.hero?.partner1_full_name;
      const loadedFull2 =
        rawCustom.hero?.partner2_full_name !== undefined
          ? rawCustom.hero.partner2_full_name
          : sampleCfLoad.hero?.partner2_full_name;
      const hydratedFull1 = resolveFullNameIfUntouched(
        loadedFull1,
        sampleCfLoad.hero?.partner1_full_name,
        sampleCfLoad.hero?.partner1_name,
        loadedHeroNames.partner1_name
      );
      const hydratedFull2 = resolveFullNameIfUntouched(
        loadedFull2,
        sampleCfLoad.hero?.partner2_full_name,
        sampleCfLoad.hero?.partner2_name,
        loadedHeroNames.partner2_name
      );
      const loadedFlatPhotos = resolveArr(rawCustom.gallery?.photos, sampleCfLoad.gallery?.photos);
      const rawAlbums = resolveArr(rawCustom.gallery?.albums, sampleCfLoad.gallery?.albums);
      const hydratedAlbums = rawAlbums.map((alb: any) => {
        if (Array.isArray(alb?.photos)) return alb;
        const matching = loadedFlatPhotos
          .filter(
            (p: any) =>
              (alb?.id && p?.album_id === alb.id) ||
              (alb?.album_name && p?.album === alb.album_name)
          )
          .map((p: any) => ({
            id: p.id,
            image: p.image,
            caption: p.caption || '',
          }));
        return {
          ...alb,
          photos:
            matching.length > 0
              ? matching
              : alb?.cover_photo
              ? [{ image: alb.cover_photo, caption: alb.caption || '' }]
              : [],
        };
      });
      const loadedCustomFields: Record<string, any> = {
        ...rawCustom,
        settings: {
          ...(sampleCfLoad.settings || {}),
          ...(rawCustom.settings || {}),
          timezone: rawCustom.settings?.timezone || 'Asia/Kolkata',
          language: rawCustom.settings?.language || invitation.language || 'en',
          visibility: visibilityTemplateVal,
          password: '',
          allow_search_indexing:
            rawCustom.settings?.allow_search_indexing ?? Boolean(invitation.allowSearchIndexing),
          theme_color:
            rawCustom.settings?.theme_color || invitation.themePresetKey || fallbackPresetId,
          music_url: resolveMusicUrlWithDefault(
            rawCustom.settings?.music_url ?? invitation.musicUrl ?? sampleCfLoad.settings?.music_url,
            resolvedThemeSlug || normalizedOcc
          ),
        },
        hero: {
          ...(sampleCfLoad.hero || {}),
          ...(rawCustom.hero || {}),
          partner1_name: loadedHeroNames.partner1_name,
          partner2_name: loadedHeroNames.partner2_name,
          partner1_full_name: hydratedFull1,
          partner2_full_name: hydratedFull2,
          tagline: rawCustom.hero?.tagline || invitation.tagline || sampleCfLoad.hero?.tagline || '',
          hero_photo: rawCustom.hero?.hero_photo || invitation.heroImageUrl || sampleCfLoad.hero?.hero_photo || '',
        },
        countdown: {
          ...(sampleCfLoad.countdown || {}),
          ...(rawCustom.countdown || {}),
        },
        welcome: {
          ...(sampleCfLoad.welcome || {}),
          ...(rawCustom.welcome || {}),
          welcome_message: rawCustom.welcome?.welcome_message || invitation.welcomeMessage || sampleCfLoad.welcome?.welcome_message || '',
          closing_note: adaptLoadStr(rawWelcomeClosing, sampleCfLoad.welcome?.closing_note),
        },
        story: {
          ...(sampleCfLoad.story || {}),
          ...(rawCustom.story || {}),
          story_text: adaptLoadStr(rawStoryText, sampleCfLoad.story?.story_text),
          milestones: resolveArr(rawCustom.story?.milestones, sampleCfLoad.story?.milestones),
        },
        family: {
          ...(sampleCfLoad.family || {}),
          ...(rawCustom.family || {}),
          request_line: rawCustom.family?.request_line !== undefined ? rawCustom.family.request_line : (invitation.familyInfo || sampleCfLoad.family?.request_line || ''),
          with_best_compliments_from: resolveArr(rawCustom.family?.with_best_compliments_from, sampleCfLoad.family?.with_best_compliments_from),
          family_members: resolveArr(rawCustom.family?.family_members, sampleCfLoad.family?.family_members),
        },
        events_section: {
          ...(sampleCfLoad.events_section || {}),
          ...(rawCustom.events_section || {}),
        },
        gallery: {
          ...(sampleCfLoad.gallery || {}),
          ...(rawCustom.gallery || {}),
          albums: hydratedAlbums,
          photos: deriveFlattenedAlbumPhotos(hydratedAlbums),
        },
        video: {
          ...(sampleCfLoad.video || {}),
          ...(rawCustom.video || {}),
          videos: rawVideosLoad,
        },
        guest_info: {
          ...(sampleCfLoad.guest_info || {}),
          ...(rawCustom.guest_info || {}),
          info_blocks: resolveArr(rawCustom.guest_info?.info_blocks, sampleCfLoad.guest_info?.info_blocks),
        },
        contact: {
          ...(sampleCfLoad.contact || {}),
          ...(rawCustom.contact || {}),
          contacts: resolveArr(rawCustom.contact?.contacts, sampleCfLoad.contact?.contacts),
        },
        guestbook: {
          ...(sampleCfLoad.guestbook || {}),
          ...(rawCustom.guestbook || {}),
          guestbook_subtitle: adaptLoadStr(rawGuestbookSub, sampleCfLoad.guestbook?.guestbook_subtitle),
        },
        footer: (() => {
          const isPairOcc =
            normalizedOcc === 'wedding' ||
            normalizedOcc === 'engagement' ||
            normalizedOcc === 'anniversary' ||
            normalizedOcc === 'baby_shower';
          const loadedP1 =
            rawCustom.hero?.partner1_name || invitation.groomName || sampleCfLoad.hero?.partner1_name || '';
          const loadedP2 =
            rawCustom.hero?.partner2_name || invitation.brideName || sampleCfLoad.hero?.partner2_name || '';
          const loadedCouple = [loadedP1, loadedP2]
            .filter((x: unknown) => typeof x === 'string' && x.trim().length > 0)
            .join(isPairOcc ? ' & ' : ' • ');
          const sampleFooterNames = sampleCfLoad.footer?.footer_names || '';
          const rawFooterNames = rawCustom.footer?.footer_names;
          const hydratedFooterNames =
            rawFooterNames && rawFooterNames !== sampleFooterNames
              ? rawFooterNames
              : loadedCouple || rawFooterNames || sampleFooterNames || '';
          return {
            ...(sampleCfLoad.footer || {}),
            ...(rawCustom.footer || {}),
            footer_names: hydratedFooterNames,
          };
        })(),
        rsvp: {
          ...(sampleCfLoad.rsvp || {}),
          ...(rawCustom.rsvp || {}),
          rsvp_deadline:
            rawCustom.rsvp?.rsvp_deadline || formatDateForInput(invitation.rsvpDeadline) || sampleCfLoad.rsvp?.rsvp_deadline || '',
        },
        image_positions: rawCustom.image_positions && typeof rawCustom.image_positions === 'object' ? rawCustom.image_positions : {},
      };
      setCustomFieldsJson(loadedCustomFields);

      // Load visible_sections
      const loadedVisibleSections = loadedCustomFields.visible_sections || {};
      setVisibleSections(loadedVisibleSections);

      // Load events (stored separately at root level, normalized to repeater snake_case keys)
      const loadedEvents = (invitation.events || []).length > 0
        ? (invitation.events || []).map(dbEventToRepeaterItem)
        : loadedSample.events.map(dbEventToRepeaterItem);
      setEvents(loadedEvents);
      setGuestbookWishes(Array.isArray(invitation.guestbookWishes) ? invitation.guestbookWishes : []);

      // Load template identifier
      const resolvedIdentifier =
        invitation.theme?.templateComponent ||
        invitation.theme?.slug ||
        invitation.theme?.id ||
        resolveDefaultTemplateForCategory(normalizedOcc) ||
        'imperial-burgundy';
      setTemplateIdentifier(resolvedIdentifier);

      // Load curated presets for this template & occasion
      setThemePresets(resolvedOccasionPresets);

      // Load quotas (use defaults for now, could come from API)
      setQuotas(DEFAULT_INVITATION_QUOTAS);
    } catch (err: any) {
      console.error('Load invitation error:', err);
      if (err.response?.status === 404) {
        setError('Invitation not found or you do not have permission to edit it');
      } else {
        setError(err.response?.data?.message || 'Failed to load invitation');
      }
    } finally {
      setLoading(false);
    }
  };

  // Helper: Get field value from nested customFieldsJson structure
  const getFieldValue = (fieldKey: string): any => {
    const parts = fieldKey.split('.');
    let current: any = customFieldsJson;
    for (const part of parts) {
      if (current === undefined || current === null) return undefined;
      current = current[part];
    }
    return current;
  };

  // Helper: Set field value in nested customFieldsJson structure (functional update)
  const setFieldValue = (fieldKey: string, value: any) => {
    const parts = fieldKey.split('.');
    setCustomFieldsJson((prev) => {
      const updated: Record<string, any> = { ...prev };
      let current: Record<string, any> = updated;

      for (let i = 0; i < parts.length - 1; i++) {
        const part = parts[i];
        current[part] =
          current[part] && typeof current[part] === 'object' ? { ...current[part] } : {};
        current = current[part];
      }

      current[parts[parts.length - 1]] = value;
      return updated;
    });
  };

  // Helper: Handle section toggle
  const handleSectionToggle = (sectionKey: string, visible: boolean) => {
    setVisibleSections((prev) => ({ ...prev, [sectionKey]: visible }));
  };

  // Select section in Visual Studio (opens drawer, reveals inner content, optionally scrolls preview)
  const handleSelectSection = (sectionKey: string, shouldScroll = true) => {
    const validKey = INVITATION_SECTION_CONFIG.some((s) => s.key === sectionKey) ? sectionKey : 'hero';
    setActiveSection(validKey);
    setDrawerOpen(true);
    setMobileTab('form');
    if (validKey !== 'settings' && !previewGateOpen) {
      setPreviewGateOpen(true);
    }
    if (shouldScroll) {
      setScrollSignal((n) => n + 1);
    }
  };

  const handleSave = async (): Promise<boolean> => {
    try {
      setSaving(true);
      setError('');
      setSuccess('');

      const settingsObj = customFieldsJson.settings || {};
      const heroObj = customFieldsJson.hero || {};
      const rsvpObj = customFieldsJson.rsvp || {};
      const welcomeObj = customFieldsJson.welcome || {};
      const storyObj = customFieldsJson.story || {};
      const rawPassword = typeof settingsObj.password === 'string' ? settingsObj.password.trim() : '';

      // Strip write-only password, schema-excluded keys, and legacy placeholder keys before sending customFieldsJson
      const { password: _omittedPwd, visibility: _omittedVis, allow_search_indexing: _omittedIdx, ...cleanSettings } =
        settingsObj;
      const { videos: _legacyVideos, hospitality: _legacyHospitality, ...restCustomFields } = customFieldsJson;

      const syncedAlbums = Array.isArray(restCustomFields.gallery?.albums)
        ? restCustomFields.gallery.albums
        : [];
      const syncedPhotos = Array.isArray(restCustomFields.gallery?.albums)
        ? deriveFlattenedAlbumPhotos(syncedAlbums)
        : restCustomFields.gallery?.photos || [];

      const updatedCustomFields: Record<string, any> = {
        ...restCustomFields,
        ...(restCustomFields.gallery
          ? {
              gallery: {
                ...restCustomFields.gallery,
                albums: syncedAlbums,
                photos: syncedPhotos,
              },
            }
          : {}),
        settings: cleanSettings,
        visible_sections: visibleSections,
      };

      const updates: any = {
        title: invitationTitle.trim() || 'Untitled Invitation',
        ...(heroObj.partner1_name !== undefined ? { groomName: heroObj.partner1_name || null } : {}),
        ...(heroObj.partner2_name !== undefined ? { brideName: heroObj.partner2_name || null } : {}),
        ...(heroObj.tagline !== undefined ? { tagline: heroObj.tagline || null } : {}),
        ...(heroObj.hero_photo !== undefined ? { heroImageUrl: heroObj.hero_photo || null } : {}),
        ...(settingsObj.music_url !== undefined ? { musicUrl: settingsObj.music_url || null } : {}),
        ...(welcomeObj.welcome_message !== undefined
          ? { welcomeMessage: welcomeObj.welcome_message || null }
          : {}),
        ...(typeof storyObj.story_text === 'string'
          ? { storyContent: storyObj.story_text || null }
          : {}),
        ...(settingsObj.language ? { language: settingsObj.language } : {}),
        ...(settingsObj.visibility ? { visibility: settingsObj.visibility } : {}),
        ...(settingsObj.theme_color ? { themePresetKey: settingsObj.theme_color } : {}),
        ...(settingsObj.allow_search_indexing !== undefined
          ? { allowSearchIndexing: Boolean(settingsObj.allow_search_indexing) }
          : {}),
        ...(rsvpObj.rsvp_deadline !== undefined
          ? { rsvpDeadline: rsvpObj.rsvp_deadline || null }
          : {}),
        ...(rawPassword ? { password: rawPassword } : {}),
        customFieldsJson: updatedCustomFields,
        events: events.map((e, idx) => repeaterItemToDbEvent(e, idx)),
      };

      const saveRes = await api.put(`/api/host/invitations/${id}`, updates);

      // Reload events from response
      if (Array.isArray(saveRes.data?.invitation?.events)) {
        setEvents(saveRes.data.invitation.events.map(dbEventToRepeaterItem));
      }
      if (rawPassword) {
        setFieldValue('settings.password', '');
      }

      setSuccess('Invitation changes saved successfully!');
      setTimeout(() => setSuccess(''), 4000);
      return true;
    } catch (err: any) {
      console.error('Save error:', err);
      setError(
        err.response?.data?.message ||
          err.response?.data?.details?.[0]?.message ||
          'Failed to save changes'
      );
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handlePublishClick = async () => {
    const visibleEvents = events.filter((e) => e.show_event !== false);
    if (visibleEvents.length < 1) {
      setError('At least 1 visible event is required to publish. Add or show an event under the Events tab.');
      return;
    }
    const saved = await handleSave();
    if (saved) {
      setPaymentModalOpen(true);
    }
  };

  // Mirror section visibility flags across both dbSectionKey (e.g. COUNTDOWN) and camel/snake key (e.g. countdown)
  // so every template obeys section toggles immediately in Live Preview.
  const mirroredVisibleSections = INVITATION_SECTION_CONFIG.reduce<Record<string, boolean>>((acc, sec) => {
    const dbKey = sec.dbSectionKey;
    const isVisible =
      (dbKey && visibleSections[dbKey] !== undefined ? visibleSections[dbKey] : visibleSections[sec.key]) ??
      sec.defaultEnabled;
    acc[sec.key] = isVisible;
    if (dbKey) acc[dbKey] = isVisible;
    return acc;
  }, { ...visibleSections });

  // Generate preview data synced cleanly from all live editor states,
  // falling back to sample section items for empty repeaters so every template's
  // components/sections render dynamically in Live Preview until customized.
  const previewSettings = (customFieldsJson.settings || {}) as Record<string, any>;
  const previewHero = (customFieldsJson.hero || {}) as Record<string, any>;
  const previewWelcome = (customFieldsJson.welcome || {}) as Record<string, any>;
  const previewStory = (customFieldsJson.story || {}) as Record<string, any>;
  const previewFamily = (customFieldsJson.family || {}) as Record<string, any>;
  const previewGallery = (customFieldsJson.gallery || {}) as Record<string, any>;
  const previewVideo = (customFieldsJson.video || {}) as Record<string, any>;
  const previewGuestInfo = (customFieldsJson.guest_info || {}) as Record<string, any>;
  const previewContact = (customFieldsJson.contact || {}) as Record<string, any>;
  const previewGuestbook = (customFieldsJson.guestbook || {}) as Record<string, any>;
  const previewRsvp = (customFieldsJson.rsvp || {}) as Record<string, any>;

  const sampleCf = occasionSample.customFields as Record<string, any>;
  const keepExplicitArray = (arr: any, fallback: any) => (Array.isArray(arr) ? arr : fallback ?? []);
  const previewAlbums = keepExplicitArray(previewGallery.albums, sampleCf.gallery?.albums);
  const previewGalleryPhotos = Array.isArray(previewGallery.albums)
    ? deriveFlattenedAlbumPhotos(previewAlbums)
    : keepExplicitArray(previewGallery.photos, sampleCf.gallery?.photos);

  const previewFooter = (customFieldsJson.footer || {}) as Record<string, any>;
  const previewIsPair =
    occasionType === 'wedding' ||
    occasionType === 'engagement' ||
    occasionType === 'anniversary' ||
    occasionType === 'baby_shower';
  const liveCoupleLabel = [previewHero.partner1_name, previewHero.partner2_name]
    .filter((v) => typeof v === 'string' && v.trim().length > 0)
    .join(previewIsPair ? ' & ' : ' • ');
  const sampleCoupleLabel = [sampleCf.hero?.partner1_name, sampleCf.hero?.partner2_name]
    .filter((v) => typeof v === 'string' && v.trim().length > 0)
    .join(previewIsPair ? ' & ' : ' • ');
  const adaptSampleText = (val: unknown, sampleDefault?: unknown): any =>
    replaceSampleCoupleNames(val, sampleDefault, sampleCf.hero, previewHero, previewIsPair);
  const footerWasUntouchedSample =
    previewFooter.footer_names === sampleCf.footer?.footer_names &&
    sampleCoupleLabel &&
    liveCoupleLabel &&
    liveCoupleLabel !== sampleCoupleLabel;
  const resolvedHeroFullName1 = resolveFullNameIfUntouched(
    previewHero.partner1_full_name,
    sampleCf.hero?.partner1_full_name,
    sampleCf.hero?.partner1_name,
    previewHero.partner1_name
  );
  const resolvedHeroFullName2 = resolveFullNameIfUntouched(
    previewHero.partner2_full_name,
    sampleCf.hero?.partner2_full_name,
    sampleCf.hero?.partner2_name,
    previewHero.partner2_name
  );

  const previewCustomFields = {
    ...customFieldsJson,
    hero: {
      ...(sampleCf.hero || {}),
      ...previewHero,
      partner1_full_name: resolvedHeroFullName1,
      partner2_full_name: resolvedHeroFullName2,
    },
    welcome: {
      ...(sampleCf.welcome || {}),
      ...previewWelcome,
      closing_note: adaptSampleText(previewWelcome.closing_note, sampleCf.welcome?.closing_note),
    },
    footer: {
      ...(sampleCf.footer || {}),
      ...previewFooter,
      footer_names: footerWasUntouchedSample
        ? liveCoupleLabel
        : previewFooter.footer_names || liveCoupleLabel,
    },
    story: {
      ...(sampleCf.story || {}),
      ...previewStory,
      story_text: adaptSampleText(previewStory.story_text, sampleCf.story?.story_text),
      milestones: keepExplicitArray(previewStory.milestones, sampleCf.story?.milestones),
    },
    guestbook: {
      ...(sampleCf.guestbook || {}),
      ...previewGuestbook,
      guestbook_subtitle: adaptSampleText(previewGuestbook.guestbook_subtitle, sampleCf.guestbook?.guestbook_subtitle),
    },
    family: {
      ...(sampleCf.family || {}),
      ...previewFamily,
      with_best_compliments_from: keepExplicitArray(
        previewFamily.with_best_compliments_from,
        sampleCf.family?.with_best_compliments_from
      ),
      family_members: keepExplicitArray(previewFamily.family_members, sampleCf.family?.family_members),
    },
    gallery: {
      ...(sampleCf.gallery || {}),
      ...previewGallery,
      albums: previewAlbums,
      photos: previewGalleryPhotos,
    },
    video: {
      ...(sampleCf.video || {}),
      ...previewVideo,
      videos: keepExplicitArray(previewVideo.videos, sampleCf.video?.videos).map((v: any, idx: number) => ({
        ...v,
        video_title: adaptSampleText(v?.video_title, sampleCf.video?.videos?.[idx]?.video_title),
      })),
    },
    guest_info: {
      ...(sampleCf.guest_info || {}),
      ...previewGuestInfo,
      info_blocks: keepExplicitArray(previewGuestInfo.info_blocks, sampleCf.guest_info?.info_blocks),
    },
    contact: {
      ...(sampleCf.contact || {}),
      ...previewContact,
      contacts: keepExplicitArray(previewContact.contacts, sampleCf.contact?.contacts),
    },
    rsvp: {
      ...(sampleCf.rsvp || {}),
      ...previewRsvp,
      meal_options: keepExplicitArray(previewRsvp.meal_options, sampleCf.rsvp?.meal_options),
    },
    settings: {
      ...previewSettings,
      visible_sections: mirroredVisibleSections,
    },
    visible_sections: mirroredVisibleSections,
  };

  const previewEvents =
    events.length > 0
      ? events.map((e, idx) => repeaterItemToDbEvent(e, idx))
      : ([...occasionSample.events] as any[]);

  const previewWishes =
    guestbookWishes.length > 0
      ? guestbookWishes
      : occasionSample.wishes.map((w: any) => ({
          ...w,
          message: adaptSampleText(String(w.message || '')),
        }));

  const previewData = adaptInvitationToTemplateData({
    id,
    title: invitationTitle,
    slug: urlSlug,
    occasionType,
    language: previewSettings.language,
    timezone: previewSettings.timezone,
    themePresetKey: previewSettings.theme_color,
    visibilityMode: previewSettings.visibility,
    rsvpDeadline: previewRsvp.rsvp_deadline || null,
    groomName: previewHero.partner1_name,
    brideName: previewHero.partner2_name,
    tagline: previewHero.tagline,
    welcomeMessage: previewWelcome.welcome_message,
    storyContent: previewStory.story_text || sampleCf.story?.story_text,
    familyInfo: previewFamily.request_line || sampleCf.family?.request_line,
    heroImageUrl: previewHero.hero_photo,
    musicUrl: previewSettings.music_url,
    customFieldsJson: previewCustomFields,
    events: previewEvents,
    guestbookWishes: previewWishes,
    isPreview: true,
    previewWatermark: 'Live Editor Preview',
    previewOpened: previewGateOpen,
    options: { intro: !previewGateOpen },
  });

  const resolvedTemplate = resolveTemplate(templateIdentifier);
  const TemplatePreview = resolvedTemplate?.component;

  // Group fields by section
  const fieldsBySection: Record<string, RegistryFieldSpec[]> = {};
  occasionFields.forEach((field) => {
    if (!fieldsBySection[field.section]) {
      fieldsBySection[field.section] = [];
    }
    fieldsBySection[field.section].push(field);
  });

  // Sort fields within each section by orderIndex
  Object.keys(fieldsBySection).forEach((section) => {
    fieldsBySection[section].sort((a, b) => a.orderIndex - b.orderIndex);
  });

  // Render field or repeater
  const updateImagePosition = (posKey: string, pos: string) => {
    setCustomFieldsJson((prev) => ({
      ...prev,
      image_positions: {
        ...(prev.image_positions || {}),
        [posKey]: pos,
      },
    }));
  };

  const deleteImagePositions = (posKeys: string[]) => {
    if (!posKeys.length) return;
    setCustomFieldsJson((prev) => {
      if (!prev.image_positions || typeof prev.image_positions !== 'object') return prev;
      const next = { ...prev.image_positions };
      let changed = false;
      for (const k of posKeys) {
        if (k in next) {
          delete next[k];
          changed = true;
        }
      }
      return changed ? { ...prev, image_positions: next } : prev;
    });
  };

  const renderField = (field: RegistryFieldSpec, isDisabled = false) => {
    // Album-managed photos live inside each Album card under gallery.albums (removes duplicate uploads)
    if (field.key === 'gallery.photos') {
      return null;
    }

    // Conditional UI: Show settings.password only when visibility === 'password'
    if (field.key === 'settings.password') {
      const visibilityMode = getFieldValue('settings.visibility');
      if (visibilityMode !== 'password') {
        return null; // Hide password field if not in password mode
      }
    }

    if (field.type === 'repeater') {
      const repeaterValue = field.key === 'events' ? events : getFieldValue(field.key);
      const repeaterSpecs = getRepeaterFieldSpecs(field.key, occasionType);

      return (
        <div key={field.key} className="col-span-full">
          <RepeaterControl
            field={field}
            value={repeaterValue || []}
            onChange={(newValue) => {
              if (field.key === 'events') {
                setEvents(newValue);
              } else {
                setFieldValue(field.key, newValue);
              }
            }}
            invitationId={id || ''}
            quotas={quotas}
            fieldSpecs={repeaterSpecs}
            disabled={isDisabled}
            imagePositions={customFieldsJson.image_positions || {}}
            onImagePositionChange={updateImagePosition}
            onImagePositionDelete={deleteImagePositions}
          />
        </div>
      );
    }

    // Handle theme preset selector specially
    if (field.key === 'settings.theme_color') {
      const themeOptions = themePresets.map((preset) => ({
        id: preset.id,
        label: preset.label,
      }));

      return (
        <div key={field.key}>
          <FieldControl
            field={field}
            value={getFieldValue(field.key) || field.defaultValue}
            onChange={(value) => setFieldValue(field.key, value)}
            invitationId={id || ''}
            enumOptions={themeOptions}
            disabled={isDisabled}
          />
          {/* Show color swatches */}
          <div className="flex flex-wrap gap-2 mt-2">
            {themePresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={isDisabled}
                onClick={() => setFieldValue(field.key, preset.id)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg border-2 transition ${
                  getFieldValue(field.key) === preset.id
                    ? 'border-rose-500 bg-rose-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
                title={preset.label}
              >
                <div
                  className="w-6 h-6 rounded-full border border-gray-300"
                  style={{ backgroundColor: preset.swatchPrimary }}
                ></div>
                <div
                  className="w-6 h-6 rounded-full border border-gray-300"
                  style={{ backgroundColor: preset.swatchAccent }}
                ></div>
                <span className="text-xs font-medium text-gray-700">{preset.label}</span>
              </button>
            ))}
          </div>
        </div>
      );
    }

    // Handle invitation title specially (maps to core field)
    if (field.key === 'settings.invitation_title') {
      return (
        <div key={field.key}>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            {field.label}
            {field.required && <span className="text-rose-600 ml-1">*</span>}
          </label>
          <input
            type="text"
            value={invitationTitle}
            onChange={(e) => setInvitationTitle(e.target.value)}
            disabled={isDisabled}
            minLength={field.limits?.minLength}
            maxLength={field.limits?.maxLength}
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent text-sm disabled:bg-gray-100 disabled:cursor-not-allowed"
            placeholder={field.label}
          />
          {field.helpText && <p className="text-xs text-gray-500 mt-1">{field.helpText}</p>}
        </div>
      );
    }

    // Handle URL slug specially
    if (field.key === 'settings.url_slug') {
      return (
        <div key={field.key}>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            {field.label}
            {field.required && <span className="text-rose-600 ml-1">*</span>}
          </label>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">{window.location.origin}/i/</span>
            <input
              type="text"
              value={urlSlug}
              readOnly
              className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg bg-gray-100 text-sm text-gray-600"
            />
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Slug is set during creation and cannot be changed.
          </p>
        </div>
      );
    }

    // Regular field
    const fieldVal = getFieldValue(field.key) ?? field.defaultValue;
    const positionsMap = customFieldsJson.image_positions || {};
    const imagePos =
      field.type === 'media_image'
        ? positionsMap[field.key] || (typeof fieldVal === 'string' && positionsMap[fieldVal]) || undefined
        : undefined;

    return (
      <div key={field.key}>
        <FieldControl
          field={field}
          value={fieldVal}
          onChange={(value) => {
            if (field.type === 'media_image' && fieldVal !== value) {
              deleteImagePositions([field.key]);
            }
            setFieldValue(field.key, value);
          }}
          invitationId={id || ''}
          disabled={isDisabled}
          imagePosition={imagePos}
          onImagePositionChange={
            field.type === 'media_image'
              ? (pos) => {
                  updateImagePosition(field.key, pos);
                  if (typeof fieldVal === 'string' && fieldVal) {
                    updateImagePosition(fieldVal, pos);
                  }
                }
              : undefined
          }
        />
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-rose-600 mx-auto mb-4"></div>
          <p className="text-gray-600 font-medium">Loading invitation editor...</p>
        </div>
      </div>
    );
  }

  const activeIdx = Math.max(
    0,
    occasionSections.findIndex((s) => s.key === activeSection)
  );
  const activeConfig = occasionSections[activeIdx] || occasionSections[0];
  const activeVisKey = activeConfig.dbSectionKey || activeConfig.key;
  const isSectionVisible = visibleSections[activeVisKey] ?? activeConfig.defaultEnabled;

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex flex-col overflow-x-clip">
      {/* Top Navbar */}
      <header className="bg-[#FFFDF9]/95 backdrop-blur-md border-b border-[#D4AF37]/35 sticky top-0 z-50 shadow-xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2 sm:space-x-3 min-w-0 flex-1">
            <Link
              to="/dashboard"
              className="text-[#0F2D56]/75 hover:text-[#0F2D56] transition flex items-center space-x-1 font-semibold text-sm shrink-0"
            >
              <svg className="w-4 h-4 text-[#D4AF37]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2.2}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
              <span className="hidden sm:inline">Dashboard</span>
            </Link>
            <span className="text-[#D4AF37]/45 shrink-0">|</span>
            <div className="flex items-center space-x-2 min-w-0 flex-1">
              <span className="font-serif font-bold text-[#0F2D56] truncate text-sm sm:text-base">
                {invitationTitle || 'Untitled Invitation'}
              </span>
              <span className="text-xs bg-[#F7CBD3]/25 text-[#0F2D56] border border-[#D4AF37]/40 px-2.5 py-0.5 rounded-full font-semibold hidden xl:inline-block shrink-0">
                {resolvedTemplate?.name || 'Template'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Workspace Mode Switcher (desktop) */}
            <div className="hidden lg:flex bg-[#F4F1EA] border border-[#D4AF37]/35 p-0.5 rounded-full text-xs font-medium">
              <button
                type="button"
                onClick={() => setStudioMode('studio')}
                className={`px-3 py-1.5 rounded-full transition cursor-pointer ${
                  studioMode === 'studio' ? 'bg-[#0F2D56] text-[#F3E5AB] shadow-sm font-semibold' : 'text-[#0F2D56]/70'
                }`}
              >
                ✨ In-Preview Studio
              </button>
              <button
                type="button"
                onClick={() => setStudioMode('split')}
                className={`px-3 py-1.5 rounded-full transition cursor-pointer ${
                  studioMode === 'split' ? 'bg-[#0F2D56] text-[#F3E5AB] shadow-sm font-semibold' : 'text-[#0F2D56]/70'
                }`}
              >
                ⊞ Classic Split
              </button>
            </div>

            {studioMode === 'studio' && (
              <button
                type="button"
                onClick={() => setDrawerOpen((v) => !v)}
                className={`hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                  drawerOpen
                    ? 'bg-[#F7CBD3]/30 text-[#0F2D56] border-[#D4AF37]'
                    : 'bg-[#FFFDF9] text-[#0F2D56] border-[#D4AF37]/45 hover:bg-[#FAF9F6]'
                }`}
              >
                <span>✏️</span>
                <span>{drawerOpen ? 'Hide Editor' : 'Open Editor'}</span>
              </button>
            )}

            {/* Publish & Pay OR Share Live Link + Manage Guests */}
            <Link
              to={`/invitations/${id}/manage`}
              className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 bg-[#0F2D56] hover:bg-[#1E4276] text-[#FAF9F6] rounded-full font-semibold text-xs sm:text-sm transition shadow-sm border border-[#D4AF37]/45 flex items-center space-x-1 whitespace-nowrap"
              title="Manage Guests & RSVPs"
            >
              <span>👥</span>
              <span className="hidden md:inline">Manage Guests</span>
              <span className="hidden sm:inline md:hidden">Guests</span>
            </Link>
            {isPublished ? (
              <button
                type="button"
                onClick={() => setShareModalOpen(true)}
                className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-full font-bold text-xs sm:text-sm transition shadow-sm flex items-center space-x-1 whitespace-nowrap"
              >
                <span className="hidden sm:inline">✓ Live •</span>
                <span>Share 🔗</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePublishClick}
                disabled={saving}
                className="px-2.5 sm:px-4 py-1.5 sm:py-2 bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] hover:brightness-105 text-[#0F2D56] font-bold rounded-full text-xs sm:text-sm transition shadow-gold-soft border border-[#F3E5AB] flex items-center space-x-1 disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                <span>🚀</span>
                <span>Publish</span>
              </button>
            )}

            {/* Save Button */}
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-2.5 sm:px-4 py-1.5 sm:py-2 bg-[#0F2D56] hover:bg-[#1E4276] text-[#F3E5AB] rounded-full font-semibold transition disabled:opacity-50 flex items-center space-x-1 text-xs sm:text-sm shadow-sm border border-[#D4AF37]/50 whitespace-nowrap cursor-pointer"
            >
              {saving ? (
                <>
                  <div className="animate-spin rounded-full h-3.5 w-3.5 border-b-2 border-[#F3E5AB]"></div>
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <span>💾</span>
                  <span>Save</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Dedicated Mobile Edit / Interactive Preview Segmented Bar */}
        <div className="lg:hidden border-t border-[#D4AF37]/25 bg-[#FAF9F6] px-3 py-1.5">
          <div className="grid grid-cols-2 gap-1 bg-[#EDE9DF] p-1 rounded-full text-xs font-semibold">
            <button
              type="button"
              onClick={() => setMobileTab('form')}
              className={`px-2 py-1.5 rounded-full transition flex items-center justify-center gap-1 min-w-0 ${
                mobileTab === 'form' ? 'bg-[#0F2D56] text-[#F3E5AB] shadow-sm' : 'text-[#0F2D56]/75'
              }`}
            >
              <span className="shrink-0">✏️</span>
              <span className="truncate">Edit · {activeConfig.label}</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('preview')}
              className={`px-2 py-1.5 rounded-full transition flex items-center justify-center gap-1 min-w-0 ${
                mobileTab === 'preview' ? 'bg-[#0F2D56] text-[#F3E5AB] shadow-sm' : 'text-[#0F2D56]/75'
              }`}
            >
              <span className="shrink-0">👁️</span>
              <span className="truncate">Interactive Preview</span>
            </button>
          </div>
        </div>
      </header>

      {/* Notifications */}
      {success && (
        <div className="bg-emerald-50 border-b border-emerald-200 text-emerald-800 px-4 py-2.5 text-center text-sm font-medium">
          ✅ {success}
        </div>
      )}
      {error && (
        <div className="bg-rose-50 border-b border-rose-200 text-rose-800 px-4 py-2.5 text-center text-sm font-medium">
          ❌ {error}
        </div>
      )}

      {/* Main Workspace */}
      {(() => {
        const renderSectionTabs = (compact = false) => (
          <div
            className={`bg-[#FFFDF9] rounded-2xl shadow-sm border border-[#D4AF37]/30 p-1.5 flex gap-1 overflow-x-auto no-scrollbar max-w-full ${
              compact ? 'flex-nowrap' : 'flex-nowrap lg:flex-wrap'
            }`}
          >
            {occasionSections.map((section) => {
              const sectionVisKey = section.dbSectionKey || section.key;
              const isEnabled = visibleSections[sectionVisKey] ?? section.defaultEnabled;
              return (
                <button
                  key={section.key}
                  type="button"
                  onClick={() => handleSelectSection(section.key, true)}
                  className={`flex-shrink-0 py-1.5 px-3 rounded-xl text-xs font-medium whitespace-nowrap transition flex items-center gap-1.5 cursor-pointer ${
                    activeSection === section.key
                      ? 'bg-[#0F2D56] text-[#F3E5AB] font-semibold shadow-sm ring-1 ring-[#D4AF37]'
                      : isEnabled
                      ? 'text-[#0F2D56]/80 hover:bg-[#FAF9F6]'
                      : 'text-[#4A5B78]/60 hover:bg-[#FAF9F6]'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isEnabled ? 'bg-emerald-500' : 'bg-gray-300'
                    }`}
                  />
                  <span>{section.label}</span>
                </button>
              );
            })}
          </div>
        );

        const renderInspectorCard = (isDrawer = false) => (
          <div
            className={`w-full min-w-0 bg-[#FFFDF9] rounded-2xl shadow-sm border border-[#D4AF37]/35 p-4 sm:p-6 space-y-4 sm:space-y-5 ${
              isDrawer ? 'lg:max-h-[calc(100vh-195px)] lg:overflow-y-auto lg:shadow-xl' : ''
            }`}
          >
            <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-2.5 sm:gap-3 border-b border-[#D4AF37]/20 pb-3.5 sm:pb-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <h2 className="text-base sm:text-lg font-serif font-bold text-[#0F2D56]">
                    {activeConfig.label}
                  </h2>
                  {activeConfig.minVisibleItemsToPublish &&
                    activeConfig.minVisibleItemsToPublish > 0 && (
                      <span className="text-[11px] bg-[#F7CBD3]/25 text-[#0F2D56] border border-[#D4AF37]/40 px-2 py-0.5 rounded-full font-semibold">
                        Min {activeConfig.minVisibleItemsToPublish} to publish
                      </span>
                    )}
                </div>
                {activeConfig.emptyBehavior && (
                  <p className="text-xs text-[#4A5B78] mt-1">{activeConfig.emptyBehavior}</p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <SectionToggle
                  compact
                  section={activeConfig}
                  visible={isSectionVisible}
                  onChange={(visible) => handleSectionToggle(activeVisKey, visible)}
                />
                {isDrawer && (
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    title="Collapse editor panel for full-screen preview"
                    className="hidden lg:inline-flex w-7 h-7 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-600 items-center justify-center text-xs"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            <div
              className={`${
                isDrawer ? 'flex' : 'flex lg:hidden'
              } items-center justify-between text-xs border-b border-gray-100 pb-3`}
            >
              <button
                type="button"
                disabled={activeIdx <= 0}
                onClick={() =>
                  activeIdx > 0 &&
                  handleSelectSection(occasionSections[activeIdx - 1].key, true)
                }
                className="px-2.5 py-1 rounded-md border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40"
              >
                ← Prev
              </button>
              <span className="text-[11px] text-gray-400 font-medium">
                Section {activeIdx + 1} of {occasionSections.length}
              </span>
              <button
                type="button"
                disabled={activeIdx >= occasionSections.length - 1}
                onClick={() =>
                  activeIdx < occasionSections.length - 1 &&
                  handleSelectSection(occasionSections[activeIdx + 1].key, true)
                }
                className="px-2.5 py-1 rounded-md border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40"
              >
                Next →
              </button>
            </div>

            {!isSectionVisible && !activeConfig.locked && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                This section is currently hidden on your invitation. Turn on the toggle in the top-right corner to show it to guests.
              </div>
            )}

            <div
              className={`grid grid-cols-1 gap-4 sm:gap-5 min-w-0 transition-opacity ${
                !isSectionVisible && !activeConfig.locked ? 'opacity-50' : ''
              }`}
            >
              {fieldsBySection[activeSection]?.map((field) => {
                const isMealList = field.key === 'rsvp.meal_options';
                const mealPrefDisabled =
                  isMealList && customFieldsJson.rsvp?.ask_meal_preference === false;
                return (
                  <div
                    key={field.key}
                    className={mealPrefDisabled ? 'opacity-60 transition-opacity' : undefined}
                  >
                    {renderField(field, !isSectionVisible && !activeConfig.locked)}
                    {mealPrefDisabled && (
                      <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-1.5">
                        Enable &ldquo;Ask Meal Preference&rdquo; above to display these meal choices in your RSVP form.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {activeSection === 'rsvp' && (
              <div className="mt-4 p-4 rounded-xl border border-gray-200 bg-gray-50 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-semibold text-gray-800">
                      Included RSVP Events
                    </h4>
                    <p className="text-[11px] text-gray-500">
                      Toggle which visible events guests can respond to in your RSVP section.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectSection('events', true)}
                    className="shrink-0 text-[11px] font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                  >
                    Manage Events →
                  </button>
                </div>
                {events.filter((ev) => ev.show_event !== false).length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {events.map((ev, idx) => {
                      if (ev.show_event === false) return null;
                      const included = ev.rsvp_required_for_event !== false;
                      return (
                        <button
                          key={ev.id || idx}
                          type="button"
                          onClick={() =>
                            setEvents((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, rsvp_required_for_event: !included }
                                  : item
                              )
                            )
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                            included
                              ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                              : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-100'
                          }`}
                        >
                          <span>{included ? '✓' : '+'}</span>
                          <span className="truncate max-w-[180px]">
                            {ev.event_name || `Event #${idx + 1}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[11px] text-gray-500">
                    Add visible events under the Events tab to let guests choose which functions they are attending.
                  </p>
                )}
              </div>
            )}

            {activeSection === 'settings' && (
              <div className="mt-5 p-4 rounded-xl border border-gray-200 bg-gray-50 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-gray-800">
                    Link Share Preview (WhatsApp / Social OG Card)
                  </span>
                  <span className="text-[11px] text-gray-500">
                    {customFieldsJson.settings?.share_image ? 'Using custom OG image' : 'Fallback: Hero photo'}
                  </span>
                </div>
                <div className="rounded-xl overflow-hidden border border-gray-200 bg-white shadow-sm">
                  {customFieldsJson.settings?.share_image || customFieldsJson.hero?.hero_photo ? (
                    <img
                      src={customFieldsJson.settings?.share_image || customFieldsJson.hero?.hero_photo}
                      alt="OG share preview"
                      className="w-full h-40 object-cover bg-gray-100"
                    />
                  ) : (
                    <div className="w-full h-28 bg-gray-100 flex items-center justify-center text-xs text-gray-400">
                      No preview image set yet
                    </div>
                  )}
                  <div className="p-3 space-y-1">
                    <div className="text-[11px] text-emerald-700 font-mono truncate">
                      {window.location.host}/i/{urlSlug || 'your-slug'}
                    </div>
                    <div className="text-sm font-semibold text-gray-900 truncate">
                      {invitationTitle || 'Your Invitation Title'}
                    </div>
                    <div className="text-xs text-gray-600 line-clamp-2">
                      {customFieldsJson.settings?.share_description ||
                        customFieldsJson.hero?.tagline ||
                        customFieldsJson.welcome?.welcome_message ||
                        'You are cordially invited to celebrate with us.'}
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-gray-500 leading-relaxed">
                  After saving &amp; publishing, paste your live <code className="text-gray-700">/i/{urlSlug}</code> link into{' '}
                  <span className="font-medium text-gray-700">opengraph.xyz</span> or WhatsApp to verify the live card.
                </p>
              </div>
            )}

            {activeSection === 'settings' && (
              <div className="mt-4 p-4 rounded-xl border border-gray-200 bg-gray-50 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-semibold text-gray-800">
                      Section Order &amp; Page Sequence
                    </h4>
                    <p className="text-[11px] text-gray-500">
                      Arrange how sections appear down the invitation page.
                    </p>
                  </div>
                  {Array.isArray(customFieldsJson.settings?.section_order) &&
                    customFieldsJson.settings.section_order.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setFieldValue('settings.section_order', undefined)}
                        className="text-[11px] font-medium text-rose-600 hover:text-rose-700 cursor-pointer"
                      >
                        Reset Default
                      </button>
                    )}
                </div>

                {(() => {
                  const defaultOrder = [
                    'welcome',
                    'family',
                    'story',
                    'events',
                    'gallery',
                    'video',
                    'rsvp',
                    'guest_info',
                    'contact',
                    'guestbook',
                  ];
                  const savedOrder: string[] = Array.isArray(customFieldsJson.settings?.section_order)
                    ? customFieldsJson.settings.section_order
                    : [];
                  const currentOrder: string[] = [];
                  for (const k of savedOrder) {
                    if (defaultOrder.includes(k) && !currentOrder.includes(k)) currentOrder.push(k);
                  }
                  for (const k of defaultOrder) {
                    if (!currentOrder.includes(k)) currentOrder.push(k);
                  }

                  const moveItem = (idx: number, delta: -1 | 1) => {
                    const targetIdx = idx + delta;
                    if (targetIdx < 0 || targetIdx >= currentOrder.length) return;
                    const next = [...currentOrder];
                    const [picked] = next.splice(idx, 1);
                    next.splice(targetIdx, 0, picked);
                    setFieldValue('settings.section_order', next);
                  };

                  return (
                    <div className="space-y-1.5">
                      {currentOrder.map((secKey, idx) => {
                        const meta = occasionSections.find((s) => s.key === secKey);
                        return (
                          <div
                            key={secKey}
                            className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-white border border-gray-200 text-xs"
                          >
                            <span className="font-medium text-gray-700">
                              {idx + 1}. {meta?.label || secKey}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveItem(idx, -1)}
                                className="px-2 py-0.5 rounded border border-gray-200 text-gray-600 hover:bg-gray-100 disabled:opacity-30 cursor-pointer"
                                aria-label={`Move ${meta?.label || secKey} up`}
                              >
                                ↑
                              </button>
                              <button
                                type="button"
                                disabled={idx === currentOrder.length - 1}
                                onClick={() => moveItem(idx, 1)}
                                className="px-2 py-0.5 rounded border border-gray-200 text-gray-600 hover:bg-gray-100 disabled:opacity-30 cursor-pointer"
                                aria-label={`Move ${meta?.label || secKey} down`}
                              >
                                ↓
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}

                {(occasionType || '').toLowerCase() === 'birthday' && (
                  <div className="pt-2 border-t border-gray-200">
                    <label className="block text-xs font-semibold text-gray-800 mb-1">
                      Interactive Cake Candles (1–12)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={Number(customFieldsJson.settings?.candle_count) || 5}
                      onChange={(e) => {
                        const n = Math.max(1, Math.min(12, Number(e.target.value) || 1));
                        setFieldValue('settings.candle_count', n);
                      }}
                      className="w-28 px-3 py-1.5 border border-gray-300 rounded-lg text-sm bg-white"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        );

        const renderPreviewStage = (fullHeight = false) => (
          <div className="w-full min-w-0 bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
            {/* Preview Toolbar */}
            <div className="bg-gray-900 text-white px-3 sm:px-4 py-2 sm:py-2.5 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center space-x-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0"></span>
                <span className="font-semibold text-[11px] sm:text-xs tracking-wider uppercase text-gray-200 truncate">
                  Interactive Live Preview
                </span>
                <span className="hidden xl:inline text-[11px] text-gray-400">
                  — hover &amp; click any section on the website to edit it
                </span>
              </div>

              <div className="flex items-center space-x-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewGateOpen((v) => !v)}
                  title={
                    previewGateOpen
                      ? 'Currently showing inner content — click to preview Cover Gate ("Open Invitation")'
                      : 'Currently showing Cover Gate ("Open Invitation") — click to jump to inner content'
                  }
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                    previewGateOpen
                      ? 'bg-emerald-900 text-emerald-300 border border-emerald-700'
                      : 'bg-amber-900 text-amber-300 border border-amber-700'
                  }`}
                >
                  {previewGateOpen ? '🔓 Content' : '🚪 Gate'}
                </button>

                <div className="hidden sm:flex bg-gray-800 p-0.5 rounded-lg space-x-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('mobile')}
                    className={`px-3 py-1 rounded transition ${
                      previewMode === 'mobile'
                        ? 'bg-rose-600 text-white font-medium shadow-sm'
                        : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    📱 Phone
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('desktop')}
                    className={`px-3 py-1 rounded transition ${
                      previewMode === 'desktop'
                        ? 'bg-rose-600 text-white font-medium shadow-sm'
                        : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    💻 Desktop
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:hidden bg-rose-50/90 border-b border-rose-100 px-3 py-1.5 text-[11px] text-rose-700 font-medium text-center">
              ✨ Tap any section inside the preview below to open its editor
            </div>

            {/* Preview Stage Container */}
            <div className="p-2 sm:p-5 bg-gray-100 flex justify-center items-center">
              {TemplatePreview ? (
                (isMobileViewport ? 'mobile' : previewMode) === 'mobile' ? (
                  <MobilePhoneMockup
                    height={fullHeight ? 760 : 720}
                    activeSection={activeSection}
                    scrollSignal={scrollSignal}
                    onSelectSection={(secKey) => handleSelectSection(secKey, false)}
                  >
                    <Suspense
                      fallback={
                        <div className="p-8 text-center text-xs text-gray-400">
                          Loading preview...
                        </div>
                      }
                    >
                      <TemplatePreview
                        key={`${templateIdentifier}-${previewGateOpen ? 'open' : 'gate'}`}
                        data={previewData}
                      />
                    </Suspense>
                  </MobilePhoneMockup>
                ) : (
                  <DesktopBrowserMockup
                    height={fullHeight ? 'calc(100vh - 250px)' : 720}
                    activeSection={activeSection}
                    scrollSignal={scrollSignal}
                    onSelectSection={(secKey) => handleSelectSection(secKey, false)}
                  >
                    <Suspense
                      fallback={
                        <div className="p-8 text-center text-xs text-gray-400">
                          Loading preview...
                        </div>
                      }
                    >
                      <TemplatePreview
                        key={`${templateIdentifier}-${previewGateOpen ? 'open' : 'gate'}`}
                        data={previewData}
                      />
                    </Suspense>
                  </DesktopBrowserMockup>
                )
              ) : (
                <div className="p-8 text-center text-gray-500">
                  <div className="text-4xl mb-3">⚠️</div>
                  <p className="font-semibold text-gray-700">
                    Template Preview Not Available
                  </p>
                  <p className="text-xs text-gray-400 mt-2">{templateIdentifier || '(none)'}</p>
                </div>
              )}
            </div>
          </div>
        );

        return (
          <div className="max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-4 flex-1 w-full min-w-0 space-y-3 sm:space-y-4">
            {studioMode === 'studio' ? (
              <>
                {/* Top Quick Section Jump Rail */}
                {renderSectionTabs(true)}

                <div className="flex flex-col lg:flex-row gap-5 items-start">
                  {/* Contextual Slide-Over Inspector Drawer */}
                  {drawerOpen && (
                    <div
                      className={`w-full lg:w-[410px] xl:w-[440px] shrink-0 ${
                        mobileTab === 'preview' ? 'hidden lg:block' : 'block'
                      }`}
                    >
                      {renderInspectorCard(true)}
                    </div>
                  )}

                  {/* Full-Stage Interactive Preview Canvas */}
                  <div
                    className={`flex-1 min-w-0 w-full ${
                      mobileTab === 'form' ? 'hidden lg:block' : 'block'
                    }`}
                  >
                    {renderPreviewStage(true)}
                  </div>
                </div>
              </>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div
                  className={`lg:col-span-6 xl:col-span-6 space-y-6 ${
                    mobileTab === 'preview' ? 'hidden lg:block' : 'block'
                  }`}
                >
                  {renderSectionTabs(false)}
                  {renderInspectorCard(false)}
                </div>
                <div
                  className={`lg:col-span-6 xl:col-span-6 sticky top-20 ${
                    mobileTab === 'form' ? 'hidden lg:block' : 'block'
                  }`}
                >
                  {renderPreviewStage(false)}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Payment Gateway Modal */}
      <PaymentModal
        isOpen={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        invitationId={id || ''}
        invitationTitle={invitationTitle || 'Celebration Invitation'}
        invitationSlug={urlSlug || ''}
        occasionType={occasionType}
        onPaymentSuccess={() => {
          setIsPublished(true);
          setSuccess('🎉 Payment verified! Your invitation is now live.');
        }}
      />

      {/* Share Modal */}
      {shareModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2D56]/45 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Share Your Invitation"
          onClick={() => setShareModalOpen(false)}
        >
          <div
            className="relative w-full max-w-lg bg-[#FFFDF9] border border-[#D4AF37]/45 rounded-3xl shadow-[0_24px_60px_-15px_rgba(15,45,86,0.28)] text-[#0F2D56] overflow-hidden animate-scaleIn"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-80 h-24 bg-gradient-to-b from-[#D4AF37]/15 via-[#F7CBD3]/20 to-transparent blur-2xl pointer-events-none" />

            <div className="px-6 pt-5 pb-4 border-b border-[#D4AF37]/25 bg-[#FAF9F6]/75 flex justify-between items-center relative z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#DFBA52] to-[#B58E24] text-[#0F2D56] border border-[#F3E5AB] flex items-center justify-center text-lg shadow-xs">
                  💌
                </div>
                <div>
                  <h3 className="font-serif font-bold text-[#0F2D56] text-base sm:text-lg">
                    Share Your Invitation
                  </h3>
                  <p className="text-xs text-[#4A5B78]">
                    Copy your live URL or preview link card below
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShareModalOpen(false)}
                aria-label="Close share modal"
                className="w-8 h-8 rounded-full bg-white hover:bg-[#FAF9F6] border border-[#D4AF37]/40 text-[#4A5B78] hover:text-[#0F2D56] flex items-center justify-center text-sm transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4 relative z-10">
              <div className="p-4 bg-[#FAF9F6] border border-[#D4AF37]/35 rounded-2xl">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#B58E24] mb-1.5">
                  Public Invitation Link
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={`${window.location.origin}/i/${urlSlug}`}
                    className="flex-1 min-w-0 bg-white border border-[#D4AF37]/35 text-[#0F2D56] font-mono text-xs px-3 py-2.5 rounded-xl select-all focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(`${window.location.origin}/i/${urlSlug}`);
                      setShareCopied(true);
                      setTimeout(() => setShareCopied(false), 2500);
                    }}
                    className={`shrink-0 px-4 py-2.5 rounded-full text-xs font-bold transition cursor-pointer ${
                      shareCopied
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#0F2D56] text-[#F3E5AB] hover:bg-[#1E4276]'
                    }`}
                  >
                    {shareCopied ? '✓ Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <div className="rounded-2xl overflow-hidden border border-[#D4AF37]/35 bg-[#FAF9F6]">
                {customFieldsJson.settings?.share_image || customFieldsJson.hero?.hero_photo ? (
                  <img
                    src={customFieldsJson.settings?.share_image || customFieldsJson.hero?.hero_photo}
                    alt="Link share preview"
                    className="w-full h-36 object-cover bg-[#F4F1EA]"
                    style={{
                      objectPosition: customFieldsJson.settings?.share_image
                        ? customFieldsJson.image_positions?.['settings.share_image'] ||
                          customFieldsJson.image_positions?.[customFieldsJson.settings.share_image] ||
                          '50% 25%'
                        : customFieldsJson.image_positions?.['hero.hero_photo'] ||
                          customFieldsJson.image_positions?.[customFieldsJson.hero?.hero_photo] ||
                          '50% 20%',
                    }}
                  />
                ) : (
                  <div className="w-full h-24 bg-[#F4F1EA] flex items-center justify-center text-xs text-[#4A5B78]">
                    Upload a Link Share Preview Image in Invitation Settings
                  </div>
                )}
                <div className="p-3.5 space-y-1 bg-white border-t border-[#D4AF37]/20">
                  <div className="text-[11px] text-[#8A6410] font-mono font-semibold truncate">
                    {window.location.host}/i/{urlSlug}
                  </div>
                  <div className="font-serif text-sm font-bold text-[#0F2D56] truncate">
                    {invitationTitle || 'Your Invitation Title'}
                  </div>
                  <div className="text-xs text-[#4A5B78] line-clamp-2">
                    {customFieldsJson.settings?.share_description ||
                      customFieldsJson.hero?.tagline ||
                      customFieldsJson.welcome?.welcome_message ||
                      'You are cordially invited to celebrate with us.'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
