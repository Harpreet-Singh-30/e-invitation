/** Hand-drawn Pichwai blooming lotus emblem on cotton rag paper. */
export function PichwaiLotusCrest({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 72" className={`w-24 h-14 ${className}`} aria-hidden="true">
      <path d="M12 58 Q60 66 108 58" fill="none" stroke="var(--ka-indigo)" strokeWidth="1.3" strokeOpacity="0.45" />
      <path d="M60 12 C68 28 68 42 60 54 C52 42 52 28 60 12 Z" fill="var(--ka-lotus)" fillOpacity="0.28" stroke="var(--ka-lotus)" strokeWidth="1.4" />
      <path d="M60 54 C46 46 38 30 42 18 C50 26 56 38 60 54 Z" fill="var(--ka-lotus)" fillOpacity="0.2" stroke="var(--ka-lotus)" strokeWidth="1.3" />
      <path d="M60 54 C74 46 82 30 78 18 C70 26 64 38 60 54 Z" fill="var(--ka-lotus)" fillOpacity="0.2" stroke="var(--ka-lotus)" strokeWidth="1.3" />
      <path d="M60 54 C40 52 28 40 28 28 C38 34 48 44 60 54 Z" fill="var(--ka-olive)" fillOpacity="0.18" stroke="var(--ka-olive)" strokeWidth="1.2" />
      <path d="M60 54 C80 52 92 40 92 28 C82 34 72 44 60 54 Z" fill="var(--ka-olive)" fillOpacity="0.18" stroke="var(--ka-olive)" strokeWidth="1.2" />
      <circle cx="60" cy="8" r="2.2" fill="var(--ka-terracotta)" />
    </svg>
  );
}

/** Kalamkari hand-inked botanical vine divider. */
export function KalamkariVineDivider({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-3 ${className}`} aria-hidden="true">
      <span className="h-px flex-1 max-w-[90px] border-t border-dashed border-[var(--ka-indigo)]/40" />
      <svg viewBox="0 0 120 26" className="w-28 h-6 shrink-0">
        <path d="M6 14 Q32 4 60 14 Q88 24 114 14" fill="none" stroke="var(--ka-olive)" strokeWidth="1.3" />
        <circle cx="60" cy="14" r="4" fill="var(--ka-lotus)" fillOpacity="0.5" stroke="var(--ka-terracotta)" strokeWidth="1.1" />
        <ellipse cx="32" cy="9" rx="5" ry="2.6" fill="var(--ka-olive)" fillOpacity="0.45" />
        <ellipse cx="88" cy="19" rx="5" ry="2.6" fill="var(--ka-olive)" fillOpacity="0.45" />
      </svg>
      <span className="h-px flex-1 max-w-[90px] border-t border-dashed border-[var(--ka-indigo)]/40" />
    </div>
  );
}

/** Block-print floral corner stamp. */
export function WoodblockCorners() {
  return (
    <>
      {(['tl', 'tr', 'bl', 'br'] as const).map((pos) => (
        <svg key={pos} viewBox="0 0 36 36" className={`ka-corner is-${pos}`} aria-hidden="true">
          <path d="M4 32 V10 C4 6 6 4 10 4 H32" fill="none" stroke="var(--ka-terracotta)" strokeWidth="1.3" strokeDasharray="3 2" />
          <circle cx="10" cy="10" r="3" fill="var(--ka-lotus)" fillOpacity="0.5" stroke="var(--ka-indigo)" strokeWidth="1" />
        </svg>
      ))}
    </>
  );
}
