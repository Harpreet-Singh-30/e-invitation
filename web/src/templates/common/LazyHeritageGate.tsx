import { Component, Suspense, lazy, type ReactNode } from 'react';
import {
  HeritageGateFallback,
  type HeritageProclamationInfo,
} from './HeritageGateFallback';
import { HERITAGE_GATE_THEMES } from './heritageGateThemes';

const LazyHeritageOpeningGate = lazy(() => import('./HeritageOpeningGate'));

class GateErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

interface LazyHeritageGateProps {
  themeKey: keyof typeof HERITAGE_GATE_THEMES;
  proclamation: HeritageProclamationInfo;
  openCtaLabel?: string;
  isOpening?: boolean;
  hasWatermark?: boolean;
  onStartAudio?: () => void;
  onComplete: () => void;
}

/**
 * Shared lazy-loaded wrapper with instant fallback & error boundary so any
 * wedding template can adopt a bespoke photorealistic opening experience cleanly.
 */
export function LazyHeritageGate({
  themeKey,
  proclamation,
  openCtaLabel = 'Open Invitation',
  isOpening = false,
  hasWatermark = false,
  onStartAudio,
  onComplete,
}: LazyHeritageGateProps) {
  const config = HERITAGE_GATE_THEMES[themeKey];
  if (!config) return null;

  const fallbackGate = (
    <HeritageGateFallback
      proclamation={proclamation}
      openCtaLabel={openCtaLabel}
      isOpening={isOpening}
      onOpen={() => {
        onStartAudio?.();
        onComplete();
      }}
      hasWatermark={hasWatermark}
      palette={config.palette}
    />
  );

  return (
    <GateErrorBoundary fallback={fallbackGate}>
      <Suspense fallback={fallbackGate}>
        <LazyHeritageOpeningGate
          config={config}
          proclamation={proclamation}
          openCtaLabel={openCtaLabel}
          hasWatermark={hasWatermark}
          onStartAudio={onStartAudio}
          onComplete={onComplete}
        />
      </Suspense>
    </GateErrorBoundary>
  );
}

/**
 * Extracts dynamic proclamation details from a `useMasterWeddingState` hook instance.
 */
export function buildMasterProclamation(
  s: any,
  data: any,
  defaultEyebrow: string
): HeritageProclamationInfo {
  const events: any[] = Array.isArray(s.visibleEvents) ? s.visibleEvents : [];
  const rawWeddingDate = String(s.weddingDate || '').split('T')[0];
  const primaryEvent =
    events.find(
      (ev) =>
        (rawWeddingDate && String(ev.eventDate || ev.date || '').startsWith(rawWeddingDate)) ||
        String(ev.eventArtwork || '').toLowerCase() === 'wedding'
    ) ||
    events[0] ||
    null;

  const effectiveDate = s.weddingDate || primaryEvent?.eventDate || primaryEvent?.date || '';
  const dateText = s.isNonEmpty(effectiveDate) ? s.formatFriendlyDate(effectiveDate, s.lang) : '';
  const timeText = primaryEvent ? s.formatEventTimeRange(primaryEvent) : '';

  const rawVenueName = primaryEvent ? primaryEvent.venueName || primaryEvent.venue || '' : '';
  const rawVenueCity = primaryEvent
    ? primaryEvent.addressLocked
      ? primaryEvent.venueAreaPublic || primaryEvent.venueCity || s.weddingCity
      : primaryEvent.venueCity || s.weddingCity
    : s.weddingCity;

  const venueParts = [
    rawVenueName,
    rawVenueCity && !String(rawVenueName).toLowerCase().includes(String(rawVenueCity).toLowerCase())
      ? rawVenueCity
      : '',
  ].filter(s.isNonEmpty);

  const heroCfg = s.heroCfg || {};
  return {
    blessingLine: s.isNonEmpty(heroCfg.blessing_line) ? String(heroCfg.blessing_line) : '',
    eyebrowLine: s.isNonEmpty(heroCfg.intro_line) ? String(heroCfg.intro_line) : defaultEyebrow,
    p1: String(s.p1 || ''),
    p2: String(s.p2 || ''),
    initial1: s.unicodeInitial(s.p1, 'A'),
    initial2: s.p2 ? s.unicodeInitial(s.p2, 'M') : '',
    tagline: String(heroCfg.tagline || data?.couple?.tagline || ''),
    dateText,
    timeText,
    venueText: venueParts.join(', '),
  };
}

