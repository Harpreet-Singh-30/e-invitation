import {
  isLegacyDefaultAudioUrl,
  pickDefaultBackgroundMusic,
} from './backgroundMusic.js';
import {
  MASTER_WEDDING_CUSTOM_FIELDS,
  MASTER_WEDDING_EVENTS,
  MASTER_WEDDING_WISHES,
} from './masterWeddingSample.js';
import {
  INVITATION_SECTION_CONFIG,
  ROYAL_WEDDING_DEFAULT_PRESETS,
  type InvitationSectionKey,
  type RegistryFieldSpec,
  type SectionRegistryConfig,
  type ThemePresetDefinition,
} from './registry.js';

export type OccasionCategoryKey =
  | 'wedding'
  | 'engagement'
  | 'birthday'
  | 'anniversary'
  | 'baby_shower'
  | 'housewarming'
  | 'party'
  | 'religious'
  | 'family_celebration'
  | 'other';

export interface OccasionEventSample {
  name: string;
  subtitle: string;
  quote: string;
  description: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  timeNote: string;
  timezone: string;
  venueName: string;
  venueAddress: string;
  venueCity: string;
  venueAreaPublic: string;
  hideFullAddressUntilRsvp: boolean;
  mapLink: string;
  dressCode: string;
  eventArtwork:
    | 'haldi'
    | 'mehendi'
    | 'sangeet'
    | 'wedding'
    | 'reception'
    | 'custom'
    | 'celebration'
    | 'cake'
    | 'toast'
    | 'pooja'
    | 'dinner'
    | 'party';
  posterImageUrl?: string;
  rsvpRequiredForEvent: boolean;
  showEvent: boolean;
  orderIndex: number;
}

export interface OccasionWishSample {
  id: string;
  name: string;
  relation: string;
  message: string;
  approved: boolean;
}

export interface OccasionSampleDataset {
  customFields: Record<string, any>;
  events: OccasionEventSample[];
  wishes: OccasionWishSample[];
}

export function normalizeOccasionKey(raw?: string | null): OccasionCategoryKey {
  const clean = (raw || 'wedding').toLowerCase().trim().replace(/[-\s]/g, '_');
  const valid: Record<string, OccasionCategoryKey> = {
    wedding: 'wedding',
    engagement: 'engagement',
    engagements: 'engagement',
    ring_ceremony: 'engagement',
    roka: 'engagement',
    sagai: 'engagement',
    birthday: 'birthday',
    anniversary: 'anniversary',
    baby_shower: 'baby_shower',
    housewarming: 'housewarming',
    party: 'party',
    religious: 'religious',
    family_celebration: 'family_celebration',
    other: 'other',
  };
  return valid[clean] || 'other';
}

function makeUuid(catCode: string, seq: string): string {
  return `aaaaaaaa-${catCode}-4000-8000-00000000${seq.padStart(4, '0')}`;
}

export const ENGAGEMENT_HERO_IMAGES = {
  velvet_ring: '/images/occasions/engagement/velvet-ring-exchange.jpg',
  roka_courtyard: '/images/occasions/engagement/roka-marigold-courtyard.jpg',
  starlight_rooftop: '/images/occasions/engagement/starlight-rooftop-soiree.jpg',
  botanical_garden: '/images/occasions/engagement/botanical-promise-garden.jpg',
  emerald_pearl: '/images/occasions/engagement/emerald-pearl-sagai.jpg',
} as const;

export const OCCASION_HERO_IMAGES: Record<OccasionCategoryKey, string> = {
  wedding: '/images/royal-jaipur/hero-couple.jpg',
  engagement: '/images/occasions/engagement-hero.jpg',
  birthday: '/images/occasions/birthday-hero.jpg',
  anniversary: '/images/occasions/anniversary-hero.jpg',
  baby_shower: '/images/occasions/baby-shower-hero.jpg',
  housewarming: '/images/occasions/housewarming-hero.jpg',
  party: '/images/occasions/party-hero.jpg',
  religious: '/images/occasions/religious-hero.jpg',
  family_celebration: '/images/occasions/family-hero.jpg',
  other: '/images/occasions/gala-hero.jpg',
};

export const BIRTHDAY_AGE_HERO_IMAGES = {
  age_1: '/images/occasions/birthday/age-1-safari.jpg',
  age_2_3: '/images/occasions/birthday/age-2-3-toddler.jpg',
  age_3_6: '/images/occasions/birthday/age-3-6-kids.jpg',
  age_8_11: '/images/occasions/birthday/age-8-11-preteen.jpg',
  age_13_17: '/images/occasions/birthday/age-13-17-teen.jpg',
  age_18_29: '/images/occasions/birthday-hero.jpg',
  age_30_55: '/images/occasions/birthday/age-30-55-adult.jpg',
  age_60_plus: '/images/occasions/birthday/age-60-plus-elder.jpg',
  boy_astronaut: '/images/occasions/birthday/little-astronaut-boy.jpg',
  girl_fairy: '/images/occasions/birthday/fairy-petal-baby-girl.jpg',
  boy_superhero: '/images/occasions/birthday/comic-superhero-hq.jpg',
  girl_mermaid: '/images/occasions/birthday/mermaid-lagoon-girls.jpg',
  teen_festival: '/images/occasions/birthday/velvet-festival-pass.jpg',
  women_couture: '/images/occasions/birthday/couture-botanical-women.jpg',
} as const;

const BIRTHDAY_EXTRA_PRESETS: Record<string, ThemePresetDefinition> = {
  'pastel-carousel': { id: 'pastel-carousel', label: 'Pastel Sky & Carousel', swatchPrimary: '#13293D', swatchAccent: '#7DD3FC' },
  'cosmic-galaxy': { id: 'cosmic-galaxy', label: 'Cosmic Cobalt & Neon', swatchPrimary: '#070E24', swatchAccent: '#22D3EE' },
  'oak-reserve': { id: 'oak-reserve', label: 'Walnut Oak & Amber', swatchPrimary: '#1D110A', swatchAccent: '#E89B3C' },
  'heritage-emerald': { id: 'heritage-emerald', label: 'Sandalwood & Emerald', swatchPrimary: '#0B291E', swatchAccent: '#E5B85B' },
  'midnight-lullaby': { id: 'midnight-lullaby', label: 'Midnight Moon & Teddy', swatchPrimary: '#0F1B33', swatchAccent: '#F8D47C' },
  'ivory-buttercream': { id: 'ivory-buttercream', label: 'Ivory Garden & Rose', swatchPrimary: '#FFF9F5', swatchAccent: '#E07A9A' },
  'comic-pop': { id: 'comic-pop', label: 'Hero Cobalt & Sunburst', swatchPrimary: '#FFFDF4', swatchAccent: '#E11D48' },
  'turquoise-pearl': { id: 'turquoise-pearl', label: 'Crystal Aqua & Pearl', swatchPrimary: '#ECFEFF', swatchAccent: '#0D9488' },
  'holographic-pass': { id: 'holographic-pass', label: 'Backstage Chrome & Violet', swatchPrimary: '#110E1C', swatchAccent: '#F472B6' },
  'alabaster-rose': { id: 'alabaster-rose', label: 'Alabaster & Sage Couture', swatchPrimary: '#FBF7F1', swatchAccent: '#9D4E5A' },
};

export const OCCASION_PRESETS: Record<OccasionCategoryKey, ThemePresetDefinition[]> = {
  wedding: ROYAL_WEDDING_DEFAULT_PRESETS,
  engagement: [
    { id: 'garnet-champagne', label: 'Velvet Garnet & Champagne', swatchPrimary: '#3B0B18', swatchAccent: '#F3C78B' },
    { id: 'saffron-sandstone', label: 'Saffron & Sandstone Ivory', swatchPrimary: '#FDF5E8', swatchAccent: '#B91C1C' },
    { id: 'midnight-platinum', label: 'Midnight & Platinum', swatchPrimary: '#090D1F', swatchAccent: '#FDE68A' },
    { id: 'sage-alabaster', label: 'Conservatory Sage & Rose', swatchPrimary: '#FAF8F2', swatchAccent: '#3D6B56' },
    { id: 'emerald-pearl', label: 'Royal Emerald & Pearl', swatchPrimary: '#07241A', swatchAccent: '#E5B85B' },
  ],
  birthday: [
    { id: 'champagne-noir', label: 'Champagne & Obsidian', swatchPrimary: '#1A1328', swatchAccent: '#F5C451' },
    { id: 'cyber-arcade', label: 'Neon Synthwave', swatchPrimary: '#0E0626', swatchAccent: '#F72585' },
    { id: 'fairy-twilight', label: 'Storybook Lilac', swatchPrimary: '#24123D', swatchAccent: '#F472B6' },
    { id: 'safari-sunburst', label: 'Sunburst Terracotta', swatchPrimary: '#2D3A24', swatchAccent: '#E09F3E' },
  ],
  anniversary: [
    { id: 'sterling-navy', label: 'Sterling & Midnight', swatchPrimary: '#1E293B', swatchAccent: '#E2E8F0' },
    { id: 'jubilee-emerald', label: '24K Gold & Emerald', swatchPrimary: '#0F2E24', swatchAccent: '#D4AF37' },
    { id: 'ruby-velvet', label: 'Ruby & Pearl', swatchPrimary: '#581224', swatchAccent: '#F3D2B3' },
    { id: 'boho-terracotta', label: 'Sunset Terracotta', swatchPrimary: '#4A251B', swatchAccent: '#E08E6D' },
  ],
  baby_shower: [
    { id: 'starlight-mist', label: 'Starlight Sky & Cream', swatchPrimary: '#283655', swatchAccent: '#F6D68B' },
    { id: 'woodland-sage', label: 'Woodland Moss', swatchPrimary: '#243B2E', swatchAccent: '#E2B488' },
    { id: 'blush-nursery', label: 'Blush Petal & Pearl', swatchPrimary: '#723D4B', swatchAccent: '#F5C6AA' },
    { id: 'honey-meadow', label: 'Sunshine & Buttercup', swatchPrimary: '#5E4B22', swatchAccent: '#FACC15' },
  ],
  housewarming: [
    { id: 'terracotta-brass', label: 'Terracotta & Brass', swatchPrimary: '#5C2C1D', swatchAccent: '#E3A84F' },
    { id: 'nordic-olive', label: 'Scandi Linen & Olive', swatchPrimary: '#364538', swatchAccent: '#C99A5B' },
    { id: 'haveli-saffron', label: 'Jharokha Saffron', swatchPrimary: '#6D1A2B', swatchAccent: '#F59E0B' },
    { id: 'coastal-seaglass', label: 'Sea Glass & Sand', swatchPrimary: '#144B52', swatchAccent: '#E8B87D' },
  ],
  party: [
    { id: 'ultraviolet-night', label: 'Ultraviolet Rooftop', swatchPrimary: '#170B33', swatchAccent: '#D946EF' },
    { id: 'disco-chrome', label: 'Studio 54 Chrome', swatchPrimary: '#140E24', swatchAccent: '#F43F5E' },
    { id: 'speakeasy-amber', label: '1920s Noir & Gold', swatchPrimary: '#1A1611', swatchAccent: '#D4AF37' },
    { id: 'poolside-aqua', label: 'Turquoise Resort', swatchPrimary: '#083D47', swatchAccent: '#FF7E67' },
  ],
  religious: [
    { id: 'saffron-kumkum', label: 'Sacred Saffron & Gold', swatchPrimary: '#6B1C12', swatchAccent: '#F59E0B' },
    { id: 'darbar-kesari', label: 'Kesari & Royal Navy', swatchPrimary: '#14264C', swatchAccent: '#F79D1E' },
    { id: 'cathedral-sapphire', label: 'Stained Glass Sapphire', swatchPrimary: '#182449', swatchAccent: '#E7C572' },
    { id: 'noor-emerald', label: 'Noor Emerald & Pearl', swatchPrimary: '#0E3B2E', swatchAccent: '#E6C27A' },
  ],
  family_celebration: [
    { id: 'banyan-emerald', label: 'Banyan Emerald & Brass', swatchPrimary: '#13382C', swatchAccent: '#D4A853' },
    { id: 'sepia-archive', label: 'Heirloom Sepia & Walnut', swatchPrimary: '#3D2618', swatchAccent: '#DDB57B' },
    { id: 'carnival-meadow', label: 'Sunlit Carnival', swatchPrimary: '#992A2A', swatchAccent: '#FBBF24' },
    { id: 'diwali-amber', label: 'Festive Diya Amber', swatchPrimary: '#451231', swatchAccent: '#F59E0B' },
  ],
  other: [
    { id: 'sapphire-aura', label: 'Sapphire & Champagne', swatchPrimary: '#0B1736', swatchAccent: '#E0B96B' },
    { id: 'crystal-emerald', label: 'Philanthropy Emerald', swatchPrimary: '#092B24', swatchAccent: '#C9E4DE' },
    { id: 'vision-indigo', label: 'Horizon Tech Indigo', swatchPrimary: '#0A1026', swatchAccent: '#38BDF8' },
    { id: 'atlas-cognac', label: 'Wanderlust Cognac', swatchPrimary: '#2A1B14', swatchAccent: '#D99B52' },
  ],
};

export const THEME_PRESET_OVERRIDES: Record<string, ThemePresetDefinition[]> = {
  'golden-milestone': OCCASION_PRESETS.birthday,
  'retro-synth-arcade': OCCASION_PRESETS.birthday.slice().sort((a) => (a.id === 'cyber-arcade' ? -1 : 0)),
  'enchanted-storybook-birthday': OCCASION_PRESETS.birthday.slice().sort((a) => (a.id === 'fairy-twilight' ? -1 : 0)),
  'safari-wild-one': OCCASION_PRESETS.birthday.slice().sort((a) => (a.id === 'safari-sunburst' ? -1 : 0)),
  'toddler-cloud-bounce': [BIRTHDAY_EXTRA_PRESETS['pastel-carousel'], ...OCCASION_PRESETS.birthday.slice(0, 3)],
  'cosmic-quest-kids': [BIRTHDAY_EXTRA_PRESETS['cosmic-galaxy'], ...OCCASION_PRESETS.birthday.slice(0, 3)],
  'vintage-distillery-milestone': [BIRTHDAY_EXTRA_PRESETS['oak-reserve'], ...OCCASION_PRESETS.birthday.slice(0, 3)],
  'emerald-heirloom-jubilee': [BIRTHDAY_EXTRA_PRESETS['heritage-emerald'], ...OCCASION_PRESETS.birthday.slice(0, 3)],
  'little-astronaut-boy': [BIRTHDAY_EXTRA_PRESETS['midnight-lullaby'], BIRTHDAY_EXTRA_PRESETS['cosmic-galaxy'], ...OCCASION_PRESETS.birthday.slice(0, 2)],
  'fairy-petal-baby-girl': [BIRTHDAY_EXTRA_PRESETS['ivory-buttercream'], BIRTHDAY_EXTRA_PRESETS['pastel-carousel'], ...OCCASION_PRESETS.birthday.slice(0, 2)],
  'comic-superhero-hq': [BIRTHDAY_EXTRA_PRESETS['comic-pop'], ...OCCASION_PRESETS.birthday.slice(0, 3)],
  'mermaid-lagoon-girls': [BIRTHDAY_EXTRA_PRESETS['turquoise-pearl'], BIRTHDAY_EXTRA_PRESETS['pastel-carousel'], ...OCCASION_PRESETS.birthday.slice(0, 2)],
  'velvet-festival-pass': [BIRTHDAY_EXTRA_PRESETS['holographic-pass'], ...OCCASION_PRESETS.birthday.slice(0, 3)],
  'couture-botanical-women': [BIRTHDAY_EXTRA_PRESETS['alabaster-rose'], BIRTHDAY_EXTRA_PRESETS['ivory-buttercream'], ...OCCASION_PRESETS.birthday.slice(0, 2)],
  'velvet-ring-exchange': OCCASION_PRESETS.engagement.slice().sort((a) => (a.id === 'garnet-champagne' ? -1 : 0)),
  'roka-marigold-courtyard': OCCASION_PRESETS.engagement.slice().sort((a) => (a.id === 'saffron-sandstone' ? -1 : 0)),
  'starlight-rooftop-soiree': OCCASION_PRESETS.engagement.slice().sort((a) => (a.id === 'midnight-platinum' ? -1 : 0)),
  'botanical-promise-garden': OCCASION_PRESETS.engagement.slice().sort((a) => (a.id === 'sage-alabaster' ? -1 : 0)),
  'emerald-pearl-sagai': OCCASION_PRESETS.engagement.slice().sort((a) => (a.id === 'emerald-pearl' ? -1 : 0)),
  'golden-jubilee-50th': OCCASION_PRESETS.anniversary.slice().sort((a) => (a.id === 'jubilee-emerald' ? -1 : 0)),
  'ruby-romance-40th': OCCASION_PRESETS.anniversary.slice().sort((a) => (a.id === 'ruby-velvet' ? -1 : 0)),
  'boho-sunset-vows': OCCASION_PRESETS.anniversary.slice().sort((a) => (a.id === 'boho-terracotta' ? -1 : 0)),
  'woodland-fable-shower': OCCASION_PRESETS.baby_shower.slice().sort((a) => (a.id === 'woodland-sage' ? -1 : 0)),
  'sunshine-meadow-shower': OCCASION_PRESETS.baby_shower.slice().sort((a) => (a.id === 'honey-meadow' ? -1 : 0)),
  'scandi-minimal-haven': OCCASION_PRESETS.housewarming.slice().sort((a) => (a.id === 'nordic-olive' ? -1 : 0)),
  'rajasthani-jharokha-griha': OCCASION_PRESETS.housewarming.slice().sort((a) => (a.id === 'haveli-saffron' ? -1 : 0)),
  'coastal-breeze-home': OCCASION_PRESETS.housewarming.slice().sort((a) => (a.id === 'coastal-seaglass' ? -1 : 0)),
  'studio54-disco-glam': OCCASION_PRESETS.party.slice().sort((a) => (a.id === 'disco-chrome' ? -1 : 0)),
  'speakeasy-roaring-twenties': OCCASION_PRESETS.party.slice().sort((a) => (a.id === 'speakeasy-amber' ? -1 : 0)),
  'poolside-sun-drenched-bash': OCCASION_PRESETS.party.slice().sort((a) => (a.id === 'poolside-aqua' ? -1 : 0)),
  'waheguru-anand-blessings': OCCASION_PRESETS.religious.slice().sort((a) => (a.id === 'darbar-kesari' ? -1 : 0)),
  'cathedral-grace-communion': OCCASION_PRESETS.religious.slice().sort((a) => (a.id === 'cathedral-sapphire' ? -1 : 0)),
  'noor-e-mehfil-nikah-eid': OCCASION_PRESETS.religious.slice().sort((a) => (a.id === 'noor-emerald' ? -1 : 0)),
  'vintage-roots-family-archive': OCCASION_PRESETS.family_celebration.slice().sort((a) => (a.id === 'sepia-archive' ? -1 : 0)),
  'sunlit-picnic-carnival': OCCASION_PRESETS.family_celebration.slice().sort((a) => (a.id === 'carnival-meadow' ? -1 : 0)),
  'festive-diwali-family-milan': OCCASION_PRESETS.family_celebration.slice().sort((a) => (a.id === 'diwali-amber' ? -1 : 0)),
  'philanthropy-crystal-ball': OCCASION_PRESETS.other.slice().sort((a) => (a.id === 'crystal-emerald' ? -1 : 0)),
  'tech-summit-future-vision': OCCASION_PRESETS.other.slice().sort((a) => (a.id === 'vision-indigo' ? -1 : 0)),
  'bon-voyage-wanderlust': OCCASION_PRESETS.other.slice().sort((a) => (a.id === 'atlas-cognac' ? -1 : 0)),
};

export function getOccasionThemePresets(
  occasionType?: string | null,
  themeSlug?: string | null
): ThemePresetDefinition[] {
  const cleanSlug = (themeSlug || '').toLowerCase().trim();
  if (cleanSlug && THEME_PRESET_OVERRIDES[cleanSlug]) {
    return THEME_PRESET_OVERRIDES[cleanSlug];
  }
  const key = normalizeOccasionKey(occasionType);
  return OCCASION_PRESETS[key] || ROYAL_WEDDING_DEFAULT_PRESETS;
}

const BASE_VISIBLE_SECTIONS = {
  COUNTDOWN: true,
  COUPLE_INTRO: true,
  FAMILY_BLESSINGS: true,
  LOVE_STORY: true,
  EVENTS_TIMELINE: true,
  GALLERY: true,
  VIDEO_GALLERY: true,
  RSVP_FORM: true,
  GUEST_INFO: true,
  HOSPITALITY_CONTACT: true,
  GUESTBOOK_WISHES: true,
};

