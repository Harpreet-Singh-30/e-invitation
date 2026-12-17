import { useState, useEffect } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import {
  buildWhatsAppChatUrl,
  DEFAULT_SUPPORT_WHATSAPP_NUMBER,
  isPartnerRole,
} from '@invitehub/shared';
import TemplateThumbnail from '../components/TemplateThumbnail';
import FloatingWhatsAppButton, { WhatsAppIcon } from '../components/FloatingWhatsAppButton';
import SiteHeader from '../components/SiteHeader';
import SiteFooter from '../components/SiteFooter';
import CategoryLineIcon from '../components/CategoryLineIcon';
import { useAuth } from '../contexts/AuthContext';
import { captureReferralPromoFromSearch, getSavedReferralPromo } from '../utils/referralPromo';
import { getCachedPublicThemesSnapshot, loadPublicThemes } from '../lib/publicThemesCache';
import api from '../lib/api';

interface Template {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  previewImageUrl: string;
  priceTier: string;
  priceAmount: number;
  isFeatured: boolean;
  templateComponent: string;
  themeId?: string; // Database Theme ID
  defaultColors?: any;
  defaultFonts?: any;
  sampleData?: any;
}

const CARD_STAGE_BACKDROPS = ['#F7F4ED', '#F3F0FA', '#FCF0F2', '#EEF3F9'] as const;

const OCCASION_FILTERS = [
  { id: 'all', name: 'All', icon: '✨' },
  { id: 'wedding', name: 'Wedding', icon: '💒' },
  { id: 'engagement', name: 'Engagement', icon: '💍' },
  { id: 'birthday', name: 'Birthday', icon: '🎂' },
  { id: 'anniversary', name: 'Anniversary', icon: '💝' },
  { id: 'baby_shower', name: 'Baby Shower', icon: '👶' },
  { id: 'housewarming', name: 'Housewarming', icon: '🏠' },
  { id: 'party', name: 'Party', icon: '🎉' },
  { id: 'religious', name: 'Religious', icon: '🙏' },
  { id: 'family_celebration', name: 'Family Celebration', icon: '👨‍👩‍👧‍👦' },
  { id: 'other', name: 'Other', icon: '🎊' },
];

