import { z } from 'zod';
import {
  ALLOWED_AUDIO_MIME_TYPES,
  ALLOWED_IMAGE_MIME_TYPES,
  ALLOWED_VIDEO_MIME_TYPES,
  DEFAULT_MAX_UPLOAD_BYTES,
  INVITATION_EVENT_ARTWORKS,
  SUPPORTED_INVITATION_LANGUAGES,
  TEMPLATE_VISIBILITY_MODES,
} from './enums.js';

/** Single standard operational quota set shared across ALL templates (no free-tier split). */
export interface InvitationQuotas {
  maxEvents: number;
  maxPhotos: number;
  maxVideos: number;
  maxGuestParties: number;
  maxFamilyMembers: number;
  maxMilestones: number;
  maxInfoBlocks: number;
  maxContacts: number;
  maxMealOptions: number;
  maxAlbums: number;
  maxCompliments: number;
}

export const DEFAULT_INVITATION_QUOTAS: InvitationQuotas = {
  maxEvents: 8,
  maxPhotos: 60,
  maxVideos: 6,
  maxGuestParties: 500,
  maxFamilyMembers: 10,
  maxMilestones: 6,
  maxInfoBlocks: 6,
  maxContacts: 5,
  maxMealOptions: 6,
  maxAlbums: 8,
  maxCompliments: 12,
};

export interface ThemePresetDefinition {
  id: string;
  label: string;
  swatchPrimary: string;
  swatchAccent: string;
  tokens?: Record<string, string>;
}

export const themePresetSchema = z.object({
  id: z.string().min(2).max(64).regex(/^[a-z0-9-]+$/),
  label: z.string().min(2).max(80),
  swatchPrimary: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  swatchAccent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  tokens: z.record(z.string()).optional(),
});

export const archetypeTokenPresetsSchema = z.object({
  schemaVersion: z.number().int().min(1).default(2),
  defaultPresetId: z.string().min(2).max(64),
  presets: z.array(themePresetSchema).min(2).max(5),
});

export const ROYAL_WEDDING_DEFAULT_PRESETS: ThemePresetDefinition[] = [
  { id: 'maroon-gold', label: 'Maroon & Gold', swatchPrimary: '#6E2336', swatchAccent: '#C9A66B' },
  { id: 'royal-blue-silver', label: 'Royal Blue & Silver', swatchPrimary: '#1B365D', swatchAccent: '#8EA1B9' },
  { id: 'emerald-champagne', label: 'Emerald & Champagne', swatchPrimary: '#164A3B', swatchAccent: '#C5A56A' },
  { id: 'blush-rosegold', label: 'Blush & Rosegold', swatchPrimary: '#853D4C', swatchAccent: '#C88B7B' },
];

export type InvitationSectionKey =
  | 'settings'
  | 'hero'
  | 'countdown'
  | 'welcome'
  | 'family'
  | 'story'
  | 'events'
  | 'gallery'
  | 'video'
  | 'rsvp'
  | 'guest_info'
  | 'contact'
  | 'guestbook'
  | 'footer';

export interface SectionRegistryConfig {
  key: InvitationSectionKey;
  dbSectionKey: string | null;
  label: string;
  navLabelKey: string | null;
  locked: boolean;
  defaultEnabled: boolean;
  minVisibleItemsToPublish?: number;
  emptyBehavior: string;
}

export const INVITATION_SECTION_CONFIG: readonly SectionRegistryConfig[] = [
  { key: 'settings', dbSectionKey: null, label: 'Invitation Settings', navLabelKey: null, locked: true, defaultEnabled: true, emptyBehavior: 'Uses safe defaults' },
  { key: 'hero', dbSectionKey: 'HERO_BANNER', label: 'Hero Banner', navLabelKey: null, locked: true, defaultEnabled: true, emptyBehavior: 'Always rendered; required fields block publish' },
  { key: 'countdown', dbSectionKey: 'COUNTDOWN', label: 'Countdown Timer', navLabelKey: null, locked: false, defaultEnabled: true, emptyBehavior: 'Auto-collapses if no valid target date exists' },
  { key: 'welcome', dbSectionKey: 'COUPLE_INTRO', label: 'Welcome Message', navLabelKey: 'Welcome', locked: false, defaultEnabled: true, emptyBehavior: 'Auto-collapses & removes nav link when title and message are empty' },
  { key: 'family', dbSectionKey: 'FAMILY_BLESSINGS', label: 'Families', navLabelKey: 'Family', locked: false, defaultEnabled: true, emptyBehavior: 'Auto-collapses & removes nav link when no parents or members exist' },
  { key: 'story', dbSectionKey: 'LOVE_STORY', label: 'Our Story', navLabelKey: 'Story', locked: false, defaultEnabled: true, emptyBehavior: 'Auto-collapses when both story_text and milestones are empty' },
  { key: 'events', dbSectionKey: 'EVENTS_TIMELINE', label: 'Events', navLabelKey: 'Celebrations', locked: false, defaultEnabled: true, minVisibleItemsToPublish: 1, emptyBehavior: 'Auto-collapses #section-events, hides nav link & Hero Explore CTA' },
  { key: 'gallery', dbSectionKey: 'GALLERY', label: 'Photo Gallery', navLabelKey: 'Gallery', locked: false, defaultEnabled: true, emptyBehavior: 'Auto-collapses & removes nav link when 0 photos' },
  { key: 'video', dbSectionKey: 'VIDEO_GALLERY', label: 'Videos', navLabelKey: 'Films', locked: false, defaultEnabled: true, emptyBehavior: 'Auto-collapses & removes nav link when 0 videos' },
  { key: 'rsvp', dbSectionKey: 'RSVP_FORM', label: 'RSVP', navLabelKey: 'RSVP', locked: false, defaultEnabled: true, emptyBehavior: 'Collapses when disabled; disabled/sandboxed in draft preview' },
  { key: 'guest_info', dbSectionKey: 'GUEST_INFO', label: 'Guest Info', navLabelKey: 'Info', locked: false, defaultEnabled: true, emptyBehavior: 'Auto-collapses when 0 info blocks' },
  { key: 'contact', dbSectionKey: 'HOSPITALITY_CONTACT', label: 'Hospitality & Contacts', navLabelKey: 'Contact', locked: false, defaultEnabled: true, emptyBehavior: 'Auto-collapses when 0 contacts' },
  { key: 'guestbook', dbSectionKey: 'GUESTBOOK_WISHES', label: 'Guestbook', navLabelKey: 'Wishes', locked: false, defaultEnabled: true, emptyBehavior: 'Auto-collapses when allow_guest_wishes is false and 0 approved wishes exist' },
  { key: 'footer', dbSectionKey: null, label: 'Footer', navLabelKey: null, locked: true, defaultEnabled: true, emptyBehavior: 'Always rendered with partner names fallback' },
];

