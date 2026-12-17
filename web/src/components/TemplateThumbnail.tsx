import { Component, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MotionConfig } from 'framer-motion';
import {
  getOccasionSampleData,
  MASTER_WEDDING_CUSTOM_FIELDS,
  MASTER_WEDDING_EVENTS,
  MASTER_WEDDING_WISHES,
  normalizeOccasionKey,
} from '@invitehub/shared';
import { adaptInvitationToTemplateData } from '../templates/adapter';
import { resolveTemplate } from '../templates/registry';
import { DEMO_DATA } from '../pages/TemplatePreview';
import { attachPreviewIframeSync } from '../lib/previewIframeSync';

interface TemplateThumbnailProps {
  slug: string;
  name: string;
  templateComponent?: string;
  defaultColors?: {
    primary?: string;
    secondary?: string;
    accent?: string;
    background?: string;
    surface?: string;
    text?: string;
  };
  defaultFonts?: {
    heading?: string;
    body?: string;
    accent?: string;
  };
  category?: string;
  description?: string;
  previewImageUrl?: string;
  sampleData?: any;
  /** 'phone' renders a mobile-scaled vertical full-page preview that auto-scrolls on hover. */
  variant?: 'card' | 'phone';
  /** Trigger auto-scrolling inside the portrait preview (e.g. card hover or touch toggle). */
  hovered?: boolean;
  /** Viewport width of the phone mockup screen (defaults to 204px inside Stitch 220px phone bezel). */
  frameWidth?: number;
  /** Viewport height of the phone mockup screen (defaults to 394px inside Stitch 410px phone bezel). */
  frameHeight?: number;
}