// Hardcoded templates matching our 3 existing frontend components
// NOTE: Theme IDs are from actual database records (see seed.ts)
const AVAILABLE_TEMPLATES: Template[] = [
  {
    id: 'royal-jaipur',
    name: 'Royal Jaipur (Master Wedding)',
    slug: 'royal-jaipur',
    description: 'Master full-featured royal wedding suite reflecting every The Invite Studio field: curtain intro, countdown, families, story milestones, multi-event posters, albums, films, RSVP, guest info, contacts, guestbook & 4 preset themes',
    category: 'wedding',
    previewImageUrl: '/templates/royal-jaipur-preview.jpg',
    priceTier: 'premium',
    priceAmount: 99900,
    isFeatured: true,
    templateComponent: 'RoyalJaipurTemplate',
    themeId: '9a4f3b20-1c8d-4e7a-9b52-8c6d1e0f4a10',
  },
  {
    id: 'udaipur-editorial',
    name: 'Udaipur Editorial (Luxury Couture)',
    slug: 'udaipur-editorial',
    description: 'Modern Vogue-inspired collector magazine wedding issue with split diptych cover, drop-cap prose, and Lake Pichola lookbook plates',
    category: 'wedding',
    previewImageUrl: '/images/royal-jaipur/amber-fort-portrait.jpg',
    priceTier: 'premium',
    priceAmount: 99900,
    isFeatured: true,
    templateComponent: 'UdaipurEditorialTemplate',
    themeId: '9a4f3b21-1c8d-4e7a-9b52-8c6d1e0f4a11',
  },
  {
    id: 'bhangra-mela',
    name: 'Patiala Di Baraat (Punjabi Mela)',
    slug: 'bhangra-mela',
    description: 'Vibrant Punjabi wedding celebration with Phulkari geometric embroidery, golden kaleere, and festive ceremony pass stubs',
    category: 'wedding',
    previewImageUrl: '/images/royal-jaipur/sangeet-palace.jpg',
    priceTier: 'premium',
    priceAmount: 99900,
    isFeatured: true,
    templateComponent: 'BhangraMelaTemplate',
    themeId: '9a4f3b22-1c8d-4e7a-9b52-8c6d1e0f4a12',
  },
  {
    id: 'temple-kanjeevaram',
    name: 'Kanchipuram Sanctuary (Temple Silk)',
    slug: 'temple-kanjeevaram',
    description: 'South Indian Chettinad courtyard heritage with carved rosewood doors, brass kuthuvilakku lamps, and Kanjeevaram zari silk',
    category: 'wedding',
    previewImageUrl: '/images/royal-jaipur/family-blessings.jpg',
    priceTier: 'premium',
    priceAmount: 99900,
    isFeatured: true,
    templateComponent: 'TempleKanjeevaramTemplate',
    themeId: '9a4f3b23-1c8d-4e7a-9b52-8c6d1e0f4a13',
  },
  {
    id: 'mughal-charbagh',
    name: 'Noor-e-Charbagh (Moonlit Courtyard)',
    slug: 'mughal-charbagh',
    description: 'Midnight starlight reflecting-pool luxury with pierced jaali filigree gate, glowing fanoos lanterns, and Meenakari gold',
    category: 'wedding',
    previewImageUrl: '/images/royal-jaipur/reception-ballroom.jpg',
    priceTier: 'premium',
    priceAmount: 99900,
    isFeatured: true,
    templateComponent: 'MughalCharbaghTemplate',
    themeId: '9a4f3b24-1c8d-4e7a-9b52-8c6d1e0f4a14',
  },
  {
    id: 'kalamkari-atelier',
    name: 'Pichwai & Kalamkari Atelier',
    slug: 'kalamkari-atelier',
    description: 'Artisanal Indian miniature & Pichwai painting keepsake on handmade cotton parchment with lotus crests and block-print seals',
    category: 'wedding',
    previewImageUrl: '/images/royal-jaipur/udaipur-proposal.jpg',
    priceTier: 'premium',
    priceAmount: 99900,
    isFeatured: true,
    templateComponent: 'KalamkariAtelierTemplate',
    themeId: '9a4f3b25-1c8d-4e7a-9b52-8c6d1e0f4a15',
  },
  {
    id: 'gulab-mahal',
    name: 'Gulab Mahal (Ivory Floral Romance)',
    slug: 'gulab-mahal',
    description: 'Watercolor garden rose & blush parchment wedding suite with illuminated mandap cover gate, scalloped countdown tiles, stacked welcome deck, sunset milestones, and velvet crimson footer',
    category: 'wedding',
    previewImageUrl: '/images/gulab-mahal/hero-couple.png',
    priceTier: 'premium',
    priceAmount: 99900,
    isFeatured: true,
    templateComponent: 'GulabMahalTemplate',
    themeId: '9a4f3b26-1c8d-4e7a-9b52-8c6d1e0f4a16',
  },
  {
    id: 'art-deco-noir',
    name: 'Art Deco Noir',
    slug: 'art-deco-noir',
    description: '1920s Great Gatsby luxury with obsidian black, warm champagne gold, geometric ziggurats, and entrance gate',
    category: 'wedding',
    previewImageUrl: '/templates/art-deco-noir-preview.jpg',
    priceTier: 'premium',
    priceAmount: 69900,
    isFeatured: true,
    templateComponent: 'ArtDecoNoirTemplate',
    themeId: 'd52c90fe-2f7a-4de7-adc7-149f6c24a93e',
  },
  {
    id: 'imperial-burgundy',
    name: 'Imperial Burgundy',
    slug: 'imperial-burgundy',
    description: 'Grand royal Indian palace celebration with velvet burgundy, antique gold filigree, and double palace doors',
    category: 'wedding',
    previewImageUrl: '/templates/imperial-burgundy-preview.jpg',
    priceTier: 'premium',
    priceAmount: 59900,
    isFeatured: true,
    templateComponent: 'ImperialBurgundyTemplate',
    themeId: '5128f3b2-868d-41f4-b7e5-bd3893c33313',
  },
  {
    id: 'botanical-romance',
    name: 'Botanical Romance',
    slug: 'botanical-romance',
    description: 'Contemporary romantic garden theme with soft sage green, blush rose, delicate botanicals, and ambient sound',
    category: 'wedding',
    previewImageUrl: '/templates/botanical-romance-preview.jpg',
    priceTier: 'free',
    priceAmount: 0,
    isFeatured: false,
    templateComponent: 'BotanicalRomanceTemplate',
    themeId: 'e5a3820b-ab0c-4c13-9626-0c796d269ff9',
  },
  {
    id: 'phulkari-celebration',
    name: 'Phulkari Celebration',
    slug: 'phulkari-celebration',
    description: 'Vibrant Punjabi wedding theme with authentic Phulkari cross-stitch embroidery and festive itinerary',
    category: 'wedding',
    previewImageUrl: '/templates/phulkari-celebration-preview.jpg',
    priceTier: 'premium',
    priceAmount: 59900,
    isFeatured: true,
    templateComponent: 'PhulkariCelebrationTemplate',
    themeId: 'c9643353-1765-440f-b1ac-0477df0f2525',
  },
  {
    id: 'coastal-pearl',
    name: 'Coastal Pearl',
    slug: 'coastal-pearl',
    description: 'Serene coastal destination theme with oceanic wave reveal, delicate shell fans, and pearl strands',
    category: 'wedding',
    previewImageUrl: '/templates/coastal-pearl-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: false,
    templateComponent: 'CoastalPearlTemplate',
    themeId: '91049c3e-54cd-4a29-add1-972d4fce0a22',
  },
  {
    id: 'ivory-kayal',
    name: 'Ivory Kayal',
    slug: 'ivory-kayal',
    description: 'South Indian heritage theme with warm ivory tones, muted sage green, and antique gold accents',
    category: 'wedding',
    previewImageUrl: '/templates/ivory-kayal-preview.jpg',
    priceTier: 'premium',
    priceAmount: 59900,
    isFeatured: false,
    templateComponent: 'ivory-kayal-01',
    themeId: '093b32a3-1925-4b85-9f6a-d729db2be9be',
  },
  {
    id: 'marigold-courtyard',
    name: 'Marigold Courtyard',
    slug: 'marigold-courtyard',
    description: 'Festive Indian wedding theme with vibrant marigold orange, terracotta, and multi-event celebrations',
    category: 'wedding',
    previewImageUrl: '/templates/marigold-courtyard-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: false,
    templateComponent: 'marigold-courtyard-01',
    themeId: '58b36b41-1ea3-4279-862e-5674a63a9d6a',
  },
  {
    id: 'midnight-vows',
    name: 'Midnight Vows',
    slug: 'midnight-vows',
    description: 'Cinematic luxury theme with deep midnight navy, dark plum undertones, and starlight champagne gold',
    category: 'wedding',
    previewImageUrl: '/templates/midnight-vows-preview.jpg',
    priceTier: 'premium',
    priceAmount: 69900,
    isFeatured: false,
    templateComponent: 'midnight-vows-01',
    themeId: '1056bc70-959d-42e4-9a2f-058418ceba6e',
  },
  {
    id: 'golden-milestone',
    name: 'Golden Rooftop Soirée (Youngster 18–29 Yrs)',
    slug: 'golden-milestone',
    description: 'Glamorous velvet-and-gold cocktail rooftop birthday suite for ages 18–29 with champagne sparklers, vinyl after-party & wish candles',
    category: 'birthday',
    previewImageUrl: '/images/occasions/birthday-hero.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'GoldenMilestoneTemplate',
    themeId: 'ba5fb147-fc1d-401d-a6a4-6728d0891651',
  },
  {
    id: 'silver-jubilee',
    name: 'Silver Jubilee Elegance',
    slug: 'silver-jubilee',
    description: 'Timeless milestone anniversary theme with polished sterling silver, love journey timeline, and vow renewal banquet',
    category: 'anniversary',
    previewImageUrl: '/templates/silver-jubilee-preview.jpg',
    priceTier: 'premium',
    priceAmount: 59900,
    isFeatured: true,
    templateComponent: 'SilverJubileeTemplate',
    themeId: 'a1140001-2525-4444-9999-511verjub101',
  },
  {
    id: 'celestial-lullaby',
    name: 'Celestial Lullaby',
    slug: 'celestial-lullaby',
    description: 'Whimsical baby shower theme with pastel cloud mist, crescent moon starlight, storybook envelope, and high tea program',
    category: 'baby_shower',
    previewImageUrl: '/templates/celestial-lullaby-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'CelestialLullabyTemplate',
    themeId: 'baba0001-3333-4444-9999-ce1e5t1a1001',
  },
  {
    id: 'hearth-heritage',
    name: 'Hearth & Heritage',
    slug: 'hearth-heritage',
    description: 'Warm Griha Pravesh theme with terracotta warmth, glowing brass diya, auspicious mango leaf toran, and house tour feast',
    category: 'housewarming',
    previewImageUrl: '/templates/hearth-heritage-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'HearthHeritageTemplate',
    themeId: 'h005e001-4444-5555-9999-hearthher101',
  },
  {
    id: 'midnight-soiree',
    name: 'Velvet Midnight Soirée',
    slug: 'midnight-soiree',
    description: 'Ultra-modern rooftop cocktail soirée with ultraviolet neon glow, holographic VIP pass ticket reveal, and DJ line-up',
    category: 'party',
    previewImageUrl: '/templates/midnight-soiree-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'MidnightSoireeTemplate',
    themeId: 'part0001-5555-6666-9999-m1dn1ghts001',
  },
  {
    id: 'divya-mandap',
    name: 'Divya Mandap',
    slug: 'divya-mandap',
    description: 'Auspicious Vedic puja and satsang theme with sacred saffron vermillion, glowing ghee diyas, and Mahaprasad details',
    category: 'religious',
    previewImageUrl: '/templates/divya-mandap-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'DivyaMandapTemplate',
    themeId: 're110001-6666-7777-9999-d1vyamand101',
  },
  {
    id: 'heritage-reunion',
    name: 'Heritage Family Reunion',
    slug: 'heritage-reunion',
    description: 'Timeless ancestral celebration with royal emerald velvet, warm antique brass banyan crest, generational family tree, and banquet feast',
    category: 'family_celebration',
    previewImageUrl: '/templates/heritage-reunion-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'HeritageReunionTemplate',
    themeId: 'f4m10001-7777-8888-9999-fam1lyreun01',
  },
  {
    id: 'retro-synth-arcade',
    name: 'Neon Synthwave Arcade (Teens 13–17 Yrs)',
    slug: 'retro-synth-arcade',
    description: 'Electric Y2K cyber-neon teen birthday invite for ages 13–17 with pixel typography, arcade co-op, pizza lounge & glow DJ',
    category: 'birthday',
    previewImageUrl: '/images/occasions/birthday/age-13-17-teen.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'RetroSynthArcadeTemplate',
    themeId: 'b1700002-1111-2222-3333-retrosynth01',
  },
  {
    id: 'enchanted-storybook-birthday',
    name: 'Storybook Fairy & Wonder (Kids 3–6 Yrs)',
    slug: 'enchanted-storybook-birthday',
    description: 'Whimsical backyard garden birthday for ages 3–6 featuring magic puppet theatre, treasure hunt, fairy butterflies & sprinkle cake',
    category: 'birthday',
    previewImageUrl: '/images/occasions/birthday/age-3-6-kids.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'EnchantedStorybookBirthdayTemplate',
    themeId: 'b1700003-1111-2222-3333-enchantbook1',
  },
  {
    id: 'safari-wild-one',
    name: 'Wild One Safari (1st Birthday)',
    slug: 'safari-wild-one',
    description: 'Sunlit 1st birthday keepsake for your little explorer’s smash cake, jungle games, plush lion cub & family celebration',
    category: 'birthday',
    previewImageUrl: '/images/occasions/birthday/age-1-safari.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'SafariWildOneTemplate',
    themeId: 'b1700004-1111-2222-3333-safariwild01',
  },
  {
    id: 'vintage-distillery-milestone',
    name: 'Oak & Amber Supper Club (Adults 30–55 Yrs)',
    slug: 'vintage-distillery-milestone',
    description: 'Warm walnut supper club & tasting lounge birthday suite crafted for 30th, 40th & 50th adult milestones with vinyl jazz & dinner',
    category: 'birthday',
    previewImageUrl: '/images/occasions/birthday/age-30-55-adult.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'VintageDistilleryMilestoneTemplate',
    themeId: 'b1700005-1111-2222-3333-distillery001',
  },
  {
    id: 'toddler-cloud-bounce',
    name: 'Cloud Carousel & Balloons (Toddler 2–3 Yrs)',
    slug: 'toddler-cloud-bounce',
    description: 'Joyful 2nd & 3rd toddler birthday suite with pastel balloons, carousel bounce castle, bubble show & morning nap-friendly schedule',
    category: 'birthday',
    previewImageUrl: '/images/occasions/birthday/age-2-3-toddler.jpg',
    priceTier: 'premium',
    priceAmount: 39900,
    isFeatured: false,
    templateComponent: 'ToddlerCloudBounceTemplate',
    themeId: 'b1700006-1111-4222-8333-000000000006',
  },
  {
    id: 'cosmic-quest-kids',
    name: 'Cosmic Quest & Gaming Lab (Kids 8–11 Yrs)',
    slug: 'cosmic-quest-kids',
    description: 'Action-packed galactic & gaming birthday suite for ages 8–11 with neon planet lanterns, slime lab, laser tag & cosmic cake',
    category: 'birthday',
    previewImageUrl: '/images/occasions/birthday/age-8-11-preteen.jpg',
    priceTier: 'premium',
    priceAmount: 39900,
    isFeatured: false,
    templateComponent: 'CosmicQuestKidsTemplate',
    themeId: 'b1700007-1111-4222-8333-000000000007',
  },
  {
    id: 'emerald-heirloom-jubilee',
    name: 'Warm Heritage Golden Years (Seniors 60+ Yrs)',
    slug: 'emerald-heirloom-jubilee',
    description: 'Respectful multi-generational family blessing & golden years tea celebration for elders 60+ with marigold courtyard decor, prayer tribute & feast',
    category: 'birthday',
    previewImageUrl: '/images/occasions/birthday/age-60-plus-elder.jpg',
    priceTier: 'premium',
    priceAmount: 59900,
    isFeatured: true,
    templateComponent: 'EmeraldHeirloomJubileeTemplate',
    themeId: 'b1700008-1111-4222-8333-000000000008',
  },
  {
    id: 'little-astronaut-boy',
    name: 'Starbound Astronaut Teddy (Baby Boy 0–2 Yrs)',
    slug: 'little-astronaut-boy',
    description: 'Midnight moon & glowing planetarium 1st birthday suite for baby boys (0–2 yrs) with knitted teddy copilots, space hatch reveal & interactive cake',
    category: 'birthday',
    previewImageUrl: '/images/occasions/birthday/little-astronaut-boy.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'LittleAstronautBoyTemplate',
    themeId: 'b1700009-1111-4222-8333-000000000009',
  },
  {
    id: 'fairy-petal-baby-girl',
    name: 'Ivory Butterfly Conservatory (Baby Girl 0–2 Yrs)',
    slug: 'fairy-petal-baby-girl',
    description: 'Sunlit ivory glasshouse & floating silk butterflies 1st birthday tea for baby girls (0–2 yrs) with wax-seal gate, blush peonies & interactive cake',
    category: 'birthday',
    previewImageUrl: '/images/occasions/birthday/fairy-petal-baby-girl.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'FairyPetalBabyGirlTemplate',
    themeId: 'b170000a-1111-4222-8333-00000000000a',
  },
  {
    id: 'comic-superhero-hq',
    name: 'Superhero Comic Issue #7 (Boys 3–12 Yrs)',
    slug: 'comic-superhero-hq',
    description: 'Bold pop-art comic panel birthday suite for boys (3–12 yrs) with halftone action frames, cape armory, laser obstacles & 7-candle lightning cake',
    category: 'birthday',
    previewImageUrl: '/images/occasions/birthday/comic-superhero-hq.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'ComicSuperheroHqTemplate',
    themeId: 'b170000b-1111-4222-8333-00000000000b',
  },
  {
    id: 'mermaid-lagoon-girls',
    name: 'Iridescent Mermaid Lagoon (Girls 3–12 Yrs)',
    slug: 'mermaid-lagoon-girls',
    description: 'Sunlit crystal turquoise coral kingdom birthday invite for girls (3–12 yrs) with pearl clamshell gate, ocean bubbles & interactive sea-glass cake',
    category: 'birthday',
    previewImageUrl: '/images/occasions/birthday/mermaid-lagoon-girls.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'MermaidLagoonGirlsTemplate',
    themeId: 'b170000c-1111-4222-8333-00000000000c',
  },
  {
    id: 'velvet-festival-pass',
    name: 'VIP Backstage Festival Pass (Teens 13–19 Yrs)',
    slug: 'velvet-festival-pass',
    description: 'Holographic all-access backstage lanyard & vinyl listening loft pass for teens (13–19 yrs) with live playable beat-pad sampler & spinning vinyl deck',
    category: 'birthday',
    previewImageUrl: '/images/occasions/birthday/velvet-festival-pass.jpg',
    priceTier: 'premium',
    priceAmount: 59900,
    isFeatured: true,
    templateComponent: 'VelvetFestivalPassTemplate',
    themeId: 'b170000d-1111-4222-8333-00000000000d',
  },
  {
    id: 'couture-botanical-women',
    name: 'Parisian Botanical Couture (Women 20+ Yrs)',
    slug: 'couture-botanical-women',
    description: 'Sunlit alabaster garden orangerie birthday salon for women (20+ yrs) with wax-seal envelope opening, editorial magazine layout & pressed-flower cake',
    category: 'birthday',
    previewImageUrl: '/images/occasions/birthday/couture-botanical-women.jpg',
    priceTier: 'premium',
    priceAmount: 59900,
    isFeatured: true,
    templateComponent: 'CoutureBotanicalWomenTemplate',
    themeId: 'b170000e-1111-4222-8333-00000000000e',
  },
  {
    id: 'velvet-ring-exchange',
    name: 'Velvet Ring Exchange',
    slug: 'velvet-ring-exchange',
    description: 'Romantic garnet velvet, platinum solitaire rings, rose petals & candlelit champagne ceremony suite',
    category: 'engagement',
    previewImageUrl: '/images/occasions/engagement/velvet-ring-exchange.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'VelvetRingExchangeTemplate',
    themeId: 'e9a40001-1111-4444-8888-000000000001',
  },
  {
    id: 'roka-marigold-courtyard',
    name: 'Saffron Roka Courtyard',
    slug: 'roka-marigold-courtyard',
    description: 'Warm sandstone courtyard, marigold garlands, brass shagun thalis & sunlit daytime Roka ritual',
    category: 'engagement',
    previewImageUrl: '/images/occasions/engagement/roka-marigold-courtyard.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'RokaMarigoldCourtyardTemplate',
    themeId: 'e9a40002-1111-4444-8888-000000000002',
  },
  {
    id: 'starlight-rooftop-soiree',
    name: 'Starlight Rooftop Proposal',
    slug: 'starlight-rooftop-soiree',
    description: 'Midnight indigo skyline terrace, champagne coupe tower & sparkling cocktail engagement soirée',
    category: 'engagement',
    previewImageUrl: '/images/occasions/engagement/starlight-rooftop-soiree.jpg',
    priceTier: 'premium',
    priceAmount: 59900,
    isFeatured: true,
    templateComponent: 'StarlightRooftopSoireeTemplate',
    themeId: 'e9a40003-1111-4444-8888-000000000003',
  },
  {
    id: 'botanical-promise-garden',
    name: 'Conservatory Promise Brunch',
    slug: 'botanical-promise-garden',
    description: 'Sunlit glass conservatory, sage eucalyptus, blush peonies & deckle-edge daytime engagement brunch',
    category: 'engagement',
    previewImageUrl: '/images/occasions/engagement/botanical-promise-garden.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'BotanicalPromiseGardenTemplate',
    themeId: 'e9a40004-1111-4444-8888-000000000004',
  },
  {
    id: 'emerald-pearl-sagai',
    name: 'Emerald & Pearl Sagai',
    slug: 'emerald-pearl-sagai',
    description: 'Scalloped royal emerald pavilion, lustrous pearl cream & antique zari ring ceremony heritage atelier',
    category: 'engagement',
    previewImageUrl: '/images/occasions/engagement/emerald-pearl-sagai.jpg',
    priceTier: 'premium',
    priceAmount: 59900,
    isFeatured: true,
    templateComponent: 'EmeraldPearlSagaiTemplate',
    themeId: 'e9a40005-1111-4444-8888-000000000005',
  },
  {
    id: 'golden-jubilee-50th',
    name: '50th Golden Jubilee',
    slug: 'golden-jubilee-50th',
    description: 'Half a century of devotion with 24K polished gold, royal emerald, and grand gala banquet',
    category: 'anniversary',
    previewImageUrl: '/templates/golden-jubilee-50th-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'GoldenJubilee50thTemplate',
    themeId: 'a1140002-2525-4444-9999-goldenjub501',
  },
  {
    id: 'ruby-romance-40th',
    name: 'Ruby Romance 40th',
    slug: 'ruby-romance-40th',
    description: '40 years of passion and devotion with deep crimson velvet, faceted ruby seal, and romance strings',
    category: 'anniversary',
    previewImageUrl: '/templates/ruby-romance-40th-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'RubyRomance40thTemplate',
    themeId: 'a1140003-2525-4444-9999-rubyromanc40',
  },
  {
    id: 'boho-sunset-vows',
    name: 'Bohemian Sunset Vows',
    slug: 'boho-sunset-vows',
    description: 'Pampas grass, warm desert terracotta, and acoustic twilight sunset vow renewal',
    category: 'anniversary',
    previewImageUrl: '/templates/boho-sunset-vows-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'BohoSunsetVowsTemplate',
    themeId: 'a1140004-2525-4444-9999-bohosunset01',
  },
  {
    id: 'monochrome-film-noir-anniversary',
    name: 'Cinematic Noir Anniversary',
    slug: 'monochrome-film-noir-anniversary',
    description: 'Vintage Hollywood romance and classic black & white cinema anniversary celebration',
    category: 'anniversary',
    previewImageUrl: '/templates/monochrome-film-noir-anniversary-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'MonochromeFilmNoirAnniversaryTemplate',
    themeId: 'a1140005-2525-4444-9999-cinenoir0001',
  },
  {
    id: 'woodland-fable-shower',
    name: 'Woodland Fable Shower',
    slug: 'woodland-fable-shower',
    description: 'Whimsical forest baby shower with moss green, baby deer wax seal, and woodland chimes',
    category: 'baby_shower',
    previewImageUrl: '/templates/woodland-fable-shower-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'WoodlandFableShowerTemplate',
    themeId: 'baba0002-3333-4444-9999-woodlandfa01',
  },
  {
    id: 'royal-little-prince-princess',
    name: 'Royal Nursery Crown',
    slug: 'royal-little-prince-princess',
    description: 'Regal crown baby shower with powder navy, tiara gold, and royal nursery lullaby',
    category: 'baby_shower',
    previewImageUrl: '/templates/royal-little-prince-princess-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'RoyalLittlePrincePrincessTemplate',
    themeId: 'baba0003-3333-4444-9999-royalprince01',
  },
  {
    id: 'sunshine-meadow-shower',
    name: 'Here Comes The Sun',
    slug: 'sunshine-meadow-shower',
    description: 'Sunshine, daisy wildflower bloom, and bright morning joy baby celebration',
    category: 'baby_shower',
    previewImageUrl: '/templates/sunshine-meadow-shower-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'SunshineMeadowShowerTemplate',
    themeId: 'baba0004-3333-4444-9999-sunshinemead',
  },
  {
    id: 'boho-rainbow-miracle',
    name: 'Boho Rainbow Miracle',
    slug: 'boho-rainbow-miracle',
    description: 'Earth-toned boho rainbow miracle baby shower with clay warmth and pastel blessings',
    category: 'baby_shower',
    previewImageUrl: '/templates/boho-rainbow-miracle-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'BohoRainbowMiracleTemplate',
    themeId: 'baba0005-3333-4444-9999-bohorainbow1',
  },
  {
    id: 'scandi-minimal-haven',
    name: 'Scandi Minimalist Sanctuary',
    slug: 'scandi-minimal-haven',
    description: 'Nordic warm minimalism, olive linen, and brass house key sanctuary housewarming',
    category: 'housewarming',
    previewImageUrl: '/templates/scandi-minimal-haven-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'ScandiMinimalHavenTemplate',
    themeId: 'h005e002-4444-5555-9999-scandimin001',
  },
  {
    id: 'rajasthani-jharokha-griha',
    name: 'Rajasthani Jharokha Griha',
    slug: 'rajasthani-jharokha-griha',
    description: 'Royal Jaipur Haveli Griha Pravesh with carved jharokha arches, kalash seal, and sacred shehnai',
    category: 'housewarming',
    previewImageUrl: '/templates/rajasthani-jharokha-griha-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'RajasthaniJharokhaGrihaTemplate',
    themeId: 'h005e003-4444-5555-9999-jharokhagr01',
  },
  {
    id: 'urban-terrace-soiree',
    name: 'Urban Terrace Loft',
    slug: 'urban-terrace-soiree',
    description: 'City view loft and rooftop patio housewarming with copper lights and skyline sundowners',
    category: 'housewarming',
    previewImageUrl: '/templates/urban-terrace-soiree-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'UrbanTerraceSoireeTemplate',
    themeId: 'h005e004-4444-5555-9999-urbanloft001',
  },
  {
    id: 'coastal-breeze-home',
    name: 'Coastal Sea Breeze Haven',
    slug: 'coastal-breeze-home',
    description: 'Sea glass, anchor token, and sunlit coastal deck villa housewarming',
    category: 'housewarming',
    previewImageUrl: '/templates/coastal-breeze-home-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'CoastalBreezeHomeTemplate',
    themeId: 'h005e005-4444-5555-9999-coastalbreez',
  },
  {
    id: 'tropical-sunset-luau',
    name: 'Tropical Sunset Luau',
    slug: 'tropical-sunset-luau',
    description: 'Tiki sunset, neon flamingo, fire dancers, and tropical beach party',
    category: 'party',
    previewImageUrl: '/templates/tropical-sunset-luau-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'TropicalSunsetLuauTemplate',
    themeId: 'part0002-5555-6666-9999-tropicalluau',
  },
  {
    id: 'studio54-disco-glam',
    name: 'Studio 54 Disco Glam',
    slug: 'studio54-disco-glam',
    description: 'Spinning mirror ball, purple strobe, sequins, and non-stop disco groove',
    category: 'party',
    previewImageUrl: '/templates/studio54-disco-glam-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'Studio54DiscoGlamTemplate',
    themeId: 'part0003-5555-6666-9999-studio54disc',
  },
  {
    id: 'speakeasy-roaring-twenties',
    name: 'Roaring 20s Speakeasy',
    slug: 'speakeasy-roaring-twenties',
    description: 'Secret 1920s prohibition lounge, vintage jazz, and password entrance pass',
    category: 'party',
    previewImageUrl: '/templates/speakeasy-roaring-twenties-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'SpeakeasyRoaringTwentiesTemplate',
    themeId: 'part0004-5555-6666-9999-speakeasy001',
  },
  {
    id: 'poolside-sun-drenched-bash',
    name: 'Palm Springs Poolside Bash',
    slug: 'poolside-sun-drenched-bash',
    description: 'Turquoise waters, cabana loungers, and deep house poolside party',
    category: 'party',
    previewImageUrl: '/templates/poolside-sun-drenched-bash-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'PoolsideSunDrenchedBashTemplate',
    themeId: 'part0005-5555-6666-9999-poolsidebash',
  },
  {
    id: 'shree-ganesh-vandana',
    name: 'Shree Ganesh Sthapana',
    slug: 'shree-ganesh-vandana',
    description: 'Modak, marigold yellow, and sacred Shankh Ganesh Sthapana with Vedic Om mantra',
    category: 'religious',
    previewImageUrl: '/templates/shree-ganesh-vandana-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'ShreeGaneshVandanaTemplate',
    themeId: 're110002-6666-7777-9999-ganeshvand01',
  },
  {
    id: 'waheguru-anand-blessings',
    name: 'Akhand Path & Kirtan Darbar',
    slug: 'waheguru-anand-blessings',
    description: 'Sri Akhand Path Sahib, classical raga kirtan darbar, and Guru Ka Langar',
    category: 'religious',
    previewImageUrl: '/templates/waheguru-anand-blessings-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'WaheguruAnandBlessingsTemplate',
    themeId: 're110003-6666-7777-9999-wahegurbles1',
  },
  {
    id: 'cathedral-grace-communion',
    name: 'Sacred Holy Communion',
    slug: 'cathedral-grace-communion',
    description: 'Stained glass royal sapphire, holy dove seal, and cathedral communion mass',
    category: 'religious',
    previewImageUrl: '/templates/cathedral-grace-communion-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'CathedralGraceCommunionTemplate',
    themeId: 're110004-6666-7777-9999-communion001',
  },
  {
    id: 'noor-e-mehfil-nikah-eid',
    name: 'Noor-e-Mehfil Islamic Gala',
    slug: 'noor-e-mehfil-nikah-eid',
    description: 'Crescent moon, Islamic geometric arabesque, Naat recitation, and Dastarkhwan banquet',
    category: 'religious',
    previewImageUrl: '/templates/noor-e-mehfil-nikah-eid-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'NoorEMehfilNikahEidTemplate',
    themeId: 're110005-6666-7777-9999-nooremehfil1',
  },
  {
    id: 'vintage-roots-family-archive',
    name: 'Vintage Roots Family Archive',
    slug: 'vintage-roots-family-archive',
    description: 'Antique leatherbound family album, sepia memories, and centennial clan reunion',
    category: 'family_celebration',
    previewImageUrl: '/templates/vintage-roots-family-archive-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'VintageRootsFamilyArchiveTemplate',
    themeId: 'f4m10002-7777-8888-9999-vintageroots',
  },
  {
    id: 'sunlit-picnic-carnival',
    name: 'Sunlit Lawn Carnival',
    slug: 'sunlit-picnic-carnival',
    description: 'Gingham lawn games, barbecue smoke, tug-of-war, and family carnival day',
    category: 'family_celebration',
    previewImageUrl: '/templates/sunlit-picnic-carnival-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'SunlitPicnicCarnivalTemplate',
    themeId: 'f4m10003-7777-8888-9999-sunlitpicnic',
  },
  {
    id: 'festive-diwali-family-milan',
    name: 'Diwali Sneh Milan',
    slug: 'festive-diwali-family-milan',
    description: 'A thousand golden diyas, sweets exchange, sparklers, and festive kinship banquet',
    category: 'family_celebration',
    previewImageUrl: '/templates/festive-diwali-family-milan-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'FestiveDiwaliFamilyMilanTemplate',
    themeId: 'f4m10004-7777-8888-9999-diwalimilan1',
  },
  {
    id: 'generations-anchored-reunion',
    name: 'Nautical Generations Anchorage',
    slug: 'generations-anchored-reunion',
    description: 'Lakeside cottages, brass anchor crest, sunset boat rides, and generational bonfire',
    category: 'family_celebration',
    previewImageUrl: '/templates/generations-anchored-reunion-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'GenerationsAnchoredReunionTemplate',
    themeId: 'f4m10005-7777-8888-9999-anchordreun1',
  },
  {
    id: 'commencement-excellence',
    name: 'Commencement Academic Honors',
    slug: 'commencement-excellence',
    description: 'Academic mortarboard, navy and gold foil, and graduation conferral gala',
    category: 'other',
    previewImageUrl: '/templates/commencement-excellence-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'CommencementExcellenceTemplate',
    themeId: 'g41a0002-8888-9999-aaaa-gradcommence',
  },
  {
    id: 'philanthropy-crystal-ball',
    name: 'Crystal Philanthropy Ball',
    slug: 'philanthropy-crystal-ball',
    description: 'Emerald velvet, crystal chandelier gala, and benefactor charity auction',
    category: 'other',
    previewImageUrl: '/templates/philanthropy-crystal-ball-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'PhilanthropyCrystalBallTemplate',
    themeId: 'g41a0003-8888-9999-aaaa-crystalball1',
  },
  {
    id: 'tech-summit-future-vision',
    name: 'Executive Tech Vision Summit',
    slug: 'tech-summit-future-vision',
    description: 'Horizon 2030 closed-door executive summit on AI, robotics, and future technology',
    category: 'other',
    previewImageUrl: '/templates/tech-summit-future-vision-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'TechSummitFutureVisionTemplate',
    themeId: 'g41a0004-8888-9999-aaaa-techsummit01',
  },
  {
    id: 'bon-voyage-wanderlust',
    name: 'Bon Voyage & Wanderlust',
    slug: 'bon-voyage-wanderlust',
    description: 'Vintage atlas, compass medallion, and world sabbatical bon voyage toast',
    category: 'other',
    previewImageUrl: '/templates/bon-voyage-wanderlust-preview.jpg',
    priceTier: 'premium',
    priceAmount: 49900,
    isFeatured: true,
    templateComponent: 'BonVoyageWanderlustTemplate',
    themeId: 'g41a0005-8888-9999-aaaa-bonvoyage001',
  },
  {
    id: 'aura-grand-gala',
    name: 'Aura Grand Gala',
    slug: 'aura-grand-gala',
    description: 'Opulent black-tie gala and honors night with sapphire starlight, champagne gold, VIP badge access, and red carpet reception',
    category: 'other',
    previewImageUrl: '/templates/aura-grand-gala-preview.jpg',
    priceTier: 'premium',
    priceAmount: 59900,
    isFeatured: true,
    templateComponent: 'AuraGrandGalaTemplate',
    themeId: 'g41a0001-8888-9999-aaaa-auragala0001',
  },
];

