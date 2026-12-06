import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { playCelebrationSfx, type CelebrationSfxKind } from './audio';

export type BirthdayThemeVariant =
  | 'storybook'
  | 'astronaut'
  | 'fairy'
  | 'comic'
  | 'mermaid'
  | 'arcade'
  | 'festival'
  | 'couture'
  | 'heritage'
  | 'golden'
  | 'safari'
  | 'cloud'
  | 'vintage'
  | 'cosmic';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

/* ============================================================================
   1. LIGHTWEIGHT CELEBRATORY FIREWORKS CANVAS
   ============================================================================ */
export function FireworksBurstCanvas({
  active,
  onComplete,
  palette = ['#f5c451', '#ec4899', '#38bdf8', '#a3e635'],
}: {
  active: boolean;
  onComplete?: () => void;
  palette?: string[];
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active || prefersReducedMotion()) {
      if (active && onComplete) {
        const id = window.setTimeout(onComplete, 900);
        return () => window.clearTimeout(id);
      }
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.offsetWidth || 640;
    const height = canvas.offsetHeight || 360;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    interface Spark {
      x: number;
      y: number;
      vx: number;
      vy: number;
      alpha: number;
      color: string;
      radius: number;
    }

    const sparks: Spark[] = [];
    const bursts = [
      { cx: width * 0.28, cy: height * 0.38 },
      { cx: width * 0.52, cy: height * 0.25 },
      { cx: width * 0.74, cy: height * 0.42 },
    ];

    bursts.forEach((b, bIdx) => {
      for (let i = 0; i < 26; i += 1) {
        const angle = (Math.PI * 2 * i) / 26 + Math.random() * 0.2;
        const speed = 1.6 + Math.random() * 3.8;
        sparks.push({
          x: b.cx,
          y: b.cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.6,
          alpha: 1,
          color: palette[(i + bIdx) % palette.length],
          radius: 2 + Math.random() * 2.4,
        });
      }
    });

    let rafId = 0;
    const start = performance.now();

    const frame = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, width, height);

      sparks.forEach((sp) => {
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vy += 0.065;
        sp.vx *= 0.985;
        sp.alpha = Math.max(0, 1 - elapsed / 2100);

        ctx.save();
        ctx.globalAlpha = sp.alpha;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      if (elapsed < 2150) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
        onComplete?.();
      }
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [active, onComplete, palette]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 w-full h-full z-20"
      aria-hidden="true"
    />
  );
}

/* ============================================================================
   2. INTERACTIVE MULTI-CANDLE BIRTHDAY CAKE & WISH RITUAL
   ============================================================================ */