// Sample data for thumbnail previews
const THUMBNAIL_DATA: Record<string, any> = {
  'royal-jaipur': {
    couple: {
      groom: 'Aarav',
      bride: 'Meera',
      tagline: 'Two souls, one royal promise',
    },
    events: [
      {
        key: 'wedding',
        title: 'Shubh Vivaah & Royal Pheras',
        name: 'Shubh Vivaah & Royal Pheras',
        date: '2027-02-15',
        eventDate: '2027-02-15',
        time: '4:30 PM',
        startTime: '4:30 PM',
        venue: 'Rambagh Palace',
        venueName: 'Rambagh Palace',
        address: 'Jaipur, Rajasthan',
        venueAddress: 'Jaipur, Rajasthan',
      },
    ],
    gallery: [],
    message: 'Join us in Jaipur for three days of royal wedding celebrations.',
  },
  'art-deco-noir': {
    couple: {
      groom: 'Alistair',
      bride: 'Genevieve',
      tagline: 'Two lives, one golden evening',
    },
    events: [
      {
        key: 'gala',
        title: 'The Wedding Ceremony & Gala',
        name: 'The Wedding Ceremony & Gala',
        date: '2027-09-18',
        eventDate: '2027-09-18',
        time: '7:00 PM',
        startTime: '7:00 PM',
        venue: 'The Grand Ziggurat Ballroom',
        venueName: 'The Grand Ziggurat Ballroom',
        address: 'One Starlight Plaza, New York',
        venueAddress: 'One Starlight Plaza, New York',
      },
    ],
    gallery: [],
    message: 'We request the honour of your presence at an evening of celebration, jazz, and midnight champagne.',
  },
  'imperial-burgundy': {
    couple: {
      groom: 'Vikramaditya',
      bride: 'Devika',
      tagline: 'A royal alliance blessed by tradition',
    },
    events: [
      {
        key: 'wedding',
        title: 'Shubh Vivaah',
        name: 'Shubh Vivaah',
        date: '2027-02-15',
        eventDate: '2027-02-15',
        time: '6:30 PM',
        startTime: '6:30 PM',
        venue: 'Umaid Mahal Palace',
        venueName: 'Umaid Mahal Palace',
        address: 'Palace Grounds, Jaipur',
        venueAddress: 'Palace Grounds, Jaipur',
      },
    ],
    gallery: [],
    message: 'With the divine blessings of our ancestors, we invite you to celebrate our union in royal splendour.',
  },
  'botanical-romance': {
    couple: {
      groom: 'Auguste',
      bride: 'Élodie',
      tagline: 'A long weekend among the roses',
    },
    events: [
      {
        key: 'ceremony',
        title: 'Vows in the Walled Garden',
        name: 'Vows in the Walled Garden',
        date: '2027-06-12',
        eventDate: '2027-06-12',
        time: '4:30 PM',
        startTime: '4:30 PM',
        venue: 'Château de Valmorin',
        venueName: 'Château de Valmorin',
        address: '12 Route des Vignes, Amboise',
        venueAddress: '12 Route des Vignes, Amboise',
      },
    ],
    gallery: [],
    message: 'Come for the vows, stay for the long supper beneath the lime trees.',
  },
  'phulkari-celebration': {
    couple: {
      groom: 'Gurbaaz',
      bride: 'Jasleen',
      tagline: 'Two souls, one destiny in eternal joy',
    },
    events: [
      {
        key: 'wedding',
        title: 'Anand Karaj & Lavaan',
        name: 'Anand Karaj & Lavaan',
        date: '2027-03-24',
        eventDate: '2027-03-24',
        time: '10:00 AM',
        startTime: '10:00 AM',
        venue: 'Gurdwara Sahib',
        venueName: 'Gurdwara Sahib',
        address: 'GT Road, Ludhiana',
        venueAddress: 'GT Road, Ludhiana',
        dressCode: 'Traditional Punjabi Formal / Pastel Turbans',
      },
    ],
    family: 'S. Harpreet Singh & Family',
    gallery: [],
    message: 'Dhol, laughter, and endless blessing await as we begin our sacred journey together.',
  },
  'coastal-pearl': {
    couple: {
      groom: 'Arjun',
      bride: 'Meera',
      tagline: 'Where the ocean meets forever',
    },
    events: [
      {
        key: 'wedding',
        title: 'Sunset Beach Vows',
        name: 'Sunset Beach Vows',
        date: '2027-04-18',
        eventDate: '2027-04-18',
        time: '5:00 PM',
        startTime: '5:00 PM',
        venue: 'Pearl Cove Pavilion',
        venueName: 'Pearl Cove Pavilion',
        address: 'Beach Road, Kovalam',
        venueAddress: 'Beach Road, Kovalam',
      },
    ],
    gallery: [],
    message: 'Join us with the ocean breeze as our witness as we promise our hearts to one another.',
  },
  'royal-maroon': {
    couple: {
      groom: 'Rohan',
      bride: 'Priya',
      tagline: 'Together Forever'
    },
    events: [
      {
        key: 'wedding',
        title: 'Wedding',
        date: '2027-02-15',
        venue: 'Grand Palace',
      }
    ],
    gallery: [],
    message: 'Join us as we celebrate'
  },
  'modern-floral': {
    couple: {
      groom: 'James',
      bride: 'Sarah',
      tagline: 'Love in Bloom'
    },
    events: [
      {
        key: 'ceremony',
        title: 'Ceremony',
        date: '2027-03-20',
        venue: 'Garden Estate',
      }
    ],
    gallery: [],
    message: 'Celebrate with us'
  },
  'classic-gold': {
    couple: {
      groom: 'Arjun',
      bride: 'Anjali',
      tagline: 'Eternal Love'
    },
    events: [
      {
        key: 'wedding',
        title: 'Wedding',
        date: '2027-04-10',
        venue: 'Royal Ballroom',
      }
    ],
    gallery: [],
    message: 'Join our celebration'
  },
  'ivory-kayal': {
    couple: {
      groom: 'Sabarish',
      bride: 'Akhila',
      tagline: 'In the sacred presence of tradition & divine blessings'
    },
    events: [
      {
        key: 'wedding',
        title: 'Auspicious Muhurtham',
        date: '2027-05-18',
        time: '9:30 AM',
        venue: 'Sri Meenakshi Kalyana Mandapam',
        address: 'Palace Road, Chennai'
      }
    ],
    gallery: [],
    message: 'Join us as we unite our lives with the blessings of our elders and loved ones.'
  },
  'marigold-courtyard': {
    couple: {
      groom: 'Kabir',
      bride: 'Tara',
      tagline: 'Two families united in vibrant celebration'
    },
    events: [
      {
        key: 'haldi',
        title: 'Haldi & Phoolon Ki Holi',
        date: '2027-06-11',
        time: '11:00 AM',
        venue: 'Marigold Courtyard',
      },
      {
        key: 'wedding',
        title: 'Shubh Vivaah',
        date: '2027-06-12',
        time: '7:00 PM',
        venue: 'Royal Haveli',
      }
    ],
    gallery: [],
    message: 'Dhol, laughter, and endless memories await! We invite you to join our festive journey.'
  },
  'midnight-vows': {
    couple: {
      groom: 'Dev',
      bride: 'Rhea',
      tagline: 'Under the starlight, our forever begins'
    },
    events: [
      {
        key: 'wedding',
        title: 'The Wedding Ceremony & Vows',
        date: '2027-07-25',
        time: '7:30 PM',
        venue: 'Starlight Pavilion',
      }
    ],
    gallery: [],
    message: 'We request the honor of your presence as we exchange our vows under the midnight sky.'
  },
  'golden-milestone': {
    couple: {
      groom: 'Aryan',
      bride: 'Malhotra',
      tagline: 'Celebrating 30 Years of Brilliance & Adventure'
    },
    events: [
      {
        key: 'gala',
        title: 'VIP Birthday Soirée & Toast',
        date: '2027-08-15',
        time: '7:30 PM',
        venue: 'The Skyview Lounge',
      }
    ],
    gallery: [],
    message: 'Raise a glass with us as we celebrate three decades of laughter and cherished memories!'
  },
  'birthday-joy': {
    couple: {
      groom: 'Aryan',
      bride: 'Malhotra',
      tagline: 'Celebrating 30 Years of Brilliance & Adventure'
    },
    events: [
      {
        key: 'gala',
        title: 'VIP Birthday Soirée & Toast',
        date: '2027-08-15',
        time: '7:30 PM',
        venue: 'The Skyview Lounge',
      }
    ],
    gallery: [],
    message: 'Raise a glass with us as we celebrate three decades of laughter and cherished memories!'
  },
  'silver-jubilee': {
    couple: {
      groom: 'Rajesh',
      bride: 'Sunita',
      tagline: 'Celebrating 25 Years of Everlasting Love & Devotion'
    },
    events: [
      {
        key: 'gala',
        title: 'Silver Jubilee Vow Renewal & Banquet',
        date: '2027-09-20',
        time: '6:00 PM',
        venue: 'The Silver Pavilion',
      }
    ],
    gallery: [],
    message: 'Join us as we celebrate twenty-five wonderful years of togetherness.'
  },
  'celestial-lullaby': {
    couple: {
      groom: 'Aarav',
      bride: 'Priya',
      tagline: 'A Little Star is on the Way to Brighten Our World'
    },
    events: [
      {
        key: 'shower',
        title: 'Baby Shower & Blessings',
        date: '2027-05-18',
        time: '3:30 PM',
        venue: 'The Glass Conservatory',
      }
    ],
    gallery: [],
    message: 'Tiny hands, tiny feet, our world is about to become complete!'
  },
  'hearth-heritage': {
    couple: {
      groom: 'The Sharma Family',
      bride: '',
      tagline: 'New Home, New Memories, Boundless Blessings'
    },
    events: [
      {
        key: 'puja',
        title: 'Griha Pravesh & Housewarming Feast',
        date: '2027-04-10',
        time: '9:30 AM',
        venue: 'Our New Home — Aashiyana',
      }
    ],
    gallery: [],
    message: 'Bricks build a house, but love and laughter turn it into a home.'
  },
  'midnight-soiree': {
    couple: {
      groom: 'Karan Singhania',
      bride: '',
      tagline: 'An Exclusive Rooftop Evening of Mixology & Starry Nights'
    },
    events: [
      {
        key: 'party',
        title: 'Midnight Rooftop Soirée',
        date: '2027-06-25',
        time: '8:00 PM',
        venue: 'The Amber Sky Lounge',
      }
    ],
    gallery: [],
    message: 'Leave the routine behind and step into the high-altitude skyline.'
  },
  'divya-mandap': {
    couple: {
      groom: 'The Gupta Family',
      bride: '',
      tagline: 'वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ'
    },
    events: [
      {
        key: 'puja',
        title: 'Shree Satyanarayan Puja & Mahaprasad',
        date: '2027-05-05',
        time: '9:30 AM',
        venue: 'Shree Mandir Hall',
      }
    ],
    gallery: [],
    message: 'With divine grace, we cordially invite you to join in prayers and Mahaprasad.'
  },
  'heritage-reunion': {
    couple: {
      groom: 'The Kapoor Family',
      bride: 'Virasat',
      tagline: 'Three Generations United Under One Roof'
    },
    events: [
      {
        key: 'reunion',
        title: 'Grand Family Homecoming & Banquet',
        date: '2027-11-20',
        time: '11:00 AM',
        venue: 'Virasat Haveli Courtyard',
      }
    ],
    gallery: [],
    message: 'Rooted in love, growing together across generations.'
  },
  'aura-grand-gala': {
    couple: {
      groom: 'The Horizon Gala',
      bride: 'VIP Honors',
      tagline: 'An Evening of Distinction, Global Leadership & Vision'
    },
    events: [
      {
        key: 'gala',
        title: 'Annual Grand Gala & Honors Ceremony',
        date: '2027-12-12',
        time: '6:30 PM',
        venue: 'The Imperial Ballroom, The St. Regis',
      }
    ],
    gallery: [],
    message: 'By Royal Invitation Only. Join distinguished patrons and global visionaries.'
  }
};

