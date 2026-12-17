import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  HeritageGateFallback,
  type HeritageFallbackPalette,
  type HeritageProclamationInfo,
} from './HeritageGateFallback';
import './HeritageOpeningGate.css';

export type HeritageOpeningMode = 'doors' | 'envelope' | 'card' | 'gatefold' | 'video';

export interface HeritageGateAssets {
  closedImg: string;
  openImg: string;
  leftLeafImg?: string;
  rightLeafImg?: string;
  foregroundMaskImg?: string;
  flapImg?: string;
  videoSrc?: string;
}

export interface HeritageGateThemeConfig {
  id: string;
  label: string;
  mode: HeritageOpeningMode;
  assets: HeritageGateAssets;
  portalBox?: { leftPct: number; topPct: number; widthPct: number; heightPct: number };
  envelopeBox?: {
    flapLeftPct: number;
    flapTopPct: number;
    flapWidthPct: number;
    flapHeightPct: number;
    cardTopPct: number;
    cardLeftPct: number;
    cardWidthPct: number;
    cardHeightPct: number;
    sealTopPct: number;
  };
  alcoveBox?: { topPct: number; leftPct: number; rightPct: number; bottomPct: number };
  lamps?: Array<{ leftPct: number; topPct: number; sizeRatio?: number; color?: string }>;
  palette: HeritageFallbackPalette & {
    ctaOuterGradient: string;
    ctaInnerGradient: string;
    ctaText: string;
    ctaBorder: string;
    bloomTint: string;
    closedNamesColor?: string;
    closedBlessingColor?: string;
    closedCrestTopPct?: number;
    closedCtaBottomPct?: number;
    hideSealBadge?: boolean;
    petalFlavor:
      | 'jasmine-rose'
      | 'marigold-jasmine'
      | 'crimson-gold'
      | 'blush-sage'
      | 'starlight-gold'
      | 'ivory-pearl';
    displayFont?: string;
    eyebrowFont?: string;
  };
}

interface HeritageOpeningGateProps {
  config: HeritageGateThemeConfig;
  proclamation: HeritageProclamationInfo;
  openCtaLabel?: string;
  hasWatermark?: boolean;
  onStartAudio?: () => void;
  onComplete: () => void;
}

interface BoxMetrics {
  stageW: number;
  stageH: number;
  isDesktopFramed: boolean;
}

type RevealStage = 'idle' | 'opening' | 'revealed';

const STAGE_ASPECT = 9 / 16;

const PETAL_PRESETS = [
  { left: '16%', size: 10, duration: '7.4s', delay: '-1.2s', drift: '18px' },
  { left: '28%', size: 8, duration: '8.6s', delay: '-3.8s', drift: '-22px' },
  { left: '42%', size: 11, duration: '6.9s', delay: '-2.1s', drift: '14px' },
  { left: '57%', size: 9, duration: '8.1s', delay: '-5.4s', drift: '-16px' },
  { left: '71%', size: 10, duration: '7.7s', delay: '-0.7s', drift: '20px' },
  { left: '84%', size: 8, duration: '9.0s', delay: '-4.3s', drift: '-19px' },
] as const;

function usePrefersReducedMotion(targetRef: { current: HTMLElement | null }): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const win = targetRef.current?.ownerDocument?.defaultView || window;
    const mq = win.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    setReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, [targetRef]);

  return reduced;
}

/**
 * Unified 9:16 photorealistic layered opening gate engine supporting carved doorway
 * reveals, wax-sealed envelopes, hardcover couture folios, gatefolds, and native video.
 */