export type RegistryFieldType =
  | 'short_text'
  | 'long_text'
  | 'date'
  | 'time'
  | 'datetime'
  | 'iana_timezone'
  | 'url'
  | 'email'
  | 'phone'
  | 'number'
  | 'boolean'
  | 'enum'
  | 'string_list'
  | 'media_image'
  | 'media_audio'
  | 'media_video'
  | 'secret'
  | 'repeater';

export interface RegistryFieldSpec {
  key: string;
  section: InvitationSectionKey;
  label: string;
  helpText?: string;
  type: RegistryFieldType;
  required: boolean;
  defaultValue: unknown;
  uiGroup: string;
  orderIndex: number;
  limits?: {
    minLength?: number;
    maxLength?: number;
    minItems?: number;
    maxItems?: number;
    enumValues?: readonly string[];
  };
  mediaConstraints?: {
    acceptedMimes: readonly string[];
    maxBytes: number;
    transcodeGifToMp4?: boolean;
  };
  quotaKey?: keyof InvitationQuotas;
  visibilityOnPublicApi: 'public' | 'owner_only' | 'write_only_secret' | 'post_rsvp_unlock';
}

export const FIELD_REGISTRY: readonly RegistryFieldSpec[] = [
  { key: 'settings.invitation_title', section: 'settings', label: 'Invitation Title', type: 'short_text', required: true, defaultValue: '', uiGroup: 'settings', orderIndex: 1, limits: { minLength: 3, maxLength: 140 }, visibilityOnPublicApi: 'public' },
  { key: 'settings.url_slug', section: 'settings', label: 'Custom URL Slug', type: 'short_text', required: true, defaultValue: '', uiGroup: 'settings', orderIndex: 2, limits: { minLength: 3, maxLength: 64 }, visibilityOnPublicApi: 'public' },
  { key: 'settings.language', section: 'settings', label: 'UI Language', type: 'enum', required: true, defaultValue: 'en', uiGroup: 'settings', orderIndex: 3, limits: { enumValues: SUPPORTED_INVITATION_LANGUAGES }, visibilityOnPublicApi: 'public' },
  { key: 'settings.timezone', section: 'settings', label: 'Celebration Timezone', type: 'iana_timezone', required: true, defaultValue: 'Asia/Kolkata', uiGroup: 'settings', orderIndex: 4, helpText: 'Primary timezone for countdown & calendar downloads (default: Asia/Kolkata).', visibilityOnPublicApi: 'public' },
  { key: 'settings.theme_color', section: 'settings', label: 'Color Theme Preset', type: 'enum', required: true, defaultValue: 'maroon-gold', uiGroup: 'settings', orderIndex: 5, helpText: 'Pick one of the template preset palettes.', visibilityOnPublicApi: 'public' },
  { key: 'settings.visibility', section: 'settings', label: 'Privacy & Access Mode', type: 'enum', required: true, defaultValue: 'public', uiGroup: 'settings', orderIndex: 6, limits: { enumValues: TEMPLATE_VISIBILITY_MODES }, visibilityOnPublicApi: 'public' },
  { key: 'settings.password', section: 'settings', label: 'Passcode (if Password protected)', type: 'secret', required: false, defaultValue: '', uiGroup: 'settings', orderIndex: 7, limits: { minLength: 6, maxLength: 64 }, visibilityOnPublicApi: 'write_only_secret' },
  { key: 'settings.music_title', section: 'settings', label: 'Background Music Label', type: 'short_text', required: false, defaultValue: '', uiGroup: 'settings', orderIndex: 8, limits: { maxLength: 80 }, visibilityOnPublicApi: 'public' },
  { key: 'settings.music_url', section: 'settings', label: 'Background Audio File', type: 'media_audio', required: false, defaultValue: '', uiGroup: 'settings', orderIndex: 9, mediaConstraints: { acceptedMimes: ALLOWED_AUDIO_MIME_TYPES, maxBytes: DEFAULT_MAX_UPLOAD_BYTES }, visibilityOnPublicApi: 'public' },
  { key: 'settings.music_autoplay', section: 'settings', label: 'Start Music When Invitation Opens', type: 'boolean', required: false, defaultValue: false, uiGroup: 'settings', orderIndex: 10, visibilityOnPublicApi: 'public' },
  { key: 'settings.share_image', section: 'settings', label: 'Link Share Preview Image (OG)', type: 'media_image', required: false, defaultValue: '', uiGroup: 'settings', orderIndex: 11, mediaConstraints: { acceptedMimes: ALLOWED_IMAGE_MIME_TYPES, maxBytes: DEFAULT_MAX_UPLOAD_BYTES }, visibilityOnPublicApi: 'public' },
  { key: 'settings.share_description', section: 'settings', label: 'Link Share Description', type: 'long_text', required: false, defaultValue: '', uiGroup: 'settings', orderIndex: 12, limits: { maxLength: 240 }, visibilityOnPublicApi: 'public' },
  { key: 'settings.allow_search_indexing', section: 'settings', label: 'Allow Search Engine Indexing', type: 'boolean', required: false, defaultValue: false, uiGroup: 'settings', orderIndex: 13, visibilityOnPublicApi: 'owner_only' },
  { key: 'settings.sound_effects', section: 'settings', label: 'Interactive Celebration Sound Effects', type: 'boolean', required: false, defaultValue: true, uiGroup: 'settings', orderIndex: 14, helpText: 'Play gentle themed chimes & pops when guests tap candles, balloons, or surprises.', visibilityOnPublicApi: 'public' },
  { key: 'settings.celebration_age', section: 'settings', label: 'Age / Milestone Badge Number (Optional)', type: 'short_text', required: false, defaultValue: '', uiGroup: 'hero', orderIndex: 32, limits: { maxLength: 24 }, visibilityOnPublicApi: 'public' },

  { key: 'hero.blessing_line', section: 'hero', label: 'Auspicious Opening / Blessing', type: 'short_text', required: false, defaultValue: '', uiGroup: 'hero', orderIndex: 20, limits: { maxLength: 100 }, visibilityOnPublicApi: 'public' },
  { key: 'hero.intro_line', section: 'hero', label: 'Intro Line', type: 'short_text', required: false, defaultValue: '', uiGroup: 'hero', orderIndex: 21, limits: { maxLength: 100 }, visibilityOnPublicApi: 'public' },
  { key: 'hero.partner1_name', section: 'hero', label: 'Partner 1 Short Name', type: 'short_text', required: true, defaultValue: '', uiGroup: 'hero', orderIndex: 22, limits: { minLength: 1, maxLength: 60 }, visibilityOnPublicApi: 'public' },
  { key: 'hero.partner2_name', section: 'hero', label: 'Partner 2 Short Name', type: 'short_text', required: true, defaultValue: '', uiGroup: 'hero', orderIndex: 23, limits: { minLength: 1, maxLength: 60 }, visibilityOnPublicApi: 'public' },
  { key: 'hero.partner1_full_name', section: 'hero', label: 'Partner 1 Full Name', type: 'short_text', required: false, defaultValue: '', uiGroup: 'hero', orderIndex: 24, limits: { maxLength: 100 }, visibilityOnPublicApi: 'public' },
  { key: 'hero.partner2_full_name', section: 'hero', label: 'Partner 2 Full Name', type: 'short_text', required: false, defaultValue: '', uiGroup: 'hero', orderIndex: 25, limits: { maxLength: 100 }, visibilityOnPublicApi: 'public' },
  { key: 'hero.tagline', section: 'hero', label: 'Celebration Tagline', type: 'short_text', required: true, defaultValue: '', uiGroup: 'hero', orderIndex: 26, limits: { minLength: 2, maxLength: 160 }, visibilityOnPublicApi: 'public' },
  { key: 'hero.invite_line', section: 'hero', label: 'Invitation Sentence', type: 'long_text', required: false, defaultValue: '', uiGroup: 'hero', orderIndex: 27, limits: { maxLength: 280 }, visibilityOnPublicApi: 'public' },
  { key: 'hero.wedding_date', section: 'hero', label: 'Primary Wedding Date', type: 'date', required: true, defaultValue: '', uiGroup: 'hero', orderIndex: 28, visibilityOnPublicApi: 'public' },
  { key: 'hero.wedding_city', section: 'hero', label: 'Celebration City', type: 'short_text', required: true, defaultValue: '', uiGroup: 'hero', orderIndex: 29, limits: { minLength: 2, maxLength: 100 }, visibilityOnPublicApi: 'public' },
  { key: 'hero.hero_photo', section: 'hero', label: 'Hero Portrait Image', type: 'media_image', required: false, defaultValue: '', uiGroup: 'hero', orderIndex: 30, mediaConstraints: { acceptedMimes: ALLOWED_IMAGE_MIME_TYPES, maxBytes: DEFAULT_MAX_UPLOAD_BYTES }, visibilityOnPublicApi: 'public' },
  { key: 'hero.hashtag', section: 'hero', label: 'Wedding Hashtag', type: 'short_text', required: false, defaultValue: '', uiGroup: 'hero', orderIndex: 31, limits: { maxLength: 50 }, visibilityOnPublicApi: 'public' },

  { key: 'countdown.countdown_target', section: 'countdown', label: 'Countdown Target Date & Time', type: 'datetime', required: false, defaultValue: '', uiGroup: 'countdown', orderIndex: 40, visibilityOnPublicApi: 'public' },
  { key: 'countdown.countdown_label', section: 'countdown', label: 'Countdown Heading', type: 'short_text', required: false, defaultValue: 'Countdown to Celebrations', uiGroup: 'countdown', orderIndex: 41, limits: { maxLength: 80 }, visibilityOnPublicApi: 'public' },
  { key: 'countdown.after_event_message', section: 'countdown', label: 'Post-Wedding Message', type: 'short_text', required: false, defaultValue: '', uiGroup: 'countdown', orderIndex: 42, limits: { maxLength: 240 }, visibilityOnPublicApi: 'public' },

  { key: 'welcome.welcome_title', section: 'welcome', label: 'Welcome Section Title', type: 'short_text', required: false, defaultValue: '', uiGroup: 'welcome', orderIndex: 50, limits: { maxLength: 100 }, visibilityOnPublicApi: 'public' },
  { key: 'welcome.welcome_message', section: 'welcome', label: 'Welcome Note', type: 'long_text', required: false, defaultValue: '', uiGroup: 'welcome', orderIndex: 51, limits: { maxLength: 1500 }, visibilityOnPublicApi: 'public' },
  { key: 'welcome.closing_note', section: 'welcome', label: 'Closing Sign-off', type: 'short_text', required: false, defaultValue: '', uiGroup: 'welcome', orderIndex: 52, limits: { maxLength: 120 }, visibilityOnPublicApi: 'public' },

  { key: 'family.family_section_title', section: 'family', label: 'Family Section Title', type: 'short_text', required: false, defaultValue: 'Our Families', uiGroup: 'family', orderIndex: 60, limits: { maxLength: 80 }, visibilityOnPublicApi: 'public' },
  { key: 'family.family_section_subtitle', section: 'family', label: 'Family Section Subtitle', type: 'short_text', required: false, defaultValue: '', uiGroup: 'family', orderIndex: 60.5, limits: { maxLength: 200 }, visibilityOnPublicApi: 'public' },
  { key: 'family.side1_heading', section: 'family', label: 'Side 1 Heading', type: 'short_text', required: false, defaultValue: "Groom's Side", uiGroup: 'family', orderIndex: 61, limits: { maxLength: 60 }, visibilityOnPublicApi: 'public' },
  { key: 'family.partner1_family_name', section: 'family', label: 'Side 1 Family Name', type: 'short_text', required: false, defaultValue: '', uiGroup: 'family', orderIndex: 62, limits: { maxLength: 100 }, visibilityOnPublicApi: 'public' },
  { key: 'family.partner1_family_city', section: 'family', label: 'Side 1 Family City', type: 'short_text', required: false, defaultValue: '', uiGroup: 'family', orderIndex: 63, limits: { maxLength: 100 }, visibilityOnPublicApi: 'public' },
  { key: 'family.partner1_mother_name', section: 'family', label: "Side 1 Mother's Name", type: 'short_text', required: false, defaultValue: '', uiGroup: 'family', orderIndex: 64, limits: { maxLength: 100 }, visibilityOnPublicApi: 'public' },
  { key: 'family.partner1_father_name', section: 'family', label: "Side 1 Father's Name", type: 'short_text', required: false, defaultValue: '', uiGroup: 'family', orderIndex: 65, limits: { maxLength: 100 }, visibilityOnPublicApi: 'public' },
  { key: 'family.side2_heading', section: 'family', label: 'Side 2 Heading', type: 'short_text', required: false, defaultValue: "Bride's Side", uiGroup: 'family', orderIndex: 66, limits: { maxLength: 60 }, visibilityOnPublicApi: 'public' },
  { key: 'family.partner2_family_name', section: 'family', label: 'Side 2 Family Name', type: 'short_text', required: false, defaultValue: '', uiGroup: 'family', orderIndex: 67, limits: { maxLength: 100 }, visibilityOnPublicApi: 'public' },
  { key: 'family.partner2_family_city', section: 'family', label: 'Side 2 Family City', type: 'short_text', required: false, defaultValue: '', uiGroup: 'family', orderIndex: 68, limits: { maxLength: 100 }, visibilityOnPublicApi: 'public' },
  { key: 'family.partner2_mother_name', section: 'family', label: "Side 2 Mother's Name", type: 'short_text', required: false, defaultValue: '', uiGroup: 'family', orderIndex: 69, limits: { maxLength: 100 }, visibilityOnPublicApi: 'public' },
  { key: 'family.partner2_father_name', section: 'family', label: "Side 2 Father's Name", type: 'short_text', required: false, defaultValue: '', uiGroup: 'family', orderIndex: 70, limits: { maxLength: 100 }, visibilityOnPublicApi: 'public' },
  { key: 'family.request_line', section: 'family', label: 'Family Blessings / Request Line', type: 'short_text', required: false, defaultValue: '', uiGroup: 'family', orderIndex: 71, limits: { maxLength: 240 }, visibilityOnPublicApi: 'public' },
  { key: 'family.compliments_heading', section: 'family', label: 'Compliments Heading', type: 'short_text', required: false, defaultValue: 'With Best Compliments From', uiGroup: 'family', orderIndex: 72, limits: { maxLength: 80 }, visibilityOnPublicApi: 'public' },
  { key: 'family.with_best_compliments_from', section: 'family', label: 'Compliments List', type: 'string_list', required: false, defaultValue: [], uiGroup: 'family', orderIndex: 73, quotaKey: 'maxCompliments', visibilityOnPublicApi: 'public' },
  { key: 'family.family_members', section: 'family', label: 'Family Members', type: 'repeater', required: false, defaultValue: [], uiGroup: 'family', orderIndex: 74, quotaKey: 'maxFamilyMembers', visibilityOnPublicApi: 'public' },

  { key: 'story.story_title', section: 'story', label: 'Story Title', type: 'short_text', required: false, defaultValue: 'Our Story', uiGroup: 'story', orderIndex: 70, limits: { maxLength: 80 }, visibilityOnPublicApi: 'public' },
  { key: 'story.story_subtitle', section: 'story', label: 'Story Subtitle', type: 'short_text', required: false, defaultValue: '', uiGroup: 'story', orderIndex: 70.5, limits: { maxLength: 200 }, visibilityOnPublicApi: 'public' },
  { key: 'story.story_text', section: 'story', label: 'Our Story Narrative', helpText: 'Separate paragraphs with a blank line.', type: 'long_text', required: false, defaultValue: '', uiGroup: 'story', orderIndex: 71, limits: { maxLength: 3000 }, visibilityOnPublicApi: 'public' },
  { key: 'story.milestones_heading', section: 'story', label: 'Milestones Heading', type: 'short_text', required: false, defaultValue: 'Our Milestones', uiGroup: 'story', orderIndex: 72, limits: { maxLength: 80 }, visibilityOnPublicApi: 'public' },
  { key: 'story.milestones', section: 'story', label: 'Story Milestones', type: 'repeater', required: false, defaultValue: [], uiGroup: 'story', orderIndex: 73, quotaKey: 'maxMilestones', visibilityOnPublicApi: 'public' },

  { key: 'events_section.events_title', section: 'events', label: 'Events Section Title', type: 'short_text', required: false, defaultValue: 'Wedding Celebrations', uiGroup: 'events', orderIndex: 80, limits: { maxLength: 80 }, visibilityOnPublicApi: 'public' },
  { key: 'events_section.events_subtitle', section: 'events', label: 'Events Section Subtitle', type: 'short_text', required: false, defaultValue: '', uiGroup: 'events', orderIndex: 81, limits: { maxLength: 200 }, visibilityOnPublicApi: 'public' },
  { key: 'events', section: 'events', label: 'Celebration Events', type: 'repeater', required: true, defaultValue: [], uiGroup: 'events', orderIndex: 82, quotaKey: 'maxEvents', limits: { minItems: 1 }, visibilityOnPublicApi: 'public' },

  { key: 'gallery.gallery_title', section: 'gallery', label: 'Gallery Title', type: 'short_text', required: false, defaultValue: 'Captured Moments', uiGroup: 'gallery', orderIndex: 90, limits: { maxLength: 80 }, visibilityOnPublicApi: 'public' },
  { key: 'gallery.gallery_subtitle', section: 'gallery', label: 'Gallery Subtitle', type: 'short_text', required: false, defaultValue: '', uiGroup: 'gallery', orderIndex: 91, limits: { maxLength: 200 }, visibilityOnPublicApi: 'public' },
  { key: 'gallery.albums', section: 'gallery', label: 'Photo Albums', type: 'repeater', required: false, defaultValue: [], uiGroup: 'gallery', orderIndex: 92, quotaKey: 'maxAlbums', visibilityOnPublicApi: 'public' },
  { key: 'gallery.photos', section: 'gallery', label: 'Gallery Photos', type: 'repeater', required: false, defaultValue: [], uiGroup: 'gallery', orderIndex: 93, quotaKey: 'maxPhotos', visibilityOnPublicApi: 'public' },

  { key: 'video.video_section_title', section: 'video', label: 'Videos Title', type: 'short_text', required: false, defaultValue: 'Wedding Films', uiGroup: 'video', orderIndex: 100, limits: { maxLength: 80 }, visibilityOnPublicApi: 'public' },
  { key: 'video.video_subtitle', section: 'video', label: 'Videos Subtitle', type: 'short_text', required: false, defaultValue: '', uiGroup: 'video', orderIndex: 101, limits: { maxLength: 200 }, visibilityOnPublicApi: 'public' },
  { key: 'video.videos', section: 'video', label: 'Video Items', type: 'repeater', required: false, defaultValue: [], uiGroup: 'video', orderIndex: 102, quotaKey: 'maxVideos', mediaConstraints: { acceptedMimes: [...ALLOWED_VIDEO_MIME_TYPES, 'image/gif'], maxBytes: 50 * 1024 * 1024, transcodeGifToMp4: true }, visibilityOnPublicApi: 'public' },

  { key: 'rsvp.rsvp_title', section: 'rsvp', label: 'RSVP Section Title', type: 'short_text', required: false, defaultValue: 'RSVP', uiGroup: 'rsvp', orderIndex: 110, limits: { maxLength: 100 }, visibilityOnPublicApi: 'public' },
  { key: 'rsvp.rsvp_intro', section: 'rsvp', label: 'RSVP Intro Text', type: 'long_text', required: false, defaultValue: '', uiGroup: 'rsvp', orderIndex: 111, limits: { maxLength: 320 }, visibilityOnPublicApi: 'public' },
  { key: 'rsvp.rsvp_deadline', section: 'rsvp', label: 'RSVP Deadline Date', type: 'date', required: false, defaultValue: '', uiGroup: 'rsvp', orderIndex: 112, visibilityOnPublicApi: 'public' },
  { key: 'rsvp.ask_guest_count', section: 'rsvp', label: 'Ask Guest Count', type: 'boolean', required: false, defaultValue: true, uiGroup: 'rsvp', orderIndex: 113, visibilityOnPublicApi: 'public' },
  { key: 'rsvp.ask_meal_preference', section: 'rsvp', label: 'Ask Meal Preference', type: 'boolean', required: false, defaultValue: true, uiGroup: 'rsvp', orderIndex: 114, visibilityOnPublicApi: 'public' },
  { key: 'rsvp.meal_options', section: 'rsvp', label: 'Meal Options', type: 'string_list', required: false, defaultValue: ['Veg', 'Non-Veg', 'Jain', 'Vegan'], uiGroup: 'rsvp', orderIndex: 115, quotaKey: 'maxMealOptions', visibilityOnPublicApi: 'public' },
  { key: 'rsvp.ask_accommodation', section: 'rsvp', label: 'Ask Hotel Assistance', type: 'boolean', required: false, defaultValue: false, uiGroup: 'rsvp', orderIndex: 116, visibilityOnPublicApi: 'public' },
  { key: 'rsvp.ask_message_to_couple', section: 'rsvp', label: 'Ask Message to Couple', type: 'boolean', required: false, defaultValue: true, uiGroup: 'rsvp', orderIndex: 117, visibilityOnPublicApi: 'public' },
  { key: 'rsvp.custom_question', section: 'rsvp', label: 'Custom RSVP Question', type: 'short_text', required: false, defaultValue: '', uiGroup: 'rsvp', orderIndex: 118, limits: { maxLength: 160 }, visibilityOnPublicApi: 'public' },
  { key: 'rsvp.confirmation_message', section: 'rsvp', label: 'RSVP Confirmation Message', type: 'long_text', required: false, defaultValue: '', uiGroup: 'rsvp', orderIndex: 119, limits: { maxLength: 400 }, visibilityOnPublicApi: 'public' },
  { key: 'rsvp.notify_email', section: 'rsvp', label: 'Host Notification Email', type: 'email', required: false, defaultValue: '', uiGroup: 'rsvp', orderIndex: 120, visibilityOnPublicApi: 'owner_only' },
  { key: 'rsvp.notify_whatsapp', section: 'rsvp', label: 'Host Notification WhatsApp', type: 'phone', required: false, defaultValue: '', uiGroup: 'rsvp', orderIndex: 121, visibilityOnPublicApi: 'owner_only' },

  { key: 'guest_info.guest_info_title', section: 'guest_info', label: 'Guest Info Title', type: 'short_text', required: false, defaultValue: 'Guest Information', uiGroup: 'guest_info', orderIndex: 130, limits: { maxLength: 80 }, visibilityOnPublicApi: 'public' },
  { key: 'guest_info.guest_info_subtitle', section: 'guest_info', label: 'Guest Info Subtitle', type: 'short_text', required: false, defaultValue: '', uiGroup: 'guest_info', orderIndex: 131, limits: { maxLength: 200 }, visibilityOnPublicApi: 'public' },
  { key: 'guest_info.info_blocks', section: 'guest_info', label: 'Info Cards', type: 'repeater', required: false, defaultValue: [], uiGroup: 'guest_info', orderIndex: 132, quotaKey: 'maxInfoBlocks', visibilityOnPublicApi: 'public' },

  { key: 'contact.contact_title', section: 'contact', label: 'Contacts Section Title', type: 'short_text', required: false, defaultValue: 'Hospitality & Contacts', uiGroup: 'contact', orderIndex: 140, limits: { maxLength: 80 }, visibilityOnPublicApi: 'public' },
  { key: 'contact.contact_subtitle', section: 'contact', label: 'Contacts Section Subtitle', type: 'short_text', required: false, defaultValue: '', uiGroup: 'contact', orderIndex: 140.5, limits: { maxLength: 200 }, visibilityOnPublicApi: 'public' },
  { key: 'contact.contacts', section: 'contact', label: 'Hospitality Contacts', type: 'repeater', required: false, defaultValue: [], uiGroup: 'contact', orderIndex: 141, quotaKey: 'maxContacts', visibilityOnPublicApi: 'public' },

  { key: 'guestbook.guestbook_title', section: 'guestbook', label: 'Guestbook Title', type: 'short_text', required: false, defaultValue: 'Wishes & Blessings', uiGroup: 'guestbook', orderIndex: 150, limits: { maxLength: 80 }, visibilityOnPublicApi: 'public' },
  { key: 'guestbook.guestbook_subtitle', section: 'guestbook', label: 'Guestbook Subtitle', type: 'short_text', required: false, defaultValue: '', uiGroup: 'guestbook', orderIndex: 151, limits: { maxLength: 200 }, visibilityOnPublicApi: 'public' },
  { key: 'guestbook.allow_guest_wishes', section: 'guestbook', label: 'Allow Guests to Submit Wishes', type: 'boolean', required: false, defaultValue: true, uiGroup: 'guestbook', orderIndex: 152, visibilityOnPublicApi: 'public' },
  { key: 'guestbook.require_approval', section: 'guestbook', label: 'Require Host Approval Before Display', type: 'boolean', required: false, defaultValue: true, uiGroup: 'guestbook', orderIndex: 153, visibilityOnPublicApi: 'public' },

  { key: 'footer.footer_names', section: 'footer', label: 'Footer Display Names', type: 'short_text', required: false, defaultValue: '', uiGroup: 'footer', orderIndex: 160, limits: { maxLength: 100 }, visibilityOnPublicApi: 'public' },
  { key: 'footer.footer_message', section: 'footer', label: 'Footer Tagline', type: 'short_text', required: false, defaultValue: '', uiGroup: 'footer', orderIndex: 161, limits: { maxLength: 160 }, visibilityOnPublicApi: 'public' },
  { key: 'footer.instagram_url', section: 'footer', label: 'Instagram Link (Optional)', type: 'url', required: false, defaultValue: '', uiGroup: 'footer', orderIndex: 162, limits: { maxLength: 300 }, helpText: 'Optional Instagram profile or wedding highlight reel link.', visibilityOnPublicApi: 'public' },
  { key: 'footer.facebook_url', section: 'footer', label: 'Facebook Link (Optional)', type: 'url', required: false, defaultValue: '', uiGroup: 'footer', orderIndex: 163, limits: { maxLength: 300 }, visibilityOnPublicApi: 'public' },
  { key: 'footer.youtube_url', section: 'footer', label: 'YouTube Link (Optional)', type: 'url', required: false, defaultValue: '', uiGroup: 'footer', orderIndex: 164, limits: { maxLength: 300 }, visibilityOnPublicApi: 'public' },
  { key: 'footer.location_url', section: 'footer', label: 'Venue Map / Location Link (Optional)', type: 'url', required: false, defaultValue: '', uiGroup: 'footer', orderIndex: 165, limits: { maxLength: 300 }, helpText: 'Optional Google Maps link or event venue website shown as the location pin in the footer.', visibilityOnPublicApi: 'public' },
  { key: 'footer.show_platform_branding', section: 'footer', label: 'Show Platform Branding Footer', type: 'boolean', required: false, defaultValue: true, uiGroup: 'footer', orderIndex: 166, visibilityOnPublicApi: 'public' },
];