const PHONE_FALLBACK_GALLERY = [
  { url: '/images/royal-jaipur/amber-fort-portrait.jpg', src: '/images/royal-jaipur/amber-fort-portrait.jpg', alt: 'Couple Portrait' },
  { url: '/images/royal-jaipur/sangeet-palace.jpg', src: '/images/royal-jaipur/sangeet-palace.jpg', alt: 'Evening Sangeet' },
  { url: '/images/royal-jaipur/haldi-courtyard.jpg', src: '/images/royal-jaipur/haldi-courtyard.jpg', alt: 'Sunlit Courtyard' },
  { url: '/images/royal-jaipur/family-blessings.jpg', src: '/images/royal-jaipur/family-blessings.jpg', alt: 'Family Blessings' },
];

class ThumbnailErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(err: unknown) {
    console.warn('TemplateThumbnail render fallback:', err);
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

/**
 * Fires after React commits a lazy template inside the portal AND all currently injected
 * stylesheet links in both parent and iframe heads have finished parsing/applying.
 */
function PortalMountReady({
  slug,
  iframeRef,
  onReady,
}: {
  slug: string;
  iframeRef: { current: HTMLIFrameElement | null };
  onReady: () => void;
}) {
  useEffect(() => {
    let cancelled = false;
    let raf1 = 0;
    let raf2 = 0;
    let pollTimer = 0;
    const deadline = Date.now() + 1100;

    const areAllHeadLinksLoaded = (head: HTMLHeadElement | null | undefined): boolean => {
      if (!head) return true;
      const links = Array.from(head.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'));
      return links.every((l) => {
        if (l.sheet) return true;
        // Treat external font CDNs as non-blocking if only Google Fonts is still fetching
        const href = l.getAttribute('href') || '';
        return href.startsWith('http') && !href.includes(window.location.host);
      });
    };

    const waitAndCommit = () => {
      if (cancelled) return;
      const iframeDoc = iframeRef.current?.contentDocument;
      const hostLinks = Array.from(
        document.head.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')
      );
      const localHostHrefs = hostLinks
        .map((l) => l.getAttribute('href') || l.href)
        .filter((h) => Boolean(h) && (!h.startsWith('http') || h.includes(window.location.host)));
      const iframeLoadedHrefs = new Set(
        Array.from(iframeDoc?.head?.querySelectorAll<HTMLLinkElement>('link[data-synced-href]') || [])
          .filter((l) => Boolean(l.sheet))
          .map((l) => l.getAttribute('data-synced-href') || l.getAttribute('href') || '')
      );
      const parentSettled = hostLinks.every((l) => {
        if (l.sheet) return true;
        const href = l.getAttribute('href') || '';
        return href.startsWith('http') && !href.includes(window.location.host);
      });
      const iframeSettled =
        areAllHeadLinksLoaded(iframeDoc?.head) &&
        localHostHrefs.every((href) => iframeLoadedHrefs.has(href));

      if ((parentSettled && iframeSettled) || Date.now() >= deadline) {
        raf1 = window.requestAnimationFrame(() => {
          raf2 = window.requestAnimationFrame(() => {
            if (!cancelled) onReady();
          });
        });
        return;
      }
      pollTimer = window.setTimeout(waitAndCommit, 20);
    };

    // Wait one micro-tick so Vite/MutationObserver finishes appending this lazy module's CSS link
    pollTimer = window.setTimeout(waitAndCommit, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(pollTimer);
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [slug, iframeRef, onReady]);

  return null;
}

const TemplateThumbnail = memo(({
  slug,
  name,
  templateComponent,
  defaultColors,
  defaultFonts,
  category = 'wedding',
  description,
  sampleData,
  variant = 'card',
  hovered = false,
  frameWidth = 196,
  frameHeight = 384,
}: TemplateThumbnailProps) => {
  const isPhoneVariant = variant === 'phone';
  const viewportWrapperRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const scrollPosRef = useRef<number>(0);
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);
  const [stylesReady, setStylesReady] = useState<boolean>(false);
  const [contentMounted, setContentMounted] = useState<boolean>(false);
  const [isNearViewport, setIsNearViewport] = useState<boolean>(
    () => typeof IntersectionObserver === 'undefined'
  );

  const virtualMobileWidth = 390;
  const phoneScale = frameWidth / virtualMobileWidth;
  const virtualMobileHeight = Math.ceil(frameHeight / phoneScale);

  // 1. Resolve archetype: try slug, then templateComponent, then category match
  const templateDef =
    resolveTemplate(slug) ||
    (templateComponent ? resolveTemplate(templateComponent) : null) ||
    resolveTemplate('imperial-burgundy');

  const TemplateComponent = templateDef?.component;
  const effCat = normalizeOccasionKey(category || templateDef?.category || 'wedding');

  const thumbnailData = useMemo(() => {
    const cleanName = name.replace(/\b(template|theme|suite)\b/gi, '').trim();
    const nameParts = cleanName.includes('&') ? cleanName.split('&') : [cleanName, ''];
    const groom = nameParts[0]?.trim() || cleanName;
    const bride = nameParts[1]?.trim() || (effCat === 'wedding' ? 'Royal Celebration' : '');

    if (effCat !== 'wedding') {
      const occSample = getOccasionSampleData(effCat, slug);
      const mergedCustom =
        sampleData && typeof sampleData === 'object' && (sampleData.hero || sampleData.welcome || sampleData.events_section)
          ? {
              ...occSample.customFields,
              ...sampleData,
              hero: { ...occSample.customFields.hero, ...(sampleData.hero || {}) },
              welcome: { ...occSample.customFields.welcome, ...(sampleData.welcome || {}) },
              settings: { ...occSample.customFields.settings, ...(sampleData.settings || {}) },
            }
          : occSample.customFields;
      const eventsSource =
        Array.isArray(sampleData?.events) && sampleData.events.length > 0
          ? sampleData.events
          : occSample.events;
      const wishesSource =
        Array.isArray(sampleData?.guestbookWishes) && sampleData.guestbookWishes.length > 0
          ? sampleData.guestbookWishes
          : occSample.wishes;

      const adapted = adaptInvitationToTemplateData({
        title: name,
        slug,
        occasionType: effCat,
        language: 'en',
        timezone: 'Asia/Kolkata',
        themePresetKey: mergedCustom.settings?.theme_color,
        groomName: mergedCustom.hero?.partner1_name,
        brideName: mergedCustom.hero?.partner2_name,
        tagline: mergedCustom.hero?.tagline,
        welcomeMessage: mergedCustom.welcome?.welcome_message,
        heroImageUrl: mergedCustom.hero?.hero_photo,
        customFieldsJson: mergedCustom,
        events: eventsSource.map((e: any, i: number) => ({ id: `thumb-ev-${i}`, ...e })),
        guestbookWishes: wishesSource,
        isPreview: true,
        previewOpened: true,
        previewWatermark: '',
        options: { intro: false },
      });

      return {
        ...adapted,
        defaultColors,
        defaultFonts,
        _isThumbnail: true,
        _thumbnailScrollable: isPhoneVariant,
        previewOpened: true,
        isPreview: true,
        previewWatermark: '',
        music: { enabled: false },
        options: { intro: false },
      };
    }

    // Wedding category
    if (isPhoneVariant) {
      const richWeddingDemo =
        DEMO_DATA[slug] ||
        (templateDef ? DEMO_DATA[templateDef.slug] : null) ||
        THUMBNAIL_DATA[slug] ||
        (templateDef ? THUMBNAIL_DATA[templateDef.slug] : null);

      const isMasterSlug =
        slug === 'royal-jaipur' ||
        slug === 'udaipur-editorial' ||
        slug === 'bhangra-mela' ||
        slug === 'temple-kanjeevaram' ||
        slug === 'mughal-charbagh' ||
        slug === 'kalamkari-atelier' ||
        slug === 'gulab-mahal';

      const isCustomTheme = !richWeddingDemo && !THUMBNAIL_DATA[slug] && !DEMO_DATA[slug];

      if (sampleData && typeof sampleData === 'object' && (sampleData.hero || sampleData.welcome || sampleData.customFields)) {
        const cf = sampleData.customFields || sampleData;
        const adapted = adaptInvitationToTemplateData({
          title: name,
          slug,
          occasionType: 'wedding',
          language: cf.settings?.language || MASTER_WEDDING_CUSTOM_FIELDS.settings.language,
          timezone: cf.settings?.timezone || MASTER_WEDDING_CUSTOM_FIELDS.settings.timezone,
          themePresetKey: cf.settings?.theme_color || MASTER_WEDDING_CUSTOM_FIELDS.settings.theme_color,
          groomName: cf.hero?.partner1_name || groom,
          brideName: cf.hero?.partner2_name || bride,
          tagline: cf.hero?.tagline || description || MASTER_WEDDING_CUSTOM_FIELDS.hero.tagline,
          welcomeMessage: cf.welcome?.welcome_message || MASTER_WEDDING_CUSTOM_FIELDS.welcome.welcome_message,
          heroImageUrl: cf.hero?.hero_photo || MASTER_WEDDING_CUSTOM_FIELDS.hero.hero_photo,
          customFieldsJson: {
            ...MASTER_WEDDING_CUSTOM_FIELDS,
            ...cf,
            hero: { ...MASTER_WEDDING_CUSTOM_FIELDS.hero, ...(cf.hero || {}) },
          },
          events:
            Array.isArray(sampleData.events) && sampleData.events.length > 0
              ? sampleData.events
              : MASTER_WEDDING_EVENTS.map((e, idx) => ({ id: `thumb-wed-${idx + 1}`, ...e })),
          guestbookWishes:
            Array.isArray(sampleData.guestbookWishes) && sampleData.guestbookWishes.length > 0
              ? sampleData.guestbookWishes
              : [...MASTER_WEDDING_WISHES],
          isPreview: true,
          previewOpened: true,
          previewWatermark: '',
          options: { intro: false },
        });
        return {
          ...adapted,
          defaultColors,
          defaultFonts,
          _isThumbnail: true,
          _thumbnailScrollable: true,
          music: { enabled: false },
          options: { intro: false },
        };
      }

      if (isMasterSlug && richWeddingDemo) {
        return {
          ...richWeddingDemo,
          title: name,
          defaultColors,
          defaultFonts,
          _isThumbnail: true,
          _thumbnailScrollable: true,
          previewOpened: true,
          isPreview: true,
          previewWatermark: '',
          music: { enabled: false },
          options: { ...(richWeddingDemo.options || {}), intro: false },
        };
      }

      const fallbackEvents =
        richWeddingDemo?.events && richWeddingDemo.events.length > 0
          ? richWeddingDemo.events
          : MASTER_WEDDING_EVENTS.map((e, idx) => ({ id: `thumb-wed-${idx + 1}`, ...e }));

      const fallbackGallery =
        richWeddingDemo?.gallery && richWeddingDemo.gallery.length > 0
          ? richWeddingDemo.gallery
          : PHONE_FALLBACK_GALLERY;

      return {
        ...(isCustomTheme ? DEMO_DATA['royal-jaipur'] || {} : {}),
        ...(richWeddingDemo || {}),
        title: name,
        couple: {
          groom: isCustomTheme ? groom : richWeddingDemo?.couple?.groom || groom,
          bride: isCustomTheme ? bride : richWeddingDemo?.couple?.bride || bride,
          tagline: isCustomTheme
            ? description || 'Two Souls, One Sacred Journey'
            : richWeddingDemo?.couple?.tagline || description || 'Two Souls, One Sacred Journey',
        },
        ...(richWeddingDemo?.story ? { story: richWeddingDemo.story } : {}),
        family: richWeddingDemo?.family || 'Together with the Singhania & Rathore Families',
        events: fallbackEvents,
        gallery: fallbackGallery,
        message:
          richWeddingDemo?.message ||
          description ||
          'With heartfelt gratitude and blessings, join us in celebrating this unforgettable union.',
        defaultColors,
        defaultFonts,
        _isThumbnail: true,
        _thumbnailScrollable: true,
        previewOpened: true,
        isPreview: true,
        previewWatermark: '',
        music: { enabled: false },
        options: { ...(richWeddingDemo?.options || {}), intro: false },
      };
    }

    // Legacy compact 'card' variant for any non-catalog consumers
    const baseData =
      THUMBNAIL_DATA[slug] ||
      (templateDef ? THUMBNAIL_DATA[templateDef.slug] : null) ||
      DEMO_DATA[slug];
    const isCustomTheme = !THUMBNAIL_DATA[slug] && !DEMO_DATA[slug];

    return {
      ...(baseData || {}),
      title: name,
      couple: {
        groom: isCustomTheme ? groom : baseData?.couple?.groom || groom,
        bride: isCustomTheme ? bride : baseData?.couple?.bride || bride,
        tagline: isCustomTheme
          ? description || 'Two Souls, One Sacred Journey'
          : baseData?.couple?.tagline || description || 'Two Souls, One Sacred Journey',
      },
      events:
        baseData?.events && baseData.events.length > 0 && !isCustomTheme
          ? baseData.events
          : [
              {
                key: 'main-event',
                title: name,
                name: name,
                date: '2027-11-20',
                eventDate: '2027-11-20',
                time: '6:30 PM',
                startTime: '6:30 PM',
                venue: 'The Grand Heritage Pavilion',
                venueName: 'The Grand Heritage Pavilion',
                address: 'Palace Grounds, Jaipur',
                venueAddress: 'Palace Grounds, Jaipur',
                description: description || 'Ceremony & Grand Feast',
              },
            ],
      message: description || baseData?.message || 'Join us in celebrating this auspicious occasion.',
      defaultColors,
      defaultFonts,
      _isThumbnail: true,
      music: { enabled: false },
      options: { ...(baseData?.options || {}), intro: false },
    };
  }, [slug, name, effCat, templateDef, description, sampleData, defaultColors, defaultFonts, isPhoneVariant]);

  // Lazy-mount real 390px viewport iframe once the card enters near-viewport and keep it alive on scroll back up
  useEffect(() => {
    if (!isPhoneVariant || isNearViewport) return;
    const node = viewportWrapperRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setIsNearViewport(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting) {
          setIsNearViewport(true);
          io.disconnect();
        }
      },
      { rootMargin: '420px 0px' }
    );
    io.observe(node);
    return () => io.disconnect();
  }, [isPhoneVariant, isNearViewport]);

  useEffect(() => {
    setContentMounted(false);
  }, [slug, templateComponent]);

  const handlePortalContentReady = useCallback(() => {
    setContentMounted(true);
  }, []);

  // Attach portal stylesheet + viewport sync so responsive rules run at 390px width
  useEffect(() => {
    if (!isPhoneVariant || !isNearViewport) {
      setMountNode(null);
      setStylesReady(false);
      setContentMounted(false);
      return;
    }
    const iframe = iframeRef.current;
    if (!iframe) return;
    return attachPreviewIframeSync(iframe, 'mobile-preview-body', setMountNode, {
      hideScrollbars: true,
      disableStudioChrome: true,
      onStylesReady: setStylesReady,
    });
  }, [isPhoneVariant, isNearViewport]);

  // Reset scroll offset when previewed template changes or iframe mounts
  useEffect(() => {
    if (!isPhoneVariant) return;
    scrollPosRef.current = 0;
    iframeRef.current?.contentWindow?.scrollTo(0, 0);
  }, [slug, isPhoneVariant, mountNode]);

  // Smoothly auto-scroll full 390px invitation site down while card is hovered/active, rewind smoothly on pause/leave
  useEffect(() => {
    if (!isPhoneVariant || !mountNode) return;
    const iframe = iframeRef.current;
    const win = iframe?.contentWindow;
    const doc = iframe?.contentDocument;
    if (!win || !doc) return;

    let rafId = 0;
    let lastTime = 0;
    let direction = 1;
    let pauseUntil = 0;
    let settledFrames = 0;

    const tick = (now: number) => {
      const se = doc.scrollingElement || doc.documentElement;
      const maxScroll = Math.max(0, (se?.scrollHeight || 0) - virtualMobileHeight);
      if (maxScroll <= 4) {
        if (hovered && settledFrames < 90) {
          settledFrames += 1;
          rafId = window.requestAnimationFrame(tick);
        }
        return;
      }

      if (hovered) {
        if (!lastTime) lastTime = now;
        const dt = Math.min(0.064, (now - lastTime) / 1000);
        lastTime = now;

        if (now < pauseUntil) {
          rafId = window.requestAnimationFrame(tick);
          return;
        }

        const speedPxPerSec = direction > 0 ? 115 : 220;
        const nextTop = scrollPosRef.current + direction * speedPxPerSec * dt;

        if (direction > 0 && nextTop >= maxScroll) {
          scrollPosRef.current = maxScroll;
          win.scrollTo({ top: maxScroll, behavior: 'instant' as ScrollBehavior });
          direction = -1;
          pauseUntil = now + 900;
        } else if (direction < 0 && nextTop <= 0) {
          scrollPosRef.current = 0;
          win.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
          direction = 1;
          pauseUntil = now + 700;
        } else {
          scrollPosRef.current = nextTop;
          win.scrollTo({ top: nextTop, behavior: 'instant' as ScrollBehavior });
        }
        rafId = window.requestAnimationFrame(tick);
      } else if (scrollPosRef.current > 1) {
        const nextBack = Math.max(0, scrollPosRef.current - Math.max(14, scrollPosRef.current * 0.16));
        scrollPosRef.current = nextBack;
        win.scrollTo({ top: nextBack, behavior: 'instant' as ScrollBehavior });
        rafId = window.requestAnimationFrame(tick);
      } else if (scrollPosRef.current !== 0) {
        scrollPosRef.current = 0;
        win.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }
    };

    if (hovered || scrollPosRef.current > 0) {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [hovered, isPhoneVariant, mountNode, virtualMobileHeight, slug]);

  if (!TemplateComponent) {
    const primary = defaultColors?.primary || '#7A1C30';
    const accent = defaultColors?.accent || '#D4AF37';
    const bg = defaultColors?.background || '#0B0F19';
    return (
      <div
        className="relative h-full flex flex-col items-center justify-center p-6 text-center select-none"
        style={{ backgroundColor: bg, color: defaultColors?.text || '#FFFFFF' }}
      >
        <div
          className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl mb-3 shadow-lg border"
          style={{ backgroundColor: primary, borderColor: accent }}
        >
          ✨
        </div>
        <h4 className="font-serif font-bold text-lg mb-1 leading-snug line-clamp-1" style={{ color: accent }}>
          {name}
        </h4>
        <p className="text-xs opacity-70 line-clamp-2">{description || 'Bespoke Celebration Suite'}</p>
        <div className="flex gap-1.5 mt-3">
          <span className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ backgroundColor: primary }} />
          <span className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ backgroundColor: accent }} />
          {defaultColors?.secondary && (
            <span
              className="w-3.5 h-3.5 rounded-full border border-white/20"
              style={{ backgroundColor: defaultColors.secondary }}
            />
          )}
        </div>
      </div>
    );
  }