export function HeritageOpeningGate({
  config,
  proclamation,
  openCtaLabel = 'Open Invitation',
  hasWatermark = false,
  onStartAudio,
  onComplete,
}: HeritageOpeningGateProps) {
  const gateRef = useRef<HTMLElement>(null);
  const stageBoxRef = useRef<HTMLDivElement>(null);
  const openBackdropRef = useRef<HTMLImageElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const reducedMotion = usePrefersReducedMotion(gateRef);
  const [stage, setStage] = useState<RevealStage>('idle');
  const [isExiting, setIsExiting] = useState(false);
  const [assetError, setAssetError] = useState(false);

  const [boxMetrics, setBoxMetrics] = useState<BoxMetrics>({
    stageW: 410,
    stageH: 728,
    isDesktopFramed: false,
  });

  const revealTimerRef = useRef<number | null>(null);
  const autoAdvanceTimerRef = useRef<number | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const completedRef = useRef(false);

  const clearAllTimers = useCallback(() => {
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearAllTimers(), [clearAllTimers]);

  // Lock background document scroll cleanly while gate overlay is active
  useEffect(() => {
    const doc = gateRef.current?.ownerDocument || document;
    const prevHtmlOverflow = doc.documentElement.style.overflow;
    const prevBodyOverflow = doc.body.style.overflow;
    doc.documentElement.style.overflow = 'hidden';
    doc.body.style.overflow = 'hidden';
    return () => {
      doc.documentElement.style.overflow = prevHtmlOverflow;
      doc.body.style.overflow = prevBodyOverflow;
    };
  }, []);

  // Measure container box so the 9:16 theatrical stage scales seamlessly from 360px phones to 4K monitors
  useEffect(() => {
    const el = gateRef.current;
    if (!el) return;

    const updateMetrics = () => {
      const rect = el.getBoundingClientRect();
      const cw = Math.max(300, rect.width || el.clientWidth || 360);
      const ch = Math.max(480, rect.height || el.clientHeight || 640);
      const isDesktopFramed = cw >= ch * 0.68;

      if (isDesktopFramed) {
        const idealW = Math.round(ch * STAGE_ASPECT);
        const stageW = Math.min(cw - 48, Math.max(320, idealW));
        setBoxMetrics({ stageW, stageH: ch, isDesktopFramed: true });
      } else {
        const minWForAspect = Math.round(ch * STAGE_ASPECT);
        const stageW = Math.max(cw, minWForAspect);
        setBoxMetrics({ stageW, stageH: ch, isDesktopFramed: false });
      }
    };

    updateMetrics();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateMetrics) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);

  // Subtle GPU pointer parallax inside the theatrical stage
  useEffect(() => {
    if (reducedMotion || assetError) return;
    const el = stageBoxRef.current;
    if (!el) return;

    const handleMove = (ev: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((ev.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((ev.clientY - rect.top) / rect.height - 0.5) * 2;
      const maxPx = stage === 'idle' ? 5 : 9;
      el.style.setProperty('--hg-px', `${(-nx * maxPx).toFixed(2)}px`);
      el.style.setProperty('--hg-py', `${(-ny * (maxPx * 0.55)).toFixed(2)}px`);
    };

    const handleReset = () => {
      el.style.setProperty('--hg-px', '0px');
      el.style.setProperty('--hg-py', '0px');
    };

    el.addEventListener('pointermove', handleMove, { passive: true });
    el.addEventListener('pointerleave', handleReset);
    return () => {
      el.removeEventListener('pointermove', handleMove);
      el.removeEventListener('pointerleave', handleReset);
    };
  }, [assetError, reducedMotion, stage]);

  const finishOpening = useCallback(
    (fadeMs = 480) => {
      if (completedRef.current) return;
      completedRef.current = true;
      clearAllTimers();
      setIsExiting(true);
      exitTimerRef.current = window.setTimeout(() => {
        onComplete();
      }, fadeMs);
    },
    [clearAllTimers, onComplete]
  );

  const handleOpenSequence = useCallback(() => {
    if (completedRef.current) return;
    onStartAudio?.();
    if (reducedMotion) {
      finishOpening(220);
      return;
    }
    if (stage !== 'idle') return;
    setStage('opening');

    if (config.mode === 'video' && videoRef.current) {
      videoRef.current.currentTime = 0;
      void videoRef.current.play().catch(() => {
        /* fallback safely handled by timers */
      });
    }

    const revealMs = config.mode === 'envelope' ? 1850 : 2000;
    revealTimerRef.current = window.setTimeout(() => {
      setStage('revealed');
      autoAdvanceTimerRef.current = window.setTimeout(() => {
        finishOpening(520);
      }, 3000);
    }, revealMs);
  }, [config.mode, finishOpening, onStartAudio, reducedMotion, stage]);

  const handleSkip = useCallback(() => {
    onStartAudio?.();
    finishOpening(240);
  }, [finishOpening, onStartAudio]);

  const handleReplay = useCallback(() => {
    clearAllTimers();
    completedRef.current = false;
    setIsExiting(false);
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
    setStage('idle');
  }, [clearAllTimers]);

  useEffect(() => {
    const doc = gateRef.current?.ownerDocument || document;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && stage !== 'idle') {
        handleSkip();
      }
    };
    doc.addEventListener('keydown', onKeyDown);
    return () => doc.removeEventListener('keydown', onKeyDown);
  }, [handleSkip, stage]);

  const portalBox = config.portalBox || { leftPct: 15.5, topPct: 14.5, widthPct: 69, heightPct: 71 };
  const alcoveBox = config.alcoveBox || { topPct: 33.5, leftPct: 28, rightPct: 28, bottomPct: 29 };
  const envBox = config.envelopeBox || {
    flapLeftPct: 15,
    flapTopPct: 25,
    flapWidthPct: 70,
    flapHeightPct: 25,
    cardTopPct: 20,
    cardLeftPct: 19,
    cardWidthPct: 62,
    cardHeightPct: 50,
    sealTopPct: 49,
  };

  const { palette, assets, mode } = config;
  const isDarkAlcove = palette.variant === 'dark-alcove';

  const inlineThemeVars = useMemo(
    () =>
      ({
        width: `${boxMetrics.stageW}px`,
        height: `${boxMetrics.stageH}px`,
        '--hg-stage-w': `${boxMetrics.stageW}px`,
        '--hg-stage-h': `${boxMetrics.stageH}px`,
        '--hg-primary-ink': palette.primaryInk,
        '--hg-secondary-ink': palette.secondaryInk,
        '--hg-accent-gold': palette.accentGold,
        '--hg-seal-bg': palette.sealBg,
        '--hg-seal-text': palette.sealText,
        '--hg-cta-outer': palette.ctaOuterGradient,
        '--hg-cta-inner': palette.ctaInnerGradient,
        '--hg-cta-text': palette.ctaText,
        '--hg-cta-border': palette.ctaBorder,
        '--hg-bloom-tint': palette.bloomTint,
        '--hg-closed-names': palette.closedNamesColor || '#fffaf0',
        '--hg-closed-blessing': palette.closedBlessingColor || '#fae4a8',
        '--hg-display-font': palette.displayFont || "'Cormorant Garamond', Georgia, serif",
        '--hg-eyebrow-font': palette.eyebrowFont || "'Cinzel', Georgia, serif",
      }) as React.CSSProperties,
    [boxMetrics.stageH, boxMetrics.stageW, palette]
  );

  if (assetError) {
    return (
      <HeritageGateFallback
        proclamation={proclamation}
        openCtaLabel={openCtaLabel}
        isOpening={isExiting}
        onOpen={() => {
          onStartAudio?.();
          finishOpening(350);
        }}
        hasWatermark={hasWatermark}
        palette={palette}
      />
    );
  }

  const { blessingLine, eyebrowLine, p1, p2, initial1, initial2, tagline, dateText, timeText, venueText } =
    proclamation;
  const isLongNames = p1.length + p2.length >= 19;
  const isIdle = stage === 'idle';
  const isOpeningOrRevealed = stage === 'opening' || stage === 'revealed';
  const isRevealed = stage === 'revealed';

  const proclamationBlock = (
    <div
      className={`hg-proclamation ${isDarkAlcove ? 'is-dark-alcove' : 'is-light-alcove'} ${
        mode === 'envelope' ? 'is-inside-card' : ''
      } ${isLongNames ? 'is-long-names' : ''}`}
      style={
        mode === 'envelope'
          ? undefined
          : {
              top: `${alcoveBox.topPct}%`,
              left: `${alcoveBox.leftPct}%`,
              right: `${alcoveBox.rightPct}%`,
              bottom: `${alcoveBox.bottomPct}%`,
            }
      }
      aria-live="polite"
    >
      {blessingLine && <p className="hg-alcove-blessing">{blessingLine}</p>}
      <p className="hg-alcove-eyebrow">{eyebrowLine || 'Wedding Invitation'}</p>
      <h2 className="hg-alcove-names">
        {p1}
        {p2 ? (
          <>
            <span className="hg-alcove-amp"> &amp; </span>
            {p2}
          </>
        ) : null}
      </h2>
      <div className="hg-alcove-rule" aria-hidden="true">
        <span />
        <i />
        <span />
      </div>
      {(dateText || timeText || venueText) && (
        <div className="hg-alcove-details">
          {dateText && <p className="hg-alcove-date">{dateText}</p>}
          {timeText && <p className="hg-alcove-time">{timeText}</p>}
          {venueText && <p className="hg-alcove-venue">{venueText}</p>}
        </div>
      )}
    </div>
  );

  return (
    <section
      ref={gateRef}
      className={`hg-gate hg-mode-${mode} ${isDarkAlcove ? 'is-dark-alcove' : 'is-light-alcove'} ${
        isOpeningOrRevealed ? 'is-opening' : ''
      } ${isRevealed ? 'is-revealed' : ''} ${isExiting ? 'is-exiting' : ''}`}
      data-hg-theme={config.id}
      role="dialog"
      aria-modal="true"
      aria-label={`${config.label} Wedding Cover`}
    >
      {/* Desktop Blurred Ambient Mirror Frame */}
      <div className="hg-ambient-backdrop" aria-hidden="true">
        <img
          src={isOpeningOrRevealed ? assets.openImg : assets.closedImg}
          alt=""
          className="hg-ambient-backdrop-img"
        />
        <div className="hg-ambient-veil" />
        {boxMetrics.isDesktopFramed && (
          <>
            <div className="hg-ambient-rail is-left" style={{ background: palette.accentGold }} />
            <div className="hg-ambient-rail is-right" style={{ background: palette.accentGold }} />
          </>
        )}
      </div>

      {/* Centered 9:16 Photorealistic Theatrical Stage */}
      <div
        ref={stageBoxRef}
        className={`hg-stage ${boxMetrics.isDesktopFramed ? 'is-framed' : 'is-fullbleed'}`}
        style={inlineThemeVars}
      >
        {/* Base Layer: Open Inner Sanctuary / Courtyard / Tabletop */}
        <img
          ref={openBackdropRef}
          src={assets.openImg}
          alt=""
          className="hg-layer-open"
          onError={() => setAssetError(true)}
          aria-hidden="true"
        />

        {/* Optional Native MP4/WebM Video Layer */}
        {mode === 'video' && assets.videoSrc && (
          <video
            ref={videoRef}
            src={assets.videoSrc}
            poster={assets.closedImg}
            muted
            playsInline
            preload="metadata"
            className="hg-layer-video"
            onError={() => setAssetError(true)}
          />
        )}

        {/* Warm Light Bloom on Threshold Release */}
        <div className="hg-dawn-bloom" aria-hidden="true" />

        {/* Mechanic 1: DOORS / GATEFOLD / BOOK CARD */}
        {(mode === 'doors' || mode === 'gatefold' || mode === 'card') && (
          <>
            {mode === 'gatefold' && (
              <img
                src={assets.closedImg}
                alt=""
                className="hg-layer-env-closed-bg"
                onError={() => setAssetError(true)}
                aria-hidden="true"
              />
            )}
            {proclamationBlock}

            <div
              className="hg-portal-perspective"
              style={{
                left: `${portalBox.leftPct}%`,
                top: `${portalBox.topPct}%`,
                width: `${portalBox.widthPct}%`,
                height: `${portalBox.heightPct}%`,
              }}
              onClick={isIdle ? handleOpenSequence : undefined}
              aria-hidden="true"
            >
              {mode === 'card' ? (
                <div className="hg-leaf hg-leaf-single">
                  <img
                    src={assets.leftLeafImg || assets.closedImg}
                    alt=""
                    className="hg-leaf-img"
                    onError={() => setAssetError(true)}
                  />
                  <div className="hg-leaf-shadow" />
                </div>
              ) : (
                <>
                  <div className="hg-leaf hg-leaf-left">
                    <img
                      src={assets.leftLeafImg || assets.closedImg}
                      alt=""
                      className="hg-leaf-img"
                      onError={() => setAssetError(true)}
                    />
                    <div className="hg-leaf-shadow" />
                  </div>
                  <div className="hg-leaf hg-leaf-right">
                    <img
                      src={assets.rightLeafImg || assets.closedImg}
                      alt=""
                      className="hg-leaf-img"
                      onError={() => setAssetError(true)}
                    />
                    <div className="hg-leaf-shadow" />
                  </div>
                </>
              )}
            </div>
          </>
        )}

        {/* Mechanic 2: ENVELOPE UNSEALING + CARD GLIDING OUT OF POCKET */}
        {mode === 'envelope' && (
          <>
            <img
              src={assets.closedImg}
              alt=""
              className="hg-layer-env-closed-bg"
              onError={() => setAssetError(true)}
              aria-hidden="true"
            />
            <div
              className="hg-env-card-slot"
              style={{
                top: `${envBox.cardTopPct}%`,
                left: `${envBox.cardLeftPct}%`,
                width: `${envBox.cardWidthPct}%`,
                height: `${envBox.cardHeightPct}%`,
              }}
            >
              <div
                className={`hg-env-card-sheet ${isDarkAlcove ? 'is-dark-paper' : 'is-ivory-paper'}`}
              >
                <div className="hg-env-card-border" />
                {proclamationBlock}
              </div>
            </div>

            {assets.flapImg && (
              <div
                className="hg-env-flap-perspective"
                style={{
                  left: `${envBox.flapLeftPct}%`,
                  top: `${envBox.flapTopPct}%`,
                  width: `${envBox.flapWidthPct}%`,
                  height: `${envBox.flapHeightPct}%`,
                }}
                onClick={isIdle ? handleOpenSequence : undefined}
                aria-hidden="true"
              >
                <div className="hg-env-flap">
                  <img
                    src={assets.flapImg}
                    alt=""
                    className="hg-flap-img"
                    onError={() => setAssetError(true)}
                  />
                </div>
              </div>
            )}
          </>
        )}

        {/* Mechanic 3: VIDEO LIVE PROCLAMATION */}
        {mode === 'video' && proclamationBlock}

        {/* Foreground Alpha Mask Layer (Arch/Garlands/Lamps OR Lower Envelope Pocket) */}
        {assets.foregroundMaskImg && (
          <img
            src={assets.foregroundMaskImg}
            alt=""
            className="hg-layer-foreground-mask"
            onError={() => setAssetError(true)}
            aria-hidden="true"
          />
        )}

        {/* Soft Shimmering Oil Lamp / Lantern Glows */}
        {config.lamps?.map((lamp, idx) => (
          <span
            key={idx}
            className="hg-lamp-glow"
            style={
              {
                left: `${lamp.leftPct}%`,
                top: `${lamp.topPct}%`,
                width: `calc(var(--hg-stage-w, 400px) * ${lamp.sizeRatio ?? 0.13})`,
                height: `calc(var(--hg-stage-w, 400px) * ${lamp.sizeRatio ?? 0.13})`,
                animationDelay: `${idx * 0.65}s`,
                '--hg-lamp-color': lamp.color || 'rgba(255, 212, 118, 0.65)',
              } as React.CSSProperties
            }
            aria-hidden="true"
          />
        ))}

        {/* Closed State Interactive Crest, Names & Ornate Gold-Filigree Button */}
        <div className={`hg-closed-ui ${isIdle ? 'is-visible' : 'is-hidden'}`}>
          <div
            className={`hg-closed-top-crest ${hasWatermark ? 'has-watermark' : ''}`}
            style={{ top: `${palette.closedCrestTopPct ?? 26}%` }}
          >
            {!palette.hideSealBadge && (
              <div className="hg-closed-seal" aria-hidden="true">
                {initial1}
                {initial2 ? `&${initial2}` : ''}
              </div>
            )}
            {blessingLine && <p className="hg-closed-blessing">{blessingLine}</p>}
            <p className="hg-closed-eyebrow">{eyebrowLine || 'Wedding Invitation'}</p>
            <h1 className="hg-closed-names">
              {p1}
              {p2 ? (
                <>
                  {' '}
                  <span className="hg-closed-amp">&amp;</span> {p2}
                </>
              ) : null}
            </h1>
          </div>

          {mode === 'envelope' && (
            <button
              type="button"
              onClick={handleOpenSequence}
              className="hg-wax-seal-btn"
              style={{ top: `${envBox.sealTopPct}%` }}
              aria-label={openCtaLabel}
            >
              <span>
                {initial1}
                {initial2 ? `&${initial2}` : ''}
              </span>
            </button>
          )}

          <div
            className="hg-closed-bottom-cta"
            style={{ bottom: `${palette.closedCtaBottomPct ?? 11.5}%` }}
          >
            {tagline && <p className="hg-closed-tagline">&ldquo;{tagline}&rdquo;</p>}
            <button
              type="button"
              onClick={handleOpenSequence}
              className="hg-filigree-btn hg-open-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4d88a]"
              aria-label={openCtaLabel}
            >
              <span className="hg-filigree-btn-inner">{openCtaLabel}</span>
            </button>
          </div>
        </div>

        {/* Opened Bottom CTA */}
        {isRevealed && (
          <div className="hg-revealed-footer">
            <button
              type="button"
              onClick={() => finishOpening(260)}
              className="hg-filigree-btn hg-open-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4d88a]"
            >
              <span className="hg-filigree-btn-inner">Enter Celebration &rarr;</span>
            </button>
          </div>
        )}
      </div>

      {/* Drifting Petals / Botanical Leaves / Starlight Dust */}
      {!reducedMotion && (
        <div className={`hg-petal-field flavor-${palette.petalFlavor}`} aria-hidden="true">
          {PETAL_PRESETS.map((p, idx) => (
            <span
              key={idx}
              className={`hg-petal ${idx % 2 === 0 ? 'is-primary' : 'is-secondary'}`}
              style={
                {
                  left: p.left,
                  width: `${p.size}px`,
                  height: `${Math.round(p.size * 1.25)}px`,
                  animationDuration: p.duration,
                  animationDelay: p.delay,
                  '--hg-drift': p.drift,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Top-Right Skip / Replay Control */}
      {isOpeningOrRevealed && (
        <div className={`hg-skip-wrap ${hasWatermark ? 'has-watermark' : ''}`}>
          {!isRevealed ? (
            <button
              type="button"
              onClick={handleSkip}
              className="hg-ghost-pill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4d88a]"
              aria-label="Skip opening animation"
            >
              Skip &rarr;
            </button>
          ) : (
            <button
              type="button"
              onClick={handleReplay}
              className="hg-ghost-pill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4d88a]"
              aria-label="Replay entrance animation"
            >
              &#8635; Replay
            </button>
          )}
        </div>
      )}
    </section>
  );
}

export default HeritageOpeningGate;
