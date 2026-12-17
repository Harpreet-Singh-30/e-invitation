import '@fontsource/cinzel/600.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import './art-deco-noir.css';
import type { GalleryImage, TemplateData, TemplateProps, WeddingEvent } from './types';
import { LazyHeritageGate } from '../common/LazyHeritageGate';
import { Hero } from './components/Hero';
import { MusicToggle } from './components/MusicToggle';
import { GallerySection } from './components/Gallery';
import {
  ClosingSection,
  CountdownSection,
  ItinerarySection,
  MessageSection,
  StorySection,
  VenueSection,
} from './components/Sections';
import type { VenueInfo } from './components/Sections';
import { usePrefersReducedMotion, useScrollLock, useSmoothScroll } from './lib/hooks';
import { resolveTrack } from './lib/tracks';
import { extractFooterSocialLinks } from '../common/FooterSocialLinks';
import { resolveTemplateImagePosition, safeHref } from '../common/invitationRuntime';
import {
  formatClock,
  formatLongDate,
  parseDate,
  sortKey,
  toTimestamp,
} from './lib/time';

export type {
  Couple,
  CoupleStory,
  GalleryImage,
  MusicSettings,
  StoryChapter,
  TemplateData,
  TemplateProps,
  WeddingEvent,
} from './types';

type Phase = 'closed' | 'opening' | 'open';

const clean = (value: string | undefined): string => (value ?? '').trim();

function initialOf(name: string): string {
  const first = Array.from(clean(name))[0];
  return first ? first.toUpperCase() : '';
}

function mapLinkFor(event: WeddingEvent): string {
  const given = clean(event.mapLink);
  if (given) return given;
  const query = [clean(event.venueName), clean(event.venueAddress)].filter(Boolean).join(', ');
  return query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : '';
}

function pickCountdownTarget(events: WeddingEvent[]): { event: WeddingEvent; at: number } | null {
  const dated = events
    .map((event) => ({ event, at: toTimestamp(event.eventDate, event.startTime, event.timeZone) }))
    .filter((entry): entry is { event: WeddingEvent; at: number } => entry.at !== null)
    .sort((a, b) => a.at - b.at);
  if (dated.length === 0) return null;
  const now = Date.now();
  return dated.find((entry) => entry.at > now) ?? dated[dated.length - 1];
}

function scrollToSection(root: HTMLElement | null, key: string, reduced: boolean): void {
  if (!root) return;
  const target = root.querySelector<HTMLElement>(`[data-section="${key}"]`);
  if (!target) return;
  target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
}