export const registryEventSchema = z.object({
  id: z.string().uuid().optional(),
  event_name: z.string().trim().min(1).max(160),
  event_subtitle: z.string().trim().max(160).optional().nullable(),
  event_quote: z.string().trim().max(240).optional().nullable(),
  event_description: z.string().trim().max(1500).optional().nullable(),
  event_date: z.string().regex(/^\d{4}-\d{2}-\d{2}/),
  start_time: z.string().trim().max(32).optional().nullable(),
  end_time: z.string().trim().max(32).optional().nullable(),
  time_note: z.string().trim().max(120).optional().nullable(),
  timezone: z.string().trim().min(2).max(64).optional().nullable(),
  venue_name: z.string().trim().max(200).optional().nullable(),
  venue_address: z.string().trim().max(500).optional().nullable(),
  venue_city: z.string().trim().max(100).optional().nullable(),
  venue_area_public: z.string().trim().max(160).optional().nullable(),
  hide_full_address_until_rsvp: z.boolean().default(false),
  google_maps_link: z.string().trim().max(500).optional().nullable(),
  dress_code: z.string().trim().max(160).optional().nullable(),
  event_artwork: z.enum(INVITATION_EVENT_ARTWORKS).default('wedding'),
  event_poster_image: z.string().trim().max(1000).optional().nullable(),
  rsvp_required_for_event: z.boolean().default(true),
  show_event: z.boolean().default(true),
  sort_order: z.number().int().min(0).max(50).default(0),
});