  const themeVarStyles: React.CSSProperties = {
    ...(defaultColors?.primary
      ? {
          '--burg': defaultColors.primary,
          '--primary': defaultColors.primary,
          '--wine': defaultColors.secondary || defaultColors.accent || defaultColors.primary,
          '--gold': defaultColors.accent || '#D4AF37',
          '--accent': defaultColors.accent || '#D4AF37',
          '--deep': defaultColors.background || '#060A17',
          '--background': defaultColors.background || '#060A17',
          '--ivory': defaultColors.text || '#FAF7F0',
          '--cream': defaultColors.surface || '#0F1A3A',
          '--serif': defaultFonts?.heading ? `'${defaultFonts.heading}', serif` : undefined,
          '--cinzel': defaultFonts?.heading ? `'${defaultFonts.heading}', serif` : undefined,
        }
      : {}),
  } as React.CSSProperties;

  if (isPhoneVariant) {
    const isVisualReady = Boolean(mountNode && stylesReady && contentMounted);
    const placeholderBg = defaultColors?.background || '#FAF8F4';
    const placeholderText = defaultColors?.text || '#0F2D56';
    const placeholderAccent = defaultColors?.accent || '#D4AF37';

    return (
      <div
        ref={viewportWrapperRef}
        data-phone-scroll-viewport="true"
        className="relative w-full h-full overflow-hidden select-none pointer-events-none"
        aria-hidden="true"
        tabIndex={-1}
        style={{
          width: `${frameWidth}px`,
          height: `${frameHeight}px`,
          background: placeholderBg,
        }}
      >
        {isNearViewport ? (
          <>
            {!isVisualReady && (
              <div
                className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center z-10"
                style={{ background: placeholderBg, color: placeholderText }}
              >
                <span
                  className="text-[11px] tracking-[0.22em] uppercase font-semibold mb-1.5"
                  style={{ color: placeholderAccent }}
                >
                  ✦ {name}
                </span>
                <span className="text-[10px] opacity-65 line-clamp-2">
                  {description || 'Bespoke Celebration Suite'}
                </span>
              </div>
            )}
            <iframe
              ref={iframeRef}
              title={`${name} preview`}
              tabIndex={-1}
              aria-hidden="true"
              style={{
                width: `${virtualMobileWidth}px`,
                height: `${virtualMobileHeight}px`,
                border: 'none',
                transform: `scale(${phoneScale})`,
                transformOrigin: 'top left',
                pointerEvents: 'none',
                display: 'block',
                background: placeholderBg,
                opacity: isVisualReady ? 1 : 0,
                transition: 'opacity 180ms ease-out',
              }}
            />
            {mountNode &&
              createPortal(
                <div
                  className="ih-thumbnail-wrapper ih-phone-thumb-stage"
                  style={{
                    ...themeVarStyles,
                    width: '100%',
                    minHeight: `${virtualMobileHeight}px`,
                    overflowX: 'hidden',
                    isolation: 'isolate',
                    pointerEvents: 'none',
                    userSelect: 'none',
                  }}
                >
                  <MotionConfig reducedMotion="always">
                    <ThumbnailErrorBoundary
                      fallback={
                        <div
                          className="w-full h-full flex flex-col items-center justify-center p-10 text-center"
                          style={{
                            minHeight: `${virtualMobileHeight}px`,
                            background: placeholderBg,
                            color: placeholderText,
                          }}
                        >
                          <span
                            className="text-2xl tracking-[0.25em] uppercase font-semibold mb-3"
                            style={{ color: placeholderAccent }}
                          >
                            ✦ {name}
                          </span>
                          <span className="text-sm opacity-75">{description || 'Handcrafted Celebration Suite'}</span>
                        </div>
                      }
                    >
                      <Suspense
                        fallback={
                          <div
                            className="w-full h-full flex flex-col items-center justify-center p-10 text-center"
                            style={{
                              minHeight: `${virtualMobileHeight}px`,
                              background: placeholderBg,
                              color: placeholderText,
                            }}
                          >
                            <span
                              className="text-2xl tracking-[0.25em] uppercase font-semibold mb-3"
                              style={{ color: placeholderAccent }}
                            >
                              ✦ {name}
                            </span>
                            <span className="text-sm opacity-75">{description || 'Handcrafted Celebration Suite'}</span>
                          </div>
                        }
                      >
                        <TemplateComponent data={thumbnailData} />
                        <PortalMountReady
                          slug={`${slug}-${templateComponent || ''}`}
                          iframeRef={iframeRef}
                          onReady={handlePortalContentReady}
                        />
                      </Suspense>
                    </ThumbnailErrorBoundary>
                  </MotionConfig>
                </div>,
                mountNode
              )}
          </>
        ) : (
          <div
            className="w-full h-full flex flex-col items-center justify-center p-5 text-center"
            style={{
              background: placeholderBg,
              color: placeholderText,
            }}
          >
            <span
              className="text-xs tracking-[0.22em] uppercase font-semibold mb-2"
              style={{ color: placeholderAccent }}
            >
              ✦ {name}
            </span>
          </div>
        )}
      </div>
    );
  }