const OCCASION_BASE_SAMPLES: Record<Exclude<OccasionCategoryKey, 'wedding'>, OccasionSampleDataset> = {
  birthday: {
    customFields: {
      visible_sections: BASE_VISIBLE_SECTIONS,
      settings: {
        language: 'en' as const,
        timezone: 'Asia/Kolkata',
        theme_color: 'champagne-noir',
        music_title: 'Champagne Sax & Celebratory Suite',
        music_url: '',
        music_autoplay: false,
        share_image: OCCASION_HERO_IMAGES.birthday,
        share_description: "You're invited to celebrate Aryan's 25th Golden Soirée under the skyline stars.",
      },
      hero: {
        blessing_line: 'GOLDEN SOIRÉE • AGES 18–29',
        intro_line: 'Put on your sparkles & raise a glass with us for',
        partner1_name: 'Aryan Malhotra',
        partner2_name: 'Turning 25',
        partner1_full_name: 'Aryan Malhotra',
        partner2_full_name: 'Quarter-Century • Rooftop Edition',
        tagline: 'Young, fearless dreams, loud laughs & unforgettable midnight toasts',
        invite_line: 'Join friends and family for craft cocktails, candlelit toasts, birthday cake & rooftop dancing until late.',
        wedding_date: '2027-04-18',
        wedding_city: 'South Mumbai',
        hero_photo: OCCASION_HERO_IMAGES.birthday,
        hashtag: '#AryanTurns25',
      },
      countdown: {
        countdown_target: '2027-04-18T19:30',
        countdown_label: 'Countdown to Cake & Champagne Toast',
        after_event_message: 'Thank you for making this milestone birthday utterly unforgettable!',
      },
      welcome: {
        welcome_title: 'An Evening Worth Raising a Glass To',
        welcome_message:
          'Turning thirty feels sweeter when the people who shaped every chapter are in the same room.\n\nCome hungry for truffle canapés, live jazz transitioning to vinyl dance hits, and a midnight sparkler toast overlooking the Arabian Sea.',
        closing_note: 'Come with your brightest energy — Aryan & Hosts',
      },
      family: {
        family_section_title: 'Hosted By & Inner Circle',
        side1_heading: 'Hosted With Love By',
        side2_heading: 'Party Squad & Toasters',
        compliments_heading: 'Cheers & Best Wishes From',
        hosted_by: 'Hosted by The Malhotra Family & Friends',
        request_line: 'Together with our closest friends and cousins, we cannot wait to welcome you at the rooftop.',
        partner1_family_name: 'Vikram & Anjali Malhotra',
        partner1_family_city: 'Marine Drive, Mumbai',
        partner1_mother_name: 'Anjali Malhotra',
        partner1_father_name: 'Vikram Malhotra',
        partner2_family_name: 'Club 30 Inner Circle',
        partner2_family_city: 'Bandra & Colaba',
        partner2_mother_name: 'Rhea Kapoor (Chief Planner)',
        partner2_father_name: 'Kabir Khanna (Emcee & Toastmaster)',
        with_best_compliments_from: [
          'The Malhotra Parents & Siblings',
          'College Crew from St. Xavier’s',
          'Sunday Cricket & Coffee Club',
        ],
        family_members: [
          {
            id: makeUuid('1001', '01'),
            side: 'Host',
            relation: 'Party Planner & Sister',
            name: 'Naina Malhotra',
            photo: OCCASION_HERO_IMAGES.birthday,
          },
          {
            id: makeUuid('1001', '02'),
            side: 'Squad',
            relation: 'Toastmaster & Best Friend',
            name: 'Kabir Khanna',
            photo: OCCASION_HERO_IMAGES.party,
          },
        ],
      },
      story: {
        story_title: 'Three Decades in Highlights',
        story_text:
          'From backyard cricket matches in Mumbai to launching a studio, trekking through Spiti, and adopting our golden retriever Leo — these past ten years flew by in good company.\n\nBefore kicking off the next decade, let’s pause to celebrate every laugh and late-night memory together.',
        milestones_heading: 'Milestone Chapters',
        milestones: [
          {
            id: makeUuid('1001', '11'),
            label: 'First Backyard Concert',
            date: 'Age 12',
            description: 'Borrowed my cousin’s acoustic guitar and played two chords all summer.',
            photo: OCCASION_HERO_IMAGES.family_celebration,
          },
          {
            id: makeUuid('1001', '12'),
            label: 'Midnight Ladakhi Roadtrip',
            date: 'Age 24',
            description: 'Five friends, one old SUV, and the clearest Milky Way sky imaginable.',
            photo: OCCASION_HERO_IMAGES.party,
          },
          {
            id: makeUuid('1001', '13'),
            label: 'Entering Chapter 30',
            date: 'April 2027',
            description: 'Bringing everyone together under one golden candlelit roof.',
            photo: OCCASION_HERO_IMAGES.birthday,
          },
        ],
      },
      events_section: {
        events_title: 'Party Program & Schedule',
        events_subtitle: 'Cocktails at dusk, sparkler cake cutting & rooftop after-party',
      },
      gallery: {
        gallery_title: 'Flashback Moments',
        gallery_subtitle: 'Snapshots from unforgettable travels & birthdays past',
        albums: [
          {
            id: makeUuid('1001', '21'),
            album_name: 'Golden Flashbacks',
            caption: 'Candid moments across the decades',
            cover_photo: OCCASION_HERO_IMAGES.birthday,
            photos: [
              { id: makeUuid('1001', '31'), image: OCCASION_HERO_IMAGES.birthday, caption: 'Sparkler cake inspiration for the big 30' },
              { id: makeUuid('1001', '32'), image: OCCASION_HERO_IMAGES.party, caption: 'Rooftop cocktails with the crew' },
            ],
          },
          {
            id: makeUuid('1001', '22'),
            album_name: 'Travel & Friends',
            caption: 'Warm evenings and late laughs',
            cover_photo: OCCASION_HERO_IMAGES.family_celebration,
            photos: [
              { id: makeUuid('1001', '33'), image: OCCASION_HERO_IMAGES.family_celebration, caption: 'Family dinner table under lantern light' },
              { id: makeUuid('1001', '34'), image: OCCASION_HERO_IMAGES.other, caption: 'Black-tie celebration moments' },
            ],
          },
        ],
        photos: [
          { id: makeUuid('1001', '31'), image: OCCASION_HERO_IMAGES.birthday, caption: 'Sparkler cake inspiration', album: 'Golden Flashbacks' },
          { id: makeUuid('1001', '32'), image: OCCASION_HERO_IMAGES.party, caption: 'Rooftop cocktails with the crew', album: 'Golden Flashbacks' },
          { id: makeUuid('1001', '33'), image: OCCASION_HERO_IMAGES.family_celebration, caption: 'Dinner table warmth', album: 'Travel & Friends' },
        ],
      },
      video: {
        video_section_title: 'Birthday Teaser & Highlights',
        video_subtitle: 'Hit play on the highlight reel or watch our favorite throwbacks',
        videos: [
          {
            id: makeUuid('1001', '41'),
            video_title: 'Chapter 30 — Highlight Reel',
            video_category: 'Birthday Teaser',
            video_source: 'link',
            video_url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
            thumbnail: OCCASION_HERO_IMAGES.birthday,
            video_caption: 'A celebratory teaser leading into our big evening.',
          },
        ],
      },
      rsvp: {
        rsvp_title: 'Confirm Your Party Spot',
        rsvp_intro: 'Please RSVP so we can personalize your welcome drink and dessert bar treat.',
        rsvp_deadline: '2027-04-05',
        ask_guest_count: true,
        ask_meal_preference: true,
        meal_options: ['Vegetarian', 'Non-Vegetarian', 'Vegan', 'Gluten-Free'],
        ask_accommodation: false,
        ask_message_to_couple: true,
        custom_question: 'Which throwback song must play when you hit the dance floor?',
        confirmation_message: 'See you on the dance floor! Your digital party pass is locked in.',
      },
      guest_info: {
        guest_info_title: 'Party Guide & Tips',
        guest_info_subtitle: 'Everything to make your evening effortless',
        info_blocks: [
          {
            id: makeUuid('1001', '51'),
            type: 'dress',
            title: 'Dress Code Inspiration',
            body: 'Cocktail Chic with a touch of gold, obsidian, or jewel tones — comfortable shoes encouraged for dancing!',
          },
          {
            id: makeUuid('1001', '52'),
            type: 'parking',
            title: 'Complimentary Valet',
            body: 'Valet drop-off is right outside the West Lobby elevators starting at 7:00 PM.',
          },
          {
            id: makeUuid('1001', '53'),
            type: 'gifts',
            title: 'Your Presence Is the Gift',
            body: 'No boxed gifts needed — bring a favorite photo, story, or a toast card for the memory jar.',
          },
        ],
      },
      contact: {
        contact_title: 'Host & Planner Desk',
        contacts: [
          { id: makeUuid('1001', '61'), label: 'Host Contact', name: 'Naina Malhotra', phone: '+91 98200 11223', whatsapp: '+91 98200 11223', email: 'celebrate@invitehub.example' },
          { id: makeUuid('1001', '62'), label: 'Venue Concierge', name: 'Skyline Lounge Desk', phone: '+91 22 4000 3030', whatsapp: '', email: '' },
        ],
      },
      guestbook: {
        guestbook_title: 'Birthday Wishes Wall',
        guestbook_subtitle: 'Drop a favorite memory or birthday blessing before the candles are lit',
        allow_guest_wishes: true,
        require_approval: false,
      },
      footer: {
        footer_names: 'Aryan • Turning 30',
        footer_message: 'Made with sparklers & joy • See you at the toast',
        show_platform_branding: true,
      },
    },
    events: [
      {
        name: 'Golden Hour Mixology & Canapés',
        subtitle: 'Sunset Cocktails & Live Jazz Sax',
        quote: 'Warm evening breeze and signature smoked-gold elixirs',
        description: 'Arrive early for coastal views, Polaroid memory booths, and live saxophone.',
        eventDate: '2027-04-18',
        startTime: '19:30',
        endTime: '21:00',
        timeNote: 'Doors open at 7:15 PM',
        timezone: 'Asia/Kolkata',
        venueName: 'The Skyview Observatory Terrace',
        venueAddress: 'Level 42, Horizon Tower, Marine Drive, Mumbai 400020',
        venueCity: 'Mumbai',
        venueAreaPublic: 'Marine Drive, South Mumbai',
        hideFullAddressUntilRsvp: false,
        mapLink: 'https://maps.google.com/?q=Marine+Drive+Mumbai',
        dressCode: 'Cocktail Chic / Touch of Gold',
        eventArtwork: 'toast',
        posterImageUrl: OCCASION_HERO_IMAGES.party,
        rsvpRequiredForEvent: true,
        showEvent: true,
        orderIndex: 0,
      },
      {
        name: 'Sparkler Cake Cutting & Milestone Toast',
        subtitle: 'Chapter 30 Candle Wish & Speeches',
        quote: 'Make a wish under indoor cold sparklers and champagne cascades',
        description: 'Family and close friends share short 60-second toasts before the artisan dark-chocolate & gold-leaf cake.',
        eventDate: '2027-04-18',
        startTime: '21:15',
        endTime: '22:15',
        timeNote: 'Main countdown wish at 9:30 PM',
        timezone: 'Asia/Kolkata',
        venueName: 'The Celestial Lounge',
        venueAddress: 'Level 42, Horizon Tower, Marine Drive, Mumbai 400020',
        venueCity: 'Mumbai',
        venueAreaPublic: 'Marine Drive, South Mumbai',
        hideFullAddressUntilRsvp: false,
        mapLink: 'https://maps.google.com/?q=Marine+Drive+Mumbai',
        dressCode: 'Festive Evening Glam',
        eventArtwork: 'cake',
        posterImageUrl: OCCASION_HERO_IMAGES.birthday,
        rsvpRequiredForEvent: true,
        showEvent: true,
        orderIndex: 1,
      },
      {
        name: 'Midnight Vinyl & After-Party',
        subtitle: 'DJ Set & Late-Night Comfort Slider Bar',
        quote: 'High-energy classics from the 90s, 2000s & Bollywood remixes',
        description: 'Kick off your heels and hit the glowing dance floor until the stars fade.',
        eventDate: '2027-04-18',
        startTime: '22:30',
        endTime: '01:30',
        timeNote: 'Espresso martini & churro bar opens at 11:30 PM',
        timezone: 'Asia/Kolkata',
        venueName: 'Horizon Underground Velvet Room',
        venueAddress: 'Level 41, Horizon Tower, Marine Drive, Mumbai 400020',
        venueCity: 'Mumbai',
        venueAreaPublic: 'Marine Drive, South Mumbai',
        hideFullAddressUntilRsvp: false,
        mapLink: 'https://maps.google.com/?q=Marine+Drive+Mumbai',
        dressCode: 'Smart After-Party',
        eventArtwork: 'party',
        posterImageUrl: OCCASION_HERO_IMAGES.other,
        rsvpRequiredForEvent: true,
        showEvent: true,
        orderIndex: 2,
      },
    ],
    wishes: [
      {
        id: makeUuid('1001', '71'),
        name: 'Rohan & Tara Kapoor',
        relation: 'Best Friends since College',
        message: 'Happy 30th Aryan! Counting down to the rooftop toast — already picked our throwback track!',
        approved: true,
      },
      {
        id: makeUuid('1001', '72'),
        name: 'Vikram & Anjali Malhotra',
        relation: 'Proud Parents',
        message: 'Watching you grow into the kindest, most driven person has been our greatest joy.',
        approved: true,
      },
    ],
  },

  anniversary: {
    customFields: {
      visible_sections: BASE_VISIBLE_SECTIONS,
      settings: {
        language: 'en' as const,
        timezone: 'Asia/Kolkata',
        theme_color: 'sterling-navy',
        music_title: 'Moonlight Violin & Waltz Sonata',
        music_url: '',
        music_autoplay: false,
        share_image: OCCASION_HERO_IMAGES.anniversary,
        share_description: 'Celebrating 25 radiant years of Rajesh & Sunita — Vow Renewal & Silver Jubilee Banquet.',
      },
      hero: {
        blessing_line: 'SILVER JUBILEE • 25 YEARS OF DEVOTION',
        intro_line: 'With gratitude for every shared season, join us to celebrate',
        partner1_name: 'Rajesh',
        partner2_name: 'Sunita',
        partner1_full_name: 'Rajesh Sharma',
        partner2_full_name: 'Sunita Sharma',
        tagline: 'Twenty-five golden seasons, one timeless love story still unfolding',
        invite_line: 'Our children and families warmly invite you to an intimate candlelit vow renewal and Silver Jubilee celebration banquet.',
        wedding_date: '2027-09-20',
        wedding_city: 'Udaipur, Rajasthan',
        hero_photo: OCCASION_HERO_IMAGES.anniversary,
        hashtag: '#25YearsOfRajeshSunita',
      },
      countdown: {
        countdown_target: '2027-09-20T18:30',
        countdown_label: 'Countdown to the Silver Vow Renewal',
        after_event_message: 'Thank you for walking alongside us through twenty-five cherished years!',
      },
      welcome: {
        welcome_title: 'A Quarter Century of Shared Dreams',
        welcome_message:
          'Twenty-five years ago we made a quiet promise in front of the people we loved most.\n\nThrough milestones big and small, your friendship and family warmth anchored our home. Come raise a silver-rimmed glass with us under the lantern-lit courtyard.',
        closing_note: 'With eternal affection — Rajesh, Sunita, Rohan & Priya',
      },
      family: {
        family_section_title: 'Hosted By Our Family',
        side1_heading: 'Our Proud Children',
        side2_heading: 'Extended Family & Elders',
        compliments_heading: 'Blessings From Both Families',
        hosted_by: 'Lovingly hosted by Rohan, Priya & The Sharma Family',
        request_line: 'From grandchildren to lifelong college friends — every generation completes this celebration.',
        partner1_family_name: 'Rohan & Priya Sharma',
        partner1_family_city: 'Mumbai & Bengaluru',
        partner1_mother_name: 'Priya Sharma (Daughter & Planner)',
        partner1_father_name: 'Rohan Sharma (Son & Emcee)',
        partner2_family_name: 'The Elders & Siblings Circle',
        partner2_family_city: 'New Delhi & Jaipur',
        partner2_mother_name: 'Smt. Kamla Sharma',
        partner2_father_name: 'Shri Harbans Lal Verma',
        with_best_compliments_from: [
          'The Verma & Sharma Families',
          'Neighbors & Friends of 25 Years',
        ],
        family_members: [
          {
            id: makeUuid('1002', '01'),
            side: 'Children',
            relation: 'Daughter & Event Host',
            name: 'Priya Sharma',
            photo: OCCASION_HERO_IMAGES.anniversary,
          },
          {
            id: makeUuid('1002', '02'),
            side: 'Children',
            relation: 'Son & Film Curator',
            name: 'Rohan Sharma',
            photo: OCCASION_HERO_IMAGES.family_celebration,
          },
        ],
      },
      story: {
        story_title: 'Twenty-Five Years in Chapters',
        story_text:
          'From a rainy November wedding in Delhi to raising two wonderful children, Sunday morning filter coffee rituals, and silver-haired walks by Lake Pichola — every year has taught us deeper kindness.',
        milestones_heading: 'Our Silver Timeline',
        milestones: [
          {
            id: makeUuid('1002', '11'),
            label: 'Where Forever Began',
            date: 'September 2002',
            description: 'Exchanged wedding garlands under monsoon clouds with three hundred smiling guests.',
            photo: OCCASION_HERO_IMAGES.anniversary,
          },
          {
            id: makeUuid('1002', '12'),
            label: 'Our First Home Together',
            date: 'May 2009',
            description: 'Painted our living room walls at midnight while our kids drew stars on cardboard boxes.',
            photo: OCCASION_HERO_IMAGES.housewarming,
          },
          {
            id: makeUuid('1002', '13'),
            label: 'Quarter-Century Jubilee',
            date: 'September 2027',
            description: 'Renewing our promises surrounded by everyone who believed in our journey.',
            photo: OCCASION_HERO_IMAGES.other,
          },
        ],
      },
      events_section: {
        events_title: 'Silver Jubilee Evening',
        events_subtitle: 'A sunset vow renewal ceremony followed by dinner & family tributes',
      },
      gallery: {
        gallery_title: 'Albums Across 25 Years',
        gallery_subtitle: 'Archival frames, travel memories & family milestones',
        albums: [
          {
            id: makeUuid('1002', '21'),
            album_name: 'Candlelit Reflections',
            caption: 'Golden evenings & celebration highlights',
            cover_photo: OCCASION_HERO_IMAGES.anniversary,
            photos: [
              { id: makeUuid('1002', '31'), image: OCCASION_HERO_IMAGES.anniversary, caption: 'Lanterns by the anniversary table' },
              { id: makeUuid('1002', '32'), image: OCCASION_HERO_IMAGES.family_celebration, caption: 'Sunday courtyard gatherings' },
            ],
          },
        ],
        photos: [
          { id: makeUuid('1002', '31'), image: OCCASION_HERO_IMAGES.anniversary, caption: 'Lanterns by the anniversary table', album: 'Candlelit Reflections' },
          { id: makeUuid('1002', '32'), image: OCCASION_HERO_IMAGES.family_celebration, caption: 'Sunday courtyard gatherings', album: 'Candlelit Reflections' },
        ],
      },
      video: {
        video_section_title: '25-Year Retrospective Film',
        video_subtitle: 'A heartfelt tribute reel assembled by family',
        videos: [
          {
            id: makeUuid('1002', '41'),
            video_title: '25 Years of Rajesh & Sunita',
            video_category: 'Jubilee Tribute',
            video_source: 'link',
            video_url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
            thumbnail: OCCASION_HERO_IMAGES.anniversary,
            video_caption: 'A visual anthology of twenty-five unforgettable years.',
          },
        ],
      },
      rsvp: {
        rsvp_title: 'Celebrate With Us',
        rsvp_intro: 'Confirm your table seat so we can arrange accommodation and dinner courses.',
        rsvp_deadline: '2027-09-01',
        ask_guest_count: true,
        ask_meal_preference: true,
        meal_options: ['Pure Vegetarian', 'Non-Vegetarian', 'Jain', 'Kids Plate'],
        ask_accommodation: true,
        ask_message_to_couple: true,
        custom_question: 'Share a favorite memory of the couple over the years:',
        confirmation_message: 'With warmest gratitude — your seats for the Silver Jubilee evening are reserved.',
      },
      guest_info: {
        guest_info_title: 'Hospitality & Dress Note',
        guest_info_subtitle: 'Travel, wardrobe & stay arrangements',
        info_blocks: [
          {
            id: makeUuid('1002', '51'),
            type: 'dress',
            title: 'Evening Wardrobe',
            body: 'Silver, charcoal, champagne pastels, or heirloom silk sarees & bandhgalas.',
          },
          {
            id: makeUuid('1002', '52'),
            type: 'stay',
            title: 'Palace Wing Suites',
            body: 'Preferred family suite rates are held under “Sharma 25th Jubilee”.',
          },
        ],
      },
      contact: {
        contact_title: 'Children & Host Concierge',
        contacts: [
          { id: makeUuid('1002', '61'), label: 'Host Planner', name: 'Priya Sharma', phone: '+91 98111 22334', whatsapp: '+91 98111 22334', email: '' },
          { id: makeUuid('1002', '62'), label: 'Hospitality', name: 'Rohan Sharma', phone: '+91 98111 55667', whatsapp: '+91 98111 55667', email: '' },
        ],
      },
      guestbook: {
        guestbook_title: 'Anniversary Wishes',
        guestbook_subtitle: 'Share your blessings and favorite memories of the couple',
        allow_guest_wishes: true,
        require_approval: false,
      },
      footer: {
        footer_names: 'Rajesh & Sunita • 25 Years',
        footer_message: 'Forever young at heart • Silver Jubilee 2027',
        show_platform_branding: true,
      },
    },
    events: [
      {
        name: 'Moonlit Vow Renewal & Ring Exchange',
        subtitle: 'Intimate Lakeside Ceremony Under Fairylights',
        quote: 'Reaffirming twenty-five years of promise and tenderness',
        description: 'Live string quartet welcomes guests as children escort Rajesh & Sunita down the petal aisle.',
        eventDate: '2027-09-20',
        startTime: '18:00',
        endTime: '19:30',
        timeNote: 'Welcome tea served at 5:30 PM',
        timezone: 'Asia/Kolkata',
        venueName: 'The Silver Pavilion Terrace',
        venueAddress: 'Heritage Lakefront Hotel, Fateh Sagar, Udaipur 313001',
        venueCity: 'Udaipur',
        venueAreaPublic: 'Fateh Sagar Promenade, Udaipur',
        hideFullAddressUntilRsvp: false,
        mapLink: 'https://maps.google.com/?q=Fateh+Sagar+Udaipur',
        dressCode: 'Silver & Ivory Evening Attire',
        eventArtwork: 'celebration',
        posterImageUrl: OCCASION_HERO_IMAGES.anniversary,
        rsvpRequiredForEvent: true,
        showEvent: true,
        orderIndex: 0,
      },
      {
        name: 'Silver Jubilee Toast & Sit-Down Gala Dinner',
        subtitle: 'Tribute Film, Family Speeches & Ballroom Waltz',
        quote: 'Raising a sparkling flute to the next twenty-five golden years',
        description: 'Curated five-course heritage banquet accompanied by family stories and romantic waltzes.',
        eventDate: '2027-09-20',
        startTime: '20:00',
        endTime: '23:30',
        timeNote: 'Champagne toast at 8:30 PM',
        timezone: 'Asia/Kolkata',
        venueName: 'Crystal Courtyard Ballroom',
        venueAddress: 'Heritage Lakefront Hotel, Fateh Sagar, Udaipur 313001',
        venueCity: 'Udaipur',
        venueAreaPublic: 'Fateh Sagar Promenade, Udaipur',
        hideFullAddressUntilRsvp: false,
        mapLink: 'https://maps.google.com/?q=Fateh+Sagar+Udaipur',
        dressCode: 'Formal Evening / Sterling Accents',
        eventArtwork: 'dinner',
        posterImageUrl: OCCASION_HERO_IMAGES.other,
        rsvpRequiredForEvent: true,
        showEvent: true,
        orderIndex: 1,
      },
    ],
    wishes: [
      {
        id: makeUuid('1002', '71'),
        name: 'Dr. Anand & Meenakshi Verma',
        relation: 'Siblings',
        message: 'Twenty-five years of kindness, warmth, and setting the gold standard for marriage. Congratulations!',
        approved: true,
      },
    ],
  },

  baby_shower: {
    customFields: {
      visible_sections: BASE_VISIBLE_SECTIONS,
      settings: {
        language: 'en' as const,
        timezone: 'Asia/Kolkata',
        theme_color: 'starlight-mist',
        music_title: 'Celestial Musicbox Lullaby',
        music_url: '',
        music_autoplay: false,
        share_image: OCCASION_HERO_IMAGES.baby_shower,
        share_description: 'A sweet little miracle is on the way! Join Aarav & Priya for a Celestial Baby Shower.',
      },
      hero: {
        blessing_line: 'OVER THE MOON • A SWEET MIRACLE ARRIVES SOON',
        intro_line: 'With hearts overflowing with wonder, come shower love upon',
        partner1_name: 'Priya',
        partner2_name: 'Aarav',
        partner1_full_name: 'Priya & Aarav Verma',
        partner2_full_name: 'Welcoming Baby Verma • Autumn 2027',
        tagline: 'Tiny toes, starlit dreams, and a lifetime of cuddles waiting to begin',
        invite_line: 'Join us for a sunlit conservatory afternoon of high tea, storybook wishes, warm laughter, and blessings before our little star arrives.',
        wedding_date: '2027-05-18',
        wedding_city: 'Bengaluru',
        hero_photo: OCCASION_HERO_IMAGES.baby_shower,
        hashtag: '#LittleStarVerma',
      },
      countdown: {
        countdown_target: '2027-05-18T15:30',
        countdown_label: 'Counting Down to High Tea & Blessings',
        after_event_message: 'Thank you for wrapping our little miracle in so much love and prayer!',
      },
      welcome: {
        welcome_title: 'Hello, Sweetest Chapter',
        welcome_message:
          'Before tiny footsteps echo through our hallways, we want to gather our dearest village of aunts, uncles, grandparents, and friends.\n\nCome enjoy pastel macaroons, light acoustic lullabies, predictions for Baby’s birthday, and heartfelt notes for Baby’s keepsake time capsule.',
        closing_note: 'Full of wonder & gratitude — Priya & Aarav',
      },
      family: {
        family_section_title: 'Grandparents & Shower Hosts',
        side1_heading: 'Host Circle & Godparents',
        side2_heading: 'Overjoyed Grandparents',
        compliments_heading: 'Wrapped In Warm Wishes By',
        hosted_by: 'Hosted with love by Aunties & Grandparents-to-be',
        request_line: 'It takes a village full of love to raise a child — and we are blessed with the very best.',
        partner1_family_name: 'Neha & Kriti (Showrunners)',
        partner1_family_city: 'Indiranagar, Bengaluru',
        partner1_mother_name: 'Neha Rao (Maternal Aunt)',
        partner1_father_name: 'Dev Verma (Paternal Uncle)',
        partner2_family_name: 'Soon-to-Be Dada, Dadi, Nana & Nani',
        partner2_family_city: 'Bengaluru & Pune',
        partner2_mother_name: 'Smt. Rekha Verma & Smt. Lata Kulkarni',
        partner2_father_name: 'Shri Suresh Verma & Shri Arvind Kulkarni',
        with_best_compliments_from: [
          'Cousins Waiting to Play',
          'Mama’s Mommy Group & Friends',
        ],
        family_members: [
          {
            id: makeUuid('1003', '01'),
            side: 'Host',
            relation: 'Aunt-to-be & Decorator',
            name: 'Neha Rao',
            photo: OCCASION_HERO_IMAGES.baby_shower,
          },
          {
            id: makeUuid('1003', '02'),
            side: 'Elders',
            relation: 'Overjoyed Grandmother-to-be',
            name: 'Smt. Lata Kulkarni',
            photo: OCCASION_HERO_IMAGES.family_celebration,
          },
        ],
      },
      story: {
        story_title: 'Preparing the Nest',
        story_text:
          'Painting clouds across the nursery ceiling, folding thumb-sized socks, and hearing that very first heartbeat turned our whole world softer and brighter.\n\nWe cannot wait to introduce our little star to all of you.',
        milestones_heading: 'Bump to Cradle Moments',
        milestones: [
          {
            id: makeUuid('1003', '11'),
            label: 'Two Pink Lines of Pure Magic',
            date: 'December 2026',
            description: 'Tears, happy hugs, and a quiet morning coffee soaking in the sweetest news.',
            photo: OCCASION_HERO_IMAGES.baby_shower,
          },
          {
            id: makeUuid('1003', '12'),
            label: 'Building the Storybook Nursery',
            date: 'March 2027',
            description: 'Assembling the heirloom wooden cradle and hanging felt stars above.',
            photo: OCCASION_HERO_IMAGES.housewarming,
          },
        ],
      },
      events_section: {
        events_title: 'Shower Program & Activities',
        events_subtitle: 'Garden high tea, Godh Bharai blessings & storybook keepsake table',
      },
      gallery: {
        gallery_title: 'Pre-Arrival Keepsakes',
        gallery_subtitle: 'Maternity portraits & nursery details',
        albums: [
          {
            id: makeUuid('1003', '21'),
            album_name: 'Nursery & Conservatory',
            caption: 'Dreamy pastel details ahead of arrival',
            cover_photo: OCCASION_HERO_IMAGES.baby_shower,
            photos: [
              { id: makeUuid('1003', '31'), image: OCCASION_HERO_IMAGES.baby_shower, caption: 'Sunlit conservatory high-tea setting' },
            ],
          },
        ],
        photos: [
          { id: makeUuid('1003', '31'), image: OCCASION_HERO_IMAGES.baby_shower, caption: 'Sunlit conservatory setting', album: 'Nursery & Conservatory' },
        ],
      },
      video: {
        video_section_title: 'Nursery Peek & Invite Film',
        video_subtitle: 'A gentle message from the parents-to-be',
        videos: [
          {
            id: makeUuid('1003', '41'),
            video_title: 'Counting Stars Until You Arrive',
            video_category: 'Storybook Film',
            video_source: 'link',
            video_url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
            thumbnail: OCCASION_HERO_IMAGES.baby_shower,
            video_caption: 'A warm peek into the nursery preparations.',
          },
        ],
      },
      rsvp: {
        rsvp_title: 'Join Our Baby Shower',
        rsvp_intro: 'Please confirm your presence for garden high tea & dietary accommodations.',
        rsvp_deadline: '2027-05-05',
        ask_guest_count: true,
        ask_meal_preference: true,
        meal_options: ['Vegetarian High Tea', 'Gluten-Free / Vegan', 'Non-Vegetarian Savory'],
        ask_accommodation: false,
        ask_message_to_couple: true,
        custom_question: 'Guess Baby’s arrival date or bring a favorite childhood book recommendation:',
        confirmation_message: 'Wrapped in gratitude — your seat at the conservatory tea table is reserved!',
      },
      guest_info: {
        guest_info_title: 'Wishing Well & Notes',
        guest_info_subtitle: 'Attire, books & registry guidelines',
        info_blocks: [
          {
            id: makeUuid('1003', '51'),
            type: 'gifts',
            title: 'Bring a Book Instead of a Card',
            body: 'We are building Baby’s first library! Please sign your favorite childhood storybook inside the cover.',
          },
          {
            id: makeUuid('1003', '52'),
            type: 'dress',
            title: 'Daytime Garden Pastels',
            body: 'Buttercream, dusty sage, soft lilac, sky blue, or breathable ivory florals.',
          },
        ],
      },
      contact: {
        contact_title: 'Shower Host Contacts',
        contacts: [
          { id: makeUuid('1003', '61'), label: 'Hostess', name: 'Neha Rao', phone: '+91 99000 11223', whatsapp: '+91 99000 11223', email: '' },
        ],
      },
      guestbook: {
        guestbook_title: 'Blessings for Baby & Parents',
        guestbook_subtitle: 'Leave a gentle wish or prediction for our little miracle',
        allow_guest_wishes: true,
        require_approval: false,
      },
      footer: {
        footer_names: 'Priya & Aarav • Baby Verma 2027',
        footer_message: 'Over the moon and counting stars',
        show_platform_branding: true,
      },
    },
    events: [
      {
        name: 'Welcome Mocktails & Wish-Book Station',
        subtitle: 'Storybook Signing & Polaroid Corner',
        quote: 'Sign Baby’s first bookshelf while sipping chilled lavender lemonade',
        description: 'Write predictions for birth date, eye color, and timeless parenting wisdom.',
        eventDate: '2027-05-18',
        startTime: '15:30',
        endTime: '16:30',
        timeNote: 'Conservatory doors open at 3:30 PM',
        timezone: 'Asia/Kolkata',
        venueName: 'Rosewood Glass Conservatory',
        venueAddress: '18 Botanical Lane, Sadashivanagar, Bengaluru 560080',
        venueCity: 'Bengaluru',
        venueAreaPublic: 'Sadashivanagar, Bengaluru',
        hideFullAddressUntilRsvp: false,
        mapLink: 'https://maps.google.com/?q=Bengaluru',
        dressCode: 'Garden Pastels & Floral Daywear',
        eventArtwork: 'celebration',
        posterImageUrl: OCCASION_HERO_IMAGES.baby_shower,
        rsvpRequiredForEvent: true,
        showEvent: true,
        orderIndex: 0,
      },
      {
        name: 'Blessings Circle, Games & Afternoon High Tea',
        subtitle: 'Godh Bharai Blessings & Cake Cutting',
        quote: 'Showering love, elders’ blessings & sweet treats before baby’s debut',
        description: 'Warm blessing ritual followed by playful baby trivia and artisanal patisserie tower.',
        eventDate: '2027-05-18',
        startTime: '16:45',
        endTime: '18:45',
        timeNote: 'Blessing circle begins at 4:45 PM',
        timezone: 'Asia/Kolkata',
        venueName: 'Sunlit Courtyard Lawn',
        venueAddress: '18 Botanical Lane, Sadashivanagar, Bengaluru 560080',
        venueCity: 'Bengaluru',
        venueAreaPublic: 'Sadashivanagar, Bengaluru',
        hideFullAddressUntilRsvp: false,
        mapLink: 'https://maps.google.com/?q=Bengaluru',
        dressCode: 'Garden Chic Pastels',
        eventArtwork: 'cake',
        posterImageUrl: OCCASION_HERO_IMAGES.baby_shower,
        rsvpRequiredForEvent: true,
        showEvent: true,
        orderIndex: 1,
      },
    ],
    wishes: [
      {
        id: makeUuid('1003', '71'),
        name: 'Dr. Meera & Kunal Kulkarni',
        relation: 'Grandparents-to-be',
        message: 'Counting down every single day to hold our tiniest star. May peace and laughter fill your nursery!',
        approved: true,
      },
    ],
  },

  housewarming: {
    customFields: {
      visible_sections: BASE_VISIBLE_SECTIONS,
      settings: {
        language: 'en' as const,
        timezone: 'Asia/Kolkata',
        theme_color: 'terracotta-brass',
        music_title: 'Morning Flute & Warm Hearth Suite',
        music_url: '',
        music_autoplay: false,
        share_image: OCCASION_HERO_IMAGES.housewarming,
        share_description: 'Come bless our new home "Aashiyana" for Griha Pravesh Puja & Housewarming Lunch!',
      },
      hero: {
        blessing_line: 'शुभ गृह प्रवेश • NEW THRESHOLD, ENDLESS WARMTH',
        intro_line: 'With thankful hearts, our family welcomes you across our new threshold',
        partner1_name: 'The Sharma Family',
        partner2_name: 'Aashiyana',
        partner1_full_name: 'Siddharth & Kavya Sharma',
        partner2_full_name: 'Villa 42, Palm Meadows',
        tagline: 'Bricks build a house; your warmth, footsteps & blessings turn it into a home',
        invite_line: 'Join us for morning Griha Pravesh prayers, mango-leaf toran ribbons, guided home tours, and a joyful festive feast.',
        wedding_date: '2027-04-10',
        wedding_city: 'Gurugram, NCR',
        hero_photo: OCCASION_HERO_IMAGES.housewarming,
        hashtag: '#AashiyanaGrihaPravesh',
      },
      countdown: {
        countdown_target: '2027-04-10T09:30',
        countdown_label: 'Counting Down to the Sacred Door Opening',
        after_event_message: 'Thank you for filling our new walls with blessings, laughter & prosperity!',
      },
      welcome: {
        welcome_title: 'Our Doors Are Open With Warmth',
        welcome_message:
          'After two years of sketches, sunlit windows, and dreaming together, our keys finally turned in the lock.\n\nBefore our first family dinners begin inside, we would be honored if your footsteps bless every corner of Aashiyana.',
        closing_note: 'Always an open door & warm kettle — Siddharth, Kavya & Family',
      },
      family: {
        family_section_title: 'New Homeowners & Elders',
        side1_heading: 'Homeowners & Hosts',
        side2_heading: 'Blessings From Elders',
        compliments_heading: 'With Warm Welcome From',
        hosted_by: 'Hosted by Siddharth, Kavya & Little Aarush',
        request_line: 'Join us with parents, elders, neighbors, and dear friends to celebrate this auspicious chapter.',
        partner1_family_name: 'Siddharth & Kavya Sharma',
        partner1_family_city: 'Palm Meadows, Gurugram',
        partner1_mother_name: 'Kavya Sharma',
        partner1_father_name: 'Siddharth Sharma',
        partner2_family_name: 'Shri Rakesh & Smt. Asha Sharma',
        partner2_family_city: 'New Delhi',
        partner2_mother_name: 'Smt. Asha Sharma',
        partner2_father_name: 'Shri Rakesh Sharma',
        with_best_compliments_from: [
          'Dada & Dadi',
          'Nana & Nani',
          'Our Wonderful New Neighbors',
        ],
        family_members: [
          {
            id: makeUuid('1004', '01'),
            side: 'Hosts',
            relation: 'Homeowners',
            name: 'Siddharth & Kavya Sharma',
            photo: OCCASION_HERO_IMAGES.housewarming,
          },
        ],
      },
      story: {
        story_title: 'From Blueprint to Aashiyana',
        story_text:
          'Every beam, terracotta tile, and courtyard basil planter holds a story of patience and joy.\n\nWe saved the very best corner for shared chai mornings with all of you.',
        milestones_heading: 'Building Our Sanctuary',
        milestones: [
          {
            id: makeUuid('1004', '11'),
            label: 'First Sunlit Sketch',
            date: 'June 2025',
            description: 'Picked this quiet corner plot with an east-facing verandah.',
            photo: OCCASION_HERO_IMAGES.housewarming,
          },
          {
            id: makeUuid('1004', '12'),
            label: 'Keys in Our Hands',
            date: 'April 2027',
            description: 'Opening our wooden doors for the sacred Griha Pravesh morning.',
            photo: OCCASION_HERO_IMAGES.family_celebration,
          },
        ],
      },
      events_section: {
        events_title: 'Griha Pravesh & Open House Schedule',
        events_subtitle: 'Morning puja blessings followed by house tour and courtyard lunch',
      },
      gallery: {
        gallery_title: 'Inside Our New Sanctuary',
        gallery_subtitle: 'Sneak peek at the doorway, sunlit verandah & courtyard',
        albums: [
          {
            id: makeUuid('1004', '21'),
            album_name: 'Home & Hearth',
            caption: 'Warm light and festive marigolds',
            cover_photo: OCCASION_HERO_IMAGES.housewarming,
            photos: [
              { id: makeUuid('1004', '31'), image: OCCASION_HERO_IMAGES.housewarming, caption: 'Carved entryway & mango-leaf toran' },
            ],
          },
        ],
        photos: [
          { id: makeUuid('1004', '31'), image: OCCASION_HERO_IMAGES.housewarming, caption: 'Carved entryway & toran', album: 'Home & Hearth' },
        ],
      },
      video: {
        video_section_title: 'Walkthrough & Invitation Reel',
        video_subtitle: 'A sneak peek down the garden pathway',
        videos: [
          {
            id: makeUuid('1004', '41'),
            video_title: 'Welcome to Aashiyana',
            video_category: 'Home Film',
            video_source: 'link',
            video_url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
            thumbnail: OCCASION_HERO_IMAGES.housewarming,
            video_caption: 'Steps to our brand new doorway.',
          },
        ],
      },
      rsvp: {
        rsvp_title: 'Confirm Your Visit',
        rsvp_intro: 'Let us know if you will join morning puja, afternoon feast, or evening open house.',
        rsvp_deadline: '2027-04-02',
        ask_guest_count: true,
        ask_meal_preference: true,
        meal_options: ['Pure Vegetarian Thali', 'Jain Puja Thali', 'Vegan'],
        ask_accommodation: false,
        ask_message_to_couple: true,
        custom_question: 'Joining morning puja (9:30 AM), lunch (1:00 PM), or evening tea?',
        confirmation_message: 'Aashiyana awaits your footsteps — we have saved your seat at the courtyard feast!',
      },
      guest_info: {
        guest_info_title: 'Gate Pass & Parking Info',
        guest_info_subtitle: 'Smooth directions for your arrival',
        info_blocks: [
          {
            id: makeUuid('1004', '51'),
            type: 'parking',
            title: 'Guest Gate & Valet',
            body: 'Mention “Villa 42 Sharma Housewarming” at Gate 2 for express entry and visitor valet parking.',
          },
          {
            id: makeUuid('1004', '52'),
            type: 'gifts',
            title: 'Your Blessings Are Enough',
            body: 'No boxed gifts please — only your smiles, laughter, and auspicious presence.',
          },
        ],
      },
      contact: {
        contact_title: 'Gate & Arrival Help',
        contacts: [
          { id: makeUuid('1004', '61'), label: 'Home Host', name: 'Siddharth Sharma', phone: '+91 98100 77889', whatsapp: '+91 98100 77889', email: '' },
        ],
      },
      guestbook: {
        guestbook_title: 'House Blessings Book',
        guestbook_subtitle: 'Write an auspicious blessing for our new home',
        allow_guest_wishes: true,
        require_approval: false,
      },
      footer: {
        footer_names: 'Aashiyana • Villa 42',
        footer_message: 'Blessed doorway • Endless joy within',
        show_platform_branding: true,
      },
    },
    events: [
      {
        name: 'Shubh Griha Pravesh & Kalash Sthapana',
        subtitle: 'Sacred Threshold Ritual & Havan',
        quote: 'Stepping across the threshold with brass lamps and Vedic chants',
        description: 'Morning Vastu Shanti prayer followed by milk-boiling ceremony and ribbon cutting.',
        eventDate: '2027-04-10',
        startTime: '09:30',
        endTime: '12:00',
        timeNote: 'Auspicious Muhurat at 9:45 AM',
        timezone: 'Asia/Kolkata',
        venueName: 'Aashiyana — Villa 42, Palm Meadows',
        venueAddress: 'Sector 45, Golf Course Extension Road, Gurugram 122003',
        venueCity: 'Gurugram',
        venueAreaPublic: 'Palm Meadows Gate 2, Gurugram',
        hideFullAddressUntilRsvp: false,
        mapLink: 'https://maps.google.com/?q=Golf+Course+Extension+Road+Gurugram',
        dressCode: 'Morning Ethnic Pastels / Kurta & Sarees',
        eventArtwork: 'pooja',
        posterImageUrl: OCCASION_HERO_IMAGES.housewarming,
        rsvpRequiredForEvent: true,
        showEvent: true,
        orderIndex: 0,
      },
      {
        name: 'Courtyard Festive Feast & House Tour',
        subtitle: 'Saffron Lassi, Thali Feast & Garden Walk',
        quote: 'Come explore the kitchen, rooftop terrace & cozy corners',
        description: 'Heartfelt celebratory lunch in the sunlit courtyard accompanied by acoustic sitar.',
        eventDate: '2027-04-10',
        startTime: '12:30',
        endTime: '16:30',
        timeNote: 'Open-house tea continues until 6:00 PM',
        timezone: 'Asia/Kolkata',
        venueName: 'Aashiyana Courtyard Garden',
        venueAddress: 'Villa 42, Sector 45, Gurugram 122003',
        venueCity: 'Gurugram',
        venueAreaPublic: 'Palm Meadows, Gurugram',
        hideFullAddressUntilRsvp: false,
        mapLink: 'https://maps.google.com/?q=Golf+Course+Extension+Road+Gurugram',
        dressCode: 'Smart Casual / Festive',
        eventArtwork: 'dinner',
        posterImageUrl: OCCASION_HERO_IMAGES.family_celebration,
        rsvpRequiredForEvent: true,
        showEvent: true,
        orderIndex: 1,
      },
    ],
    wishes: [
      {
        id: makeUuid('1004', '71'),
        name: 'Rakesh & Asha Sharma',
        relation: 'Proud Parents',
        message: 'May happiness, serenity, and radiant health echo through every room of Aashiyana!',
        approved: true,
      },
    ],
  },

  party: {
    customFields: {
      visible_sections: BASE_VISIBLE_SECTIONS,
      settings: {
        language: 'en' as const,
        timezone: 'Asia/Kolkata',
        theme_color: 'ultraviolet-night',
        music_title: 'Midnight Velvet Lounge Mix',
        music_url: '',
        music_autoplay: false,
        share_image: OCCASION_HERO_IMAGES.party,
        share_description: 'Your VIP pass to Velvet Midnight Soirée — sunset cocktails, live DJ & rooftop lights.',
      },
      hero: {
        blessing_line: 'VIP ACCESS • ROOFTOP EDITION',
        intro_line: 'Put on your sleekest nightlife look — you are exclusively invited by',
        partner1_name: 'Karan & Crew',
        partner2_name: 'Midnight Edition',
        partner1_full_name: 'Karan Singhania',
        partner2_full_name: 'Skyline Sanctuary Rooftop',
        tagline: 'Skyline lights, crystal cocktails, deep house beats & pure electric joy',
        invite_line: 'Step past the velvet rope for an unforgettable night of signature mixology, mirrorball glints, and nonstop energy under the stars.',
        wedding_date: '2027-06-25',
        wedding_city: 'Bandra, Mumbai',
        hero_photo: OCCASION_HERO_IMAGES.party,
        hashtag: '#MidnightSoiree27',
      },
      countdown: {
        countdown_target: '2027-06-25T20:00',
        countdown_label: 'Doors Drop & Beat Begins In',
        after_event_message: 'What a legendary night under the stars!',
      },
      welcome: {
        welcome_title: 'Your Digital VIP Velvet Pass',
        welcome_message:
          'No long speeches, no stiff seating charts — just the finest skyline acoustics, botanical gin cocktails, midnight woodfired sliders, and everybody’s favorite people on one lit dance floor.',
        closing_note: 'Arrive ready to sparkle — Karan & Co-Hosts',
      },
      family: {
        family_section_title: 'Party Hosts & Talent Lineup',
        side1_heading: 'Party Producers',
        side2_heading: 'Featured Sets & Bar',
        compliments_heading: 'VIP Squad Hosting With Us',
        hosted_by: 'Hosted by Karan Singhania & Collective 42',
        request_line: 'Curated sound, lights, and mixology across three skyline zones.',
        partner1_family_name: 'Karan & Devika',
        partner1_family_city: 'Pali Hill, Mumbai',
        partner1_mother_name: 'Devika Nair (Visual & Lighting Director)',
        partner1_father_name: 'Karan Singhania (Host)',
        partner2_family_name: 'Headliner DJ & Mixology Bar',
        partner2_family_city: 'Skydeck Level 19',
        partner2_mother_name: 'DJ Sasha Velvet (Nu-Disco Set)',
        partner2_father_name: 'Artisan Bar by Atelier',
        with_best_compliments_from: ['VIP Guestlist Only', 'Must Present Digital Pass at Lobby'],
        family_members: [
          {
            id: makeUuid('1005', '01'),
            side: 'Host',
            relation: 'Party Host & Producer',
            name: 'Karan Singhania',
            photo: OCCASION_HERO_IMAGES.party,
          },
          {
            id: makeUuid('1005', '02'),
            side: 'Lineup',
            relation: 'Headline DJ Set',
            name: 'Sasha Velvet',
            photo: OCCASION_HERO_IMAGES.other,
          },
        ],
      },
      story: {
        story_title: 'What Awaits After Dusk',
        story_text:
          'Three distinct moods in one panoramic rooftop space: chilled sunset aperitifs on the open deck, mirrorball nu-disco grooves at midnight, and cozy espresso cocktails by the firepit.',
        milestones_heading: 'Evening Zones',
        milestones: [
          {
            id: makeUuid('1005', '11'),
            label: 'Sunset Mixology Deck',
            date: '8:00 PM',
            description: 'Smoked passionfruit spritzers and truffle bar bites under amber lanterns.',
            photo: OCCASION_HERO_IMAGES.party,
          },
          {
            id: makeUuid('1005', '12'),
            label: 'Mirrorball Dance Floor',
            date: '10:30 PM',
            description: 'Laser prisms, live sax-over-house drops, and sparkler confetti cannon.',
            photo: OCCASION_HERO_IMAGES.birthday,
          },
        ],
      },
      events_section: {
        events_title: 'Nightline Schedule',
        events_subtitle: 'From skyline sunset pours to late-night encore drops',
      },
      gallery: {
        gallery_title: 'Past Soirée Moodboard',
        gallery_subtitle: 'Skylines, neon reflections & good energy',
        albums: [
          {
            id: makeUuid('1005', '21'),
            album_name: 'After Dark Moods',
            caption: 'Lights, velvet & skyline crystal',
            cover_photo: OCCASION_HERO_IMAGES.party,
            photos: [
              { id: makeUuid('1005', '31'), image: OCCASION_HERO_IMAGES.party, caption: 'Rooftop candlelit mixology counter' },
              { id: makeUuid('1005', '32'), image: OCCASION_HERO_IMAGES.other, caption: 'Gala ballroom reflections' },
            ],
          },
        ],
        photos: [
          { id: makeUuid('1005', '31'), image: OCCASION_HERO_IMAGES.party, caption: 'Rooftop mixology', album: 'After Dark Moods' },
        ],
      },
      video: {
        video_section_title: 'Teaser Loop & Set Preview',
        video_subtitle: 'Warm up before stepping off the elevator',
        videos: [
          {
            id: makeUuid('1005', '41'),
            video_title: 'Midnight Soirée Mood Reel',
            video_category: 'Aftermovie Teaser',
            video_source: 'link',
            video_url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
            thumbnail: OCCASION_HERO_IMAGES.party,
            video_caption: 'Rooftop lights and late-night groove teaser.',
          },
        ],
      },
      rsvp: {
        rsvp_title: 'Claim Your Guestlist Pass',
        rsvp_intro: 'Strictly RSVP-gated rooftop entry — confirm your name & plus-one below.',
        rsvp_deadline: '2027-06-18',
        ask_guest_count: true,
        ask_meal_preference: true,
        meal_options: ['Standard Lounge Bites', 'Vegetarian', 'Vegan', 'Gluten-Free'],
        ask_accommodation: false,
        ask_message_to_couple: true,
        custom_question: 'Favorite signature cocktail or mocktail spirit?',
        confirmation_message: 'You are on the VIP Door List! Screenshot confirmation if bringing a plus-one.',
      },
      guest_info: {
        guest_info_title: 'VIP Entry & Dress Rules',
        guest_info_subtitle: 'Smooth entry at the velvet elevator',
        info_blocks: [
          {
            id: makeUuid('1005', '51'),
            type: 'dress',
            title: 'Noir Glam / Neon Spark',
            body: 'Elevated nightlife attire — monochrome black, sequins, sharp linen blazers or metallic accents.',
          },
          {
            id: makeUuid('1005', '52'),
            type: 'entry',
            title: '21+ Curated Door List',
            body: 'Express elevator opens to RSVP-confirmed guests starting 8:00 PM sharp.',
          },
        ],
      },
      contact: {
        contact_title: 'VIP Table & Door Help',
        contacts: [
          { id: makeUuid('1005', '61'), label: 'VIP Host', name: 'Karan Singhania', phone: '+91 98201 44556', whatsapp: '+91 98201 44556', email: '' },
        ],
      },
      guestbook: {
        guestbook_title: 'Party Shoutouts & Track Requests',
        guestbook_subtitle: 'Drop your hype note or request a midnight track',
        allow_guest_wishes: true,
        require_approval: false,
      },
      footer: {
        footer_names: 'Velvet Midnight Soirée',
        footer_message: 'High above the city lights • RSVP Strictly Required',
        show_platform_branding: true,
      },
    },
    events: [
      {
        name: 'Golden Sunset Aperitifs & Rooftop Warmup',
        subtitle: 'Skyline Views & Craft Cocktails',
        quote: 'As dusk meets neon above the skyline',
        description: 'Open gourmet grazing table, artisanal botanical cocktails, and chilled sunset house.',
        eventDate: '2027-06-25',
        startTime: '20:00',
        endTime: '22:00',
        timeNote: 'Private elevator access begins 8:00 PM',
        timezone: 'Asia/Kolkata',
        venueName: 'The Amber Skydeck Lounge',
        venueAddress: '19th Floor, Pali Crest, Bandra West, Mumbai 400050',
        venueCity: 'Mumbai',
        venueAreaPublic: 'Pali Hill, Bandra West',
        hideFullAddressUntilRsvp: false,
        mapLink: 'https://maps.google.com/?q=Bandra+West+Mumbai',
        dressCode: 'Noir Glam / Metallic Sparkle',
        eventArtwork: 'toast',
        posterImageUrl: OCCASION_HERO_IMAGES.party,
        rsvpRequiredForEvent: true,
        showEvent: true,
        orderIndex: 0,
      },
      {
        name: 'Headliner Nu-Disco & Midnight Encore',
        subtitle: 'Mirrorball Drops & Firepit Sliders',
        quote: 'No sleep until the city falls quiet',
        description: 'Full laser light show, live percussionist, and late-night churro & slider station.',
        eventDate: '2027-06-25',
        startTime: '22:15',
        endTime: '02:00',
        timeNote: 'Midnight sparkler drop at 12:00 AM',
        timezone: 'Asia/Kolkata',
        venueName: 'Skydeck Mirrorball Room',
        venueAddress: '19th Floor, Pali Crest, Bandra West, Mumbai 400050',
        venueCity: 'Mumbai',
        venueAreaPublic: 'Bandra West, Mumbai',
        hideFullAddressUntilRsvp: false,
        mapLink: 'https://maps.google.com/?q=Bandra+West+Mumbai',
        dressCode: 'High-Octane Nightlife',
        eventArtwork: 'party',
        posterImageUrl: OCCASION_HERO_IMAGES.party,
        rsvpRequiredForEvent: true,
        showEvent: true,
        orderIndex: 1,
      },
    ],
    wishes: [
      {
        id: makeUuid('1005', '71'),
        name: 'Zoya & Neil',
        relation: 'Weekend Crew',
        message: 'Count us in for round two! Already putting velvet blazers and glitter on standby.',
        approved: true,
      },
    ],
  },

  religious: {
    customFields: {
      visible_sections: BASE_VISIBLE_SECTIONS,
      settings: {
        language: 'en' as const,
        timezone: 'Asia/Kolkata',
        theme_color: 'saffron-kumkum',
        music_title: 'Sacred Flute & Bhajan Chimes',
        music_url: '',
        music_autoplay: false,
        share_image: OCCASION_HERO_IMAGES.religious,
        share_description: 'With divine grace, The Gupta Family cordially invites you to Sacred Pooja & Mahaprasad.',
      },
      hero: {
        blessing_line: '॥ ॐ श्री गणेशाय नमः ॥',
        intro_line: 'With divine blessings and humble devotion, join the family of',
        partner1_name: 'The Gupta Family',
        partner2_name: 'Divya Pooja & Satsang',
        partner1_full_name: 'Shri Naresh & Smt. Sushma Gupta',
        partner2_full_name: 'Shree Satyanarayan Mahapuja',
        tagline: 'A morning of sacred mantras, glowing brass diyas & sanctified Mahaprasad',
        invite_line: 'We humbly invite you with elders and family to seek blessings together during traditional prayers, kirtan melodies, and community feast.',
        wedding_date: '2027-05-05',
        wedding_city: 'Jaipur, Rajasthan',
        hero_photo: OCCASION_HERO_IMAGES.religious,
        hashtag: '#ShubhSatsang2027',
      },
      countdown: {
        countdown_target: '2027-05-05T09:30',
        countdown_label: 'Auspicious Sankalp Starts In',
        after_event_message: 'May divine peace, health, and abundance bless every household.',
      },
      welcome: {
        welcome_title: 'Prayerful Invitation With Love & Reverence',
        welcome_message:
          'There is no joy purer than chanting sacred hymns alongside loved ones beneath fragrant marigold garlands.\n\nWe warmly request your gracious presence for the Sankalp prayers, soulful bhajans, Purnahuti Aarti, and traditional Mahaprasad lunch.',
        closing_note: 'With folded hands & warm regards — All Elders & Youth of The Gupta Family',
      },
      family: {
        family_section_title: 'Host Family & Seva Circle',
        side1_heading: 'Chief Hosts',
        side2_heading: 'Family Elders & Organizers',
        compliments_heading: 'With Humble Pranam From',
        hosted_by: 'Organized by Three Generations of The Gupta Family',
        request_line: 'Your gracious presence is the sweetest offering to our prayers.',
        partner1_family_name: 'Shri Naresh & Smt. Sushma Gupta',
        partner1_family_city: 'Bapu Nagar, Jaipur',
        partner1_mother_name: 'Smt. Sushma Gupta',
        partner1_father_name: 'Shri Naresh Gupta',
        partner2_family_name: 'Next Generation Hosts',
        partner2_family_city: 'Jaipur',
        partner2_mother_name: 'Ankita & Gaurav Gupta',
        partner2_father_name: 'Rishabh & Neha Gupta',
        with_best_compliments_from: [
          'Dada & Dadi (Shri Harihar & Smt. Saraswati Devi)',
          'All Extended Relatives & Temple Community',
        ],
        family_members: [
          {
            id: makeUuid('1006', '01'),
            side: 'Elders',
            relation: 'Family Matriarch',
            name: 'Smt. Saraswati Devi',
            photo: OCCASION_HERO_IMAGES.religious,
          },
          {
            id: makeUuid('1006', '02'),
            side: 'Hosts',
            relation: 'Seva Coordinator',
            name: 'Gaurav Gupta',
            photo: OCCASION_HERO_IMAGES.housewarming,
          },
        ],
      },
      story: {
        story_title: 'Sacred Significance & Traditions',
        story_text:
          'Guided by Acharya Pandit Haridas Shastri Ji, the ceremony celebrates gratitude for family wellbeing, peace, and auspicious new beginnings.\n\nEvery guest receives a blessed silver coin & kumkum prasad packet upon departure.',
        milestones_heading: 'Ceremonial Flow',
        milestones: [
          {
            id: makeUuid('1006', '11'),
            label: 'Ganesh Vandana & Kalash Puja',
            date: '9:30 AM',
            description: 'Invocation of peace and auspicious clarity amidst sandalwood and incense.',
            photo: OCCASION_HERO_IMAGES.religious,
          },
          {
            id: makeUuid('1006', '12'),
            label: 'Maha Aarti & Mahaprasad',
            date: '12:30 PM',
            description: 'Devotional chorus of lamps followed by satvik leaf-platter feast.',
            photo: OCCASION_HERO_IMAGES.housewarming,
          },
        ],
      },
      events_section: {
        events_title: 'Sacred Schedule & Prasad',
        events_subtitle: 'Auspicious timings for prayers, devotional hymns & community feast',
      },
      gallery: {
        gallery_title: 'Mandap & Sacred Offerings',
        gallery_subtitle: 'Brass lamps, lotus blooms & fragrant floral torans',
        albums: [
          {
            id: makeUuid('1006', '21'),
            album_name: 'Sanctum Offerings',
            caption: 'Sacred flowers & diya light',
            cover_photo: OCCASION_HERO_IMAGES.religious,
            photos: [
              { id: makeUuid('1006', '31'), image: OCCASION_HERO_IMAGES.religious, caption: 'Sacred brass platter & lotus offering' },
            ],
          },
        ],
        photos: [
          { id: makeUuid('1006', '31'), image: OCCASION_HERO_IMAGES.religious, caption: 'Sacred brass platter', album: 'Sanctum Offerings' },
        ],
      },
      video: {
        video_section_title: 'Sacred Chant & Mandap Preview',
        video_subtitle: 'Hear the soothing flute & bell prelude',
        videos: [
          {
            id: makeUuid('1006', '41'),
            video_title: 'Morning Darbar Invitation Hymn',
            video_category: 'Sacred Prelude',
            video_source: 'link',
            video_url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
            thumbnail: OCCASION_HERO_IMAGES.religious,
            video_caption: 'Welcome visual for our sacred gathering.',
          },
        ],
      },
      rsvp: {
        rsvp_title: 'Confirm Your Family Attendance',
        rsvp_intro: 'Please share family member count so Mahaprasad & cushioned seating are thoughtfully prepared.',
        rsvp_deadline: '2027-04-28',
        ask_guest_count: true,
        ask_meal_preference: true,
        meal_options: ['Satvik Pure Veg (No Onion/Garlic)', 'Jain Prasad Thali', 'Regular Vegetarian'],
        ask_accommodation: false,
        ask_message_to_couple: true,
        custom_question: 'Will elders in your party require cushioned chair seating instead of floor mats?',
        confirmation_message: 'Pranam — your family’s names have been noted with utmost respect for the sacred prasad!',
      },
      guest_info: {
        guest_info_title: 'Darbar Etiquette & Seva Notes',
        guest_info_subtitle: 'Modest traditional guidance for serene participation',
        info_blocks: [
          {
            id: makeUuid('1006', '51'),
            type: 'dress',
            title: 'Traditional Modest Attire',
            body: 'Indian traditional silks, white/ivory cotton kurtas, sarees, or head scarves as customary in sanctum spaces.',
          },
          {
            id: makeUuid('1006', '52'),
            type: 'seating',
            title: 'Footwear & Wheelchair Access',
            body: 'Complimentary guarded footwear token desk & ramp access straight to the main mandap chairs.',
          },
        ],
      },
      contact: {
        contact_title: 'Darbar Hospitality Desk',
        contacts: [
          { id: makeUuid('1006', '61'), label: 'Seva Coordinator', name: 'Gaurav Gupta', phone: '+91 98290 66778', whatsapp: '+91 98290 66778', email: '' },
        ],
      },
      guestbook: {
        guestbook_title: 'Pranam & Blessings Wall',
        guestbook_subtitle: 'Offer a prayer or note of devotion before the ceremony',
        allow_guest_wishes: true,
        require_approval: false,
      },
      footer: {
        footer_names: 'Divya Mandap • Shree Satyanarayan Pooja',
        footer_message: 'Sarve Bhavantu Sukhinah • Peace & Blessings to All',
        show_platform_branding: true,
      },
    },
    events: [
      {
        name: 'Ganesh Puja, Kalash Sthapana & Katha',
        subtitle: 'Vedic Chants & Sacred Storytelling',
        quote: 'Seeking harmony and light as sacred hymns fill the courtyard',
        description: 'Traditional morning Sankalp followed by musical recitation with harmonium and tabla.',
        eventDate: '2027-05-05',
        startTime: '09:30',
        endTime: '12:15',
        timeNote: 'Purnahuti Aarti at 12:00 PM',
        timezone: 'Asia/Kolkata',
        venueName: 'Shree Divya Mandap Sanctuary Hall',
        venueAddress: '14 Heritage Temple Road, Bapu Nagar, Jaipur 302015',
        venueCity: 'Jaipur',
        venueAreaPublic: 'Bapu Nagar, Jaipur',
        hideFullAddressUntilRsvp: false,
        mapLink: 'https://maps.google.com/?q=Bapu+Nagar+Jaipur',
        dressCode: 'Traditional Saffron, Cream & Gold',
        eventArtwork: 'pooja',
        posterImageUrl: OCCASION_HERO_IMAGES.religious,
        rsvpRequiredForEvent: true,
        showEvent: true,
        orderIndex: 0,
      },
      {
        name: 'Maha Aarti, Bhajan & Community Prasad Feast',
        subtitle: 'Satvik Bhojan & Blessed Keepsakes',
        quote: 'Partaking in sanctified prasad cooked in pure deshi ghee',
        description: 'Seated traditional community lunch served with warm hospitality and devotional songs.',
        eventDate: '2027-05-05',
        startTime: '12:30',
        endTime: '15:00',
        timeNote: 'Prasad distribution until 3:00 PM',
        timezone: 'Asia/Kolkata',
        venueName: 'Annapurna Prasad Courtyard',
        venueAddress: '14 Heritage Temple Road, Bapu Nagar, Jaipur 302015',
        venueCity: 'Jaipur',
        venueAreaPublic: 'Bapu Nagar, Jaipur',
        hideFullAddressUntilRsvp: false,
        mapLink: 'https://maps.google.com/?q=Bapu+Nagar+Jaipur',
        dressCode: 'Modest Festive Traditional',
        eventArtwork: 'dinner',
        posterImageUrl: OCCASION_HERO_IMAGES.religious,
        rsvpRequiredForEvent: true,
        showEvent: true,
        orderIndex: 1,
      },
    ],
    wishes: [
      {
        id: makeUuid('1006', '71'),
        name: 'Acharya Shastri & Family',
        relation: 'Temple Purohit',
        message: 'Shubham Bhavatu — may divine grace brighten the entire clan for generations.',
        approved: true,
      },
    ],
  },

  family_celebration: {
    customFields: {
      visible_sections: BASE_VISIBLE_SECTIONS,
      settings: {
        language: 'en' as const,
        timezone: 'Asia/Kolkata',
        theme_color: 'banyan-emerald',
        music_title: 'Golden Banyan Courtyard Folk',
        music_url: '',
        music_autoplay: false,
        share_image: OCCASION_HERO_IMAGES.family_celebration,
        share_description: 'Three generations uniting under one roof — The Kapoor Family Heritage Reunion 2027.',
      },
      hero: {
        blessing_line: 'THREE GENERATIONS • ONE ANCESTRAL ROOTS',
        intro_line: 'Calling every branch, cousin & elder home to celebrate',
        partner1_name: 'The Kapoor Family',
        partner2_name: 'Reunion 2027',
        partner1_full_name: 'Grandfather Prithviraj’s Legacy',
        partner2_full_name: 'Chandigarh Heritage Estate',
        tagline: 'Different cities, varied paths — forever anchored to the same loving roots',
        invite_line: 'Pack your family albums, childhood jokes, and appetite for Nani’s recipes for a weekend of lawn games, storytelling, and lantern-lit feasts.',
        wedding_date: '2027-11-20',
        wedding_city: 'Chandigarh',
        hero_photo: OCCASION_HERO_IMAGES.family_celebration,
        hashtag: '#KapoorRoots2027',
      },
      countdown: {
        countdown_target: '2027-11-20T11:00',
        countdown_label: 'Every Generation Meets In',
        after_event_message: 'Together in memory and warmth until our next reunion!',
      },
      welcome: {
        welcome_title: 'Welcome Home, Every Generation',
        welcome_message:
          'Life carried cousins across London, Toronto, Mumbai, and Chandigarh — yet nothing compares to the chaos and tenderness of twenty-five family members sharing one long dinner table.\n\nJoin us beneath the old banyan courtyard to honor our elders and give the youngest generation memories they will tell forever.',
        closing_note: 'See you under the banyan lanterns — Generation 3 Organizers',
      },
      family: {
        family_section_title: 'Our Family Branches & Elders',
        side1_heading: 'Patriarchs & Elders',
        side2_heading: 'Organizing Branches',
        compliments_heading: 'Uniting Branches From Across the World',
        hosted_by: 'Coordinated by Branches 1, 2 & 3 of The Kapoor Lineage',
        request_line: 'Whether traveling one hour or across continents, every seat holds a name.',
        partner1_family_name: 'The Chandigarh & Delhi Elders',
        partner1_family_city: 'Sector 9, Chandigarh',
        partner1_mother_name: 'Biji Amrit Kaur Kapoor',
        partner1_father_name: 'Baba Harjit Singh Kapoor',
        partner2_family_name: 'Global Cousins Committee',
        partner2_family_city: 'Mumbai • London • Toronto',
        partner2_mother_name: 'Simran & Kabir (Activity Leads)',
        partner2_father_name: 'Rohan & Diya (Archive & Photo Leads)',
        with_best_compliments_from: [
          'The Mumbai Branch',
          'The London & Toronto Cousins',
          'Little Grandkids Squad',
        ],
        family_members: [
          {
            id: makeUuid('1007', '01'),
            side: 'Elders',
            relation: 'Family Matriarch',
            name: 'Biji Amrit Kaur Kapoor',
            photo: OCCASION_HERO_IMAGES.family_celebration,
          },
          {
            id: makeUuid('1007', '02'),
            side: 'Organizers',
            relation: 'Reunion Lead',
            name: 'Simran Kapoor',
            photo: OCCASION_HERO_IMAGES.birthday,
          },
        ],
      },
      story: {
        story_title: 'The Banyan Legacy Since 1958',
        story_text:
          'It started with a modest bookstore and courtyard tea veranda in 1958.\n\nToday our family spans four continents, engineers, teachers, chefs, and little daydreamers — all returning to celebrate seventy years of our family tree.',
        milestones_heading: 'Generational Roots',
        milestones: [
          {
            id: makeUuid('1007', '11'),
            label: 'Courtyard House Built',
            date: '1958',
            description: 'The old red-brick courtyard where every cousin learned to ride a bicycle.',
            photo: OCCASION_HERO_IMAGES.housewarming,
          },
          {
            id: makeUuid('1007', '12'),
            label: 'Last Summer Reunion',
            date: '2019',
            description: 'A legendary mango-eating competition on the backyard lawn.',
            photo: OCCASION_HERO_IMAGES.family_celebration,
          },
        ],
      },
      events_section: {
        events_title: 'Reunion Weekend Itinerary',
        events_subtitle: 'Morning lawn carnival, heirloom portraits & lantern dinner under the stars',
      },
      gallery: {
        gallery_title: 'Heirloom Album & Moments',
        gallery_subtitle: 'Curated snapshots spanning decades of togetherness',
        albums: [
          {
            id: makeUuid('1007', '21'),
            album_name: 'Courtyard Banquets',
            caption: 'Lantern dinners & shared recipes',
            cover_photo: OCCASION_HERO_IMAGES.family_celebration,
            photos: [
              { id: makeUuid('1007', '31'), image: OCCASION_HERO_IMAGES.family_celebration, caption: 'Long family table beneath banyan lights' },
              { id: makeUuid('1007', '32'), image: OCCASION_HERO_IMAGES.housewarming, caption: 'Sunlit ancestral threshold' },
            ],
          },
        ],
        photos: [
          { id: makeUuid('1007', '31'), image: OCCASION_HERO_IMAGES.family_celebration, caption: 'Lantern courtyard table', album: 'Courtyard Banquets' },
        ],
      },
      video: {
        video_section_title: 'Archival Home Video Reel',
        video_subtitle: 'Super-8 nostalgia & video greetings from abroad',
        videos: [
          {
            id: makeUuid('1007', '41'),
            video_title: '70 Years of Family Stories',
            video_category: 'Documentary Reel',
            video_source: 'link',
            video_url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
            thumbnail: OCCASION_HERO_IMAGES.family_celebration,
            video_caption: 'A warm retrospective honoring every generation.',
          },
        ],
      },
      rsvp: {
        rsvp_title: 'Family Branch Headcount',
        rsvp_intro: 'Confirm your branch size, kids count, and t-shirt sizes for team games.',
        rsvp_deadline: '2027-11-01',
        ask_guest_count: true,
        ask_meal_preference: true,
        meal_options: ['Punjabi Heritage Veg', 'Classic North Indian Feast', 'Kids Special Menu'],
        ask_accommodation: true,
        ask_message_to_couple: true,
        custom_question: 'Which childhood dish by Dadi/Nani are you hoping to see at dinner?',
        confirmation_message: 'Welcome home! Your branch table and portrait slot are locked in.',
      },
      guest_info: {
        guest_info_title: 'Weekend Guide & Attire',
        guest_info_subtitle: 'Color themes & airport transfers for out-of-town relatives',
        info_blocks: [
          {
            id: makeUuid('1007', '51'),
            type: 'dress',
            title: 'Portrait Afternoon Color Theme',
            body: 'Ivory linen, sage green & warm mustard so our giant 40-person portrait shines effortlessly.',
          },
          {
            id: makeUuid('1007', '52'),
            type: 'photos',
            title: 'Bring Old Prints to Scan',
            body: 'We will have a portable photo scanner on site to digitize precious vintage family prints!',
          },
        ],
      },
      contact: {
        contact_title: 'Organizing Committee Desk',
        contacts: [
          { id: makeUuid('1007', '61'), label: 'Logistics Lead', name: 'Simran Kapoor', phone: '+91 98765 44112', whatsapp: '+91 98765 44112', email: '' },
        ],
      },
      guestbook: {
        guestbook_title: 'Family Memories Wall',
        guestbook_subtitle: 'Share a hilarious cousin memory or blessing before arrival',
        allow_guest_wishes: true,
        require_approval: false,
      },
      footer: {
        footer_names: 'Kapoor Heritage Reunion • 2027',
        footer_message: 'Deep roots • Wide branches • Enduring love',
        show_platform_branding: true,
      },
    },
    events: [
      {
        name: 'Morning Tea, Lawn Carnival & Group Portrait',
        subtitle: 'Cousin Olympics & Four-Generation Photograph',
        quote: 'Three-legged races, carrom boards, and capturing every generation together',
        description: 'Fresh jalebi & masala chai at 11 AM followed by nostalgic backyard games and our centerpiece family portrait.',
        eventDate: '2027-11-20',
        startTime: '11:00',
        endTime: '16:30',
        timeNote: 'Official group portrait shoots sharply at 3:30 PM',
        timezone: 'Asia/Kolkata',
        venueName: 'Virasat Banyan Courtyard',
        venueAddress: 'House No. 12, Sector 9-A, Chandigarh 160009',
        venueCity: 'Chandigarh',
        venueAreaPublic: 'Sector 9 Heritage District, Chandigarh',
        hideFullAddressUntilRsvp: false,
        mapLink: 'https://maps.google.com/?q=Sector+9+Chandigarh',
        dressCode: 'Sage, Ivory & Linen',
        eventArtwork: 'celebration',
        posterImageUrl: OCCASION_HERO_IMAGES.family_celebration,
        rsvpRequiredForEvent: true,
        showEvent: true,
        orderIndex: 0,
      },
      {
        name: 'Lantern Banquet & Acoustic Firepit Stories',
        subtitle: 'Heirloom Dinner & Elders’ Speeches',
        quote: 'Passing stories around glowing lanterns while dinner simmers',
        description: 'Slow-cooked family recipes, tribute video screening, and marshmallow roasting with grandchildren.',
        eventDate: '2027-11-20',
        startTime: '19:30',
        endTime: '23:00',
        timeNote: 'Banquet bell rings at 7:45 PM',
        timezone: 'Asia/Kolkata',
        venueName: 'The Lantern Garden Veranda',
        venueAddress: 'House No. 12, Sector 9-A, Chandigarh 160009',
        venueCity: 'Chandigarh',
        venueAreaPublic: 'Sector 9, Chandigarh',
        hideFullAddressUntilRsvp: false,
        mapLink: 'https://maps.google.com/?q=Sector+9+Chandigarh',
        dressCode: 'Warm Shawls & Heritage Festive',
        eventArtwork: 'dinner',
        posterImageUrl: OCCASION_HERO_IMAGES.family_celebration,
        rsvpRequiredForEvent: true,
        showEvent: true,
        orderIndex: 1,
      },
    ],
    wishes: [
      {
        id: makeUuid('1007', '71'),
        name: 'Toronto Branch — Dev & Pooja',
        relation: 'Niece & Nephew',
        message: 'Flights booked! Counting days until Auntie’s aloo parathas on the lawn.',
        approved: true,
      },
    ],
  },

  other: {
    customFields: {
      visible_sections: BASE_VISIBLE_SECTIONS,
      settings: {
        language: 'en' as const,
        timezone: 'Asia/Kolkata',
        theme_color: 'sapphire-aura',
        music_title: 'Symphony Chamber & Gala Overture',
        music_url: '',
        music_autoplay: false,
        share_image: OCCASION_HERO_IMAGES.other,
        share_description: 'By Distinguished Invitation — Aura Grand Gala & Annual Leadership Honors 2027.',
      },
      hero: {
        blessing_line: 'BY DISTINGUISHED INVITATION • BLACK TIE HONORS',
        intro_line: 'With esteem and celebration, we welcome distinguished patrons to',
        partner1_name: 'Aura Grand Gala',
        partner2_name: 'Honors Night 2027',
        partner1_full_name: 'The Horizon Foundation & Patrons',
        partner2_full_name: 'Chamber Orchestra & Philanthropy Banquet',
        tagline: 'An evening honoring distinction, timeless vision & shared human achievement',
        invite_line: 'Join fellow changemakers, laureates, and dear patrons for red-carpet champagne, keynote reflections, and an unforgettable gala banquet.',
        wedding_date: '2027-12-12',
        wedding_city: 'Mumbai',
        hero_photo: OCCASION_HERO_IMAGES.other,
        hashtag: '#AuraGrandGala2027',
      },
      countdown: {
        countdown_target: '2027-12-12T18:30',
        countdown_label: 'Red Carpet Doors Open In',
        after_event_message: 'Thank you for standing beside visionaries shaping a brighter decade!',
      },
      welcome: {
        welcome_title: 'Proclamation of Welcome',
        welcome_message:
          'Every remarkable milestone begins with a gathering of minds brave enough to imagine what could be.\n\nTonight we celebrate achievement, scholarship, philanthropy, and fellowship beneath crystal chandelier light.',
        closing_note: 'With highest regard — The Executive Organizing Committee',
      },
      family: {
        family_section_title: 'Honorees & Committee',
        side1_heading: 'Presenting Institution',
        side2_heading: 'Patron Circle & Chairs',
        compliments_heading: 'Hosted Under The Patronage Of',
        hosted_by: 'Curated by The Horizon Gala Executive Committee',
        request_line: 'Seated dinner & award presentation tailored for distinguished honorees and guests.',
        partner1_family_name: 'Horizon Global Council',
        partner1_family_city: 'Lower Parel, Mumbai',
        partner1_mother_name: 'Dr. Ira Mehta (Committee Chair)',
        partner1_father_name: 'Vikramaditya Bose (Keynote Host)',
        partner2_family_name: 'Special Awardees',
        partner2_family_city: 'Global Delegation',
        partner2_mother_name: 'Asha Devi Fellowship Recipients',
        partner2_father_name: 'Design & Innovation Laureates',
        with_best_compliments_from: ['Honorary Fellows', 'Foundation Board of Patrons'],
        family_members: [
          {
            id: makeUuid('1008', '01'),
            side: 'Committee',
            relation: 'Chair & Keynote Host',
            name: 'Dr. Ira Mehta',
            photo: OCCASION_HERO_IMAGES.other,
          },
          {
            id: makeUuid('1008', '02'),
            side: 'Honorees',
            relation: 'Gala Director',
            name: 'Vikramaditya Bose',
            photo: OCCASION_HERO_IMAGES.party,
          },
        ],
      },
      story: {
        story_title: 'A Legacy of Excellence',
        story_text:
          'Over ten years of annual convenings, our patron community has funded scholarships, sustainable architecture fellowships, and youth science labs nationwide.\n\nThis evening unites past fellows and bold visionaries for our brightest chapter yet.',
        milestones_heading: 'Gala Pillars',
        milestones: [
          {
            id: makeUuid('1008', '11'),
            label: 'Keynote & Laureate Citations',
            date: '7:30 PM',
            description: 'Inspiring twenty-minute keynote accompanied by the conferral ceremony.',
            photo: OCCASION_HERO_IMAGES.other,
          },
          {
            id: makeUuid('1008', '12'),
            label: 'Symphony Toast & Banquet',
            date: '8:45 PM',
            description: 'Four-course chef’s tasting dinner paired with live string quartet.',
            photo: OCCASION_HERO_IMAGES.anniversary,
          },
        ],
      },
      events_section: {
        events_title: 'Gala Program & Agenda',
        events_subtitle: 'Red carpet arrival, honors presentation, and champagne reception',
      },
      gallery: {
        gallery_title: 'Gala Archives',
        gallery_subtitle: 'Highlights from past honors evenings & architectural spaces',
        albums: [
          {
            id: makeUuid('1008', '21'),
            album_name: 'Grand Ballroom',
            caption: 'Sapphire & gold evening staging',
            cover_photo: OCCASION_HERO_IMAGES.other,
            photos: [
              { id: makeUuid('1008', '31'), image: OCCASION_HERO_IMAGES.other, caption: 'Grand chandelier gala table setup' },
            ],
          },
        ],
        photos: [
          { id: makeUuid('1008', '31'), image: OCCASION_HERO_IMAGES.other, caption: 'Grand gala ballroom', album: 'Grand Ballroom' },
        ],
      },
      video: {
        video_section_title: 'Overture & Tribute Reel',
        video_subtitle: 'Preview this year’s vision & keynote spotlight',
        videos: [
          {
            id: makeUuid('1008', '41'),
            video_title: 'Aura Grand Gala — Spotlight Film',
            video_category: 'Official Teaser',
            video_source: 'link',
            video_url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
            thumbnail: OCCASION_HERO_IMAGES.other,
            video_caption: 'Honoring remarkable journeys and future horizons.',
          },
        ],
      },
      rsvp: {
        rsvp_title: 'Confirm Gala Table & Seat',
        rsvp_intro: 'Kindly confirm guest credentials and plated dinner selections.',
        rsvp_deadline: '2027-12-01',
        ask_guest_count: true,
        ask_meal_preference: true,
        meal_options: ['Chef’s Gourmet Vegetarian', 'Gourmet Continental & Seafood', 'Vegan / Allergy Safe'],
        ask_accommodation: true,
        ask_message_to_couple: true,
        custom_question: 'Organization / Designation for your printed place-card:',
        confirmation_message: 'Thank you — your Gala table credentials have been confirmed by Concierge.',
      },
      guest_info: {
        guest_info_title: 'Protocol & Valet Brief',
        guest_info_subtitle: 'Evening attire, delegate check-in & arrival desk',
        info_blocks: [
          {
            id: makeUuid('1008', '51'),
            type: 'dress',
            title: 'Black Tie / Evening Formal',
            body: 'Evening gowns, tuxedos, classic bandhgalas or formal silk attire.',
          },
          {
            id: makeUuid('1008', '52'),
            type: 'checkin',
            title: 'Red Carpet Digital Badge',
            body: 'Show your confirmation code at the Sapphire Foyer Concierge starting at 6:30 PM.',
          },
        ],
      },
      contact: {
        contact_title: 'Patron Protocol Desk',
        contacts: [
          { id: makeUuid('1008', '61'), label: 'Protocol Director', name: 'Ananya Sen', phone: '+91 98200 88990', whatsapp: '+91 98200 88990', email: 'gala@invitehub.example' },
        ],
      },
      guestbook: {
        guestbook_title: 'Patrons & Laureates Notes',
        guestbook_subtitle: 'Leave congratulations or reflections for the honorees',
        allow_guest_wishes: true,
        require_approval: false,
      },
      footer: {
        footer_names: 'Aura Grand Gala • 2027',
        footer_message: 'Excellence Honored • By Invitation Only',
        show_platform_branding: true,
      },
    },
    events: [
      {
        name: 'Red Carpet Champagne & Networking Salon',
        subtitle: 'VIP Delegate Arrival & Press Backdrop',
        quote: 'Crystal aperitifs and orchestral chamber quartet',
        description: 'Badge collection, champagne greeting, and gallery exhibition walk.',
        eventDate: '2027-12-12',
        startTime: '18:30',
        endTime: '19:45',
        timeNote: 'Lobby doors open at 6:30 PM sharp',
        timezone: 'Asia/Kolkata',
        venueName: 'Sapphire Crystal Foyer, The St. Regis',
        venueAddress: '462 Senapati Bapat Marg, Lower Parel, Mumbai 400013',
        venueCity: 'Mumbai',
        venueAreaPublic: 'Lower Parel, Mumbai',
        hideFullAddressUntilRsvp: false,
        mapLink: 'https://maps.google.com/?q=Lower+Parel+Mumbai',
        dressCode: 'Black Tie / Evening Formal',
        eventArtwork: 'toast',
        posterImageUrl: OCCASION_HERO_IMAGES.other,
        rsvpRequiredForEvent: true,
        showEvent: true,
        orderIndex: 0,
      },
      {
        name: 'Grand Honors Presentation & Plated Banquet',
        subtitle: 'Keynote, Conferral Awards & Midnight Toast',
        quote: 'Inspiring addresses followed by a candlelit four-course dinner',
        description: 'Seated formal program with fellowship awards and symphony encore.',
        eventDate: '2027-12-12',
        startTime: '20:00',
        endTime: '23:30',
        timeNote: 'Ballroom doors seal briefly during keynote at 8:15 PM',
        timezone: 'Asia/Kolkata',
        venueName: 'Imperial Grand Ballroom',
        venueAddress: '462 Senapati Bapat Marg, Lower Parel, Mumbai 400013',
        venueCity: 'Mumbai',
        venueAreaPublic: 'Lower Parel, Mumbai',
        hideFullAddressUntilRsvp: false,
        mapLink: 'https://maps.google.com/?q=Lower+Parel+Mumbai',
        dressCode: 'Black Tie Optional',
        eventArtwork: 'dinner',
        posterImageUrl: OCCASION_HERO_IMAGES.other,
        rsvpRequiredForEvent: true,
        showEvent: true,
        orderIndex: 1,
      },
    ],
    wishes: [
      {
        id: makeUuid('1008', '71'),
        name: 'Dr. Kavita Rao',
        relation: 'Honorary Fellow',
        message: 'Deeply honored to gather alongside so many pioneers of empathy and craft.',
        approved: true,
      },
    ],
  },

  engagement: {
    customFields: {
      visible_sections: BASE_VISIBLE_SECTIONS,
      settings: {
        language: 'en' as const,
        timezone: 'Asia/Kolkata',
        theme_color: 'garnet-champagne',
        music_title: 'Moonlit Piano & Violin Romance',
        music_url: '',
        music_autoplay: false,
        share_image: ENGAGEMENT_HERO_IMAGES.velvet_ring,
        share_description: 'Celebrating the Ring Exchange & Sagai of Aarav & Meera — An Evening of Forever.',
      },
      hero: {
        blessing_line: 'SHUBH SAGAI • RING EXCHANGE',
        intro_line: 'With joyful hearts and elders’ blessings, we celebrate the engagement of',
        partner1_name: 'Aarav',
        partner2_name: 'Meera',
        partner1_full_name: 'Aarav Malhotra',
        partner2_full_name: 'Meera Kapoor',
        tagline: 'Two rings, one luminous promise beneath candlelight and rose petals',
        invite_line: 'Join both our families as we exchange rings, share traditional shagun sweets, and toast to the beginning of our forever.',
        wedding_date: '2027-10-16',
        wedding_city: 'Jaipur, Rajasthan',
        hero_photo: ENGAGEMENT_HERO_IMAGES.velvet_ring,
        hashtag: '#AaravMeeraEngaged',
      },
      countdown: {
        countdown_target: '2027-10-16T18:30',
        countdown_label: 'Countdown to Our Ring Exchange',
        after_event_message: 'Thank you for showering us with blessings on our engagement day!',
      },
      welcome: {
        welcome_title: 'She Said Yes — Now Celebrate With Us',
        welcome_message:
          'What began as coffee conversations turned into our favorite life story.\n\nBefore our wedding bells ring, our families are coming together for an intimate ring exchange, dholki music, and champagne toasts. Your presence completes this milestone.',
        closing_note: 'With warm excitement — Aarav, Meera & Both Families',
      },
      family: {
        family_section_title: 'Two Families Uniting',
        side1_heading: 'Groom’s Family (Ladkewale)',
        side2_heading: 'Bride’s Family (Ladkiwale)',
        compliments_heading: 'Blessings From Our Elders',
        hosted_by: 'Cordially hosted by The Malhotra & Kapoor Families',
        request_line: 'From grandparents’ blessings to closest college friends — we cannot wait to celebrate together.',
        partner1_family_name: 'The Malhotra Family',
        partner1_family_city: 'New Delhi',
        partner1_mother_name: 'Smt. Sunita Malhotra',
        partner1_father_name: 'Shri Vivek Malhotra',
        partner2_family_name: 'The Kapoor Family',
        partner2_family_city: 'Jaipur, Rajasthan',
        partner2_mother_name: 'Smt. Kavita Kapoor',
        partner2_father_name: 'Shri Rajeshwar Kapoor',
        with_best_compliments_from: [
          'Malhotra & Kapoor Clans',
          'Close Circle & Friends',
        ],
        family_members: [
          {
            id: makeUuid('1009', '01'),
            side: 'Malhotra Family',
            relation: 'Elder Sister & Roka Host',
            name: 'Neha Malhotra',
            photo: ENGAGEMENT_HERO_IMAGES.botanical_garden,
          },
          {
            id: makeUuid('1009', '02'),
            side: 'Kapoor Family',
            relation: 'Brother & Toastmaster',
            name: 'Karan Kapoor',
            photo: ENGAGEMENT_HERO_IMAGES.starlight_rooftop,
          },
        ],
      },
      story: {
        story_title: 'From First Spark to Forever Ring',
        story_text:
          'From a rainy bookshop meeting in Delhi to a quiet sunset proposal overlooking Udaipur’s lakes — our journey has been filled with warmth, curiosity, and effortless laughter.',
        milestones_heading: 'Our Story Milestones',
        milestones: [
          {
            id: makeUuid('1009', '11'),
            label: 'The First Coffee',
            date: 'November 2024',
            description: 'A two-hour chai that stretched past midnight at Khan Market.',
            photo: ENGAGEMENT_HERO_IMAGES.botanical_garden,
          },
          {
            id: makeUuid('1009', '12'),
            label: 'The Proposal',
            date: 'February 2027',
            description: 'Under fairy lights by Pichola pier, Aarav asked and Meera said yes before he finished the sentence.',
            photo: ENGAGEMENT_HERO_IMAGES.velvet_ring,
          },
        ],
      },
      events_section: {
        events_title: 'Engagement Ceremonies',
        events_subtitle: 'A joyful day moving from traditional shagun blessings to our evening ring exchange',
      },
      gallery: {
        gallery_title: 'Engagement Moments',
        gallery_subtitle: 'Pre-engagement portraits, rings & family laughter',
        albums: [
          {
            id: makeUuid('1009', '21'),
            album_name: 'Proposal & Rings',
            caption: 'Our favorite frames ahead of the ceremony',
            cover_photo: ENGAGEMENT_HERO_IMAGES.velvet_ring,
            photos: [
              { id: makeUuid('1009', '31'), image: ENGAGEMENT_HERO_IMAGES.velvet_ring, caption: 'Platinum bands & candlelit roses' },
              { id: makeUuid('1009', '32'), image: ENGAGEMENT_HERO_IMAGES.starlight_rooftop, caption: 'City lights celebration toast' },
            ],
          },
        ],
        photos: [
          { id: makeUuid('1009', '31'), image: ENGAGEMENT_HERO_IMAGES.velvet_ring, caption: 'Platinum bands & candlelit roses', album: 'Proposal & Rings' },
          { id: makeUuid('1009', '32'), image: ENGAGEMENT_HERO_IMAGES.starlight_rooftop, caption: 'City lights celebration toast', album: 'Proposal & Rings' },
        ],
      },
      video: {
        video_section_title: 'Our Proposal Story Reel',
        video_subtitle: 'A short highlight film leading up to the engagement',
        videos: [
          {
            id: makeUuid('1009', '41'),
            video_title: 'How We Got Engaged',
            video_category: 'Proposal Film',
            video_source: 'link',
            video_url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
            thumbnail: ENGAGEMENT_HERO_IMAGES.velvet_ring,
            video_caption: 'A candid montage from our proposal weekend.',
          },
        ],
      },
      rsvp: {
        rsvp_title: 'Celebrate Our Yes',
        rsvp_intro: 'Please confirm your attendance so our families can prepare your shagun favors & dinner seating.',
        rsvp_deadline: '2027-10-01',
        ask_guest_count: true,
        ask_meal_preference: true,
        meal_options: ['Pure Vegetarian', 'Non-Vegetarian', 'Jain', 'Gluten-Free'],
        ask_accommodation: true,
        ask_message_to_couple: true,
        custom_question: 'Share a marriage blessing or song request for the ring ceremony:',
        confirmation_message: 'Thank you for RSVPing — our families cannot wait to welcome you!',
      },
      guest_info: {
        guest_info_title: 'Dress Code & Venue Notes',
        guest_info_subtitle: 'Everything guests need for a relaxed celebration',
        info_blocks: [
          {
            id: makeUuid('1009', '51'),
            type: 'dress',
            title: 'Evening Wardrobe',
            body: 'Velvet lehengas, pastel sarees, champagne cocktail gowns, or tailored bandhgalas.',
          },
          {
            id: makeUuid('1009', '52'),
            type: 'stay',
            title: 'Hospitality Desk',
            body: 'Airport transfers & valet parking are complimentary at the Palace Pavilion entrance.',
          },
        ],
      },
      contact: {
        contact_title: 'Family Coordinators',
        contacts: [
          { id: makeUuid('1009', '61'), label: 'Malhotra Family', name: 'Neha Malhotra', phone: '+91 98111 33445', whatsapp: '+91 98111 33445', email: '' },
          { id: makeUuid('1009', '62'), label: 'Kapoor Family', name: 'Karan Kapoor', phone: '+91 98222 44556', whatsapp: '+91 98222 44556', email: '' },
        ],
      },
      guestbook: {
        guestbook_title: 'Engagement Wishes',
        guestbook_subtitle: 'Leave a blessing or warm note for the newly engaged couple',
        allow_guest_wishes: true,
        require_approval: false,
      },
      footer: {
        footer_names: 'Aarav & Meera • Engagement 2027',
        footer_message: 'Crafted for the Ring Exchange • With Family Blessings',
        show_platform_branding: true,
      },
    },
    events: [
      {
        name: 'Shagun Tilak & Morning Chunni Tea',
        subtitle: 'Elders’ Blessings, Floral Garlands & Sweets',
        quote: 'Two families sharing mithai, warm embraces, and traditional shagun',
        description: 'Traditional Chunni ceremony followed by artisanal chai, folk melodies, and family introductions.',
        eventDate: '2027-10-16',
        startTime: '11:30',
        endTime: '13:30',
        timeNote: 'Shagun platter ritual at 11:45 AM',
        timezone: 'Asia/Kolkata',
        venueName: 'Sandstone Veranda Courtyard',
        venueAddress: 'Rambagh Heritage Pavilion, Bhawani Singh Rd, Jaipur 302005',
        venueCity: 'Jaipur',
        venueAreaPublic: 'Bhawani Singh Road, Jaipur',
        hideFullAddressUntilRsvp: false,
        mapLink: 'https://maps.google.com/?q=Jaipur',
        dressCode: 'Pastel Indian Festive',
        eventArtwork: 'celebration',
        posterImageUrl: ENGAGEMENT_HERO_IMAGES.roka_courtyard,
        rsvpRequiredForEvent: true,
        showEvent: true,
        orderIndex: 0,
      },
      {
        name: 'Velvet Ring Exchange & Champagne Soirée',
        subtitle: 'Ring Exchange Ceremony, Live Quartet & Gala Dinner',
        quote: 'Sealing forever under rose petals, candlelight, and cheers',
        description: 'Couple entrance beneath sparklers, official ring exchange on stage, cake cutting, and gourmet gala dinner.',
        eventDate: '2027-10-16',
        startTime: '19:00',
        endTime: '23:00',
        timeNote: 'Ring exchange ceremony begins at 8:00 PM',
        timezone: 'Asia/Kolkata',
        venueName: 'The Velvet Chandelier Hall',
        venueAddress: 'Rambagh Heritage Pavilion, Bhawani Singh Rd, Jaipur 302005',
        venueCity: 'Jaipur',
        venueAreaPublic: 'Bhawani Singh Road, Jaipur',
        hideFullAddressUntilRsvp: false,
        mapLink: 'https://maps.google.com/?q=Jaipur',
        dressCode: 'Evening Glam / Garnet & Champagne Gold',
        eventArtwork: 'toast',
        posterImageUrl: ENGAGEMENT_HERO_IMAGES.velvet_ring,
        rsvpRequiredForEvent: true,
        showEvent: true,
        orderIndex: 1,
      },
    ],
    wishes: [
      {
        id: makeUuid('1009', '71'),
        name: 'Vikram & Anjali Singhania',
        relation: 'Family Friends',
        message: 'Watching you two choose each other fills every heart with joy — happiest engagement!',
        approved: true,
      },
    ],
  },
};