/** Derive RSVP-eligible visible events dynamically (replaces deprecated stored rsvp.rsvp_events). */
export function deriveRsvpEventIds(
  events: ReadonlyArray<{ id?: string; show_event?: boolean; rsvp_required_for_event?: boolean; showEvent?: boolean; rsvpRequiredForEvent?: boolean }>
): string[] {
  return events
    .filter((ev) => (ev.show_event ?? ev.showEvent ?? true) && (ev.rsvp_required_for_event ?? ev.rsvpRequiredForEvent ?? true))
    .map((ev) => ev.id)
    .filter((id): id is string => typeof id === 'string' && id.length > 0);
}

/** Build strict quota-enforced Zod schema for custom template section payloads. */
export function buildInvitationContentSchema(quotas: InvitationQuotas = DEFAULT_INVITATION_QUOTAS) {
  return z.object({
    visible_sections: z.record(z.boolean()).optional(),
    settings: z.object({
      language: z.enum(SUPPORTED_INVITATION_LANGUAGES).default('en'),
      timezone: z.string().trim().min(2).max(64).default('Asia/Kolkata'),
      theme_color: z.string().trim().min(2).max(64).default('maroon-gold'),
      music_title: z.string().trim().max(80).optional().nullable(),
      music_url: z.string().trim().max(1000).optional().nullable(),
      music_autoplay: z.boolean().default(false),
      share_image: z.string().trim().max(1000).optional().nullable(),
      share_description: z.string().trim().max(240).optional().nullable(),
      sound_effects: z.boolean().optional(),
      celebration_age: z.string().trim().max(24).optional().nullable(),
      candle_count: z.number().int().min(1).max(12).optional().nullable(),
      section_order: z.array(z.string().trim().max(32)).max(16).optional(),
    }).optional(),
    hero: z.object({
      blessing_line: z.string().trim().max(100).optional().nullable(),
      intro_line: z.string().trim().max(100).optional().nullable(),
      partner1_name: z.string().trim().max(60).optional().nullable(),
      partner2_name: z.string().trim().max(60).optional().nullable(),
      partner1_full_name: z.string().trim().max(100).optional().nullable(),
      partner2_full_name: z.string().trim().max(100).optional().nullable(),
      tagline: z.string().trim().max(160).optional().nullable(),
      invite_line: z.string().trim().max(280).optional().nullable(),
      wedding_date: z.string().trim().max(32).optional().nullable(),
      wedding_city: z.string().trim().max(100).optional().nullable(),
      hero_photo: z.string().trim().max(1000).optional().nullable(),
      hashtag: z.string().trim().max(50).optional().nullable(),
    }).optional(),
    countdown: z.object({
      countdown_target: z.string().trim().max(64).optional().nullable(),
      countdown_label: z.string().trim().max(80).optional().nullable(),
      after_event_message: z.string().trim().max(240).optional().nullable(),
    }).optional(),
    welcome: z.object({
      welcome_title: z.string().trim().max(100).optional().nullable(),
      welcome_message: z.string().trim().max(1500).optional().nullable(),
      closing_note: z.string().trim().max(120).optional().nullable(),
    }).optional(),
    family: z.object({
      family_section_title: z.string().trim().max(80).optional().nullable(),
      family_section_subtitle: z.string().trim().max(200).optional().nullable(),
      side1_heading: z.string().trim().max(60).optional().nullable(),
      side2_heading: z.string().trim().max(60).optional().nullable(),
      compliments_heading: z.string().trim().max(80).optional().nullable(),
      hosted_by: z.string().trim().max(80).optional().nullable(),
      request_line: z.string().trim().max(240).optional().nullable(),
      partner1_father_name: z.string().trim().max(100).optional().nullable(),
      partner1_mother_name: z.string().trim().max(100).optional().nullable(),
      partner2_father_name: z.string().trim().max(100).optional().nullable(),
      partner2_mother_name: z.string().trim().max(100).optional().nullable(),
      partner1_family_name: z.string().trim().max(100).optional().nullable(),
      partner2_family_name: z.string().trim().max(100).optional().nullable(),
      partner1_family_city: z.string().trim().max(100).optional().nullable(),
      partner2_family_city: z.string().trim().max(100).optional().nullable(),
      partner1_relation_label: z.string().trim().max(40).optional().nullable(),
      partner2_relation_label: z.string().trim().max(40).optional().nullable(),
      with_best_compliments_from: z.array(z.string().trim().max(120)).max(quotas.maxCompliments).optional(),
      family_members: z.array(z.object({
        id: z.string().uuid().optional(),
        side: z.string().trim().max(60),
        relation: z.string().trim().max(80),
        name: z.string().trim().max(100),
        photo: z.string().trim().max(1000).optional().nullable(),
      })).max(quotas.maxFamilyMembers).optional(),
    }).optional(),
    story: z.object({
      story_title: z.string().trim().max(80).optional().nullable(),
      story_subtitle: z.string().trim().max(200).optional().nullable(),
      story_text: z.union([z.string().max(3000), z.array(z.string().max(1500)).max(10)]).optional().nullable(),
      story_closing: z.string().trim().max(200).optional().nullable(),
      milestones_heading: z.string().trim().max(80).optional().nullable(),
      milestones: z.array(z.object({
        id: z.string().uuid().optional(),
        label: z.string().trim().max(100),
        date: z.string().trim().max(60),
        description: z.string().trim().max(400),
        photo: z.string().trim().max(1000).optional().nullable(),
      })).max(quotas.maxMilestones).optional(),
    }).optional(),
    events_section: z.object({
      events_title: z.string().trim().max(80).optional().nullable(),
      events_subtitle: z.string().trim().max(200).optional().nullable(),
    }).optional(),
    gallery: z.object({
      gallery_title: z.string().trim().max(80).optional().nullable(),
      gallery_subtitle: z.string().trim().max(200).optional().nullable(),
      albums: z.array(z.object({
        id: z.string().uuid().optional(),
        album_name: z.string().trim().max(60),
        caption: z.string().trim().max(200).optional().nullable(),
        cover_photo: z.string().trim().max(1000).optional().nullable(),
        photos: z.array(z.object({
          id: z.string().uuid().optional(),
          image: z.string().trim().max(1000),
          caption: z.string().trim().max(200).optional().nullable(),
        })).max(quotas.maxPhotos).optional(),
      })).max(quotas.maxAlbums).optional(),
      photos: z.array(z.object({
        id: z.string().uuid().optional(),
        image: z.string().trim().max(1000),
        caption: z.string().trim().max(200).optional().nullable(),
        album_id: z.string().uuid().optional().nullable(),
        album: z.string().trim().max(60).optional().nullable(),
      })).max(quotas.maxPhotos).optional(),
    }).optional(),
    image_positions: z.record(z.string().trim().max(48)).optional(),
    video: z.object({
      video_section_title: z.string().trim().max(80).optional().nullable(),
      video_subtitle: z.string().trim().max(200).optional().nullable(),
      videos: z.array(z.object({
        id: z.string().uuid().optional(),
        video_title: z.string().trim().max(100),
        video_category: z.string().trim().max(60).optional().nullable(),
        video_source: z.enum(['link', 'upload']),
        video_url: z.string().trim().max(1000).optional().nullable(),
        video_file_url: z.string().trim().max(1000).optional().nullable(),
        thumbnail: z.string().trim().max(1000).optional().nullable(),
        video_caption: z.string().trim().max(240).optional().nullable(),
      })).max(quotas.maxVideos).optional(),
    }).optional(),
    rsvp: z.object({
      rsvp_title: z.string().trim().max(100).optional().nullable(),
      rsvp_intro: z.string().trim().max(320).optional().nullable(),
      rsvp_subtitle: z.string().trim().max(320).optional().nullable(),
      rsvp_deadline: z.string().trim().max(32).optional().nullable(),
      ask_guest_count: z.boolean().optional(),
      ask_meal_preference: z.boolean().optional(),
      meal_options: z.array(z.string().trim().max(40)).max(quotas.maxMealOptions).optional(),
      ask_accommodation: z.boolean().optional(),
      ask_message_to_couple: z.boolean().optional(),
      custom_question: z.string().trim().max(160).optional().nullable(),
      confirmation_message: z.string().trim().max(400).optional().nullable(),
      notify_email: z.string().trim().email().or(z.literal('')).optional().nullable(),
      notify_whatsapp: z.string().trim().max(32).optional().nullable(),
    }).optional(),
    guest_info: z.object({
      guest_info_title: z.string().trim().max(80).optional().nullable(),
      guest_info_subtitle: z.string().trim().max(200).optional().nullable(),
      info_blocks: z.array(z.object({
        id: z.string().uuid().optional(),
        type: z.string().trim().max(40),
        title: z.string().trim().max(80),
        body: z.string().trim().max(800),
      })).max(quotas.maxInfoBlocks).optional(),
    }).optional(),
    contact: z.object({
      contact_title: z.string().trim().max(80).optional().nullable(),
      contact_subtitle: z.string().trim().max(200).optional().nullable(),
      contacts: z.array(z.object({
        id: z.string().uuid().optional(),
        label: z.string().trim().max(60),
        name: z.string().trim().max(100),
        phone: z.string().trim().max(32).optional().nullable(),
        whatsapp: z.string().trim().max(32).optional().nullable(),
        email: z.string().trim().max(160).optional().nullable(),
      })).max(quotas.maxContacts).optional(),
    }).optional(),
    guestbook: z.object({
      guestbook_title: z.string().trim().max(80).optional().nullable(),
      guestbook_subtitle: z.string().trim().max(200).optional().nullable(),
      allow_guest_wishes: z.boolean().optional(),
      require_approval: z.boolean().optional(),
    }).optional(),
    footer: z.object({
      footer_names: z.string().trim().max(100).optional().nullable(),
      footer_message: z.string().trim().max(160).optional().nullable(),
      instagram_url: z.string().trim().max(300).optional().nullable(),
      facebook_url: z.string().trim().max(300).optional().nullable(),
      youtube_url: z.string().trim().max(300).optional().nullable(),
      location_url: z.string().trim().max(300).optional().nullable(),
      show_platform_branding: z.boolean().optional(),
    }).optional(),
  });
}