export function InteractiveBirthdayCake({
  honoreeName,
  ageLabel,
  candleCount = 5,
  variant = 'golden',
  soundEnabled = true,
  isThumbnail = false,
  customHeading,
  customSubheading,
  onMakeWish,
}: {
  honoreeName: string;
  ageLabel?: string | null;
  candleCount?: number | null;
  variant?: BirthdayThemeVariant;
  soundEnabled?: boolean;
  isThumbnail?: boolean;
  customHeading?: string;
  customSubheading?: string;
  onMakeWish?: () => void;
}) {
  const safeCount = Math.max(1, Math.min(12, Math.round(Number(candleCount) || 5)));
  const [litMask, setLitMask] = useState<boolean[]>(() => Array(safeCount).fill(true));
  const [showFireworks, setShowFireworks] = useState(false);
  const [wishBanner, setWishBanner] = useState(false);

  useEffect(() => {
    setLitMask(Array(safeCount).fill(true));
    setWishBanner(false);
  }, [safeCount]);

  const litCount = litMask.filter(Boolean).length;
  const allOut = litCount === 0;

  const paletteForBurst = useMemo(() => {
    switch (variant) {
      case 'fairy':
      case 'couture':
        return ['#f472b6', '#fbcfe8', '#d97706', '#a7f3d0'];
      case 'comic':
        return ['#facc15', '#ef4444', '#3b82f6', '#ffffff'];
      case 'mermaid':
        return ['#2dd4bf', '#38bdf8', '#f0abfc', '#fef08a'];
      case 'arcade':
      case 'festival':
        return ['#f72585', '#4cc9f0', '#b5179e', '#fde047'];
      case 'astronaut':
      case 'cosmic':
        return ['#38bdf8', '#fbbf24', '#a3e635', '#f8fafc'];
      default:
        return ['#f5c451', '#fb923c', '#fde68a', '#ffffff'];
    }
  }, [variant]);

  const sfxForWish: CelebrationSfxKind =
    variant === 'arcade'
      ? 'arcade_blip'
      : variant === 'comic'
      ? 'comic_pow'
      : variant === 'golden' || variant === 'vintage' || variant === 'heritage'
      ? 'champagne_pop'
      : 'magic_sparkle';

  const triggerWishCelebration = useCallback(() => {
    setWishBanner(true);
    setShowFireworks(true);
    playCelebrationSfx(sfxForWish, soundEnabled);
    onMakeWish?.();
  }, [onMakeWish, sfxForWish, soundEnabled]);

  const blowCandle = (idx: number) => {
    setLitMask((prev) => {
      if (!prev[idx]) return prev;
      const next = [...prev];
      next[idx] = false;
      playCelebrationSfx('candle_blow', soundEnabled);
      if (next.every((v) => !v)) {
        window.setTimeout(triggerWishCelebration, 160);
      }
      return next;
    });
  };

  const blowAll = () => {
    if (allOut) {
      setLitMask(Array(safeCount).fill(true));
      setWishBanner(false);
      setShowFireworks(false);
      playCelebrationSfx('chime', soundEnabled);
      return;
    }
    setLitMask(Array(safeCount).fill(false));
    playCelebrationSfx('candle_blow', soundEnabled);
    window.setTimeout(triggerWishCelebration, 220);
  };

  if (isThumbnail) return null;

  const isComic = variant === 'comic';
  const isLightLuxury = variant === 'fairy' || variant === 'couture' || variant === 'cloud' || variant === 'storybook';

  return (
    <section
      aria-label="Interactive birthday cake ritual"
      className={`relative overflow-hidden rounded-[2rem] border p-6 sm:p-8 text-center transition-all ${
        isComic
          ? 'border-[3px] border-black shadow-[6px_6px_0_#000]'
          : 'border-[var(--occ-border)] shadow-2xl'
      }`}
      style={{
        background: 'var(--occ-card)',
      }}
    >
      <FireworksBurstCanvas
        active={showFireworks}
        onComplete={() => setShowFireworks(false)}
        palette={paletteForBurst}
      />

      <p className="text-[11px] font-bold uppercase tracking-[0.26em] text-[var(--occ-accent)] mb-1">
        {ageLabel ? `${ageLabel} • ` : ''}
        {customHeading || (variant === 'festival' || variant === 'arcade' ? 'Birthday Wish Ritual' : 'Make a Wish')}
      </p>
      <h3 className="ih-stage-display text-2xl sm:text-3xl font-bold text-[var(--occ-ink)] mb-1.5">
        {allOut
          ? `Happy Birthday, ${honoreeName}!`
          : customSubheading || `Tap a flame or blow out ${litCount} ${litCount === 1 ? 'candle' : 'candles'}`}
      </h3>
      <p className="text-xs sm:text-sm text-[var(--occ-muted)] mb-6 max-w-md mx-auto">
        {allOut
          ? 'All candles are extinguished — may every wish from tonight come true.'
          : 'Click individual flames one by one or blow them all out together for a celebratory burst.'}
      </p>

      {/* SVG Interactive Tiered Birthday Cake */}
      <div className="relative mx-auto max-w-md select-none">
        {/* Candle Row */}
        <div
          className="flex items-end justify-center gap-2 sm:gap-3 px-4 -mb-1 relative z-10"
          role="group"
          aria-label="Birthday candles"
        >
          {litMask.map((isLit, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => blowCandle(idx)}
              aria-label={isLit ? `Blow out candle ${idx + 1}` : `Candle ${idx + 1} blown out`}
              aria-pressed={!isLit}
              className="group relative flex flex-col items-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--occ-accent)] rounded-md p-0.5"
            >
              {/* Flame or Smoke Puff */}
              <div className="h-7 flex items-end justify-center">
                {isLit ? (
                  <motion.span
                    animate={{ scaleY: [1, 1.16, 0.94, 1], rotate: [-2, 3, -1, 0] }}
                    transition={{ duration: 0.75 + (idx % 3) * 0.2, repeat: Infinity }}
                    className="block w-3.5 h-5 rounded-full origin-bottom"
                    style={{
                      background:
                        'radial-gradient(circle at 50% 65%, #fff7d6 0%, #fbbf24 48%, #ea580c 100%)',
                      boxShadow: '0 0 14px rgba(251, 191, 36, 0.9)',
                    }}
                  />
                ) : (
                  <motion.span
                    initial={{ opacity: 0.9, y: 0, scale: 0.7 }}
                    animate={{ opacity: 0, y: -18, scale: 1.5 }}
                    transition={{ duration: 1.1 }}
                    className="text-xs text-[var(--occ-muted)]"
                  >
                    ☁
                  </motion.span>
                )}
              </div>
              {/* Candle Stick */}
              <div
                className="w-2.5 sm:w-3 h-10 sm:h-11 rounded-t-sm border transition-transform group-hover:-translate-y-0.5"
                style={{
                  background:
                    idx % 2 === 0
                      ? 'linear-gradient(180deg, var(--occ-accent), var(--occ-accent-2))'
                      : 'linear-gradient(180deg, #fff8eb, var(--occ-accent))',
                  borderColor: isComic ? '#000' : 'var(--occ-border)',
                  opacity: isLit ? 1 : 0.72,
                }}
              />
            </button>
          ))}
        </div>

        {/* Tiered Cake Sculpture SVG */}
        <svg viewBox="0 0 360 155" className="w-full max-w-[340px] mx-auto drop-shadow-xl" aria-hidden="true">
          {/* Cake Plate */}
          <ellipse cx="180" cy="142" rx="158" ry="10" fill="var(--occ-accent)" fillOpacity="0.26" />
          <rect x="42" y="132" width="276" height="8" rx="4" fill="var(--occ-border)" />

          {/* Bottom Tier */}
          <rect
            x="56"
            y="84"
            width="248"
            height="48"
            rx="12"
            fill={isLightLuxury ? '#fde2e8' : 'var(--occ-surface)'}
            stroke={isComic ? '#000000' : 'var(--occ-accent)'}
            strokeWidth={isComic ? '3.5' : '2'}
          />
          {/* Frosting Scallops Bottom */}
          <path
            d="M56 90 Q76 104 96 90 T136 90 T176 90 T216 90 T256 90 T304 90 L304 84 L56 84 Z"
            fill="var(--occ-accent)"
            fillOpacity={isLightLuxury ? '0.65' : '0.88'}
          />

          {/* Top Tier */}
          <rect
            x="88"
            y="38"
            width="184"
            height="48"
            rx="12"
            fill={isLightLuxury ? '#fffaf7' : 'color-mix(in srgb, var(--occ-surface) 70%, var(--occ-accent) 30%)'}
            stroke={isComic ? '#000000' : 'var(--occ-accent)'}
            strokeWidth={isComic ? '3.5' : '2'}
          />
          {/* Top Frosting Drizzle */}
          <path
            d="M88 45 Q106 60 124 46 T160 46 T196 46 T232 46 T272 45 L272 38 L88 38 Z"
            fill="var(--occ-accent-2)"
            fillOpacity="0.9"
          />

          {/* Decorative Garnishes */}
          {[114, 146, 180, 214, 246].map((cx, i) => (
            <circle
              key={cx}
              cx={cx}
              cy={i % 2 === 0 ? 67 : 112}
              r="4.2"
              fill={i % 2 === 0 ? 'var(--occ-accent)' : 'var(--occ-accent-2)'}
            />
          ))}

          {/* Sculpted Theme-Specific Cake Crest Accent */}
          {variant === 'comic' && (
            <polygon
              points="184,91 171,111 180,111 176,127 190,106 181,106"
              fill="#facc15"
              stroke="#000000"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          )}
          {variant === 'mermaid' && (
            <circle cx="180" cy="110" r="8" fill="#ffffff" stroke="var(--occ-accent)" strokeWidth="2" />
          )}
          {(variant === 'astronaut' || variant === 'cosmic') && (
            <g>
              <circle cx="180" cy="110" r="8" fill="var(--occ-accent)" fillOpacity="0.85" />
              <ellipse cx="180" cy="110" rx="16" ry="4.5" transform="rotate(-18 180 110)" fill="none" stroke="var(--occ-accent-2)" strokeWidth="2" />
            </g>
          )}
        </svg>
      </div>

      {/* Action Button & Wish Status */}
      <div className="mt-5 flex flex-col items-center gap-3 relative z-10">
        <button
          type="button"
          onClick={blowAll}
          className={`px-7 py-3 rounded-full text-xs sm:text-sm font-bold uppercase tracking-[0.2em] transition-transform hover:scale-105 active:scale-95 cursor-pointer ${
            isComic ? 'border-2 border-black shadow-[4px_4px_0_#000]' : 'shadow-lg'
          }`}
          style={{
            background: 'var(--occ-btn-bg)',
            color: 'var(--occ-btn-ink)',
          }}
        >
          {allOut ? '🕯️ Relight Candles' : '🌬️ Blow Out Candles & Make a Wish'}
        </button>

        <AnimatePresence>
          {wishBanner && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              className="mt-2 px-5 py-2.5 rounded-2xl border border-[var(--occ-border)] bg-[var(--occ-surface)] text-xs sm:text-sm font-medium text-[var(--occ-accent)]"
            >
              ✨ Wish captured in the stars for {honoreeName}!
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

/* ============================================================================
   3. POPPABLE BALLOONS / PLANETS / PEARLS SURPRISE REVEAL STAGE
   ============================================================================ */
export function PoppableBalloonsStage({
  notes,
  variant = 'balloons',
  soundEnabled = true,
  isThumbnail = false,
  heading = 'Tap to Pop Celebration Notes',
}: {
  notes: Array<{ label: string; text: string }>;
  variant?: 'balloons' | 'planets' | 'pearls' | 'vinyl' | 'sparkles';
  soundEnabled?: boolean;
  isThumbnail?: boolean;
  heading?: string;
}) {
  const safeNotes = notes.slice(0, 4);
  const [poppedIndices, setPoppedIndices] = useState<number[]>([]);

  if (isThumbnail || safeNotes.length === 0) return null;

  const togglePop = (idx: number) => {
    if (poppedIndices.includes(idx)) return;
    setPoppedIndices((prev) => [...prev, idx]);
    playCelebrationSfx(variant === 'pearls' || variant === 'sparkles' ? 'magic_sparkle' : 'balloon_pop', soundEnabled);
  };

  const resetAll = () => {
    setPoppedIndices([]);
    playCelebrationSfx('chime', soundEnabled);
  };

  const orbColors = [
    'linear-gradient(145deg, var(--occ-accent), var(--occ-accent-2))',
    'linear-gradient(145deg, var(--occ-accent-2), var(--occ-accent))',
    'linear-gradient(145deg, #38bdf8, #818cf8)',
    'linear-gradient(145deg, #fb7185, #fbbf24)',
  ];

  const iconForOrb = (i: number) => {
    if (variant === 'planets') return ['🪐', '🚀', '🌙', '⭐'][i % 4];
    if (variant === 'pearls') return ['🦪', '🐚', '🫧', '💎'][i % 4];
    if (variant === 'vinyl') return ['🎧', '📀', '🎸', '🪩'][i % 4];
    if (variant === 'sparkles') return ['🦋', '🌸', '✨', '🪄'][i % 4];
    return ['🎈', '🎁', '🎉', '⭐'][i % 4];
  };

  return (
    <section className="rounded-[2rem] border border-[var(--occ-border)] bg-[var(--occ-card)] p-6 sm:p-8 text-center">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
        <div className="text-left">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--occ-accent)]">
            Interactive Keepsakes
          </p>
          <h3 className="ih-stage-display text-xl sm:text-2xl font-bold text-[var(--occ-ink)]">
            {heading}
          </h3>
        </div>
        {poppedIndices.length > 0 && (
          <button
            type="button"
            onClick={resetAll}
            className="px-3.5 py-1.5 rounded-full text-xs font-semibold border border-[var(--occ-border)] text-[var(--occ-accent)] hover:opacity-80 cursor-pointer"
          >
            ↺ Refill ({safeNotes.length - poppedIndices.length} left)
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {safeNotes.map((note, idx) => {
          const isPopped = poppedIndices.includes(idx);
          return (
            <div key={`${note.label}-${idx}`} className="min-h-[138px]">
              {!isPopped ? (
                <motion.button
                  type="button"
                  onClick={() => togglePop(idx)}
                  whileHover={prefersReducedMotion() ? undefined : { y: -6, scale: 1.03 }}
                  whileTap={{ scale: 0.9 }}
                  className="w-full h-full min-h-[138px] rounded-2xl border border-[var(--occ-border)] bg-[var(--occ-surface)] p-4 flex flex-col items-center justify-center gap-2 cursor-pointer group"
                >
                  <span
                    className="w-14 h-16 rounded-full flex items-center justify-center text-2xl shadow-lg occ-float-bob"
                    style={{
                      background: orbColors[idx % orbColors.length],
                      animationDelay: `${idx * 0.4}s`,
                    }}
                  >
                    {iconForOrb(idx)}
                  </span>
                  <span className="text-xs font-bold uppercase tracking-wider text-[var(--occ-accent)]">
                    {note.label}
                  </span>
                  <span className="text-[11px] text-[var(--occ-muted)]">Tap to reveal</span>
                </motion.button>
              ) : (
                <motion.div
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="w-full h-full min-h-[138px] rounded-2xl border border-[var(--occ-accent)] bg-[var(--occ-surface)] p-4 flex flex-col items-center justify-center text-center shadow-md"
                >
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--occ-accent)] mb-1">
                    {note.label}
                  </span>
                  <p className="text-xs sm:text-sm text-[var(--occ-ink)] leading-relaxed font-medium">
                    {note.text}
                  </p>
                </motion.div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ============================================================================
   4. TEEN & FESTIVAL INTERACTIVE SYNTH / BEAT PAD DECK
   ============================================================================ */
export function InteractiveBeatPadStage({
  title = 'Backstage Soundcheck Pad',
  subtitle = 'Tap a deck pad to test live party frequencies',
  soundEnabled = true,
  isThumbnail = false,
}: {
  title?: string;
  subtitle?: string;
  soundEnabled?: boolean;
  isThumbnail?: boolean;
}) {
  const [activePad, setActivePad] = useState<string | null>(null);
  const [spinning, setSpinning] = useState(false);

  if (isThumbnail) return null;

  const pads: Array<{ id: string; label: string; tag: string; sfx: CelebrationSfxKind; freqLabel: string }> = [
    { id: 'drop', label: 'Vinyl Drop', tag: '01', sfx: 'vinyl_drop', freqLabel: '110Hz Sub' },
    { id: 'arcade', label: 'Synth Arpeggio', tag: '02', sfx: 'arcade_blip', freqLabel: '880Hz Chiptune' },
    { id: 'confetti', label: 'Chorus Spark', tag: '03', sfx: 'confetti', freqLabel: '523Hz Chord' },
    { id: 'encore', label: 'Stage Finale', tag: '04', sfx: 'champagne_pop', freqLabel: 'VIP Hit' },
  ];

  const hitPad = (pad: typeof pads[number]) => {
    setActivePad(pad.id);
    setSpinning(true);
    playCelebrationSfx(pad.sfx, soundEnabled);
    window.setTimeout(() => setActivePad((curr) => (curr === pad.id ? null : curr)), 450);
  };

  return (
    <section className="rounded-[2rem] border border-[var(--occ-border)] bg-[var(--occ-card)] p-6 sm:p-8">
      <div className="flex flex-col md:flex-row items-center gap-6">
        {/* Spinning Vinyl Visual Deck */}
        <div className="flex items-center gap-4 shrink-0">
          <div
            className={`w-20 h-20 rounded-full border-2 border-[var(--occ-accent)] bg-zinc-950 flex items-center justify-center relative shadow-xl ${
              spinning ? 'animate-spin' : ''
            }`}
            style={{ animationDuration: '4s' }}
          >
            <div className="w-12 h-12 rounded-full border border-white/15" />
            <div
              className="absolute w-6 h-6 rounded-full"
              style={{ background: 'var(--occ-btn-bg)' }}
            />
          </div>
          <div className="text-left">
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[var(--occ-accent)]">
              Live Lineup Deck
            </p>
            <h3 className="ih-stage-display text-lg sm:text-xl font-bold text-[var(--occ-ink)]">
              {title}
            </h3>
            <p className="text-xs text-[var(--occ-muted)]">{subtitle}</p>
          </div>
        </div>

        {/* 4 Tactile Beat Pads */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full">
          {pads.map((pad) => {
            const lit = activePad === pad.id;
            return (
              <button
                key={pad.id}
                type="button"
                onClick={() => hitPad(pad)}
                className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                  lit
                    ? 'scale-95 border-[var(--occ-accent)] shadow-lg'
                    : 'border-[var(--occ-border)] bg-[var(--occ-surface)] hover:border-[var(--occ-accent)]'
                }`}
                style={lit ? { background: 'var(--occ-btn-bg)', color: 'var(--occ-btn-ink)' } : undefined}
              >
                <div className="flex items-center justify-between text-[10px] font-mono uppercase opacity-75 mb-1">
                  <span>PAD {pad.tag}</span>
                  <span>♪</span>
                </div>
                <div className="font-bold text-xs sm:text-sm truncate">{pad.label}</div>
                <div className="text-[10px] opacity-75 mt-0.5">{pad.freqLabel}</div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   5. BESPOKE SVG ATMOSPHERIC BACKDROP OVERLAYS
   ============================================================================ */
export function BirthdaySceneBackdrop({ variant }: { variant: BirthdayThemeVariant }) {
  if (variant === 'fairy' || variant === 'couture') {
    return (
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-[1]" aria-hidden="true">
        {[
          { left: '8%', top: '14%', delay: '0s', scale: 1 },
          { left: '82%', top: '18%', delay: '1.8s', scale: 0.85 },
          { left: '16%', top: '68%', delay: '3.2s', scale: 0.9 },
          { left: '88%', top: '72%', delay: '0.9s', scale: 1.05 },
        ].map((item, idx) => (
          <svg
            key={idx}
            viewBox="0 0 48 48"
            className="absolute w-9 h-9 opacity-30 occ-float-bob"
            style={{
              left: item.left,
              top: item.top,
              color: 'var(--occ-accent)',
              animationDelay: item.delay,
              transform: `scale(${item.scale})`,
            }}
          >
            <path
              d="M24 25 C17 12 6 12 6 22 C6 30 16 32 24 26 C32 32 42 30 42 22 C42 12 31 12 24 25 Z"
              fill="currentColor"
              fillOpacity="0.45"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path
              d="M24 25 C19 32 13 39 18 42 C22 43 24 36 24 25 C24 36 26 43 30 42 C35 39 29 32 24 25 Z"
              fill="currentColor"
              fillOpacity="0.3"
            />
          </svg>
        ))}
      </div>
    );
  }

  if (variant === 'astronaut' || variant === 'cosmic') {
    return (
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-[1]" aria-hidden="true">
        {[
          { left: '10%', top: '20%', symbol: '🪐' },
          { left: '86%', top: '24%', symbol: '🌙' },
          { left: '14%', top: '74%', symbol: '✨' },
          { left: '84%', top: '76%', symbol: '⭐' },
        ].map((s, i) => (
          <span
            key={i}
            className="absolute text-2xl opacity-25 occ-float-bob"
            style={{ left: s.left, top: s.top, animationDelay: `${i * 1.1}s` }}
          >
            {s.symbol}
          </span>
        ))}
      </div>
    );
  }

  if (variant === 'comic') {
    return (
      <div
        className="pointer-events-none fixed inset-0 z-[1] opacity-[0.07]"
        style={{
          backgroundImage: 'radial-gradient(var(--occ-ink) 1.4px, transparent 1.4px)',
          backgroundSize: '18px 18px',
        }}
        aria-hidden="true"
      />
    );
  }

  if (variant === 'mermaid') {
    return (
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-[1]" aria-hidden="true">
        {[12, 28, 48, 70, 86].map((leftPct, i) => (
          <div
            key={leftPct}
            className="occ-particle-dot is-rise rounded-full border border-white/40 bg-white/15"
            style={{
              left: `${leftPct}%`,
              width: `${12 + (i % 3) * 6}px`,
              height: `${12 + (i % 3) * 6}px`,
              animationDuration: `${9 + i * 1.7}s`,
              animationDelay: `${i * 0.9}s`,
            }}
          />
        ))}
      </div>
    );
  }

  return null;
}