/** Per-theme signature overlays so every theme card shows deeply authentic, tailored names & program */
const THEME_SAMPLE_PATCHES: Record<
  string,
  {
    hero?: Record<string, any>;
    settings?: Record<string, any>;
    countdown?: Record<string, any>;
    welcome?: Record<string, any>;
    family?: Record<string, any>;
    story?: Record<string, any>;
    events_section?: Record<string, any>;
    gallery?: Record<string, any>;
    events?: Partial<OccasionEventSample>[];
    guest_info?: Record<string, any>;
    guestbook?: Record<string, any>;
    footer?: Record<string, any>;
    wishes?: OccasionWishSample[];
  }
> = {
  'retro-synth-arcade': {
    settings: {
      theme_color: 'cyber-arcade',
      music_title: '80s Neon Synthwave Mix',
      share_image: BIRTHDAY_AGE_HERO_IMAGES.age_13_17,
      share_description: 'Level Up Sweet 16 — High Scores, Neon Arcade Co-Op & Pizza Lounge for Teens!',
    },
    hero: {
      blessing_line: 'TEEN ARCADE NIGHT • AGES 13–17',
      intro_line: 'Press Start with Player One:',
      partner1_name: 'Rohan',
      partner2_name: 'Sweet 16',
      partner1_full_name: 'Rohan Sharma',
      partner2_full_name: 'Level 16 Unlocked • Glow Lounge',
      tagline: 'Leveling up to Sweet 16 with neon cabinets, boba & midnight glow beats',
      invite_line: 'Grab your squad for high-score co-op challenges, pizza & mocktail bars, Polaroid walls, and DJ drops.',
      wedding_date: '2027-05-02',
      wedding_city: 'Indiranagar, Bengaluru',
      hero_photo: BIRTHDAY_AGE_HERO_IMAGES.age_13_17,
      hashtag: '#RohanLevel16',
    },
    countdown: {
      countdown_target: '2027-05-02T19:00',
      countdown_label: 'Game Lobby & Doors Open In',
      after_event_message: 'GG! Thanks for playing at the ultimate Sweet 16 arcade bash!',
    },
    welcome: {
      welcome_title: 'Squad Up & Hit Press Start',
      welcome_message: 'No boring formalities — just unlimited arcade tokens, glowing sneakers, custom mocktail towers, and our favorite playlist dropping till late.',
      closing_note: 'See you on the leaderboard — Rohan & Crew',
    },
    events: [
      { name: 'Retro Arcade Co-Op & Boba Hangout', subtitle: 'Free-Play Cabinets & High-Score Leaderboard', eventArtwork: 'party', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.age_13_17 },
      { name: 'Neon Synthwave Cake Drop & Glow DJ', subtitle: 'Midnight High-Score Ceremony', eventArtwork: 'cake', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.age_13_17 },
      { name: 'Polaroid Selfie Lounge & Pizza Late Bite', subtitle: 'Unlimited Brick-Oven Slices & Mocktails', eventArtwork: 'toast', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.age_13_17 },
    ],
    footer: { footer_names: 'Rohan • Sweet 16', footer_message: 'Game On • Teens 13–17 Edition' },
  },
  'enchanted-storybook-birthday': {
    settings: {
      theme_color: 'fairy-twilight',
      music_title: 'Stardust Harp & Fairy Chimes',
      share_image: BIRTHDAY_AGE_HERO_IMAGES.age_3_6,
      share_description: 'Once Upon a 5th Birthday — Twilight Garden Puppet Theatre, Butterflies & Sprinkle Cake!',
    },
    hero: {
      blessing_line: 'STORYBOOK WONDER • KIDS 3–6 YRS',
      intro_line: 'Follow the fairy lights & butterflies to celebrate',
      partner1_name: 'Ananya',
      partner2_name: 'Turning 5',
      partner1_full_name: 'Little Princess Ananya',
      partner2_full_name: 'Chapter Five • Garden Magic',
      tagline: 'Twirling into Age 5 with paper butterflies, puppet magic & pastel sprinkle cake',
      invite_line: 'Come dressed in wings, capes, or pastel party best for treasure hunts, story circles, mini cupcakes & bubble wands.',
      wedding_date: '2027-05-12',
      wedding_city: 'Lonavala Hills, Pune',
      hero_photo: BIRTHDAY_AGE_HERO_IMAGES.age_3_6,
      hashtag: '#AnanyaTurnsFive',
    },
    countdown: {
      countdown_target: '2027-05-12T16:00',
      countdown_label: 'Fairy Garden Portal Opens In',
      after_event_message: 'Thank you for sharing in Ananya’s magical 5th birthday afternoon!',
    },
    welcome: {
      welcome_title: 'Magic Waits in the Conservatory Garden',
      welcome_message: 'Our little storyteller is turning FIVE! Pack your curiosity for flower crown crafting, friendly puppet adventures, and sparkler wishes around the garden table.',
      closing_note: 'Warm hugs — Neha, Vikram & Ananya',
    },
    story: {
      story_title: 'Five Bright Years of Giggles',
      story_text: 'From painted finger-print butterflies to reciting every bedtime storybook by heart, five playful years have turned every afternoon into pure magic.',
      milestones_heading: 'Tiny Storybook Chapters',
      milestones: [
        { id: makeUuid('1001', '11'), label: 'First Garden Walk', date: 'Age 1', description: 'Chasing dandelions across the lawn in oversized yellow boots.', photo: BIRTHDAY_AGE_HERO_IMAGES.age_1 },
        { id: makeUuid('1001', '12'), label: 'Butterfly Wings Era', date: 'Age 3', description: 'Wore tulle wings even to breakfast and tea parties.', photo: BIRTHDAY_AGE_HERO_IMAGES.age_2_3 },
        { id: makeUuid('1001', '13'), label: 'Turning Big Five', date: 'May 2027', description: 'Inviting every friend to the fairy-lit lawn for puppets & cake.', photo: BIRTHDAY_AGE_HERO_IMAGES.age_3_6 },
      ],
    },
    events: [
      { name: 'Treasure Hunt & Enchanted Puppet Show', subtitle: 'Wisteria Garden Lawn (Ages 3–6 Play Zone)', eventArtwork: 'celebration', dressCode: 'Wings, Capes & Pastel Playwear', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.age_3_6 },
      { name: 'Butterfly Sparkler Cake & Bubble Parade', subtitle: 'Low Picnic Table & Kids Treat Bar', eventArtwork: 'cake', dressCode: 'Storybook Chic', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.age_3_6 },
      { name: 'Parent Coffee & Garden Evening Bites', subtitle: 'Warm Tea Conservatory & Kids Return Gifts', eventArtwork: 'dinner', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.age_3_6 },
    ],
    footer: { footer_names: 'Ananya • Turning 5', footer_message: 'And they celebrated happily ever after • Kids 3–6 Yrs' },
  },
  'safari-wild-one': {
    settings: {
      theme_color: 'safari-sunburst',
      music_title: 'Sunlit Jungle Marimba',
      share_image: BIRTHDAY_AGE_HERO_IMAGES.age_1,
      share_description: 'Wild One 1st Birthday — Come celebrate Baby Kabir turning ONE with smash cake & safari games!',
    },
    hero: {
      blessing_line: 'FIRST BIRTHDAY KEEPSAKE • AGE 1',
      intro_line: 'Join Mom & Dad for the sweetest first milestone of',
      partner1_name: 'Baby Kabir',
      partner2_name: 'Wild One',
      partner1_full_name: 'Baby Kabir Rao',
      partner2_full_name: 'First Year Around The Sun',
      tagline: 'Our little cub is turning ONE — grab your binoculars for smash cake & sunshine!',
      invite_line: 'Three hundred and sixty-five days of gummy grins, first wobbly steps, and midnight cuddles deserve the warmest morning garden celebration.',
      wedding_date: '2027-06-05',
      wedding_city: 'Green Meadows, Pune',
      hero_photo: BIRTHDAY_AGE_HERO_IMAGES.age_1,
      hashtag: '#KabirWildOne',
    },
    countdown: {
      countdown_target: '2027-06-05T10:30',
      countdown_label: 'First Smash Cake Moment In',
      after_event_message: 'Thank you for loving & cheering on our Wild One’s very first year!',
    },
    welcome: {
      welcome_title: 'One Whole Year Around The Sun',
      welcome_message: 'What started as tiny footprints in a hospital nursery is now a curious, giggling one-year-old who loves lion plushies and clapping to music.\n\nWe planned an unhurried, sunlit morning tea & picnic with stroller-friendly lawns so parents and grandparents can relax together.',
      closing_note: 'With endless love — Mom, Dad & Baby Kabir',
    },
    family: {
      family_section_title: 'Welcomed With Love By Parents & Grandparents',
      side1_heading: 'Proud Parents',
      side2_heading: 'Grandparents & Elders',
      compliments_heading: 'Blessed By The Entire Family',
      hosted_by: 'Hosted by Aditi & Dev Rao',
      partner1_family_name: 'Aditi & Dev Rao',
      partner1_family_city: 'Indiranagar, Bengaluru',
      partner2_family_name: 'Dada, Dadi, Nana & Nani',
      partner2_family_city: 'Mysuru & Bengaluru',
    },
    story: {
      story_title: '12 Months of Tiny Miracles',
      story_text: 'Every week of Kabir’s first year brought a brand new sound, tooth, or favorite stuffed animal. Here are a few favorite Polaroids along the trail.',
      milestones_heading: 'First-Year Milestones',
      milestones: [
        { id: makeUuid('1001', '11'), label: 'First Real Giggle', date: 'Month 3', description: 'Burst out laughing watching our family puppy chase a bubble.', photo: BIRTHDAY_AGE_HERO_IMAGES.age_1 },
        { id: makeUuid('1001', '12'), label: 'First Tiny Bite & Crawl', date: 'Month 8', description: 'Explored the entire living room rug after mashed mango!', photo: BIRTHDAY_AGE_HERO_IMAGES.age_2_3 },
        { id: makeUuid('1001', '13'), label: 'Turning ONE!', date: 'June 2027', description: 'Ready to dive hands-first into an organic berry smash cake.', photo: BIRTHDAY_AGE_HERO_IMAGES.age_1 },
      ],
    },
    events_section: {
      events_title: '1st Birthday Morning Itinerary',
      events_subtitle: 'Baby-friendly daylight timing • Stroller parking & quiet nursing tent available',
    },
    events: [
      { name: 'Jungle Sensory Play & Balloon Arch Photos', subtitle: 'Morning Nursery Welcome & Polaroid Wall', eventArtwork: 'celebration', startTime: '10:30', endTime: '11:30', dressCode: 'Soft Sage, Cream & Comfort Cotton', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.age_1 },
      { name: 'Wild One Cake Smash & Blessing Song', subtitle: 'Dairy-Free Organic Smash Cake & Wishes', eventArtwork: 'cake', startTime: '11:45', endTime: '12:30', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.age_1 },
      { name: 'Sunlit Conservatory Brunch Feast', subtitle: 'Family Table & Kids Bento Boxes', eventArtwork: 'dinner', startTime: '12:45', endTime: '14:30', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.age_1 },
    ],
    footer: { footer_names: 'Kabir • Wild One (1st Birthday)', footer_message: 'Tiny footprints, boundless joy • 1st Birthday Keepsake' },
  },
  'toddler-cloud-bounce': {
    settings: {
      theme_color: 'pastel-carousel',
      music_title: 'Playful Cloud Xylophone',
      share_image: BIRTHDAY_AGE_HERO_IMAGES.age_2_3,
      share_description: 'Toddlers 2–3 Yrs Birthday — Pastel balloons, soft-play carousel, bubble party & sprinkle cupcakes!',
    },
    hero: {
      blessing_line: 'TODDLER CELEBRATION • AGES 2–3 YRS',
      intro_line: 'Come bounce among pastel clouds & rainbow balloons for',
      partner1_name: 'Little Meera',
      partner2_name: 'Turning 3',
      partner1_full_name: 'Meera & Friends',
      partner2_full_name: 'Three Cheers • Toddler Bash',
      tagline: 'Soft-play rainbows, giant soap bubbles & rainbow buttercream sprinkles!',
      invite_line: 'Designed around morning play energy & afternoon naps — join us for pastel soft-play castles, carousel fun, and kid-approved treats.',
      wedding_date: '2027-05-08',
      wedding_city: 'Jubilee Hills, Bengaluru',
      hero_photo: BIRTHDAY_AGE_HERO_IMAGES.age_2_3,
      hashtag: '#MeeraOnCloudThree',
    },
    countdown: {
      countdown_target: '2027-05-08T11:00',
      countdown_label: 'Carousel & Bubble Show Begins In',
      after_event_message: 'Thanks for bouncing, giggling, and celebrating Age 3 with us!',
    },
    welcome: {
      welcome_title: 'Balloons, Bubbles & Toddler Giggles',
      welcome_message: 'Ages 2 and 3 mean boundless curiosity, wooden carousel horses, and sticky frosting smiles! Parents can sip iced lattes while toddlers safely explore our soft-play cloud castle and acoustic sing-along.',
      closing_note: 'Big toddler hugs — Sneha, Arjun & Little Meera',
    },
    story: {
      story_title: 'Two & Three: Pure Sunshine Years',
      story_text: 'From learning twenty animal sounds to demanding rainbow sprinkles on every pancake, life with a toddler is nonstop color and song.',
      milestones_heading: 'Favorite Toddler Memories',
      milestones: [
        { id: makeUuid('1001', '11'), label: 'First Carousel Ride', date: 'Age 2', description: 'Picked the white pony twice in a row with huge cheers.', photo: BIRTHDAY_AGE_HERO_IMAGES.age_2_3 },
        { id: makeUuid('1001', '12'), label: 'Bubble Garden Afternoon', date: 'Age 2.5', description: 'Turned the terrace into a giant soap-bubble wonderland.', photo: BIRTHDAY_AGE_HERO_IMAGES.age_3_6 },
        { id: makeUuid('1001', '13'), label: 'Cloud Three Party', date: 'May 2027', description: 'Gathering playgroup buddies before afternoon naptime!', photo: BIRTHDAY_AGE_HERO_IMAGES.age_2_3 },
      ],
    },
    events_section: {
      events_title: 'Nap-Friendly Play Schedule',
      events_subtitle: 'All-soft play zone, nut-free snack station & parent espresso corner',
    },
    events: [
      { name: 'Pastel Soft-Play & Bubble Wizard Show', subtitle: 'Toddler-Safe Carousel & Sensory Corner', eventArtwork: 'celebration', startTime: '11:00', endTime: '12:15', dressCode: 'Playful Pastels & Comfy Socks', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.age_2_3 },
      { name: 'Rainbow Sprinkle Cake & Sing-Along', subtitle: 'Two/Three Candle Wish Circle', eventArtwork: 'cake', startTime: '12:15', endTime: '13:00', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.age_2_3 },
      { name: 'Nut-Free Kid Lunch & Goodie Bags', subtitle: 'Wrapped Before Afternoon Nap Time', eventArtwork: 'dinner', startTime: '13:00', endTime: '14:00', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.age_2_3 },
    ],
    footer: { footer_names: 'Little Meera • Turning 3', footer_message: 'Made with pastel rainbows & happy giggles • Toddlers 2–3 Yrs' },
  },
  'cosmic-quest-kids': {
    settings: {
      theme_color: 'cosmic-galaxy',
      music_title: 'Starlight Synth Adventure',
      share_image: BIRTHDAY_AGE_HERO_IMAGES.age_8_11,
      share_description: 'Kids 8–11 Yrs Birthday — Cosmic Quest, DIY Neon Slime Lab, Gaming Stations & Galaxy Cake!',
    },
    hero: {
      blessing_line: 'MISSION: DOUBLE DIGITS • KIDS 8–11 YRS',
      intro_line: 'Report to Mission Control & Suit Up for',
      partner1_name: 'Aarush',
      partner2_name: 'Level 10',
      partner1_full_name: 'Captain Aarush Patel',
      partner2_full_name: 'Galactic Explorer • Ages 8–11',
      tagline: 'Slime lab experiments, multiplayer tournament & glow-in-the-dark galaxy cake!',
      invite_line: 'No toddlers, no grown-up speeches — just cool glow wristbands, co-op gaming stations, DIY comet slime & galactic pizza fuel.',
      wedding_date: '2027-07-17',
      wedding_city: 'Koramangala, Bengaluru',
      hero_photo: BIRTHDAY_AGE_HERO_IMAGES.age_8_11,
      hashtag: '#AarushCosmic10',
    },
    countdown: {
      countdown_target: '2027-07-17T16:30',
      countdown_label: 'Starship Ignition Countdown',
      after_event_message: 'Mission Accomplished! Thank you to every astronaut in Squad 10!',
    },
    welcome: {
      welcome_title: 'Calling All Young Explorers (Ages 8–11)',
      welcome_message: 'Reaching 8, 9, 10, or 11 is a huge deal — you officially graduate to real co-op tournaments, glow-in-the-dark science experiments, and zero-parent trivia quests!\n\nGrab your neon glow band at check-in and claim your squad team.',
      closing_note: 'Over & out — Captain Aarush & Parents',
    },
    story: {
      story_title: 'Flight Log to Year 10',
      story_text: 'From building LEGO Saturn V rockets to leading the school robotics relay — ten orbit cycles down and infinite galaxies to go!',
      milestones_heading: 'Astronaut Achievements',
      milestones: [
        { id: makeUuid('1001', '11'), label: 'First Robotics Trophy', date: 'Age 8', description: 'Built a mini lunar rover that crossed the finish line first.', photo: BIRTHDAY_AGE_HERO_IMAGES.age_8_11 },
        { id: makeUuid('1001', '12'), label: 'Midnight Meteor Watch', date: 'Age 9', description: 'Counted twelve shooting stars from our roof telescope.', photo: BIRTHDAY_AGE_HERO_IMAGES.age_13_17 },
        { id: makeUuid('1001', '13'), label: 'Mission Double Digits', date: 'July 2027', description: 'Celebrating 10 with slime labs, gaming & Saturn lanterns.', photo: BIRTHDAY_AGE_HERO_IMAGES.age_8_11 },
      ],
    },
    events_section: {
      events_title: 'Space Station Agenda',
      events_subtitle: 'Supervised kids gaming & activity zone with separate parent lounge nearby',
    },
    events: [
      { name: 'Glow Slime Lab & Co-Op Console Tournament', subtitle: 'DIY Galaxy Slime Jars & Mario Kart Heats', eventArtwork: 'party', dressCode: 'Space Tees, Hoodies & Glowing Sneakers', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.age_8_11 },
      { name: 'Cosmic Saturn Cake & Pinata Drop', subtitle: 'Glow-Stick Countdown Wish & Prizes', eventArtwork: 'cake', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.age_8_11 },
      { name: 'Astronaut Pizza Hangout & Loot Crates', subtitle: 'Sliders, Shakes & Space Goodie Boxes', eventArtwork: 'dinner', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.age_8_11 },
    ],
    footer: { footer_names: 'Aarush • Cosmic Quest (Ages 8–11)', footer_message: 'Next Stop: Orbit 11 • Kids 8–11 Yrs Edition' },
  },
  'vintage-distillery-milestone': {
    settings: {
      theme_color: 'oak-reserve',
      music_title: 'Barrel Reserve Blues & Jazz',
      share_image: BIRTHDAY_AGE_HERO_IMAGES.age_30_55,
      share_description: 'Adults 30–55 Yrs Milestone — Warm walnut dining lounge, vintage vinyl jazz, fine tastings & family toasts.',
    },
    hero: {
      blessing_line: 'OAK & AMBER LOUNGE • ADULTS 30–55',
      intro_line: 'Raise a cut-crystal glass beside warm candlelight with',
      partner1_name: 'Vikramaditya',
      partner2_name: '45th Chapter',
      partner1_full_name: 'Vikramaditya Mehta',
      partner2_full_name: 'Aged With Grace • Supper Club',
      tagline: 'Rich conversation, vinyl classics, dark ganache & unforgettable company',
      invite_line: 'Stepping away from frantic schedules for one unhurried evening around a candlelit walnut table of closest family and old friends.',
      wedding_date: '2027-07-10',
      wedding_city: 'Nariman Point, Mumbai',
      hero_photo: BIRTHDAY_AGE_HERO_IMAGES.age_30_55,
      hashtag: '#VikramOakAndAmber',
    },
    countdown: {
      countdown_target: '2027-07-10T19:30',
      countdown_label: 'Supper Lounge Opens In',
      after_event_message: 'Thank you for every story, laugh, and toast shared around our table.',
    },
    welcome: {
      welcome_title: 'Good Years Taste Even Richer Together',
      welcome_message: 'In your thirties, forties, and fifties, the greatest luxury isn’t noise — it’s three unhurried hours around one warm table with the people who know your whole journey.\n\nExpect aged single malts & zero-proof botanical infusions, live vinyl records, and heartfelt toasts.',
      closing_note: 'Warmly — Priya & Vikramaditya',
    },
    events: [
      { name: 'Aperitif Tasting & Vinyl Record Hour', subtitle: 'Walnut Library Bar & Acoustic Quartet', eventArtwork: 'toast', dressCode: 'Smart Evening Linen, Earth Tones & Loafers', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.age_30_55 },
      { name: 'Candlelit Supper & Artisanal Fig Cake', subtitle: 'Heartfelt Family & Friends Speeches', eventArtwork: 'dinner', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.age_30_55 },
      { name: 'Fireside Digestif & Espresso Tributes', subtitle: 'Late Evening Acoustic Classics', eventArtwork: 'cake', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.age_30_55 },
    ],
    footer: { footer_names: 'Vikramaditya • Chapter 45', footer_message: 'Crafted for 30th–55th Adult Milestones' },
  },
  'emerald-heirloom-jubilee': {
    settings: {
      theme_color: 'heritage-emerald',
      music_title: 'Classical Sitar & Morning Tea Strings',
      share_image: BIRTHDAY_AGE_HERO_IMAGES.age_60_plus,
      share_description: 'Elders 60+ Golden Years Celebration — Morning blessings, courtyard tea, family stories & cherished honor feast.',
      sound_effects: true,
      celebration_age: '70 Golden Years',
      candle_count: 7,
    },
    hero: {
      blessing_line: 'HONORING GOLDEN YEARS • SENIORS 60+ YRS',
      intro_line: 'With deepest love and gratitude, our three generations honor',
      partner1_name: 'Dada Ji Harihar',
      partner2_name: '70 Golden Years',
      partner1_full_name: 'Shri Harihar Prasad Sharma',
      partner2_full_name: 'Seventy Luminous Years of Wisdom',
      tagline: 'Jasmine garlands, multi-generational hugs & thanking the pillar of our home',
      invite_line: 'Join our children, grandchildren, lifelong colleagues, and neighbors for an accessible afternoon of prayers, vintage slideshows & heritage feast.',
      wedding_date: '2027-11-14',
      wedding_city: 'Civil Lines, Jaipur',
      hero_photo: BIRTHDAY_AGE_HERO_IMAGES.age_60_plus,
      hashtag: '#DadaJiTurns70',
    },
    countdown: {
      countdown_target: '2027-11-14T15:30',
      countdown_label: 'Courtyard Blessing Ceremony In',
      after_event_message: 'Your warmth and presence blessed our family milestone beyond words.',
    },
    welcome: {
      welcome_title: 'Celebrating Seventy Years of Grace & Strength',
      welcome_message: 'Seven decades of quiet integrity, Sunday morning wisdom, and carrying an entire family forward deserves our deepest gratitude.\n\nWe have thoughtfully chosen a ground-floor sunlit courtyard with comfortable cushioned seating, gentle acoustic melodies, and traditional warm hospitality.',
      closing_note: 'With reverence & joy — All Children & Grandchildren',
    },
    family: {
      family_section_title: 'Honored Lovingly By Three Generations',
      side1_heading: 'Children & Spouses',
      side2_heading: 'Grandchildren & Elders',
      compliments_heading: 'With Blessings & Warmest Regards',
      hosted_by: 'Hosted by Dr. Kavita, Rajesh & All Seven Grandchildren',
      partner1_family_name: 'Dr. Kavita & Rajesh Sharma',
      partner1_family_city: 'Civil Lines, Jaipur',
      partner2_family_name: 'Aarav, Diya, Kabir & Cousins',
      partner2_family_city: 'Grandchildren Tribute Committee',
    },
    story: {
      story_title: 'Seventy Chapters of Wisdom',
      story_text: 'From cycling five miles to university in the 1970s to teaching every grandchild their first chess opening, every decade glows with quiet kindness.',
      milestones_heading: 'Heirloom Memories',
      milestones: [
        { id: makeUuid('1001', '11'), label: 'Engineering & Early Career', date: '1978', description: 'Built bridges and lifelong friendships across northern India.', photo: BIRTHDAY_AGE_HERO_IMAGES.age_60_plus },
        { id: makeUuid('1001', '12'), label: 'Becoming Dada Ji', date: '2012', description: 'Nothing outshines the pride of holding his first grandchild.', photo: OCCASION_HERO_IMAGES.family_celebration },
        { id: makeUuid('1001', '13'), label: '70 Golden Years Gathering', date: 'November 2027', description: 'All three generations embracing under one marigold arch.', photo: BIRTHDAY_AGE_HERO_IMAGES.age_60_plus },
      ],
    },
    events_section: {
      events_title: 'Comfortable Afternoon Heritage Program',
      events_subtitle: 'Wheelchair-friendly courtyard, cushioned seating, light diet options & doorstep valet',
    },
    events: [
      { name: 'Morning Shanti Blessing & Diya Lighting', subtitle: 'Courtyard Prayer & Jasmine Welcome', eventArtwork: 'pooja', startTime: '15:30', endTime: '16:45', dressCode: 'Traditional Silk, Linen Kurta & Saree', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.age_60_plus },
      { name: 'Family Photo Reel & Grandchildren Tribute', subtitle: 'Porcelain Masala Chai & Almond Cake Cutting', eventArtwork: 'cake', startTime: '17:00', endTime: '18:15', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.age_60_plus },
      { name: 'Early Sit-Down Courtyard Heritage Dinner', subtitle: 'Traditional Satvik & Classic Courses', eventArtwork: 'dinner', startTime: '18:30', endTime: '20:30', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.age_60_plus },
    ],
    guest_info: {
      info_title: 'Accessibility & Comfort Guide',
      items: [
        { id: makeUuid('1001', '41'), title: 'Step-Free Courtyard Seating', category: 'general', body: 'All ceremonies & dining take place on the flat garden-level veranda with ergonomic chairs.' },
        { id: makeUuid('1001', '42'), title: 'Complimentary Doorstep Valet', category: 'travel', body: 'Drop off right at the marigold archway — complimentary attendant valet handles parking.' },
        { id: makeUuid('1001', '43'), title: 'Low-Sugar & Classic Menu', category: 'etiquette', body: 'Sugar-free mithai, warm herbal teas & gentle comfort courses prepared alongside traditional dishes.' },
        { id: makeUuid('1001', '44'), title: 'Blessings Over Gifts', category: 'gifts', body: 'Your presence and a handwritten blessing card are the only gifts our family treasures.' },
      ],
    },
    footer: { footer_names: 'Dada Ji Harihar • 70 Golden Years', footer_message: 'Honoring elders 60+ with warmth, gratitude & family love' },
  },
  'golden-milestone': {
    settings: {
      theme_color: 'champagne-noir',
      sound_effects: true,
      celebration_age: 'Turning 25',
      candle_count: 5,
    },
  },
  'little-astronaut-boy': {
    settings: {
      theme_color: 'midnight-lullaby',
      music_title: 'Moonlight Music Box & Star Chimes',
      share_image: BIRTHDAY_AGE_HERO_IMAGES.boy_astronaut,
      share_description: 'Baby Boy 1st Orbit Birthday — Teddy bears, glowing crescent moons & starlight nursery celebration!',
      sound_effects: true,
      celebration_age: '1st Orbit',
      candle_count: 1,
    },
    hero: {
      blessing_line: 'BABY BOY 1ST BIRTHDAY • ORBIT ONE',
      intro_line: 'Join Mom & Dad under warm starlight lanterns to celebrate',
      partner1_name: 'Baby Reyansh',
      partner2_name: 'First Orbit',
      partner1_full_name: 'Baby Reyansh Nair',
      partner2_full_name: 'One Year Around the Stars',
      tagline: 'Knitted teddy astronauts, glowing planet lanterns & sweetest first smash cake',
      invite_line: 'Twelve moonlit months of nursery lullabies, tiny yawns, and first steps bring us together for a cozy afternoon tea.',
      wedding_date: '2027-08-22',
      wedding_city: 'Koramangala, Bengaluru',
      hero_photo: BIRTHDAY_AGE_HERO_IMAGES.boy_astronaut,
      hashtag: '#ReyanshOrbitOne',
    },
    countdown: {
      countdown_target: '2027-08-22T16:30',
      countdown_label: 'Starship Nursery Doors Open In',
      after_event_message: 'Thank you for orbiting Baby Reyansh’s magical first birthday!',
    },
    welcome: {
      welcome_title: 'One Little Boy, One Big Universe',
      welcome_message: 'From midnight bottle feeds under glowing star projectors to waving at the evening moon, Reyansh has made our whole world brighter.\n\nWe planned a peaceful afternoon terrace gathering with soft cushions, baby music corner, and warm hospitality.',
      closing_note: 'To the moon & back — Tanya, Rohit & Baby Reyansh',
    },
    family: {
      family_section_title: 'Flight Crew & Family Blessings',
      side1_heading: 'Co-Pilots (Parents)',
      side2_heading: 'Grandparents & Cheer Squad',
      hosted_by: 'Hosted by Tanya & Rohit Nair',
      partner1_family_name: 'Tanya & Rohit Nair',
      partner1_family_city: 'Koramangala, Bengaluru',
      partner2_family_name: 'Dada, Dadi, Nana & Nani',
      partner2_family_city: 'Kochi & Bengaluru',
    },
    story: {
      story_title: 'Twelve Moonbeams of Firsts',
      story_text: 'Every month brought a tiny new superpower — rolling over on the space mat, laughing at shadow puppets, and waving bye-bye to the moon.',
      milestones_heading: 'Mission Logs (Months 1–12)',
      milestones: [
        { id: makeUuid('1009', '11'), label: 'First Starlight Smile', date: 'Month 2', description: 'Smiled back at the rotating planet mobile above his crib.', photo: BIRTHDAY_AGE_HERO_IMAGES.boy_astronaut },
        { id: makeUuid('1009', '12'), label: 'Lift-Off Crawl', date: 'Month 8', description: 'Chased his blue teddy bear clear across the nursery rug.', photo: BIRTHDAY_AGE_HERO_IMAGES.age_1 },
        { id: makeUuid('1009', '13'), label: 'Touchdown One!', date: 'August 2027', description: 'Diving hands-first into vanilla bean starlight cake.', photo: BIRTHDAY_AGE_HERO_IMAGES.boy_astronaut },
      ],
    },
    events: [
      { name: 'Starlight Nursery Meet & Teddy Corner', subtitle: 'Soft Play Moon Mat & Polaroid Keepsakes', eventArtwork: 'celebration', startTime: '16:30', endTime: '17:30', dressCode: 'Navy, Star Gold & Cozy Linen', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.boy_astronaut },
      { name: 'First Orbit Smash Cake & Candle Wish', subtitle: 'Single Candle Blessing Ceremony', eventArtwork: 'cake', startTime: '17:45', endTime: '18:30', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.boy_astronaut },
      { name: 'Moonbeam Family High Tea', subtitle: 'Artisan Sliders, Mocktails & Dessert Table', eventArtwork: 'dinner', startTime: '18:45', endTime: '20:15', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.boy_astronaut },
    ],
    footer: { footer_names: 'Baby Reyansh • 1st Orbit', footer_message: 'Loved to the moon & back • Baby Boy 0–2 Yrs' },
  },
  'fairy-petal-baby-girl': {
    settings: {
      theme_color: 'ivory-buttercream',
      music_title: 'Morning Garden Harp & Butterfly Chimes',
      share_image: BIRTHDAY_AGE_HERO_IMAGES.girl_fairy,
      share_description: 'Baby Girl 1st Birthday — Sunlit ivory conservatory, translucent butterflies & blush peony cake!',
      sound_effects: true,
      celebration_age: 'Turning ONE',
      candle_count: 1,
    },
    hero: {
      blessing_line: 'BABY GIRL 1ST BIRTHDAY • FAIRY GARDEN',
      intro_line: 'Follow delicate paper butterflies into a sunlit garden for',
      partner1_name: 'Baby Aria',
      partner2_name: 'Turning One',
      partner1_full_name: 'Little Princess Aria Verma',
      partner2_full_name: 'Blossom Chapter • First Birthday Tea',
      tagline: 'Blush peonies, fluttering silk butterflies & one rose-gold candle morning',
      invite_line: 'Our sweet garden rose is turning ONE! Join her proud parents and grandparents for morning espresso, floral pastries, and soft conservatory play.',
      wedding_date: '2027-09-12',
      wedding_city: 'Vasant Vihar, New Delhi',
      hero_photo: BIRTHDAY_AGE_HERO_IMAGES.girl_fairy,
      hashtag: '#AriaButterflyOne',
    },
    countdown: {
      countdown_target: '2027-09-12T10:30',
      countdown_label: 'Butterfly Conservatory Opens In',
      after_event_message: 'Thank you for showering Baby Aria’s first year with so much tenderness!',
    },
    welcome: {
      welcome_title: 'A Sunlit Morning for Our Little Flower',
      welcome_message: 'Aria spent her first year giggling at swaying garden leaves and reaching for butterfly mobiles above her crib.\n\nEverything is bathed in warm morning light with cushioned lawn picnic blankets, organic baby treats, and gentle harp strings.',
      closing_note: 'With overflowing love — Mira, Kunal & Baby Aria',
    },
    family: {
      family_section_title: 'Raised in a Circle of Tenderness',
      side1_heading: 'Mom & Dad',
      side2_heading: 'Grandparents & Fairy Godmothers',
      hosted_by: 'Hosted by Mira & Kunal Verma',
      partner1_family_name: 'Mira & Kunal Verma',
      partner1_family_city: 'Vasant Vihar, New Delhi',
      partner2_family_name: 'Grandparents & Sisters',
      partner2_family_city: 'New Delhi & Chandigarh',
    },
    story: {
      story_title: 'Blossoms of Year One',
      story_text: 'From her first sunlit stroll through the rose garden to saying "Ma-ma" during storytime, every petal of this year has been pure wonder.',
      milestones_heading: 'Garden Diary',
      milestones: [
        { id: makeUuid('100a', '11'), label: 'First Conservatory Picnic', date: 'Month 4', description: 'Watched sunbeams dance across linen cushions all morning.', photo: BIRTHDAY_AGE_HERO_IMAGES.girl_fairy },
        { id: makeUuid('100a', '12'), label: 'Fluttering Fairy Laugh', date: 'Month 9', description: 'Giggled endlessly whenever paper butterflies spun overhead.', photo: BIRTHDAY_AGE_HERO_IMAGES.age_2_3 },
        { id: makeUuid('100a', '13'), label: 'First Birthday Petal Tea', date: 'September 2027', description: 'Celebrating One under a conservatory roof filled with roses.', photo: BIRTHDAY_AGE_HERO_IMAGES.girl_fairy },
      ],
    },
    events: [
      { name: 'Orangerie Flower Crown Bar & Stroll', subtitle: 'Petite Floral Hoops & Stroller Lawn', eventArtwork: 'celebration', startTime: '10:30', endTime: '11:30', dressCode: 'Cream Linen, Ivory, Blush & Sage', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.girl_fairy },
      { name: 'Rose-Gold Candle Wish & Peony Cake', subtitle: 'Baby Aria’s First Cake Cutting', eventArtwork: 'cake', startTime: '11:45', endTime: '12:30', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.girl_fairy },
      { name: 'Sunlit Conservatory Patisserie Brunch', subtitle: 'Botanical Iced Teas & Family Pictures', eventArtwork: 'dinner', startTime: '12:30', endTime: '14:15', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.girl_fairy },
    ],
    footer: { footer_names: 'Baby Aria • 1st Birthday', footer_message: 'Sunlit petals & sweet beginnings • Baby Girl 0–2 Yrs' },
  },
  'comic-superhero-hq': {
    settings: {
      theme_color: 'comic-pop',
      music_title: 'Heroic Brass & Action Percussion',
      share_image: BIRTHDAY_AGE_HERO_IMAGES.boy_superhero,
      share_description: 'Issue #7 Special Edition — Assemble at Superhero HQ for caped training, obstacle course & action cake!',
      sound_effects: true,
      celebration_age: 'Turning 7',
      candle_count: 7,
      section_order: ['welcome', 'events', 'story', 'family', 'gallery', 'video', 'rsvp', 'guest_info', 'contact', 'guestbook'],
    },
    hero: {
      blessing_line: 'ISSUE #07 • BOYS COMIC HEROES (3–12 YRS)',
      intro_line: 'Signal in the skyline! Report to Secret HQ for',
      partner1_name: 'Captain Veer',
      partner2_name: 'Turning 7',
      partner1_full_name: 'Super Veer Deshmukh',
      partner2_full_name: 'Edition #7 • Rooftop Hero Academy',
      tagline: 'BAM! Seven sparks of bravery, cape missions & skyscraper birthday energy!',
      invite_line: 'Agents ages 3 to 12: suit up in your favorite jersey or hero cape for ninja obstacle courses, power-mask crafting & sparkler cake!',
      wedding_date: '2027-09-25',
      wedding_city: 'Bandra West, Mumbai',
      hero_photo: BIRTHDAY_AGE_HERO_IMAGES.boy_superhero,
      hashtag: '#VeerSquadIssue7',
    },
    countdown: {
      countdown_target: '2027-09-25T16:30',
      countdown_label: 'Mission Briefing Launches In',
      after_event_message: 'MISSION COMPLETE! Thanks to every Super-Agent who saved the cake!',
    },
    welcome: {
      welcome_title: 'Attention Junior Heroes: Report for Cake!',
      welcome_message: 'Commander Veer is turning SEVEN and HQ needs backup!\n\nExpect laser-maze agility runs, build-your-own lightning gauntlet station, pizza refueling pods, and a rooftop lightning-bolt cake Finale!',
      closing_note: 'Up, up & away — Commander Veer & Ground Control (Mom & Dad)',
    },
    story: {
      story_title: 'Origin Story Chronicles',
      story_text: 'Every superhero needs an origin tale. Here are Veer’s biggest hero feats from sandbox rescue missions to bike-without-training-wheels velocity.',
      milestones_heading: 'Comic Book Issues #1–#7',
      milestones: [
        { id: makeUuid('100b', '11'), label: 'Discovered Cape Velocity', date: 'Issue #3', description: 'Swore a red towel cape increased living-room running speed 200%.', photo: BIRTHDAY_AGE_HERO_IMAGES.age_3_6 },
        { id: makeUuid('100b', '12'), label: 'Two-Wheel Turbo Launch', date: 'Issue #5', description: 'No training wheels needed down the entire park trail.', photo: BIRTHDAY_AGE_HERO_IMAGES.age_8_11 },
        { id: makeUuid('100b', '13'), label: 'Hero HQ Birthday Assemble', date: 'Issue #7', description: 'Recruiting the whole school crew for the ultimate obstacle bash.', photo: BIRTHDAY_AGE_HERO_IMAGES.boy_superhero },
      ],
    },
    events: [
      { name: 'Agent Check-In & Cape Armory Station', subtitle: 'Custom Lightning Badges & Hero Mask Craft', eventArtwork: 'celebration', startTime: '16:30', endTime: '17:30', dressCode: 'Capes, Comic Tees & Fast Sneakers', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.boy_superhero },
      { name: 'Laser Agility Obstacle & Hero Challenge', subtitle: 'Team Coop Rescue Relay Games', eventArtwork: 'party', startTime: '17:30', endTime: '18:30', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.boy_superhero },
      { name: 'Skyline Sparkler Cake & Refuel Pizzeria', subtitle: 'Seven Candles & Hero Loot Packs', eventArtwork: 'cake', startTime: '18:45', endTime: '20:00', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.boy_superhero },
    ],
    footer: { footer_names: 'Captain Veer • Issue #7', footer_message: 'To Be Continued... Boys 3–12 Comic Action Edition' },
  },
  'mermaid-lagoon-girls': {
    settings: {
      theme_color: 'turquoise-pearl',
      music_title: 'Crystal Tide Harp & Sea Chimes',
      share_image: BIRTHDAY_AGE_HERO_IMAGES.girl_mermaid,
      share_description: 'Under the Shimmering Lagoon — Pearl treasure hunt, iridescent shell crafts & mermaid sparkle cake!',
      sound_effects: true,
      celebration_age: 'Turning 8',
      candle_count: 8,
    },
    hero: {
      blessing_line: 'MERMAID LAGOON • GIRLS 3–12 YRS',
      intro_line: 'Dive through sunlit turquoise waves to celebrate',
      partner1_name: 'Princess Tara',
      partner2_name: 'Turning 8',
      partner1_full_name: 'Mermaid Tara Malhotra',
      partner2_full_name: 'Pearl Kingdom • Splash & Sparkle Soirée',
      tagline: 'Sunlit sea-glass waves, glowing oyster pearls & iridescent ocean magic!',
      invite_line: 'Mermaids & ocean explorers: join us for pearl charm bracelet crafting, bubble dome magic, coral cupcakes & lagoon cake wishes.',
      wedding_date: '2027-10-03',
      wedding_city: 'Juhu Coast, Mumbai',
      hero_photo: BIRTHDAY_AGE_HERO_IMAGES.girl_mermaid,
      hashtag: '#TaraPearlLagoon',
    },
    countdown: {
      countdown_target: '2027-10-03T16:00',
      countdown_label: 'Lagoon Clamshell Opens In',
      after_event_message: 'Sending mermaid waves of thanks for celebrating with Tara!',
    },
    welcome: {
      welcome_title: 'Welcome to the Pearl Lagoon Kingdom',
      welcome_message: 'Whether she’s swimming laps like a dolphin or painting pastel seashells every Sunday afternoon, Tara’s eighth year sparkles under bright skies!\n\nBring your best ocean spirit for shimmer face art, pearl crafting, and underwater treasure hints.',
      closing_note: 'Sparkling waves — Tara, Nisha & Dev',
    },
    story: {
      story_title: 'Treasures Along the Shore',
      story_text: 'From her very first ocean wave jump in Goa to collecting dozens of pink scallop shells on beach walks, the sea always brings out Tara’s brightest smile.',
      milestones_heading: 'Mermaid Keepsakes',
      milestones: [
        { id: makeUuid('100c', '11'), label: 'First Splash Adventure', date: 'Age 3', description: 'Learned to float kicking pastel glitter floaties.', photo: BIRTHDAY_AGE_HERO_IMAGES.age_3_6 },
        { id: makeUuid('100c', '12'), label: 'The Pink Shell Box', date: 'Age 6', description: 'Curated thirty treasures from beaches across two coasts.', photo: BIRTHDAY_AGE_HERO_IMAGES.girl_mermaid },
        { id: makeUuid('100c', '13'), label: 'Queen of the 8th Tide', date: 'October 2027', description: 'Eight bright pearl candles with every friend at the lagoon.', photo: BIRTHDAY_AGE_HERO_IMAGES.girl_mermaid },
      ],
    },
    events: [
      { name: 'Iridescent Shell Jewelry & Glitter Bar', subtitle: 'Create Your Own Pearl Necklace', eventArtwork: 'celebration', startTime: '16:00', endTime: '17:15', dressCode: 'Aqua, Lavender, Coral & Shimmer Sequins', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.girl_mermaid },
      { name: 'Bubble Mermaid Magic & Pearl Hunt', subtitle: 'Garden Lawn Treasure Clamshells', eventArtwork: 'party', startTime: '17:15', endTime: '18:15', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.girl_mermaid },
      { name: 'Sea-Glass Cake Wish & Gelato Stand', subtitle: 'Eight Candles & Mermaid Swirl Cones', eventArtwork: 'cake', startTime: '18:30', endTime: '19:45', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.girl_mermaid },
    ],
    footer: { footer_names: 'Tara • Mermaid Lagoon (Age 8)', footer_message: 'Made of stardust & sea foam • Girls 3–12 Yrs' },
  },
  'velvet-festival-pass': {
    settings: {
      theme_color: 'holographic-pass',
      music_title: 'Backstage Vinyl & Loft Electronic Mix',
      share_image: BIRTHDAY_AGE_HERO_IMAGES.teen_festival,
      share_description: 'ALL-ACCESS VIP PASS — Live vinyl listening lounge, mocktail bar & midnight sparkler drop!',
      sound_effects: true,
      celebration_age: '18th Edition',
      candle_count: 8,
      section_order: ['events', 'welcome', 'story', 'family', 'gallery', 'video', 'rsvp', 'guest_info', 'contact', 'guestbook'],
    },
    hero: {
      blessing_line: 'VIP BACKSTAGE PASS • TEENS 13–19 YRS',
      intro_line: 'All-Access Wristband Authorized for',
      partner1_name: 'Zoya Sen',
      partner2_name: '18th Edition',
      partner1_full_name: 'Zoya Sen • Headliner',
      partner2_full_name: 'Velvet Vinyl Fest • Midnight Loft',
      tagline: 'No confetti clichés — just analog turntables, holographic passes & the squad’s top setlist',
      invite_line: 'Scan in at the terrace listening room for curated vinyl sets, cold-brew tonic bars, Polaroid strip booths, and sparkler countdown.',
      wedding_date: '2027-10-16',
      wedding_city: 'Hauz Khas, New Delhi',
      hero_photo: BIRTHDAY_AGE_HERO_IMAGES.teen_festival,
      hashtag: '#ZoyaVIP18',
    },
    countdown: {
      countdown_target: '2027-10-16T19:00',
      countdown_label: 'Doors & Soundcheck Begin In',
      after_event_message: 'Encore complete! Thanks for making 18 iconic from open to last track.',
    },
    welcome: {
      welcome_title: 'Waitlist Cleared: Welcome Backstage',
      welcome_message: 'Eighteen calls for something genuinely memorable — less banquet hall, more intimate late-evening vinyl studio.\n\nDrop your must-play song request when you RSVP, grab a custom laminated lanyard at the door, and let’s spin till midnight.',
      closing_note: 'See you front row — Zoya',
    },
    story: {
      story_title: 'B-Sides & Backstage Memories',
      story_text: 'From bedroom guitar covers at thirteen to hauling crates at indie gigs — these are the liner notes from turning eighteen.',
      milestones_heading: 'Tracklist Timeline',
      milestones: [
        { id: makeUuid('100d', '11'), label: 'First Cassette & Headphones', date: 'Track 01 • Age 13', description: 'Built the playlist everyone still borrows on road trips.', photo: BIRTHDAY_AGE_HERO_IMAGES.age_13_17 },
        { id: makeUuid('100d', '12'), label: 'School Amphitheatre Encore', date: 'Track 02 • Age 16', description: 'Closed the autumn fest with three encores under rainlights.', photo: BIRTHDAY_AGE_HERO_IMAGES.teen_festival },
        { id: makeUuid('100d', '13'), label: 'Headlining Chapter 18', date: 'Track 03 • May 2027', description: 'One penthouse deck, dual turntables & every favorite person.', photo: BIRTHDAY_AGE_HERO_IMAGES.teen_festival },
      ],
    },
    events: [
      { name: 'Check-In, Lanyards & Analog Listening Hour', subtitle: 'Loft Vinyl Bar & Yuzu Espresso Tonics', eventArtwork: 'toast', startTime: '19:00', endTime: '20:30', dressCode: 'Monochrome Streetwear, Leather Jackets & Silver', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.teen_festival },
      { name: 'Main Stage Live Set & Vinyl Drop', subtitle: 'Guest Requests & Crowd Choir Classics', eventArtwork: 'party', startTime: '20:30', endTime: '22:15', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.teen_festival },
      { name: 'Charcoal Sparkler Cake & Midnight Noodles', subtitle: 'Late-Night Comfort Cart on the Terrace', eventArtwork: 'cake', startTime: '22:15', endTime: '23:45', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.teen_festival },
    ],
    footer: { footer_names: 'Zoya • VIP Fest Pass 18', footer_message: 'All Access • Teens & Young Creators (13–19 Yrs)' },
  },
  'couture-botanical-women': {
    settings: {
      theme_color: 'alabaster-rose',
      music_title: 'Chamber Cello & Salon Strings',
      share_image: BIRTHDAY_AGE_HERO_IMAGES.women_couture,
      share_description: 'Sunlit Parisian Garden Soirée — Pressed floral patisserie cake, rose spritz & golden-hour portraits!',
      sound_effects: true,
      celebration_age: 'Chapter 30',
      candle_count: 6,
    },
    hero: {
      blessing_line: 'BOTANICAL ATELIER • WOMEN 20+ YRS',
      intro_line: 'With warm affection, you are invited into a golden-hour garden salon for',
      partner1_name: 'Nandini Singh',
      partner2_name: 'Chapter 30',
      partner1_full_name: 'Nandini Elizabeth Singh',
      partner2_full_name: 'Orangerie Soirée • Blooms & Toasts',
      tagline: 'Pressed wildflowers, deckle-edge poetry, rosé coupes & unhurried friendship',
      invite_line: 'Stepping into a sunlit thirty beneath ivy-draped limestone arches — join close friends and family for long-table grazing, string music, and pressed-flower cake.',
      wedding_date: '2027-11-06',
      wedding_city: 'Lutyens’ New Delhi',
      hero_photo: BIRTHDAY_AGE_HERO_IMAGES.women_couture,
      hashtag: '#NandiniInBloom',
    },
    countdown: {
      countdown_target: '2027-11-06T17:00',
      countdown_label: 'Orangerie Doors Open In',
      after_event_message: 'Thank you for bringing such warmth, beauty, and laughter to our garden table.',
    },
    welcome: {
      welcome_title: 'Golden Light, Old Friends & Fresh Peonies',
      welcome_message: 'Turning another luminous decade deserves slow sunlight, linen tablecloths, handmade place notes, and the women and family who have carried every season beside me.\n\nNo rushed schedule — linger over chilled white peach spritzes, bespoke bouquets to carry home, and heartfelt stories.',
      closing_note: 'With grace & gratitude — Nandini',
    },
    story: {
      story_title: 'Notes From A Radiant Decade',
      story_text: 'Ten years of architecture studio deadlines, solo journeys through Kyoto and Provence, rescued stray dogs, and Friday dinners that turned friends into sisters.',
      milestones_heading: 'Selected Letters',
      milestones: [
        { id: makeUuid('100e', '11'), label: 'First Studio Keys', date: 'Chapter 24', description: 'Celebrated our very first client commission on floor cushions.', photo: BIRTHDAY_AGE_HERO_IMAGES.age_30_55 },
        { id: makeUuid('100e', '12'), label: 'Spring in Kyoto', date: 'Chapter 27', description: 'Sketched cherry-blossom courtyards until notebooks overflowed.', photo: BIRTHDAY_AGE_HERO_IMAGES.women_couture },
        { id: makeUuid('100e', '13'), label: 'Thirty in Full Bloom', date: 'November 2027', description: 'One long candlelit limestone table surrounded by dearest hearts.', photo: BIRTHDAY_AGE_HERO_IMAGES.women_couture },
      ],
    },
    events: [
      { name: 'Orangerie Rosé Spritz & Bouquet Bar', subtitle: 'Craft Your Own Garden Posy Upon Arrival', eventArtwork: 'toast', startTime: '17:00', endTime: '18:30', dressCode: 'Silk Slip Dresses, Linen, Ecru, Sage & Dusty Rose', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.women_couture },
      { name: 'Long-Table Harvest Supper & Toasts', subtitle: 'Mediterranean Small Plates & Chamber Cello', eventArtwork: 'dinner', startTime: '18:45', endTime: '20:30', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.women_couture },
      { name: 'Pressed-Petal Cake & Keepsake Polaroids', subtitle: 'Golden-Hour Candlelight Finale', eventArtwork: 'cake', startTime: '20:30', endTime: '22:00', posterImageUrl: BIRTHDAY_AGE_HERO_IMAGES.women_couture },
    ],
    footer: { footer_names: 'Nandini • Botanical Couture', footer_message: 'An Editorial Garden Birthday • Women 20+ Collection' },
  },
  'velvet-ring-exchange': {
    settings: {
      theme_color: 'garnet-champagne',
      music_title: 'Candlelight Velvet Violin Sonata',
      share_image: ENGAGEMENT_HERO_IMAGES.velvet_ring,
      share_description: 'Velvet Ring Exchange & Champagne Sagai — Celebrating Aarav & Meera.',
    },
    hero: {
      blessing_line: 'RING EXCHANGE • VELVET EDITION',
      intro_line: 'With love and elders’ grace, join us for the ring exchange of',
      partner1_name: 'Aarav',
      partner2_name: 'Meera',
      tagline: 'Deep garnet velvet, diamond solitaire sparkle & candlelit rose petals',
      hero_photo: ENGAGEMENT_HERO_IMAGES.velvet_ring,
      hashtag: '#AaravMeeraEngaged',
    },
    events: [
      { name: 'Cocktail Welcome & Chunni Blessing', subtitle: 'Rose-Petal Spritz & Family Blessings', posterImageUrl: ENGAGEMENT_HERO_IMAGES.velvet_ring },
      { name: 'Velvet Ring Exchange & Candlelit Gala', subtitle: 'Ring Exchange Under Crystal Chandeliers', posterImageUrl: ENGAGEMENT_HERO_IMAGES.velvet_ring },
    ],
  },
  'roka-marigold-courtyard': {
    settings: {
      theme_color: 'saffron-sandstone',
      music_title: 'Sunlit Courtyard Shehnai & Dholki',
      share_image: ENGAGEMENT_HERO_IMAGES.roka_courtyard,
      share_description: 'Saffron Roka & Shagun Courtyard Celebration — Kabir & Ananya.',
    },
    hero: {
      blessing_line: 'शुभ रोका व शगुन • COURTYARD EDITION',
      intro_line: 'Beneath golden marigold garlands, join the auspicious Roka ceremony of',
      partner1_name: 'Kabir',
      partner2_name: 'Ananya',
      partner1_full_name: 'Kabir Rathore',
      partner2_full_name: 'Ananya Joshi',
      tagline: 'Sunlit sandstone arches, hammered brass shagun trays & joyous dholki beats',
      wedding_date: '2027-11-08',
      wedding_city: 'Udaipur, Rajasthan',
      hero_photo: ENGAGEMENT_HERO_IMAGES.roka_courtyard,
      hashtag: '#KabirAnanyaRoka',
    },
    events: [
      { name: 'Morning Ardas, Tilak & Roka Thali Ritual', subtitle: 'Sacred Shagun, Saffron Sweets & Garlands', dressCode: 'Marigold Yellow, Ivory & Festive Silks', posterImageUrl: ENGAGEMENT_HERO_IMAGES.roka_courtyard },
      { name: 'Courtyard Dholki & Mithai Luncheon', subtitle: 'Live Folk Singers, Mehendi Corners & Royal Thali', dressCode: 'Radiant Daytime Indian Festive', posterImageUrl: ENGAGEMENT_HERO_IMAGES.roka_courtyard },
    ],
    footer: { footer_names: 'Kabir & Ananya • Shubh Roka', footer_message: 'Sunlit Courtyard Roka & Shagun Celebration' },
  },
  'starlight-rooftop-soiree': {
    settings: {
      theme_color: 'midnight-platinum',
      music_title: 'Midnight Jazz & Rooftop Lounge',
      share_image: ENGAGEMENT_HERO_IMAGES.starlight_rooftop,
      share_description: 'She Said Yes! Rooftop Engagement Cocktail Soirée — Dev & Tara.',
    },
    hero: {
      blessing_line: 'SHE SAID YES • ROOFTOP COCKTAIL SOIREE',
      intro_line: 'Raise a chilled coupe under city stars to celebrate the engagement of',
      partner1_name: 'Dev',
      partner2_name: 'Tara',
      partner1_full_name: 'Dev Oberoi',
      partner2_full_name: 'Tara Nair',
      tagline: 'Midnight skyline lights, cascading champagne tower & acoustic cocktail beats',
      wedding_date: '2027-12-05',
      wedding_city: 'South Mumbai',
      hero_photo: ENGAGEMENT_HERO_IMAGES.starlight_rooftop,
      hashtag: '#DevTaraSaidYes',
    },
    events: [
      { name: 'Golden-Hour Skyline Aperitifs', subtitle: 'Craft Martinis, Polaroid Strip Booth & Saxophone', dressCode: 'Midnight Cocktail Chic / Platinum & Black', posterImageUrl: ENGAGEMENT_HERO_IMAGES.starlight_rooftop },
      { name: 'Champagne Tower Toast & Ring Showcase', subtitle: 'Sparkler Toast & Late-Night Vinyl DJ Set', dressCode: 'Black-Tie Cocktail Elegance', posterImageUrl: ENGAGEMENT_HERO_IMAGES.starlight_rooftop },
    ],
    footer: { footer_names: 'Dev & Tara • She Said Yes!', footer_message: 'Midnight Skyline Engagement Soirée' },
  },
  'botanical-promise-garden': {
    settings: {
      theme_color: 'sage-alabaster',
      music_title: 'Conservatory Acoustic Cello & Harp',
      share_image: ENGAGEMENT_HERO_IMAGES.botanical_garden,
      share_description: 'Conservatory Promise Brunch & Garden Ring Ceremony — Rhea & Vikram.',
    },
    hero: {
      blessing_line: 'CONSERVATORY PROMISE BRUNCH',
      intro_line: 'Amidst blooming roses and sunlit glasshouse arches, celebrate',
      partner1_name: 'Rhea',
      partner2_name: 'Vikram',
      partner1_full_name: 'Rhea Deshmukh',
      partner2_full_name: 'Vikram Menon',
      tagline: 'Soft sage eucalyptus, peony garden blooms & bubbly afternoon toasts',
      wedding_date: '2027-09-26',
      wedding_city: 'Sadashivanagar, Bengaluru',
      hero_photo: ENGAGEMENT_HERO_IMAGES.botanical_garden,
      hashtag: '#RheaVikramBloom',
    },
    events: [
      { name: 'Glasshouse Mimosa & Botanical Posy Bar', subtitle: 'Wildflower Table Styling & Live String Trio', dressCode: 'Soft Sage, Blush Linen & Pastels', posterImageUrl: ENGAGEMENT_HERO_IMAGES.botanical_garden },
      { name: 'Garden Arch Ring Exchange & Patisserie Tea', subtitle: 'Intimate Vows & Artisanal High-Tea Service', dressCode: 'Garden Brunch Chic', posterImageUrl: ENGAGEMENT_HERO_IMAGES.botanical_garden },
    ],
    footer: { footer_names: 'Rhea & Vikram • Garden Promise', footer_message: 'Botanical Glasshouse Engagement Brunch' },
  },
  'emerald-pearl-sagai': {
    settings: {
      theme_color: 'emerald-pearl',
      music_title: 'Royal Durbar Santoor & Strings',
      share_image: ENGAGEMENT_HERO_IMAGES.emerald_pearl,
      share_description: 'Emerald & Pearl Royal Heritage Sagai — Arjun & Diya.',
    },
    hero: {
      blessing_line: 'ROYAL HERITAGE SAGAI • PEARL EDITION',
      intro_line: 'By the candlelight of scalloped arches, our families invite you to the Sagai of',
      partner1_name: 'Arjun',
      partner2_name: 'Diya',
      partner1_full_name: 'Arjun Singhania',
      partner2_full_name: 'Diya Qureshi',
      tagline: 'Deep emerald satin, luminous pearls & scalloped palace archways',
      wedding_date: '2027-11-21',
      wedding_city: 'Hyderabad',
      hero_photo: ENGAGEMENT_HERO_IMAGES.emerald_pearl,
      hashtag: '#ArjunDiyaSagai',
    },
    events: [
      { name: 'Gilded Durbar Reception & Pearl Welcome', subtitle: 'Itr Fragrance Bar, Chandbali Showcase & Sufi Ghazals', dressCode: 'Royal Emerald, Ivory Pearl & Zari', posterImageUrl: ENGAGEMENT_HERO_IMAGES.emerald_pearl },
      { name: 'Heirloom Ring Exchange & Palace Banquet', subtitle: 'Ceremonial Ring Exchange Beneath Chandeliers', dressCode: 'Heritage Couture / Emerald & Gold', posterImageUrl: ENGAGEMENT_HERO_IMAGES.emerald_pearl },
    ],
    footer: { footer_names: 'Arjun & Diya • Royal Sagai', footer_message: 'Emerald & Pearl Heritage Engagement Atelier' },
  },
  'golden-jubilee-50th': {
    settings: { theme_color: 'jubilee-emerald', music_title: '24K Golden Waltz Suite' },
    hero: {
      blessing_line: 'GOLDEN JUBILEE • 50 YEARS OF GRACE',
      intro_line: 'Honoring fifty luminous years of love between',
      partner1_name: 'Mahendra',
      partner2_name: 'Gayatri',
      tagline: 'Half a century of laughter, resilience & unwavering devotion',
      hashtag: '#GoldenJubilee50',
    },
  },
  'ruby-romance-40th': {
    settings: { theme_color: 'ruby-velvet', music_title: 'Ruby Romance Strings' },
    hero: {
      blessing_line: 'RUBY JUBILEE • 40 RADIANT YEARS',
      intro_line: 'Four decades glowing bright for',
      partner1_name: 'Arvind',
      partner2_name: 'Meenakshi',
      tagline: 'Forty years deeper in love — toasted with ruby velvet and candlelight',
      hashtag: '#RubyRomance40',
    },
  },
  'boho-sunset-vows': {
    settings: { theme_color: 'boho-terracotta', music_title: 'Acoustic Sunset Guitar' },
    hero: {
      blessing_line: 'SOLSTICE VOW RENEWAL',
      intro_line: 'Ten golden years of adventure celebrated by',
      partner1_name: 'Kabir',
      partner2_name: 'Meera',
      tagline: 'Warm terracotta light, pampas plumes & barefoot desert vows',
      hashtag: '#TenYearsUnderTheSun',
    },
  },
  'monochrome-film-noir-anniversary': {
    settings: { theme_color: 'sterling-navy', music_title: 'Silver Screen Piano' },
    hero: {
      blessing_line: 'CINEMA NOIR EDITION • REEL XV',
      intro_line: 'A timeless love story starring',
      partner1_name: 'Alistair',
      partner2_name: 'Genevieve',
      tagline: 'Fifteen years framed in classic cinema glamour and midnight champagne',
      hashtag: '#NoirRomanceXV',
    },
  },
  'woodland-fable-shower': {
    settings: { theme_color: 'woodland-sage', music_title: 'Forest Chimes & Whispering Breeze' },
    hero: {
      blessing_line: 'A NEW CUB JOINS THE WOODLAND',
      intro_line: 'Gathering beneath forest canopies to celebrate',
      partner1_name: 'Naina',
      partner2_name: 'Rohan',
      tagline: 'Acorn wishes, mossy mosslight & storybook tales for Baby on the way',
      hashtag: '#WoodlandMiracle',
    },
  },
  'royal-little-prince-princess': {
    settings: { theme_color: 'starlight-mist', music_title: 'Royal Nursery Harp' },
    hero: {
      blessing_line: 'A ROYAL HEIR IS ON THE WAY',
      intro_line: 'Join the nursery tea court welcoming the baby of',
      partner1_name: 'Simran',
      partner2_name: 'Harpreet',
      tagline: 'Gilded cradles, satin ribbons & royal blessings before the tiny crown arrives',
      hashtag: '#RoyalNursery2027',
    },
  },
  'sunshine-meadow-shower': {
    settings: { theme_color: 'honey-meadow', music_title: 'Morning Sunshine Acoustic' },
    hero: {
      blessing_line: 'HERE COMES OUR LITTLE SUNSHINE',
      intro_line: 'Basking in daisy warmth and joy with',
      partner1_name: 'Ananya',
      partner2_name: 'Karan',
      tagline: 'Our little ray of sunshine is almost here — let’s bloom together!',
      hashtag: '#HereComesTheSunBaby',
    },
  },
  'boho-rainbow-miracle': {
    settings: { theme_color: 'blush-nursery', music_title: 'Soft Lullaby Kalimba' },
    hero: {
      blessing_line: 'RAINBOW AFTER EVERY STORM',
      intro_line: 'A tender circle celebrating a miracle with',
      partner1_name: 'Tara',
      partner2_name: 'Dev',
      tagline: 'Earth-toned warmth, pastel rainbows & overwhelming gratitude',
      hashtag: '#RainbowMiracle',
    },
  },
  'scandi-minimal-haven': {
    settings: { theme_color: 'nordic-olive', music_title: 'Warm Acoustic Hearth' },
    hero: {
      blessing_line: 'SANCTUARY OF CALM & LIGHT',
      intro_line: 'Welcome inside our new minimalist haven hosted by',
      partner1_name: 'Aarav & Maya',
      partner2_name: 'Olive Grove Loft',
      tagline: 'Warm linen, hand-thrown ceramics & sunlit mornings together',
      hashtag: '#ScandiSanctuary',
    },
  },
  'rajasthani-jharokha-griha': {
    settings: { theme_color: 'haveli-saffron', music_title: 'Morning Shehnai & Manganiyar' },
    hero: {
      blessing_line: 'शुभ गृह प्रवेश • HAVELI BLESSINGS',
      intro_line: 'With elders’ blessings, step beneath our carved sandstone arch with',
      partner1_name: 'The Rathore Family',
      partner2_name: 'Surya Niwas Haveli',
      tagline: 'Brass kalash, fragrant marigolds & timeless Rajasthani hospitality',
      hashtag: '#SuryaNiwasGriha',
    },
  },
  'urban-terrace-soiree': {
    settings: { theme_color: 'terracotta-brass', music_title: 'City Dusk Chillhop' },
    hero: {
      blessing_line: 'SKYLINE LOFT • OPEN HOUSE',
      intro_line: 'Raise a housewarming spritz on the terrace with',
      partner1_name: 'Nikhil & Rhea',
      partner2_name: 'Penthouse 9B',
      tagline: 'Barefoot sunsets, string lights & vinyl records spinning in our new loft',
      hashtag: '#LoftHousewarming',
    },
  },
  'coastal-breeze-home': {
    settings: { theme_color: 'coastal-seaglass', music_title: 'Ocean Breeze Bossa Nova' },
    hero: {
      blessing_line: 'SALT AIR & SUNLIT DECKS',
      intro_line: 'Drop anchor with us at our new coastal home hosted by',
      partner1_name: 'The D’Souza Family',
      partner2_name: 'Villa Azure, Goa',
      tagline: 'Sea glass mornings, coconut breeze & open veranda hospitality',
      hashtag: '#CoastalVillaBlessings',
    },
  },
  'tropical-sunset-luau': {
    settings: { theme_color: 'poolside-aqua', music_title: 'Island Sunset House' },
    hero: {
      blessing_line: 'ALOHA SUNSET • TIKI LUAU',
      intro_line: 'Kick off your sandals and dance beneath torches with',
      partner1_name: 'Vikram & Friends',
      partner2_name: 'Tiki Lagoon Night',
      tagline: 'Pineapples, neon flamingos, fire-dancers & ocean horizon grooves',
      hashtag: '#TropicalSunsetLuau',
    },
  },
  'studio54-disco-glam': {
    settings: { theme_color: 'disco-chrome', music_title: 'Disco Funk Mirrorball Suite' },
    hero: {
      blessing_line: 'DISCO FEVER • VELVET EDITION',
      intro_line: 'Step onto the illuminated dancefloor hosted by',
      partner1_name: 'Natasha & Crew',
      partner2_name: 'Studio 54 Glam',
      tagline: 'Sequins catching prism light, funk basslines & unapologetic joy',
      hashtag: '#Studio54Glam',
    },
  },
  'speakeasy-roaring-twenties': {
    settings: { theme_color: 'speakeasy-amber', music_title: '1920s Speakeasy Swing' },
    hero: {
      blessing_line: 'PASSWORD REQUIRED • GATSBY ROOM',
      intro_line: 'Knock softly twice to enter the Prohibition parlor of',
      partner1_name: 'Arthur & Clara',
      partner2_name: 'Roaring 20s Club',
      tagline: 'Art-deco brass, smoked coupes & Charleston rhythms until two AM',
      hashtag: '#RoaringTwentiesSoiree',
    },
  },
  'poolside-sun-drenched-bash': {
    settings: { theme_color: 'poolside-aqua', music_title: 'Balearic Poolside Beats' },
    hero: {
      blessing_line: 'CABANA CLUB • GOLDEN SPLASH',
      intro_line: 'Dive into summer cocktails and poolside vibes with',
      partner1_name: 'Kabir & Tara',
      partner2_name: 'Palm Springs Splash',
      tagline: 'Turquoise water, frozen citrus sorbets & golden-hour lounge sets',
      hashtag: '#PalmSpringsSplash',
    },
  },
  'shree-ganesh-vandana': {
    settings: { theme_color: 'saffron-kumkum', music_title: 'Shree Ganesh Aarti & Shankh' },
    hero: {
      blessing_line: '॥ वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ ॥',
      intro_line: 'With auspicious devotion, join us to welcome Bappa home with',
      partner1_name: 'The Deshmukh Family',
      partner2_name: 'Ganesh Sthapana',
      tagline: 'Sacred modak offerings, dhol-tasha welcome & blissful evening Aarti',
      hashtag: '#GanpatiBappaMorya',
    },
  },
  'waheguru-anand-blessings': {
    settings: { theme_color: 'darbar-kesari', music_title: 'Gurbani Kirtan & Rabab' },
    hero: {
      blessing_line: 'ੴ ਸਤਿ ਨਾਮੁ ਕਰਤਾ ਪੁਰਖੁ ॥',
      intro_line: 'With folded hands, join our family for Akhand Path & Guru Ka Langar',
      partner1_name: 'S. Harjit Singh & Family',
      partner2_name: 'Kirtan Darbar',
      tagline: 'Bhog Sri Akhand Path Sahib, soulful Raag Kirtan & blessed community Langar',
      hashtag: '#WaheguruBlessings',
    },
  },
  'cathedral-grace-communion': {
    settings: { theme_color: 'cathedral-sapphire', music_title: 'Cathedral Choir & Harp' },
    hero: {
      blessing_line: 'IN GRACE & SACRED FELLOWSHIP',
      intro_line: 'Share in this blessed milestone of faith for',
      partner1_name: 'Ethan Fernandes',
      partner2_name: 'First Holy Communion',
      tagline: 'Beneath stained glass radiance, hymns of gratitude & family fellowship brunch',
      hashtag: '#BlessedCommunion',
    },
  },
  'noor-e-mehfil-nikah-eid': {
    settings: { theme_color: 'noor-emerald', music_title: 'Sufi Rubab & Crescent Mehfil' },
    hero: {
      blessing_line: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ • NOOR-E-MEHFIL',
      intro_line: 'With warmth and Salaams, join the blessed Dastarkhwan of',
      partner1_name: 'The Qureshi Family',
      partner2_name: 'Eid & Naat Mehfil',
      tagline: 'Crescent lantern glow, soulful Qawwali & regal Mughlai feast',
      hashtag: '#NoorEMehfil2027',
    },
  },
  'vintage-roots-family-archive': {
    settings: { theme_color: 'sepia-archive', music_title: 'Heritage Acoustic & Waltz' },
    hero: {
      blessing_line: 'ARCHIVES OF LOVE • EST. 1947',
      intro_line: 'Turning the pages of an eighty-year family chronicle with',
      partner1_name: 'The Malhotra Lineage',
      partner2_name: 'Centennial Archive',
      tagline: 'Sepia photographs come alive over shared recipes and multi-generational laughter',
      hashtag: '#HeritageArchive',
    },
  },
  'sunlit-picnic-carnival': {
    settings: { theme_color: 'carnival-meadow', music_title: 'Cheerful Folk Ukulele' },
    hero: {
      blessing_line: 'SUNLIT MEADOW • FAMILY CARNIVAL',
      intro_line: 'Grab a picnic blanket for lawn games and barbecue with',
      partner1_name: 'The Patel & Desai Clan',
      partner2_name: 'Carnival Picnic',
      tagline: 'Tug-of-war champions, homemade mango ice cream & backyard joy',
      hashtag: '#SunlitFamilyCarnival',
    },
  },
  'festive-diwali-family-milan': {
    settings: { theme_color: 'diwali-amber', music_title: 'Festive Sitar & Diya Glow' },
    hero: {
      blessing_line: 'शुभ दीपावली • SNEH MILAN',
      intro_line: 'Lighting a thousand clay diyas together with',
      partner1_name: 'The Agarwal Family',
      partner2_name: 'Diwali Milan',
      tagline: 'Sparklers, card games, dry-fruit mithai platters & luminous family bonds',
      hashtag: '#DiwaliSnehMilan',
    },
  },
  'generations-anchored-reunion': {
    settings: { theme_color: 'banyan-emerald', music_title: 'Lakeside Acoustic Guitar' },
    hero: {
      blessing_line: 'ANCHORED IN ONE LOVE',
      intro_line: 'Drop anchor at the lakeside cottages with',
      partner1_name: 'The Nair Clan',
      partner2_name: 'Backwater Reunion',
      tagline: 'Wooden canoes, sunset bonfires & cherished stories by the water',
      hashtag: '#AnchoredGenerations',
    },
  },
  'commencement-excellence': {
    settings: { theme_color: 'sapphire-aura', music_title: 'Ceremonial Brass & Strings' },
    hero: {
      blessing_line: 'COMMENCEMENT HONORS • CLASS OF 2027',
      intro_line: 'Celebrate years of dedication and scholarly triumph with',
      partner1_name: 'Riya Deshpande',
      partner2_name: 'Master of Design Honors',
      tagline: 'Turning tassels, honoring mentors & toasting bright new horizons',
      hashtag: '#ClassOf2027Honors',
    },
  },
  'philanthropy-crystal-ball': {
    settings: { theme_color: 'crystal-emerald', music_title: 'Grand Crystal Chamber Strings' },
    hero: {
      blessing_line: 'ANNUAL BENEFIT • CRYSTAL BALL',
      intro_line: 'Kindness illuminates the skyline at the charity gala of',
      partner1_name: 'Lumina Foundation',
      partner2_name: 'Crystal Ball 2027',
      tagline: 'Crystal chandeliers, benefactor auction & transforming futures together',
      hashtag: '#LuminaCrystalBall',
    },
  },
  'tech-summit-future-vision': {
    settings: { theme_color: 'vision-indigo', music_title: 'Horizon Ambient Synth' },
    hero: {
      blessing_line: 'EXECUTIVE SUMMIT • HORIZON 2030',
      intro_line: 'Convene with builders and founders at',
      partner1_name: 'Nexus AI Summit',
      partner2_name: '2030 Edition',
      tagline: 'Closed-door keynotes, frontier product showcases & founder dinner',
      hashtag: '#NexusVision2030',
    },
  },
  'bon-voyage-wanderlust': {
    settings: { theme_color: 'atlas-cognac', music_title: 'Wanderlust Acoustic Café' },
    hero: {
      blessing_line: 'BON VOYAGE • NEW PASSPORT CHAPTER',
      intro_line: 'One big farewell hug & toast before takeoff for',
      partner1_name: 'Meera Kapoor',
      partner2_name: 'London Bound',
      tagline: 'Until our paths cross again across oceans — come share a farewell drink!',
      hashtag: '#BonVoyageMeera',
    },
  },
};