  // Legacy 0.3x card scale mode
  const customStyles: React.CSSProperties = {
    transform: 'scale(0.3)',
    transformOrigin: 'top left',
    width: '333%',
    height: '333%',
    isolation: 'isolate',
    ...themeVarStyles,
  };

  return (
    <div
      className="relative h-full overflow-hidden pointer-events-none ih-thumbnail-wrapper"
      aria-hidden="true"
      tabIndex={-1}
      style={customStyles}
    >
      <div
        className="absolute inset-0"
        style={{
          pointerEvents: 'none',
          userSelect: 'none',
        }}
      >
        <Suspense
          fallback={
            <div
              className="w-full h-full flex flex-col items-center justify-center p-16 text-center"
              style={{
                background: defaultColors?.background || '#14111E',
                color: defaultColors?.text || '#FAF7F0',
              }}
            >
              <span
                className="text-4xl tracking-[0.3em] uppercase font-semibold mb-4"
                style={{ color: defaultColors?.accent || '#D4AF37' }}
              >
                ✦ {name}
              </span>
              <span className="text-2xl opacity-75">{description || 'Handcrafted Celebration Suite'}</span>
            </div>
          }
        >
          <TemplateComponent data={thumbnailData} />
        </Suspense>
      </div>
      <div className="absolute inset-0 bg-transparent" style={{ pointerEvents: 'none' }} />
    </div>
  );
});

TemplateThumbnail.displayName = 'TemplateThumbnail';

export default TemplateThumbnail;
