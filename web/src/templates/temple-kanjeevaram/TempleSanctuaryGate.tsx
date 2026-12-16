import { useCallback, useEffect, useRef, useState } from 'react';
import { TempleGateFallback, type SanctuaryProclamationInfo } from './TempleGateFallback';

interface TempleSanctuaryGateProps {
  themePreset: string;
  proclamation: SanctuaryProclamationInfo;
  openCtaLabel: string;
  hasWatermark?: boolean;
  onStartAudio?: () => void;
  onComplete: () => void;
}

type GateStage = 'idle' | 'opening' | 'revealed';

const ASSETS = {
  closed: '/images/temple-kanjeevaram/doors-closed.webp',
  open: '/images/temple-kanjeevaram/sanctum-open.webp',
  doorLeft: '/images/temple-kanjeevaram/door-left.webp',
  doorRight: '/images/temple-kanjeevaram/door-right.webp',
  archForeground: '/images/temple-kanjeevaram/arch-foreground.webp',
} as const;

const FLOATING_PETALS = [
  { left: '8%', size: 13, duration: '13s', delay: '0s', drift: '28px', kind: 'jasmine' },
  { left: '19%', size: 15, duration: '16s', delay: '2.2s', drift: '-22px', kind: 'rose' },
  { left: '31%', size: 11, duration: '12.5s', delay: '4.1s', drift: '18px', kind: 'jasmine' },
  { left: '44%', size: 14, duration: '15s', delay: '1.1s', drift: '-26px', kind: 'rose' },
  { left: '57%', size: 12, duration: '14s', delay: '3.4s', drift: '24px', kind: 'jasmine' },
  { left: '69%', size: 15, duration: '17s', delay: '0.6s', drift: '-20px', kind: 'rose' },
  { left: '81%', size: 12, duration: '13.5s', delay: '2.9s', drift: '20px', kind: 'jasmine' },
  { left: '91%', size: 14, duration: '15.5s', delay: '4.7s', drift: '-28px', kind: 'rose' },
] as const;