/**
 * Returns complete, schema-valid sample dataset (`customFields`, `events`, `wishes`)
 * tailored to BOTH `occasionType` and optional `themeSlug`.
 */
export function getOccasionSampleData(
  occasionType?: string | null,
  themeSlug?: string | null
): OccasionSampleDataset {
  const key = normalizeOccasionKey(occasionType);
  const cleanSlug = (themeSlug || '').toLowerCase().trim();
  const assignedTrack = pickDefaultBackgroundMusic(cleanSlug || key);

  if (key === 'wedding') {
    const customFields = JSON.parse(JSON.stringify(MASTER_WEDDING_CUSTOM_FIELDS));
    if (!customFields.settings) customFields.settings = {};
    customFields.settings.music_url = assignedTrack.url;
    if (!customFields.settings.music_title) {
      customFields.settings.music_title = assignedTrack.title;
    }
    return {
      customFields,
      events: JSON.parse(JSON.stringify(MASTER_WEDDING_EVENTS)),
      wishes: JSON.parse(JSON.stringify(MASTER_WEDDING_WISHES)),
    };
  }

  const base = OCCASION_BASE_SAMPLES[key];
  const cloned: OccasionSampleDataset = JSON.parse(JSON.stringify(base));
  const patch = cleanSlug ? THEME_SAMPLE_PATCHES[cleanSlug] : undefined;

  if (patch) {
    if (patch.settings) cloned.customFields.settings = { ...cloned.customFields.settings, ...patch.settings };
    if (patch.hero) cloned.customFields.hero = { ...cloned.customFields.hero, ...patch.hero };
    if (patch.countdown) cloned.customFields.countdown = { ...cloned.customFields.countdown, ...patch.countdown };
    if (patch.welcome) cloned.customFields.welcome = { ...cloned.customFields.welcome, ...patch.welcome };
    if (patch.family) cloned.customFields.family = { ...cloned.customFields.family, ...patch.family };
    if (patch.story) cloned.customFields.story = { ...cloned.customFields.story, ...patch.story };
    if (patch.events_section) cloned.customFields.events_section = { ...cloned.customFields.events_section, ...patch.events_section };
    if (patch.gallery) cloned.customFields.gallery = { ...cloned.customFields.gallery, ...patch.gallery };
    if (patch.guest_info) cloned.customFields.guest_info = { ...cloned.customFields.guest_info, ...patch.guest_info };
    if (patch.guestbook) cloned.customFields.guestbook = { ...cloned.customFields.guestbook, ...patch.guestbook };
    if (patch.footer) cloned.customFields.footer = { ...cloned.customFields.footer, ...patch.footer };
    if (patch.wishes) cloned.wishes = patch.wishes;
    if (patch.events) {
      patch.events.forEach((evPatch, idx) => {
        if (cloned.events[idx]) {
          cloned.events[idx] = { ...cloned.events[idx], ...evPatch };
        }
      });
    }
    const patchedHero = patch.hero?.hero_photo;
    if (patchedHero) {
      if (!patch.events) {
        cloned.events.forEach((ev) => {
          ev.posterImageUrl = patchedHero;
        });
      }
      if (cloned.customFields.gallery?.albums?.[0]) {
        cloned.customFields.gallery.albums[0].cover_photo = patchedHero;
        if (cloned.customFields.gallery.albums[0].photos?.[0]) {
          cloned.customFields.gallery.albums[0].photos[0].image = patchedHero;
        }
      }
    }
  }

  if (!cloned.customFields.settings) cloned.customFields.settings = {};
  if (
    !cloned.customFields.settings.music_url ||
    isLegacyDefaultAudioUrl(cloned.customFields.settings.music_url)
  ) {
    cloned.customFields.settings.music_url = assignedTrack.url;
  }
  if (!cloned.customFields.settings.music_title) {
    cloned.customFields.settings.music_title = assignedTrack.title;
  }

  return cloned;
}