export default function ArtDecoNoirTemplate({ data }: TemplateProps) {
  const isThumb = Boolean((data as any)?._isThumbnail);
  const root = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const skipGate = Boolean(isThumb || (data as any)?.previewOpened || (data as any)?.options?.intro === false);
  const [phase, setPhase] = useState<Phase>(skipGate ? 'open' : 'closed');
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (isThumb) return;
    if ((data as any)?.previewOpened !== undefined) {
      setPhase(skipGate ? 'open' : 'closed');
    }
  }, [isThumb, skipGate, (data as any)?.previewOpened]);

  useScrollLock(!isThumb && phase !== 'open', root);
  useSmoothScroll(!reduced && !isThumb, root);

  const model = useMemo(() => buildModel(data), [data]);
  const leadEvent = useMemo(() => {
    const valid = (data.events ?? [])
      .filter((e) => parseDate(e.eventDate) !== null)
      .slice()
      .sort((a, b) => sortKey(a) - sortKey(b));
    return valid[0];
  }, [data.events]);

  useEffect(() => {
    const doc = root.current?.ownerDocument ?? document;
    const win = doc.defaultView ?? window;
    const onScroll = () => setScrolled(win.scrollY > 48);
    onScroll();
    win.addEventListener('scroll', onScroll, { passive: true });
    return () => win.removeEventListener('scroll', onScroll);
  }, []);

  const go = (key: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    scrollToSection(root.current, key, reduced);
  };

  const classes = ['ih-art-deco-noir'];
  if (phase === 'closed') classes.push('is-closed');
  if (phase !== 'closed') classes.push('is-revealed');
  if (phase === 'open') classes.push('is-open');
  if (reduced || isThumb) classes.push('is-reduced');

  const custom = ((data as any)?.customFieldsJson || {}) as Record<string, any>;
  const rawTheme = String((data as any)?.themePresetKey || custom.settings?.theme_color || 'maroon-gold');
  const adnTheme = ['royal-blue-silver', 'emerald-champagne', 'blush-rosegold'].includes(rawTheme) ? rawTheme : undefined;
  const heroCfg = custom.hero || {};
  const countdownCfg = custom.countdown || {};
  const welcomeCfg = custom.welcome || {};
  const storyCfg = custom.story || {};
  const eventsCfg = custom.events_section || {};
  const galleryCfg = custom.gallery || {};
  const footerCfg = custom.footer || {};
  const socialLinks = extractFooterSocialLinks(footerCfg, safeHref);
  const footerDisplayNames = clean(footerCfg.footer_names) || `${model.first} & ${model.second}`;

  return (
    <div ref={root} className={classes.join(' ')} data-phase={phase} data-theme={adnTheme}>
      {phase !== 'open' ? (
        <LazyHeritageGate
          themeKey="art-deco-noir"
          proclamation={{
            blessingLine: clean(heroCfg.blessing_line),
            eyebrowLine:
              clean(heroCfg.greeting) ||
              ((data as any)?.occasionType
                ? `${String((data as any).occasionType).replace('_', ' ')} celebration`
                : 'Together With Their Families'),
            p1: model.first,
            p2: model.second,
            initial1: model.initials[0] || 'A',
            initial2: model.initials[1] || '',
            tagline: model.tagline,
            dateText: model.heroDate,
            timeText: leadEvent ? formatClock(leadEvent.startTime) : '',
            venueText: model.heroVenue,
          }}
          openCtaLabel="Open the invitation"
          hasWatermark={Boolean((data as any)?.isPreview && (data as any)?.previewWatermark !== '')}
          onComplete={() => {
            setPhase('open');
            const title = root.current?.querySelector<HTMLElement>('#adn-hero-title');
            title?.focus({ preventScroll: true });
          }}
        />
      ) : null}

      <header className={`adn-bar${scrolled ? ' is-scrolled' : ''}`}>
        <a className="adn-bar__mark" href="#top" onClick={go('top')} aria-label="Back to the top">
          <span>{model.initials[0]}</span>
          <i aria-hidden="true" />
          <span>{model.initials[1]}</span>
        </a>
        <nav className="adn-bar__nav" aria-label="Invitation sections">
          {model.nav.map((item) => (
            <a key={item.key} href={`#${item.key}`} onClick={go(item.key)}>
              {item.label}
            </a>
          ))}
        </nav>
        {model.track ? <MusicToggle track={model.track} /> : <span />}
      </header>

      <main>
        <Hero
          first={model.first}
          second={model.second}
          eyebrow={clean(heroCfg.greeting) || clean(heroCfg.blessing_line) || undefined}
          hashtag={clean(heroCfg.hashtag) || undefined}
          tagline={model.tagline}
          image={model.heroImage}
          imagePosition={resolveTemplateImagePosition(custom, ['hero.hero_photo', model.heroImage], '50% 20%')}
          dateLine={model.heroDate}
          venueLine={model.heroVenue}
        />
        {model.message ? (
          <MessageSection
            message={model.message}
            title={clean(welcomeCfg.welcome_title) || undefined}
            closingNote={clean(welcomeCfg.closing_note) || undefined}
          />
        ) : null}
        {data.story && Array.isArray(data.story.chapters) && data.story.chapters.length > 0 ? (
          <StorySection
            story={data.story}
            title={clean(storyCfg.story_title) || undefined}
            subtitle={clean(storyCfg.story_subtitle) || undefined}
          />
        ) : null}
        {model.countdown ? (
          <CountdownSection
            target={model.countdown.at}
            eventLabel={model.countdown.label}
            whenLabel={model.countdown.when}
            heading={clean(countdownCfg.countdown_label) || undefined}
            afterMessage={clean(countdownCfg.after_event_message) || undefined}
          />
        ) : null}
        <ItinerarySection
          groups={model.groups}
          title={clean(eventsCfg.events_title) || undefined}
          subtitle={clean(eventsCfg.events_subtitle) || undefined}
        />
        <GallerySection
          images={model.gallery}
          title={clean(galleryCfg.gallery_title) || undefined}
          subtitle={clean(galleryCfg.gallery_subtitle) || undefined}
        />
        <VenueSection venues={model.venues} />
      </main>

      <ClosingSection
        initials={model.initials}
        names={footerDisplayNames}
        dateLabel={model.closingDate}
        message={clean(footerCfg.footer_message) || undefined}
        socialLinks={socialLinks}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */

function buildModel(data: TemplateData) {
  const groom = clean(data.couple?.groom);
  const bride = clean(data.couple?.bride);
  const brideFirst = data.couple?.nameOrder === 'bride-first';
  const first = brideFirst ? bride : groom;
  const second = brideFirst ? groom : bride;

  const events = (data.events ?? [])
    .map((ev: any, origIndex: number) =>
      ev
        ? {
            ...ev,
            imagePosition: resolveTemplateImagePosition(
              (data as any)?.customFieldsJson,
              [
                ev.id ? `events.id.${ev.id}.event_poster_image` : null,
                `events.${typeof ev._origIndex === 'number' ? ev._origIndex : origIndex}.event_poster_image`,
                ev.posterImageUrl,
              ],
              '50% 25%'
            ),
          }
        : ev
    )
    .filter((e) => parseDate(e.eventDate) !== null)
    .slice()
    .sort((a, b) => sortKey(a) - sortKey(b));

  // Itinerary: group by calendar day.
  const groups: Array<{ date: string; events: WeddingEvent[] }> = [];
  events.forEach((event) => {
    const date = event.eventDate.slice(0, 10);
    const last = groups[groups.length - 1];
    if (last && last.date === date) last.events.push(event);
    else groups.push({ date, events: [event] });
  });

  // Venues: one card per distinct venue, listing the events held there.
  const venueMap = new Map<string, VenueInfo>();
  events.forEach((event) => {
    const name = clean(event.venueName);
    const address = clean(event.venueAddress);
    if (!name && !address) return;
    const key = `${name.toLowerCase()}|${address.toLowerCase()}`;
    const entry = venueMap.get(key) ?? { key, name: name || address, address: name ? address : '', mapLink: mapLinkFor(event), events: [] };
    entry.events.push({ time: formatClock(event.startTime), title: event.title || name });
    venueMap.set(key, entry);
  });
  const venues = Array.from(venueMap.values());

  const target = pickCountdownTarget(events);
  const countdown = target
    ? {
        at: target.at,
        label: target.event.title || target.event.venueName || 'the wedding',
        when: `${formatLongDate(target.event.eventDate)}, ${formatClock(target.event.startTime)}`,
      }
    : null;

  const lead = events[0];
  const gallery: GalleryImage[] = (data.gallery ?? [])
    .filter((g) => clean(g?.src))
    .map((g: any, idx: number) => ({
      ...g,
      imagePosition: resolveTemplateImagePosition(
        (data as any)?.customFieldsJson,
        [
          g.id ? `gallery.photos.id.${g.id}.image` : null,
          `gallery.photos.${typeof g._origIndex === 'number' ? g._origIndex : idx}.image`,
          `gallery.photos.${idx}.image`,
          g.src,
        ],
        '50% 25%'
      ),
    }));
  const track = data.music?.enabled ? resolveTrack(data.music.url || data.music.trackId) : null;

  const nav: Array<{ key: string; label: string }> = [];
  if (clean(data.message)) nav.push({ key: 'invitation', label: 'Invitation' });
  if (data.story && Array.isArray(data.story.chapters) && data.story.chapters.length > 0) nav.push({ key: 'story', label: 'Story' });
  if (countdown) nav.push({ key: 'countdown', label: 'Countdown' });
  if (groups.length > 0) nav.push({ key: 'itinerary', label: 'Itinerary' });
  if (gallery.length > 0) nav.push({ key: 'gallery', label: 'Gallery' });
  if (venues.length > 0) nav.push({ key: 'venue', label: 'Venue' });

  const shortDate = lead ? formatLongDate(lead.eventDate) : '';
  return {
    first,
    second,
    initials: [initialOf(first), initialOf(second)] as [string, string],
    tagline: clean(data.couple?.tagline),
    heroImage: clean(data.heroImage),
    heroDate: shortDate,
    heroVenue: lead ? clean(lead.venueName) : '',
    gateDate: shortDate,
    closingDate: shortDate,
    message: clean(data.message),
    groups,
    venues,
    countdown,
    gallery,
    track,
    nav,
  };
}