export default function TempleSanctuaryGate({
  proclamation,
  openCtaLabel,
  hasWatermark = false,
  onStartAudio,
  onComplete,
}: TempleSanctuaryGateProps) {
  const gateRef = useRef<HTMLElement>(null);
  const stageBoxRef = useRef<HTMLDivElement>(null);
  const openBackdropRef = useRef<HTMLImageElement>(null);

  const [stage, setStage] = useState<GateStage>('idle');
  const [isExiting, setIsExiting] = useState(false);
  const [assetError, setAssetError] = useState(false);
  const [boxMetrics, setBoxMetrics] = useState<{
    stageW: number;
    stageH: number;
    isDesktopFramed: boolean;
  }>({ stageW: 410, stageH: 730, isDesktopFramed: false });

  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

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

  // Preload all sanctuary artwork layers on mount for zero-flicker door swing
  useEffect(() => {
    Object.values(ASSETS).forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  // Measure container via ResizeObserver & subscribe to reduced motion
  useEffect(() => {
    const el = gateRef.current;
    if (!el) return;
    const ownerWin = el.ownerDocument.defaultView || window;
    const mq = ownerWin.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onMqChange = (ev: MediaQueryListEvent) => setReducedMotion(ev.matches);
    mq.addEventListener?.('change', onMqChange);

    const updateSize = (w: number, h: number) => {
      const safeW = Math.max(300, w);
      const safeH = Math.max(360, h);
      const aspect = safeW / safeH;
      const isDesktopFramed = aspect >= 0.72;

      if (isDesktopFramed) {
        const stageH = safeH;
        const stageW = Math.round(stageH * (9 / 16));
        setBoxMetrics({ stageW, stageH, isDesktopFramed: true });
      } else {
        const stageW = Math.max(safeW, Math.round(safeH * (9 / 16)));
        const stageH = Math.round(stageW * (16 / 9));
        setBoxMetrics({ stageW, stageH, isDesktopFramed: false });
      }
    };

    updateSize(el.clientWidth, el.clientHeight);
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) updateSize(rect.width, rect.height);
    });
    ro.observe(el);

    return () => {
      mq.removeEventListener?.('change', onMqChange);
      ro.disconnect();
    };
  }, []);

  // Smooth damped pointer/touch parallax (0.07 lerp like MyInvitations hero-palace.js)
  useEffect(() => {
    const el = gateRef.current;
    if (!el || reducedMotion) return;

    const ownerDoc = el.ownerDocument;
    const ownerWin = ownerDoc.defaultView || window;

    let targetX = 0;
    let targetY = 0;
    let currX = 0;
    let currY = 0;
    let isIntersecting = true;
    let isHidden = ownerDoc.hidden || document.hidden;
    let rafId: number | null = null;

    const applyParallax = () => {
      currX += (targetX - currX) * 0.07;
      currY += (targetY - currY) * 0.07;

      if (openBackdropRef.current) {
        openBackdropRef.current.style.setProperty('--tk-px', `${(currX * 6).toFixed(2)}px`);
        openBackdropRef.current.style.setProperty('--tk-py', `${(currY * 4).toFixed(2)}px`);
      }
      if (stageBoxRef.current) {
        stageBoxRef.current.style.setProperty('--tk-tilt-x', `${(-currY * 0.9).toFixed(3)}deg`);
        stageBoxRef.current.style.setProperty('--tk-tilt-y', `${(currX * 1.1).toFixed(3)}deg`);
      }

      if (!isIntersecting || isHidden) {
        rafId = null;
        return;
      }
      rafId = ownerWin.requestAnimationFrame(applyParallax);
    };

    const syncLoop = () => {
      if (isIntersecting && !isHidden && rafId === null) {
        rafId = ownerWin.requestAnimationFrame(applyParallax);
      } else if ((!isIntersecting || isHidden) && rafId !== null) {
        ownerWin.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      targetX = Math.max(-1, Math.min(1, ((ev.clientX - rect.left) / rect.width) * 2 - 1));
      targetY = Math.max(-1, Math.min(1, ((ev.clientY - rect.top) / rect.height) * 2 - 1));
    };

    const onPointerLeave = () => {
      targetX = 0;
      targetY = 0;
    };

    const io = new IntersectionObserver(
      (entries) => {
        isIntersecting = entries[0]?.isIntersecting ?? true;
        syncLoop();
      },
      { threshold: 0.05 }
    );
    io.observe(el);

    const onVis = () => {
      isHidden = ownerDoc.hidden || document.hidden;
      syncLoop();
    };
    document.addEventListener('visibilitychange', onVis);
    if (ownerDoc !== document) ownerDoc.addEventListener('visibilitychange', onVis);

    el.addEventListener('pointermove', onPointerMove, { passive: true });
    el.addEventListener('pointerleave', onPointerLeave);
    syncLoop();

    return () => {
      if (rafId !== null) ownerWin.cancelAnimationFrame(rafId);
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      if (ownerDoc !== document) ownerDoc.removeEventListener('visibilitychange', onVis);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [reducedMotion]);

  const finishOpening = useCallback(
    (fadeMs = 450) => {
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

  const handleOpenDoors = useCallback(() => {
    if (completedRef.current) return;
    onStartAudio?.();
    if (reducedMotion) {
      finishOpening(220);
      return;
    }
    if (stage !== 'idle') return;
    setStage('opening');

    revealTimerRef.current = window.setTimeout(() => {
      setStage('revealed');
      autoAdvanceTimerRef.current = window.setTimeout(() => {
        finishOpening(520);
      }, 3000);
    }, 2000);
  }, [finishOpening, onStartAudio, reducedMotion, stage]);

  const handleSkip = useCallback(() => {
    onStartAudio?.();
    finishOpening(240);
  }, [finishOpening, onStartAudio]);

  const handleReplay = useCallback(() => {
    clearAllTimers();
    completedRef.current = false;
    setIsExiting(false);
    setStage('idle');
  }, [clearAllTimers]);

  // Keyboard Escape skips opening
  useEffect(() => {
    const el = gateRef.current;
    const doc = el?.ownerDocument || document;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && stage !== 'idle') {
        handleSkip();
      }
    };
    doc.addEventListener('keydown', onKeyDown);
    return () => doc.removeEventListener('keydown', onKeyDown);
  }, [handleSkip, stage]);

  if (assetError) {
    return (
      <TempleGateFallback
        proclamation={proclamation}
        openCtaLabel={openCtaLabel}
        isOpening={isExiting}
        onOpen={() => {
          onStartAudio?.();
          finishOpening(400);
        }}
        hasWatermark={hasWatermark}
      />
    );
  }

  const { blessingLine, eyebrowLine, p1, p2, initial1, initial2, tagline, dateText, timeText, venueText } =
    proclamation;
  const isIdle = stage === 'idle';
  const isOpeningOrRevealed = stage === 'opening' || stage === 'revealed';
  const isRevealed = stage === 'revealed';

  return (
    <section
      ref={gateRef}
      className={`tk-gate tk-sanctuary-gate ${isOpeningOrRevealed ? 'is-opening' : ''} ${
        isRevealed ? 'is-revealed' : ''
      } ${isExiting ? 'is-exiting' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Kanchipuram Sanctuary Wedding Cover"
    >
      {/* Atmospheric Gaussian-Blurred Mirror Backdrop on Desktop */}
      <div className="tk-ambient-backdrop" aria-hidden="true">
        <img
          src={isOpeningOrRevealed ? ASSETS.open : ASSETS.closed}
          alt=""
          className="tk-ambient-backdrop-img"
        />
        <div className="tk-ambient-veil" />
        {boxMetrics.isDesktopFramed && (
          <>
            <div className="tk-ambient-rail is-left" />
            <div className="tk-ambient-rail is-right" />
          </>
        )}
      </div>

      {/* Centered 9:16 Photorealistic Temple Sanctuary Stage */}
      <div
        ref={stageBoxRef}
        className={`tk-sanctuary-stage ${boxMetrics.isDesktopFramed ? 'is-framed' : 'is-fullbleed'}`}
        style={
          {
            width: `${boxMetrics.stageW}px`,
            height: `${boxMetrics.stageH}px`,
            '--tk-stage-w': `${boxMetrics.stageW}px`,
            '--tk-stage-h': `${boxMetrics.stageH}px`,
          } as React.CSSProperties
        }
      >
        {/* Layer 1: Sunlit Inner Sanctuary Backdrop (revealed as doors swing inward) */}
        <img
          ref={openBackdropRef}
          src={ASSETS.open}
          alt=""
          className="tk-layer-sanctum-open"
          onError={() => setAssetError(true)}
          aria-hidden="true"
        />

        {/* Layer 2: Warm Golden Dawn Bloom pouring through the opening threshold */}
        <div className="tk-sanctum-dawn-bloom" aria-hidden="true" />

        {/* Layer 3: Live Editorial Typography inside the Illuminated Ivory Sanctuary Alcove */}
        <div className="tk-sanctum-proclamation" aria-live="polite">
          {blessingLine && <p className="tk-alcove-blessing">{blessingLine}</p>}
          <p className="tk-cinzel tk-alcove-eyebrow">{eyebrowLine || 'SUBHA MUHURTHAM'}</p>
          <h2 className="tk-serif tk-alcove-names">
            {p1}
            {p2 ? (
              <>
                <span className="tk-alcove-amp"> &amp; </span>
                {p2}
              </>
            ) : null}
          </h2>
          <div className="tk-alcove-rule" aria-hidden="true">
            <span />
            <i />
            <span />
          </div>
          {(dateText || timeText || venueText) && (
            <div className="tk-alcove-details">
              {dateText && <p className="tk-alcove-date">{dateText}</p>}
              {timeText && <p className="tk-alcove-time">{timeText}</p>}
              {venueText && <p className="tk-alcove-venue">{venueText}</p>}
            </div>
          )}
        </div>

        {/* Layer 4: Hinged 3D Carved Teakwood Sanctuary Double Doors */}
        <div
          className="tk-door-perspective"
          onClick={isIdle ? handleOpenDoors : undefined}
          aria-hidden="true"
        >
          <div className="tk-door-leaf is-left">
            <img
              src={ASSETS.doorLeft}
              alt=""
              className="tk-door-img"
              onError={() => setAssetError(true)}
            />
            <div className="tk-door-shadow" />
          </div>
          <div className="tk-door-leaf is-right">
            <img
              src={ASSETS.doorRight}
              alt=""
              className="tk-door-img"
              onError={() => setAssetError(true)}
            />
            <div className="tk-door-shadow" />
          </div>
        </div>

        {/* Layer 5: Foreground Pallava Arch, Mallipoo Jasmine Toranam, Bells & Brass Kuthuvilakku Lamps */}
        <img
          src={ASSETS.archForeground}
          alt=""
          className="tk-layer-arch-fg"
          onError={() => setAssetError(true)}
          aria-hidden="true"
        />

        {/* Subtle warm flame shimmer over the twin brass Kuthuvilakku oil lamps */}
        <span className="tk-lamp-glow is-left" aria-hidden="true" />
        <span className="tk-lamp-glow is-right" aria-hidden="true" />

        {/* Closed State Interactive Overlay: Crest, Names & Ornate Gold-Filigree Open CTA */}
        <div className={`tk-closed-ui ${isIdle ? 'is-visible' : 'is-hidden'}`}>
          <div className={`tk-closed-top-crest ${hasWatermark ? 'has-watermark' : ''}`}>
            <div className="tk-closed-seal" aria-hidden="true">
              {initial1}
              {initial2 ? `&${initial2}` : ''}
            </div>
            {blessingLine && <p className="tk-closed-blessing">{blessingLine}</p>}
            <p className="tk-cinzel tk-closed-eyebrow">{eyebrowLine || 'SUBHA MUHURTHAM'}</p>
            <h1 className="tk-serif tk-closed-names">
              {p1}
              {p2 ? (
                <>
                  {' '}
                  <span className="tk-closed-amp">&amp;</span> {p2}
                </>
              ) : null}
            </h1>
          </div>

          <div className="tk-closed-bottom-cta">
            {tagline && <p className="tk-serif italic tk-closed-tagline">&ldquo;{tagline}&rdquo;</p>}
            <button
              type="button"
              onClick={handleOpenDoors}
              className="tk-filigree-btn tk-3d-open-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4d88a] focus-visible:ring-offset-2 focus-visible:ring-offset-[#26140c]"
              aria-label={openCtaLabel}
            >
              <span className="tk-filigree-btn-inner">{openCtaLabel}</span>
            </button>
          </div>
        </div>

        {/* Opened State Bottom Enter Sanctuary CTA */}
        {isRevealed && (
          <div className="tk-revealed-footer">
            <button
              type="button"
              onClick={() => finishOpening(260)}
              className="tk-filigree-btn tk-3d-open-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4d88a]"
            >
              <span className="tk-filigree-btn-inner">Enter Celebration &rarr;</span>
            </button>
          </div>
        )}
      </div>

      {/* Floating Drifting Jasmine & Rose Petals Layer */}
      {!reducedMotion && (
        <div className="tk-petal-field" aria-hidden="true">
          {FLOATING_PETALS.map((p, idx) => (
            <span
              key={idx}
              className={`tk-petal is-${p.kind}`}
              style={
                {
                  left: p.left,
                  width: `${p.size}px`,
                  height: `${Math.round(p.size * 1.25)}px`,
                  animationDuration: p.duration,
                  animationDelay: p.delay,
                  '--tk-drift': p.drift,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Top-Right Skip / Replay Pill */}
      {isOpeningOrRevealed && (
        <div className={`tk-3d-skip-wrap ${hasWatermark ? 'has-watermark' : ''}`}>
          {!isRevealed ? (
            <button
              type="button"
              onClick={handleSkip}
              className="tk-3d-ghost-pill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4d88a]"
              aria-label="Skip opening animation"
            >
              Skip &rarr;
            </button>
          ) : (
            <button
              type="button"
              onClick={handleReplay}
              className="tk-3d-ghost-pill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4d88a]"
              aria-label="Replay opening animation"
            >
              &#8635; Replay
            </button>
          )}
        </div>
      )}
    </section>
  );
}