const SECTION_LABEL_OVERRIDES: Partial<
  Record<OccasionCategoryKey, Partial<Record<InvitationSectionKey, { label: string; navLabel?: string }>>>
> = {
  engagement: {
    family: { label: 'Two Families Uniting', navLabel: 'Families' },
    story: { label: 'How We Met & Proposal', navLabel: 'Our Story' },
    events: { label: 'Roka & Ring Ceremony', navLabel: 'Events' },
    video: { label: 'Proposal Story Film', navLabel: 'Film' },
    guestbook: { label: 'Engagement Blessings', navLabel: 'Wishes' },
  },
  birthday: {
    family: { label: 'Hosts & Party Crew', navLabel: 'Hosts' },
    story: { label: 'Highlights & Chapters', navLabel: 'Highlights' },
    events: { label: 'Party Program', navLabel: 'Program' },
    video: { label: 'Highlight Reels', navLabel: 'Reels' },
    guestbook: { label: 'Birthday Wishes', navLabel: 'Wishes' },
  },
  anniversary: {
    family: { label: 'Hosts & Children', navLabel: 'Family' },
    story: { label: 'Years Together', navLabel: 'Journey' },
    events: { label: 'Jubilee Schedule', navLabel: 'Schedule' },
    video: { label: 'Tribute Films', navLabel: 'Films' },
    guestbook: { label: 'Anniversary Wishes', navLabel: 'Wishes' },
  },
  baby_shower: {
    family: { label: 'Parents & Grandparents', navLabel: 'Village' },
    story: { label: 'Bump to Cradle', navLabel: 'Journey' },
    events: { label: 'Shower & Games', navLabel: 'Program' },
    video: { label: 'Nursery Films', navLabel: 'Films' },
    guestbook: { label: 'Blessings for Baby', navLabel: 'Blessings' },
  },
  housewarming: {
    family: { label: 'Homeowners & Elders', navLabel: 'Hosts' },
    story: { label: 'Home Journey', navLabel: 'Home Story' },
    events: { label: 'Puja & Open House', navLabel: 'Schedule' },
    guestbook: { label: 'Home Blessings', navLabel: 'Blessings' },
  },
  party: {
    family: { label: 'Producers & DJ Lineup', navLabel: 'Lineup' },
    story: { label: 'Nightlife Zones', navLabel: 'The Vibe' },
    events: { label: 'Setlist Schedule', navLabel: 'Schedule' },
    video: { label: 'Teaser Reels', navLabel: 'Teasers' },
    guestbook: { label: 'Shoutouts & Tracks', navLabel: 'Shoutouts' },
  },
  religious: {
    family: { label: 'Host Family & Elders', navLabel: 'Hosts' },
    story: { label: 'Tradition & Seva', navLabel: 'Tradition' },
    events: { label: 'Darbar & Prasad', navLabel: 'Program' },
    guestbook: { label: 'Pranam & Prayers', navLabel: 'Prayers' },
  },
  family_celebration: {
    family: { label: 'Branches & Elders', navLabel: 'Branches' },
    story: { label: 'Generational Roots', navLabel: 'Heritage' },
    events: { label: 'Reunion Schedule', navLabel: 'Program' },
    guestbook: { label: 'Family Memories', navLabel: 'Memories' },
  },
  other: {
    family: { label: 'Committee & Honorees', navLabel: 'Honorees' },
    story: { label: 'Mission & Pillars', navLabel: 'Overview' },
    events: { label: 'Program Agenda', navLabel: 'Agenda' },
    guestbook: { label: 'Patron Reflections', navLabel: 'Notes' },
  },
};

