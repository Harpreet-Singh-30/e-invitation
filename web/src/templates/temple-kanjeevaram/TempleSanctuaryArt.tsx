/** Authentic woven Kanjeevaram Zari temple-spire (gopuram rekhu) silk border. */
export function KanjeevaramZariBorder({ className = '' }: { className?: string }) {
  return (
    <div className={`w-full overflow-hidden ${className}`} aria-hidden="true">
      <svg viewBox="0 0 800 26" className="w-full h-5" preserveAspectRatio="xMidYMid slice">
        <rect x="0" y="0" width="800" height="3" fill="var(--tk-zari)" opacity="0.85" />
        <rect x="0" y="23" width="800" height="3" fill="var(--tk-zari)" opacity="0.85" />
        {Array.from({ length: 40 }).map((_, i) => {
          const x = i * 20;
          return (
            <polygon
              key={i}
              points={`${x},22 ${x + 10},5 ${x + 20},22`}
              fill="var(--tk-zari)"
              fillOpacity={i % 2 === 0 ? '0.78' : '0.35'}
            />
          );
        })}
      </svg>
    </div>
  );
}

/** South Indian lit brass Kuthuvilakku (Nilavilakku) oil lamp with warm flame. */
export function BrassKuthuvilakku({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 110" className={`w-12 h-20 ${className}`} aria-hidden="true">
      <defs>
        <radialGradient id="tk-flame-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFE89E" stopOpacity="0.95" />
          <stop offset="60%" stopColor="#F59E0B" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="18" r="16" fill="url(#tk-flame-glow)" className="tk-flame" />
      <path d="M32 7 C36 14 36 20 32 24 C28 20 28 14 32 7 Z" fill="#FFF3B0" stroke="#D97706" strokeWidth="1" />
      <path d="M16 30 Q32 42 48 30 L42 36 Q32 44 22 36 Z" fill="var(--tk-zari)" />
      <rect x="29.5" y="36" width="5" height="44" rx="2" fill="var(--tk-zari)" />
      <ellipse cx="32" cy="52" rx="7" ry="2.5" fill="#D4AF37" />
      <ellipse cx="32" cy="66" rx="6" ry="2.5" fill="#D4AF37" />
      <path d="M18 96 C20 84 44 84 46 96 Z" fill="var(--tk-zari)" />
      <rect x="14" y="96" width="36" height="4" rx="2" fill="#8C6505" />
    </svg>
  );
}

/** Delicate white Mallipoo jasmine & green mango-leaf courtyard festoon. */
export function JasmineMangoToran({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-3 ${className}`} aria-hidden="true">
      <span className="h-px flex-1 max-w-[90px] bg-[var(--tk-zari)]/50" />
      <svg viewBox="0 0 140 28" className="w-32 h-6 shrink-0">
        {[20, 45, 70, 95, 120].map((cx, i) => (
          <g key={i}>
            <path d={`M${cx} 4 Q${cx + 6} 18 ${cx} 25 Q${cx - 6} 18 ${cx} 4 Z`} fill="var(--tk-leaf)" fillOpacity="0.82" />
            <circle cx={cx} cy="7" r="3.4" fill="#FFFDF9" stroke="var(--tk-zari)" strokeWidth="0.9" />
          </g>
        ))}
      </svg>
      <span className="h-px flex-1 max-w-[90px] bg-[var(--tk-zari)]/50" />
    </div>
  );
}