function mapPublicThemesPayload(rawThemes: any[]): Template[] {
  return rawThemes.map((t: any) => ({
    id: t.slug,
    name: t.name,
    slug: t.slug,
    description: t.description || '',
    category: t.category,
    previewImageUrl: t.previewImageUrl || '/templates/default-preview.jpg',
    priceTier: t.priceTier || 'premium',
    priceAmount: t.priceAmount || 49900,
    isFeatured: Boolean(t.isFeatured),
    templateComponent: t.templateComponent || 'ImperialBurgundyTemplate',
    themeId: t.id,
    defaultColors: t.defaultColors,
    defaultFonts: t.defaultFonts,
    sampleData: t.sampleData,
  }));
}

export default function TemplateGallery() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const [initialCache] = useState(() => getCachedPublicThemesSnapshot());
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'all');
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [dbTemplates, setDbTemplates] = useState<Template[]>(() =>
    initialCache ? mapPublicThemesPayload(initialCache.payload.themes) : []
  );
  const [dbLoaded, setDbLoaded] = useState<boolean>(() => Boolean(initialCache));
  const [apiFailed, setApiFailed] = useState(false);
  const [pendingTitle] = useState(sessionStorage.getItem('invitationTitle') || '');
  const [supportWhatsappNumber, setSupportWhatsappNumber] = useState<string>(
    () => initialCache?.payload.supportWhatsappNumber || DEFAULT_SUPPORT_WHATSAPP_NUMBER
  );
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);
  const [tappedScrollId, setTappedScrollId] = useState<string | null>(null);
  const isLoading = !dbLoaded && !apiFailed;

  useEffect(() => {
    let active = true;
    const snap = getCachedPublicThemesSnapshot();

    const applyPayload = (payload: { themes: any[]; supportWhatsappNumber?: string }) => {
      if (!active) return;
      if (payload.supportWhatsappNumber) {
        setSupportWhatsappNumber(payload.supportWhatsappNumber);
      }
      setDbTemplates(mapPublicThemesPayload(payload.themes));
      setDbLoaded(true);
    };

    if (!snap || snap.isStale) {
      loadPublicThemes({ forceRefresh: Boolean(snap) })
        .then((payload) => {
          applyPayload(payload);
          if (!payload.supportWhatsappNumber) {
            api.get('/api/public/site-config')
              .then((res) => {
                if (active && typeof res.data?.supportWhatsappNumber === 'string' && res.data.supportWhatsappNumber.trim()) {
                  setSupportWhatsappNumber(res.data.supportWhatsappNumber.trim());
                }
              })
              .catch(() => {});
          }
        })
        .catch((err) => {
          if (!active) return;
          console.warn('Using local fallback templates:', err?.message || err);
          if (!snap) {
            setApiFailed(true);
            api.get('/api/public/site-config')
              .then((res) => {
                if (active && typeof res.data?.supportWhatsappNumber === 'string' && res.data.supportWhatsappNumber.trim()) {
                  setSupportWhatsappNumber(res.data.supportWhatsappNumber.trim());
                }
              })
              .catch(() => {});
          }
        });
    }

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const category = searchParams.get('category');
    setSelectedCategory(category || 'all');
    const q = searchParams.get('search');
    if (q !== null) {
      setSearchQuery(q);
    }
    captureReferralPromoFromSearch(searchParams.toString());
  }, [searchParams]);

  // Authoritatively show DB-published themes once loaded so unpublished/hidden templates never appear or flash;
  // enrich with local metadata if present, and only use static fallback if the API fails.
  const allTemplates = (() => {
    if (dbLoaded) {
      const staticBySlug = new Map<string, Template>(AVAILABLE_TEMPLATES.map((t) => [t.slug, t]));
      return dbTemplates.map((t) => {
        const fallbackMeta = staticBySlug.get(t.slug);
        return fallbackMeta ? { ...fallbackMeta, ...t } : t;
      });
    }
    if (apiFailed) {
      return AVAILABLE_TEMPLATES;
    }
    return [];
  })();

  const handleUseTemplate = (template: Template) => {
    if (isPartnerRole(user?.role)) {
      navigate('/partner/dashboard');
      return;
    }
    sessionStorage.setItem('selectedTemplate', template.slug);
    sessionStorage.setItem('selectedOccasion', template.category);
    sessionStorage.setItem('ih_breadcrumb_category', selectedCategory !== 'all' ? selectedCategory : template.category);
    sessionStorage.setItem('ih_breadcrumb_template_name', template.name);
    if (template.themeId) {
      sessionStorage.setItem('selectedThemeId', template.themeId);
    }
    if (isAuthenticated) {
      navigate('/invitations/new');
    } else {
      navigate('/signup');
    }
  };
  const savedPromoCode = getSavedReferralPromo();

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const categoryFiltered =
    selectedCategory === 'all'
      ? allTemplates
      : allTemplates.filter((t) => t.category === selectedCategory);

  const filteredTemplates = normalizedQuery
    ? categoryFiltered.filter(
        (t) =>
          t.name.toLowerCase().includes(normalizedQuery) ||
          t.description.toLowerCase().includes(normalizedQuery) ||
          t.category.replace(/_/g, ' ').toLowerCase().includes(normalizedQuery)
      )
    : categoryFiltered;

  const handleCategoryChange = (category: string) => {
    setHoveredCardId(null);
    setTappedScrollId(null);
    setSelectedCategory(category);
    const nextParams = new URLSearchParams();
    if (category !== 'all') {
      nextParams.set('category', category);
    }
    if (normalizedQuery) {
      nextParams.set('search', searchQuery.trim());
    }
    const activePromo = searchParams.get('promo') || getSavedReferralPromo();
    if (activePromo) {
      nextParams.set('promo', activePromo);
    }
    setSearchParams(nextParams);
  };

  const getTemplateCount = (category: string) => {
    if (category === 'all') return allTemplates.length;
    return allTemplates.filter((t) => t.category === category).length;
  };

  return (
    <div className="min-h-screen tis-ivory-bg text-[#0F2D56] font-sans antialiased selection:bg-[#D4AF37]/30 selection:text-[#0F2D56] flex flex-col justify-between">
      <SiteHeader activeNav="themes" />

      {savedPromoCode && (
        <div className="bg-[#0F2D56] text-[#FAF9F6] border-b border-[#D4AF37]/40 py-2.5 px-4">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center sm:justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-2 font-medium">
              <span className="w-2 h-2 rounded-full bg-[#D4AF37]" />
              Partner Promo Code <strong className="font-mono text-[#F3E5AB]">{savedPromoCode}</strong> is active — your discount will apply automatically at checkout!
            </span>
          </div>
        </div>
      )}

      {/* Creation Step 2 Context Banner */}
      {selectedCategory !== 'all' && (
        <div className="bg-[#FFFDF9] border-b border-[#D4AF37]/30 py-3 px-4">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
            <div className="flex items-center space-x-2 text-[#0F2D56] font-medium">
              <span className="w-5 h-5 rounded-full bg-gradient-to-r from-[#DFBA52] to-[#B58E24] text-[#0F2D56] font-bold flex items-center justify-center text-[10px]">
                2
              </span>
              <span>
                Step 2 of 3: Choose a design for your{' '}
                <strong className="capitalize text-[#B58E24]">{selectedCategory.replace('_', ' ')}</strong> invitation
                {pendingTitle && (
                  <span className="text-[#4A5B78]"> (Title: &ldquo;{pendingTitle}&rdquo;)</span>
                )}
              </span>
            </div>
            <Link
              to="/invitations/new"
              onClick={() => {
                sessionStorage.removeItem('selectedTemplate');
              }}
              className="text-[#0F2D56] hover:text-[#B58E24] font-semibold underline underline-offset-2 flex items-center gap-1"
            >
              <span>← Change Category</span>
            </Link>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="pt-10 pb-7 px-4 text-center relative overflow-hidden">
        <div className="max-w-4xl mx-auto relative z-10">
          <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-[#FFFDF9] border border-[#D4AF37]/45 text-[#B58E24] text-[11px] font-bold uppercase tracking-[0.18em] shadow-xs mb-3.5">
            <span aria-hidden="true">✦</span>
            <span>The Invite Studio Collection</span>
            <span aria-hidden="true">✦</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-[#0F2D56] mb-3 tracking-tight">
            Explore Bespoke Themes
          </h1>
          <p className="text-sm sm:text-base text-[#4A5B78] max-w-2xl mx-auto leading-relaxed">
            Each celebration enjoys its own design personality — hover any card on desktop or tap on mobile to preview the complete experience.
          </p>
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="bg-[#FAF9F6]/95 backdrop-blur-md border-y border-[#D4AF37]/30 sticky top-16 sm:top-[74px] z-40 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 py-3 space-y-2.5 sm:space-y-0 sm:flex sm:items-center sm:justify-between sm:gap-4">
          <div className="flex overflow-x-auto gap-2 py-0.5 scroll-smooth no-scrollbar flex-1" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
            {OCCASION_FILTERS.map((filter) => {
              const count = getTemplateCount(filter.id);
              const isActive = selectedCategory === filter.id;
              return (
                <button
                  key={filter.id}
                  onClick={() => handleCategoryChange(filter.id)}
                  className={`flex items-center space-x-2 px-4 py-2 rounded-full whitespace-nowrap transition-all flex-shrink-0 cursor-pointer border ${
                    isActive
                      ? 'bg-[#0F2D56] text-[#F3E5AB] font-semibold shadow-sm border-[#D4AF37]'
                      : 'bg-[#FFFDF9] text-[#0F2D56] hover:bg-[#F7CBD3]/20 border-[#D4AF37]/35'
                  }`}
                >
                  <CategoryLineIcon
                    category={filter.id === 'other' ? 'corporate' : filter.id}
                    className={`w-4 h-4 ${isActive ? 'text-[#F3E5AB]' : 'text-[#D4AF37]'}`}
                  />
                  <span className="font-semibold text-xs sm:text-sm">{filter.name}</span>
                  <span
                    className={`inline-flex items-center text-xs ${
                      isActive ? 'text-[#F3E5AB] font-bold' : 'text-[#4A5B78]'
                    }`}
                  >
                    {isLoading ? (
                      <span
                        aria-label="Loading count"
                        className={`inline-block w-3 h-3 rounded-full border-[1.5px] animate-spin ${
                          isActive
                            ? 'border-[#F3E5AB] border-t-transparent'
                            : 'border-[#D4AF37] border-t-transparent'
                        }`}
                      />
                    ) : (
                      `(${count})`
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Theme Search Field */}
          <div className="relative w-full sm:w-64 shrink-0">
            <Search className="w-4 h-4 text-[#B58E24] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search themes or styles..."
              aria-label="Search themes"
              className="w-full pl-9 pr-8 py-2 rounded-full bg-[#FFFDF9] border border-[#D4AF37]/45 text-xs sm:text-sm text-[#0F2D56] placeholder-[#4A5B78]/65 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#4A5B78] hover:text-[#0F2D56] p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Templates Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 pb-24">
        {isLoading ? (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-7" aria-busy="true" aria-label="Loading enabled templates">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white rounded-[20px] border border-[#E5DEC9] overflow-hidden animate-pulse grid grid-cols-1 md:grid-cols-[45%_55%] md:min-h-[455px]"
              >
                <div className="h-[330px] md:h-auto bg-[#ECEFF5] flex items-center justify-center p-6">
                  <div className="w-[220px] h-[300px] md:h-[400px] rounded-[36px] bg-white/80 border border-white" />
                </div>
                <div className="p-6 md:p-7 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="h-5 w-24 bg-[#FDF0EB] rounded" />
                    <div className="h-7 w-4/5 bg-[#F2ECE1] rounded" />
                    <div className="h-3.5 w-full bg-[#F7F3EA] rounded" />
                    <div className="h-3.5 w-3/4 bg-[#F7F3EA] rounded" />
                  </div>
                  <div className="space-y-3">
                    <div className="h-12 bg-[#FAF6EE] rounded-xl" />
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="h-10 bg-[#F7F3EA] rounded-xl" />
                      <div className="h-10 bg-[#EBDAD6] rounded-xl" />
                    </div>
                    <div className="h-10 bg-[#ECFDF3] rounded-xl" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : filteredTemplates.length > 0 ? (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-7">
            {filteredTemplates.map((template, cardIndex) => {
              const stageBg = CARD_STAGE_BACKDROPS[cardIndex % CARD_STAGE_BACKDROPS.length];
              const isCardActive = hoveredCardId === template.id || tappedScrollId === template.id;
              const formattedPrice =
                template.priceAmount > 0
                  ? `₹${Math.round(template.priceAmount / 100).toLocaleString('en-IN')}`
                  : 'Free';
              const categoryLabel = template.category.replace(/_/g, ' ');
              const whatsappHref = buildWhatsAppChatUrl({
                number: supportWhatsappNumber,
                templateName: template.name,
                categoryLabel,
                priceText: formattedPrice,
              });

              return (
                <article
                  key={template.id}
                  data-testid={`template-card-${template.slug}`}
                  onMouseEnter={() => setHoveredCardId(template.id)}
                  onMouseMove={() => {
                    if (hoveredCardId !== template.id) {
                      setHoveredCardId(template.id);
                    }
                  }}
                  onMouseLeave={() => {
                    setHoveredCardId((curr) => (curr === template.id ? null : curr));
                  }}
                  className="bg-[#FFFDF9] rounded-[20px] border border-[#D4AF37]/30 hover:border-[#D4AF37] shadow-[0_6px_24px_rgba(15,45,86,0.05)] hover:shadow-[0_18px_42px_rgba(15,45,86,0.12)] transition-all duration-300 overflow-hidden grid grid-cols-1 md:grid-cols-[45%_55%] md:min-h-[455px] group"
                >
                  {/* Portrait Phone Preview Stage (Left 45% desktop / Top banner mobile) */}
                  <div
                    className="relative h-[330px] md:h-auto flex items-start md:items-center justify-center pt-6 md:py-5 px-4 overflow-hidden select-none"
                    style={{ backgroundColor: stageBg }}
                  >
                    {template.isFeatured && (
                      <div className="absolute top-2.5 left-2.5 bg-[#FFFDF9]/95 border border-[#D4AF37]/60 text-[#0F2D56] px-2.5 py-0.5 rounded-full text-[10px] font-bold z-20 shadow-xs flex items-center gap-1">
                        <span className="text-[#D4AF37]" aria-hidden="true">✦</span>
                        <span>{template.category === 'wedding' ? 'Signature' : 'Featured'}</span>
                      </div>
                    )}

                    {/* Portrait Phone Mockup */}
                    <div
                      onClick={() =>
                        setTappedScrollId((curr) => (curr === template.id ? null : template.id))
                      }
                      title="Hover card or tap phone to auto-scroll full template preview"
                      className="relative w-[212px] h-[340px] md:h-[400px] rounded-[34px] bg-[#FFFDF9] p-[8px] border border-[#D4AF37]/60 shadow-[0_18px_36px_rgba(15,45,86,0.14)] transition-transform duration-300 group-hover:-translate-y-1 cursor-pointer md:cursor-default shrink-0"
                    >
                      <div className="relative w-full h-full rounded-[26px] overflow-hidden bg-[#0F2D56]">
                        {/* Subtle Phone Notch */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-16 h-2.5 bg-[#FFFDF9] rounded-b-lg z-20 shadow-xs"
                        />

                        <TemplateThumbnail
                          slug={template.slug}
                          name={template.name}
                          templateComponent={template.templateComponent}
                          defaultColors={template.defaultColors}
                          defaultFonts={template.defaultFonts}
                          category={template.category}
                          description={template.description}
                          previewImageUrl={template.previewImageUrl}
                          sampleData={template.sampleData}
                          variant="phone"
                          hovered={isCardActive}
                          frameWidth={196}
                          frameHeight={384}
                        />
                      </div>
                    </div>

                    {/* Hover / Scroll Indicator Pill positioned cleanly within visible stage bounds */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setTappedScrollId((curr) => (curr === template.id ? null : template.id));
                      }}
                      className={`absolute bottom-3 md:bottom-7 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap backdrop-blur-md transition-all flex items-center gap-1.5 shadow-sm cursor-pointer ${
                        isCardActive
                          ? 'bg-[#0F2D56] text-[#F3E5AB] border border-[#D4AF37]'
                          : 'bg-[#0F2D56]/80 text-[#FAF9F6] border border-white/25'
                      }`}
                    >
                      {isCardActive ? (
                        <>
                          <span className="w-1.5 h-1.5 rounded-full bg-[#F7CBD3] animate-pulse" />
                          <span>Scrolling preview...</span>
                        </>
                      ) : (
                        <>
                          <span aria-hidden="true">↕</span>
                          <span className="hidden md:inline">Hover to scroll</span>
                          <span className="md:hidden">Tap to scroll</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Card Details & Actions (Right 55% desktop / Bottom stack mobile) */}
                  <div className="p-5 sm:p-6 md:p-7 flex flex-col justify-between gap-5">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#0F2D56] bg-[#F7CBD3]/25 px-2.5 py-1 rounded-full border border-[#D4AF37]/40">
                          <CategoryLineIcon category={template.category} className="w-3 h-3 text-[#B58E24]" />
                          {categoryLabel}
                        </span>
                        <span className="text-[11px] font-medium text-[#B58E24]">
                          Mobile &amp; Desktop Ready
                        </span>
                      </div>

                      <h3 className="font-serif text-[24px] font-bold text-[#0F2D56] group-hover:text-[#B58E24] transition-colors leading-[1.2] mb-2.5">
                        {template.name}
                      </h3>

                      <p className="text-[13.5px] text-[#4A5B78] line-clamp-3 leading-relaxed">
                        {template.description}
                      </p>
                    </div>

                    <div className="space-y-3">
                      {/* Price Band */}
                      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#D4AF37]/30">
                        <div className="flex items-baseline gap-1 whitespace-nowrap">
                          <span className="text-[20px] font-bold text-[#0F2D56] tracking-tight">
                            {formattedPrice}
                          </span>
                          <span className="text-[11px] text-[#4A5B78]">/ invite</span>
                        </div>
                        <span className="text-[11px] font-semibold text-[#B58E24] whitespace-nowrap">
                          Instant customization
                        </span>
                      </div>

                      {/* Responsive Action Stack */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        <Link
                          to={
                            selectedCategory && selectedCategory !== 'all'
                              ? `/templates/${template.slug}?category=${encodeURIComponent(selectedCategory)}`
                              : `/templates/${template.slug}`
                          }
                          onClick={() => {
                            sessionStorage.setItem('ih_breadcrumb_category', selectedCategory || 'all');
                            sessionStorage.setItem('ih_breadcrumb_template_name', template.name);
                          }}
                          className="order-3 md:order-1 py-2.5 px-3 rounded-full border border-[#0F2D56]/25 bg-[#FFFDF9] hover:border-[#D4AF37] hover:bg-[#FAF9F6] text-[#0F2D56] text-center text-[13px] font-semibold transition"
                        >
                          Preview
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleUseTemplate(template)}
                          className="order-1 md:order-2 py-2.5 px-3 rounded-full bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] text-[#0F2D56] text-center text-[13px] font-bold hover:brightness-105 active:scale-[0.98] transition-all shadow-xs border border-[#F3E5AB] cursor-pointer"
                        >
                          Use This
                        </button>
                        <a
                          href={whatsappHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-testid="card-whatsapp-btn"
                          className="order-2 md:order-3 md:col-span-2 py-2.5 px-3.5 rounded-full bg-[#ECFDF3] hover:bg-[#DCFCE8] border border-[#9BD8B5] text-[#0F7A3E] text-[13px] font-bold flex items-center justify-center gap-2 transition"
                        >
                          <WhatsAppIcon className="w-4 h-4 shrink-0" />
                          <span>Chat with us on WhatsApp</span>
                        </a>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-20 bg-[#FFFDF9] rounded-3xl border border-[#D4AF37]/35 shadow-xs px-4">
            <img src="/assets/brand/brand-symbol.svg" alt="" className="w-20 mx-auto mb-3 opacity-90" />
            <h3 className="font-serif text-2xl font-bold text-[#0F2D56] mb-1.5">
              No Matching Themes Found
            </h3>
            <p className="text-xs sm:text-sm text-[#4A5B78] mb-6 max-w-sm mx-auto">
              {searchQuery
                ? `No designs matched "${searchQuery}". Clear the search or explore all celebration categories.`
                : "We're crafting more bespoke invitations for this celebration. Explore our full collection below."}
            </p>
            <button
              onClick={() => {
                setSearchQuery('');
                handleCategoryChange('all');
              }}
              className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#DFBA52] to-[#B58E24] text-[#0F2D56] text-xs font-bold hover:brightness-105 transition shadow-xs cursor-pointer"
            >
              View All Themes
            </button>
          </div>
        )}
      </div>

      <SiteFooter />

      {/* Bottom-Right Floating WhatsApp Support CTA */}
      <FloatingWhatsAppButton whatsappNumber={supportWhatsappNumber} />
    </div>
  );
}