export function getOccasionSectionConfig(occasionType?: string | null): SectionRegistryConfig[] {
  const key = normalizeOccasionKey(occasionType);
  const overrides = SECTION_LABEL_OVERRIDES[key];
  if (!overrides) return [...INVITATION_SECTION_CONFIG];
  return INVITATION_SECTION_CONFIG.map((sec) => {
    const patch = overrides[sec.key];
    return patch
      ? {
          ...sec,
          label: patch.label,
          navLabelKey: patch.navLabel ?? sec.navLabelKey,
        }
      : sec;
  });
}

const FIELD_LABEL_OVERRIDES: Partial<
  Record<OccasionCategoryKey, Record<string, { label?: string; helpText?: string; required?: boolean }>>
> = {
  engagement: {
    'hero.wedding_date': { label: 'Engagement / Ring Ceremony Date' },
    'hero.hashtag': { label: 'Engagement Hashtag' },
    'countdown.after_event_message': { label: 'Post-Engagement Thank You Note' },
    'family.side1_heading': { label: 'Groom’s Family Heading' },
    'family.side2_heading': { label: 'Bride’s Family Heading' },
  },
  birthday: {
    'hero.blessing_line': { label: 'Celebration Crest / Eyebrow' },
    'hero.partner1_name': { label: 'Celebrant / Honoree Name' },
    'hero.partner2_name': { label: 'Milestone / Age Badge (Optional)', required: false },
    'hero.partner1_full_name': { label: 'Celebrant Subtitle / Full Name' },
    'hero.partner2_full_name': { label: 'Party Edition / Chapter Line' },
    'hero.wedding_date': { label: 'Birthday Party Date' },
    'hero.hashtag': { label: 'Party Hashtag' },
    'countdown.after_event_message': { label: 'Post-Party Thank You Note' },
    'family.family_section_title': { label: 'Hosts & Party Crew Heading' },
    'family.side1_heading': { label: 'Host Circle Heading' },
    'family.side2_heading': { label: 'Squad / Co-Host Heading' },
    'family.partner1_mother_name': { label: 'Co-Host 1 / Mother Name' },
    'family.partner1_father_name': { label: 'Co-Host 2 / Father Name' },
    'family.family_members': { label: 'Party Crew & Special Guests' },
    'story.story_title': { label: 'Highlights Section Title' },
    'story.story_text': { label: 'Milestone Reflections / Bio' },
    'rsvp.ask_message_to_couple': { label: 'Ask Birthday Wish in RSVP' },
    'settings.celebration_age': { label: 'Milestone / Turning Age Badge' },
    'settings.sound_effects': { label: 'Interactive Celebration Sound Effects' },
  },
  anniversary: {
    'hero.wedding_date': { label: 'Anniversary Celebration Date' },
    'hero.hashtag': { label: 'Anniversary Hashtag' },
    'countdown.after_event_message': { label: 'Post-Celebration Thank You' },
    'family.side1_heading': { label: 'Children / Hosts Heading' },
    'family.side2_heading': { label: 'Extended Family Heading' },
  },
  baby_shower: {
    'hero.partner1_name': { label: 'Expecting Parent 1 / Mother' },
    'hero.partner2_name': { label: 'Co-Parent / Baby Title (Optional)', required: false },
    'hero.wedding_date': { label: 'Baby Shower Date' },
    'hero.hashtag': { label: 'Baby Shower Hashtag' },
    'countdown.after_event_message': { label: 'Post-Shower Gratitude Note' },
    'family.side1_heading': { label: 'Host Circle Heading' },
    'family.side2_heading': { label: 'Grandparents Heading' },
    'rsvp.ask_message_to_couple': { label: 'Ask Note / Advice for Parents' },
  },
  housewarming: {
    'hero.partner1_name': { label: 'Host / Family Name' },
    'hero.partner2_name': { label: 'New Home Name (Optional)', required: false },
    'hero.wedding_date': { label: 'Housewarming / Griha Pravesh Date' },
    'hero.hashtag': { label: 'Housewarming Hashtag' },
    'rsvp.ask_message_to_couple': { label: 'Ask Blessing Note for Home' },
  },
  party: {
    'hero.partner1_name': { label: 'Host / Collective Name' },
    'hero.partner2_name': { label: 'Edition / Party Line (Optional)', required: false },
    'hero.wedding_date': { label: 'Party Date' },
    'hero.hashtag': { label: 'Party Hashtag' },
    'rsvp.ask_message_to_couple': { label: 'Ask Track Request / Note' },
  },
  religious: {
    'hero.partner1_name': { label: 'Host Family / Devotee' },
    'hero.partner2_name': { label: 'Sacred Ceremony Title (Optional)', required: false },
    'hero.wedding_date': { label: 'Auspicious Ceremony Date' },
    'hero.hashtag': { label: 'Ceremony Hashtag' },
    'rsvp.ask_message_to_couple': { label: 'Ask Prayer / Seating Note' },
  },
  family_celebration: {
    'hero.partner1_name': { label: 'Family / Clan Name' },
    'hero.partner2_name': { label: 'Reunion Edition / Year (Optional)', required: false },
    'hero.wedding_date': { label: 'Reunion Gathering Date' },
    'hero.hashtag': { label: 'Reunion Hashtag' },
    'rsvp.ask_message_to_couple': { label: 'Ask Family Note / Dish' },
  },
  other: {
    'hero.partner1_name': { label: 'Host / Organization Name' },
    'hero.partner2_name': { label: 'Edition / Honoree Title (Optional)', required: false },
    'hero.wedding_date': { label: 'Event Date' },
    'hero.hashtag': { label: 'Event Hashtag' },
    'rsvp.ask_message_to_couple': { label: 'Ask Message to Organizers' },
  },
};

export function applyOccasionFieldOverrides(
  fields: readonly RegistryFieldSpec[],
  occasionType?: string | null
): RegistryFieldSpec[] {
  const key = normalizeOccasionKey(occasionType);
  const overrides = FIELD_LABEL_OVERRIDES[key];
  if (!overrides) return [...fields];
  return fields.map((f) => {
    const patch = overrides[f.key];
    return patch ? { ...f, ...patch } : f;
  });
}
