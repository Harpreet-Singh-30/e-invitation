export interface HeritageProclamationInfo {
  blessingLine: string;
  eyebrowLine: string;
  p1: string;
  p2: string;
  initial1: string;
  initial2: string;
  tagline: string;
  dateText: string;
  timeText: string;
  venueText: string;
}

export interface HeritageFallbackPalette {
  variant: 'light-alcove' | 'dark-alcove';
  primaryInk: string;
  secondaryInk: string;
  accentGold: string;
  sealBg: string;
  sealText: string;
  surfaceBg?: string;
}

interface HeritageGateFallbackProps {
  proclamation: HeritageProclamationInfo;
  openCtaLabel: string;
  isOpening: boolean;
  onOpen: () => void;
  hasWatermark?: boolean;
  palette?: HeritageFallbackPalette;
}

/**
 * Lightweight accessible cover card shown immediately while the lazy-loaded
 * photorealistic opening stage loads, or as an automatic fallback if imagery fails.
 */
export function HeritageGateFallback({
  proclamation,
  openCtaLabel,
  isOpening,
  onOpen,
  hasWatermark = false,
  palette,
}: HeritageGateFallbackProps) {
  const { blessingLine, eyebrowLine, p1, p2, initial1, initial2, tagline, dateText, timeText, venueText } =
    proclamation;

  const isDark = palette?.variant === 'dark-alcove';
  const accent = palette?.accentGold || '#B8860B';
  const primaryInk = palette?.primaryInk || (isDark ? '#FAF5EA' : '#5F161D');
  const secondaryInk = palette?.secondaryInk || (isDark ? '#D5CAB8' : '#4E3930');
  const cardBg = palette?.surfaceBg || (isDark ? '#0D1524' : '#FBF6EC');
  const outerBg = isDark ? '#070B14' : '#24140E';

  return (
    <section
      className={`hg-fallback-gate ${isOpening ? 'is-opening' : ''}`}
      style={{ backgroundColor: outerBg }}
      role="dialog"
      aria-modal="true"
      aria-label="Wedding Invitation Cover"
    >
      <div
        className={`hg-fallback-card ${hasWatermark ? 'has-watermark' : ''}`}
        style={{
          backgroundColor: cardBg,
          borderColor: accent,
          color: primaryInk,
        }}
      >
        <div
          className="hg-fallback-seal"
          style={{
            backgroundColor: palette?.sealBg || '#7D1922',
            color: palette?.sealText || '#FAE5A5',
            borderColor: accent,
          }}
          aria-hidden="true"
        >
          {initial1}
          {initial2 ? `&${initial2}` : ''}
        </div>

        {blessingLine && (
          <p className="hg-fallback-blessing" style={{ color: accent }}>
            {blessingLine}
          </p>
        )}
        <p className="hg-fallback-eyebrow" style={{ color: secondaryInk }}>
          {eyebrowLine || 'Wedding Invitation'}
        </p>

        <h1 className="hg-fallback-names" style={{ color: primaryInk }}>
          {p1}
          {p2 ? (
            <>
              {' '}
              <span className="hg-fallback-amp" style={{ color: accent }}>
                &amp;
              </span>{' '}
              {p2}
            </>
          ) : null}
        </h1>

        {(dateText || timeText || venueText) && (
          <div className="hg-fallback-meta" style={{ borderColor: `${accent}4D`, color: secondaryInk }}>
            {dateText && <p className="hg-fallback-date" style={{ color: primaryInk }}>{dateText}</p>}
            {timeText && <p className="hg-fallback-time">{timeText}</p>}
            {venueText && <p className="hg-fallback-venue">{venueText}</p>}
          </div>
        )}

        {tagline && (
          <p className="hg-fallback-tagline" style={{ color: secondaryInk }}>
            &ldquo;{tagline}&rdquo;
          </p>
        )}

        <button
          type="button"
          onClick={onOpen}
          disabled={isOpening}
          className="hg-fallback-btn"
          style={{
            backgroundColor: palette?.sealBg || accent,
            color: palette?.sealText || '#FFFFFF',
            borderColor: accent,
          }}
        >
          {openCtaLabel || 'Open Invitation'}
        </button>
      </div>
    </section>
  );
}

export default HeritageGateFallback;

