import { Suspense, useState, useEffect } from 'react';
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
  MASTER_WEDDING_CUSTOM_FIELDS,
  MASTER_WEDDING_EVENTS,
  MASTER_WEDDING_WISHES,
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
  if (typeof val === 'string') return val.slice(0, 10);
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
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

export default function InvitationEditorV2() {
  const { id } = useParams<{ id: string }>();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Active section tab
  const [activeSection, setActiveSection] = useState<string>('settings');

  const [previewMode, setPreviewMode] = useState<'mobile' | 'desktop'>('mobile');
  const [previewGateOpen, setPreviewGateOpen] = useState(true);
  const [mobileTab, setMobileTab] = useState<'form' | 'preview'>('form');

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
  const [occasionType, setOccasionType] = useState('wedding');
  const [quotas, setQuotas] = useState<InvitationQuotas>(DEFAULT_INVITATION_QUOTAS);
  const [themePresets, setThemePresets] = useState<ThemePresetDefinition[]>(
    ROYAL_WEDDING_DEFAULT_PRESETS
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
      setOccasionType(invitation.occasionType || invitation.eventType || 'wedding');

      // Load customFieldsJson & hydrate top-level settings/hero fallbacks
      const rawCustom = invitation.customFieldsJson || {};
      const visibilityTemplateVal =
        rawCustom.settings?.visibility ||
        (invitation.visibilityMode && VISIBILITY_TO_TEMPLATE_MAP[invitation.visibilityMode as VisibilityMode]) ||
        'public';
      const sampleCfLoad = MASTER_WEDDING_CUSTOM_FIELDS as Record<string, any>;
      const hasArr = (arr: any) => Array.isArray(arr) && arr.length > 0;
      const loadedCustomFields: Record<string, any> = {
        ...rawCustom,
        settings: {
          ...(sampleCfLoad.settings || {}),
          ...(rawCustom.settings || {}),
          language: rawCustom.settings?.language || invitation.language || 'en',
          visibility: visibilityTemplateVal,
          password: '',
          allow_search_indexing:
            rawCustom.settings?.allow_search_indexing ?? Boolean(invitation.allowSearchIndexing),
          theme_color:
            rawCustom.settings?.theme_color || invitation.themePresetKey || 'maroon-gold',
          music_url: rawCustom.settings?.music_url ?? invitation.musicUrl ?? '',
        },
        hero: {
          ...(sampleCfLoad.hero || {}),
          ...(rawCustom.hero || {}),
          partner1_name: rawCustom.hero?.partner1_name || invitation.groomName || sampleCfLoad.hero?.partner1_name || '',
          partner2_name: rawCustom.hero?.partner2_name || invitation.brideName || sampleCfLoad.hero?.partner2_name || '',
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
        },
        story: {
          ...(sampleCfLoad.story || {}),
          ...(rawCustom.story || {}),
          story_text: rawCustom.story?.story_text || invitation.storyContent || sampleCfLoad.story?.story_text || '',
          milestones: hasArr(rawCustom.story?.milestones) ? rawCustom.story.milestones : (sampleCfLoad.story?.milestones ?? []),
        },
        family: {
          ...(sampleCfLoad.family || {}),
          ...(rawCustom.family || {}),
          request_line: rawCustom.family?.request_line || invitation.familyInfo || sampleCfLoad.family?.request_line || '',
          family_members: hasArr(rawCustom.family?.family_members) ? rawCustom.family.family_members : (sampleCfLoad.family?.family_members ?? []),
        },
        events_section: {
          ...(sampleCfLoad.events_section || {}),
          ...(rawCustom.events_section || {}),
        },
        gallery: {
          ...(sampleCfLoad.gallery || {}),
          ...(rawCustom.gallery || {}),
          albums: hasArr(rawCustom.gallery?.albums) ? rawCustom.gallery.albums : (sampleCfLoad.gallery?.albums ?? []),
          photos: hasArr(rawCustom.gallery?.photos) ? rawCustom.gallery.photos : (sampleCfLoad.gallery?.photos ?? []),
        },
        video: {
          ...(sampleCfLoad.video || {}),
          ...(rawCustom.video || {}),
          videos: hasArr(rawCustom.video?.videos) ? rawCustom.video.videos : (sampleCfLoad.video?.videos ?? []),
        },
        guest_info: {
          ...(sampleCfLoad.guest_info || {}),
          ...(rawCustom.guest_info || {}),
          info_blocks: hasArr(rawCustom.guest_info?.info_blocks) ? rawCustom.guest_info.info_blocks : (sampleCfLoad.guest_info?.info_blocks ?? []),
        },
        contact: {
          ...(sampleCfLoad.contact || {}),
          ...(rawCustom.contact || {}),
          contacts: hasArr(rawCustom.contact?.contacts) ? rawCustom.contact.contacts : (sampleCfLoad.contact?.contacts ?? []),
        },
        guestbook: {
          ...(sampleCfLoad.guestbook || {}),
          ...(rawCustom.guestbook || {}),
        },
        footer: {
          ...(sampleCfLoad.footer || {}),
          ...(rawCustom.footer || {}),
        },
        rsvp: {
          ...(sampleCfLoad.rsvp || {}),
          ...(rawCustom.rsvp || {}),
          rsvp_deadline:
            rawCustom.rsvp?.rsvp_deadline || formatDateForInput(invitation.rsvpDeadline) || sampleCfLoad.rsvp?.rsvp_deadline || '',
        },
      };
      setCustomFieldsJson(loadedCustomFields);

      // Load visible_sections
      const loadedVisibleSections = loadedCustomFields.visible_sections || {};
      setVisibleSections(loadedVisibleSections);

      // Load events (stored separately at root level, normalized to repeater snake_case keys)
      const loadedEvents = (invitation.events || []).length > 0
        ? (invitation.events || []).map(dbEventToRepeaterItem)
        : MASTER_WEDDING_EVENTS.map(dbEventToRepeaterItem);
      setEvents(loadedEvents);
      setGuestbookWishes(Array.isArray(invitation.guestbookWishes) ? invitation.guestbookWishes : []);

      // Load template identifier
      const resolvedIdentifier =
        invitation.theme?.templateComponent ||
        invitation.theme?.slug ||
        invitation.theme?.id ||
        resolveDefaultTemplateForCategory(
          invitation.occasionType || invitation.eventType
        ) ||
        'imperial-burgundy';
      setTemplateIdentifier(resolvedIdentifier);

      // Try to load theme presets from template
      if (invitation.theme?.archetypeTokenPresetsJson?.presets) {
        setThemePresets(invitation.theme.archetypeTokenPresetsJson.presets);
      }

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

      const updatedCustomFields: Record<string, any> = {
        ...restCustomFields,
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
  const previewRsvp = (customFieldsJson.rsvp || {}) as Record<string, any>;

  const sampleCf = MASTER_WEDDING_CUSTOM_FIELDS as Record<string, any>;
  const hasItems = (arr: any) => Array.isArray(arr) && arr.length > 0;

  const previewCustomFields = {
    ...customFieldsJson,
    story: {
      ...(sampleCf.story || {}),
      ...previewStory,
      milestones: hasItems(previewStory.milestones) ? previewStory.milestones : (sampleCf.story?.milestones ?? []),
    },
    family: {
      ...(sampleCf.family || {}),
      ...previewFamily,
      family_members: hasItems(previewFamily.family_members)
        ? previewFamily.family_members
        : (sampleCf.family?.family_members ?? []),
    },
    gallery: {
      ...(sampleCf.gallery || {}),
      ...previewGallery,
      albums: hasItems(previewGallery.albums) ? previewGallery.albums : (sampleCf.gallery?.albums ?? []),
      photos: hasItems(previewGallery.photos) ? previewGallery.photos : (sampleCf.gallery?.photos ?? []),
    },
    video: {
      ...(sampleCf.video || {}),
      ...previewVideo,
      videos: hasItems(previewVideo.videos) ? previewVideo.videos : (sampleCf.video?.videos ?? []),
    },
    guest_info: {
      ...(sampleCf.guest_info || {}),
      ...previewGuestInfo,
      info_blocks: hasItems(previewGuestInfo.info_blocks)
        ? previewGuestInfo.info_blocks
        : (sampleCf.guest_info?.info_blocks ?? []),
    },
    contact: {
      ...(sampleCf.contact || {}),
      ...previewContact,
      contacts: hasItems(previewContact.contacts) ? previewContact.contacts : (sampleCf.contact?.contacts ?? []),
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
      : ([...MASTER_WEDDING_EVENTS] as any[]);

  const previewWishes =
    guestbookWishes.length > 0 ? guestbookWishes : ([...MASTER_WEDDING_WISHES] as any[]);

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
  FIELD_REGISTRY.forEach((field) => {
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
  const renderField = (field: RegistryFieldSpec, isDisabled = false) => {
    // Conditional UI: Show settings.password only when visibility === 'password'
    if (field.key === 'settings.password') {
      const visibilityMode = getFieldValue('settings.visibility');
      if (visibilityMode !== 'password') {
        return null; // Hide password field if not in password mode
      }
    }

    if (field.type === 'repeater') {
      const repeaterValue = field.key === 'events' ? events : getFieldValue(field.key);
      const repeaterSpecs = getRepeaterFieldSpecs(field.key);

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
    return (
      <div key={field.key}>
        <FieldControl
          field={field}
          value={getFieldValue(field.key) ?? field.defaultValue}
          onChange={(value) => setFieldValue(field.key, value)}
          invitationId={id || ''}
          disabled={isDisabled}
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

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Top Navbar */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2 min-h-16 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2 sm:space-x-3 min-w-0 flex-1">
            <Link
              to="/dashboard"
              className="text-gray-600 hover:text-gray-900 transition flex items-center space-x-1 font-medium text-sm shrink-0"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
              <span className="hidden sm:inline">Dashboard</span>
            </Link>
            <span className="text-gray-300 shrink-0">|</span>
            <div className="flex items-center space-x-2 min-w-0">
              <span className="font-semibold text-gray-900 truncate max-w-[140px] sm:max-w-[240px] md:max-w-xs">
                {invitationTitle || 'Untitled Invitation'}
              </span>
              <span className="text-xs bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full font-medium hidden xl:inline-block shrink-0">
                {resolvedTemplate?.name || 'Template'}
              </span>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-2 shrink-0">
            {/* Mobile View / Form Toggle (only on small screens) */}
            <div className="flex lg:hidden bg-gray-100 p-0.5 rounded-lg text-xs font-medium">
              <button
                type="button"
                onClick={() => setMobileTab('form')}
                className={`px-2.5 py-1.5 rounded-md transition ${
                  mobileTab === 'form' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
                }`}
              >
                ✏️ Edit
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('preview')}
                className={`px-2.5 py-1.5 rounded-md transition ${
                  mobileTab === 'preview' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
                }`}
              >
                👁️ Preview
              </button>
            </div>

            {/* Publish & Pay OR Share Live Link + Manage Guests */}
            <Link
              to={`/invitations/${id}/manage`}
              className="px-3 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-bold text-xs sm:text-sm transition shadow-sm flex items-center space-x-1"
            >
              <span>👥</span>
              <span className="hidden sm:inline">Manage Guests</span>
              <span className="sm:hidden">Guests</span>
            </Link>
            {isPublished ? (
              <button
                type="button"
                onClick={() => setShareModalOpen(true)}
                className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold text-xs sm:text-sm transition shadow-sm flex items-center space-x-1.5"
              >
                <span>✓ Live</span>
                <span>•</span>
                <span>Share 🔗</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePublishClick}
                disabled={saving}
                className="px-3 py-2 bg-gradient-to-r from-amber-500 via-amber-600 to-rose-600 hover:from-amber-400 hover:to-rose-500 text-slate-950 font-extrabold rounded-lg text-xs sm:text-sm transition shadow-[0_0_15px_rgba(245,158,11,0.3)] flex items-center space-x-1 disabled:opacity-50"
              >
                <span>🚀</span>
                <span>Publish</span>
              </button>
            )}

            {/* Save Button */}
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 bg-gradient-to-r from-rose-500 to-rose-600 text-white rounded-lg font-medium hover:from-rose-600 hover:to-rose-700 transition disabled:opacity-50 flex items-center space-x-1.5 text-xs sm:text-sm shadow-sm"
            >
              {saving ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Form Editor */}
          <div
            className={`lg:col-span-6 xl:col-span-6 space-y-6 ${
              mobileTab === 'preview' ? 'hidden lg:block' : 'block'
            }`}
          >
            {/* Section Tabs */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-1.5 flex flex-wrap gap-1 overflow-x-auto">
              {INVITATION_SECTION_CONFIG.map((section) => {
                const sectionVisKey = section.dbSectionKey || section.key;
                const isEnabled = visibleSections[sectionVisKey] ?? section.defaultEnabled;
                return (
                  <button
                    key={section.key}
                    type="button"
                    onClick={() => setActiveSection(section.key)}
                    className={`flex-shrink-0 py-2 px-3 rounded-lg text-xs font-medium whitespace-nowrap transition flex items-center gap-1.5 ${
                      activeSection === section.key
                        ? 'bg-rose-50 text-rose-700 font-semibold shadow-sm'
                        : isEnabled
                        ? 'text-gray-600 hover:bg-gray-50'
                        : 'text-gray-400 hover:bg-gray-50'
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

            {/* Active Section Card with Component-Level Toggle in Top-Right Corner */}
            {(() => {
              const activeConfig =
                INVITATION_SECTION_CONFIG.find((s) => s.key === activeSection) ||
                INVITATION_SECTION_CONFIG[0];
              const activeVisKey = activeConfig.dbSectionKey || activeConfig.key;
              const isSectionVisible =
                visibleSections[activeVisKey] ?? activeConfig.defaultEnabled;

              return (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 space-y-5">
                  <div className="flex items-start justify-between gap-4 border-b border-gray-100 pb-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-semibold text-gray-900">
                          {activeConfig.label}
                        </h2>
                        {activeConfig.minVisibleItemsToPublish &&
                          activeConfig.minVisibleItemsToPublish > 0 && (
                            <span className="text-xs bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full font-medium">
                              Min {activeConfig.minVisibleItemsToPublish} to publish
                            </span>
                          )}
                      </div>
                      {activeConfig.emptyBehavior && (
                        <p className="text-xs text-gray-500 mt-1">{activeConfig.emptyBehavior}</p>
                      )}
                    </div>

                    <SectionToggle
                      compact
                      section={activeConfig}
                      visible={isSectionVisible}
                      onChange={(visible) => handleSectionToggle(activeVisKey, visible)}
                    />
                  </div>

                  {!isSectionVisible && !activeConfig.locked && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                      This section is currently hidden on your invitation. Turn on the toggle in the top-right corner to show it to guests.
                    </div>
                  )}

                  <div
                    className={`grid grid-cols-1 gap-5 transition-opacity ${
                      !isSectionVisible && !activeConfig.locked ? 'opacity-50' : ''
                    }`}
                  >
                    {fieldsBySection[activeSection]?.map((field) =>
                      renderField(field, !isSectionVisible && !activeConfig.locked)
                    )}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Right Column: Live Preview */}
          <div
            className={`lg:col-span-6 xl:col-span-6 ${
              mobileTab === 'form' ? 'hidden lg:block' : 'block'
            }`}
          >
            <div className="sticky top-20">
              <div className="bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
                {/* Preview Toolbar */}
                <div className="bg-gray-900 text-white px-4 py-3 flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    <span className="font-semibold text-xs tracking-wider uppercase text-gray-200">
                      Live Preview
                    </span>
                  </div>

                  <div className="flex items-center space-x-2">
                    {/* Gate toggle */}
                    <button
                      type="button"
                      onClick={() => setPreviewGateOpen((v) => !v)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                        previewGateOpen
                          ? 'bg-emerald-900 text-emerald-300 border border-emerald-700'
                          : 'bg-amber-900 text-amber-300 border border-amber-700'
                      }`}
                    >
                      {previewGateOpen ? '🔓 Content' : '🚪 Gate'}
                    </button>

                    {/* Viewport Toggles */}
                    <div className="bg-gray-800 p-0.5 rounded-lg flex space-x-1 text-xs">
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

                {/* Preview Stage Container */}
                <div className="p-4 sm:p-6 bg-gray-100 flex justify-center items-center min-h-[700px]">
                  {TemplatePreview ? (
                    previewMode === 'mobile' ? (
                      <MobilePhoneMockup height={720}>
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
                      <DesktopBrowserMockup height={720}>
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
            </div>
          </div>
        </div>
      </div>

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
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-slate-100">
            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center gap-2">
                <span className="text-2xl">💌</span>
                <h3 className="font-bold text-white text-base">Share Your Invitation</h3>
              </div>
              <button
                onClick={() => setShareModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center text-sm"
              >
                ✕
              </button>
            </div>

            <div className="p-4 bg-slate-950 border border-amber-500/30 rounded-2xl mb-4">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={`${window.location.origin}/i/${urlSlug}`}
                  className="flex-1 bg-slate-900 border border-slate-700 text-white font-mono text-xs px-3 py-2 rounded-xl focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/i/${urlSlug}`);
                    setShareCopied(true);
                    setTimeout(() => setShareCopied(false), 2500);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                    shareCopied
                      ? 'bg-emerald-600 text-white'
                      : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                  }`}
                >
                  {shareCopied ? '✓ Copied' : 'Copy'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
