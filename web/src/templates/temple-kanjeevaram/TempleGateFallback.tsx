import { BrassKuthuvilakku, JasmineMangoToran, KanjeevaramZariBorder } from './TempleSanctuaryArt';

export interface SanctuaryProclamationInfo {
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

interface TempleGateFallbackProps {
  proclamation: SanctuaryProclamationInfo;
  openCtaLabel: string;
  isOpening: boolean;
  onOpen: () => void;
  hasWatermark?: boolean;
}

/**
 * Lightweight 2D Kanchipuram Sanctuary gate rendered as an instant fallback
 * while the interactive sanctuary gate loads or if imagery fails.
 */
export function TempleGateFallback({
  proclamation,
  openCtaLabel,
  isOpening,
  onOpen,
  hasWatermark = false,
}: TempleGateFallbackProps) {
  const { blessingLine, eyebrowLine, p1, p2, initial1, initial2, tagline, dateText, timeText, venueText } =
    proclamation;

  return (
    <section
      className={`tk-gate ${isOpening ? 'is-opening' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Temple Sanctuary Cover"
    >
      <div className="tk-gate-panel is-left" aria-hidden="true" />
      <div className="tk-gate-panel is-right" aria-hidden="true" />

      <div
        className={`relative z-10 max-w-md w-[90%] text-center bg-[#FBF6EC] text-[#2A1A14] rounded-2xl p-6 sm:p-9 shadow-2xl border-2 border-[#B8860B] ${
          hasWatermark ? 'mt-6' : ''
        }`}
      >
        <KanjeevaramZariBorder className="mb-3" />
        <div className="flex items-center justify-center gap-4 sm:gap-5 mb-2">
          <BrassKuthuvilakku className="w-8 h-14 sm:w-9 sm:h-16" />
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 border-[#B8860B] bg-[var(--tk-primary)] text-[#FBF6EC] flex items-center justify-center tk-cinzel text-base sm:text-lg shadow-inner">
            {initial1}
            {initial2 ? `&${initial2}` : ''}
          </div>
          <BrassKuthuvilakku className="w-8 h-14 sm:w-9 sm:h-16" />
        </div>

        {blessingLine && (
          <p className="text-xs sm:text-sm font-semibold text-[var(--tk-primary)] mb-1">{blessingLine}</p>
        )}
        <p className="tk-cinzel text-[10px] tracking-[0.24em] uppercase text-[#685549]">
          {eyebrowLine || 'SUBHA MUHURTHAM'}
        </p>

        <h1 className="tk-serif text-3xl sm:text-5xl text-[var(--tk-primary)] font-semibold my-1.5 leading-tight">
          {p1} {p2 ? <span className="italic text-[var(--tk-zari)]">&amp;</span> : null} {p2}
        </h1>

        {(dateText || timeText || venueText) && (
          <div className="my-3 py-2.5 px-3 rounded-xl bg-[#F3EAD8]/70 border border-[#B8860B]/30 text-xs text-[#2A1A14] space-y-0.5">
            {dateText && <div className="font-semibold text-[var(--tk-primary)]">{dateText}</div>}
            {timeText && <div className="text-[#685549]">{timeText}</div>}
            {venueText && <div className="text-[#685549] line-clamp-2">{venueText}</div>}
          </div>
        )}

        {tagline && (
          <p className="tk-serif italic text-sm sm:text-base text-[#685549] mb-4">&ldquo;{tagline}&rdquo;</p>
        )}

        <JasmineMangoToran className="mb-4" />

        <button
          type="button"
          onClick={onOpen}
          className="tk-btn tk-btn-zari w-full justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8860B] focus-visible:ring-offset-2"
        >
          {openCtaLabel}
        </button>

        <KanjeevaramZariBorder className="mt-4" />
      </div>
    </section>
  );
}
