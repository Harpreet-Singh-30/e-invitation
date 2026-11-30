/** Glowing hanging brass Fanoos lantern with amber candlelight aura. */
export function FanoosLantern({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 120" className={`w-10 h-20 mc-lantern ${className}`} aria-hidden="true">
      <defs>
        <radialGradient id="mc-lantern-glow" cx="50%" cy="55%" r="50%">
          <stop offset="0%" stopColor="#FFE082" stopOpacity="0.9" />
          <stop offset="55%" stopColor="#E6B86E" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#E6B86E" stopOpacity="0" />
        </radialGradient>
      </defs>
      <line x1="30" y1="0" x2="30" y2="28" stroke="#E6B86E" strokeWidth="1.2" strokeDasharray="2 2" />
      <circle cx="30" cy="64" r="26" fill="url(#mc-lantern-glow)" />
      <path d="M18 36 Q30 24 42 36 L44 44 H16 Z" fill="#1C2E40" stroke="#E6B86E" strokeWidth="1.3" />
      <path d="M16 44 L44 44 L40 82 L20 82 Z" fill="rgba(255, 224, 130, 0.22)" stroke="#E6B86E" strokeWidth="1.3" />
      <line x1="25" y1="44" x2="26" y2="82" stroke="#E6B86E" strokeWidth="0.9" strokeOpacity="0.7" />
      <line x1="35" y1="44" x2="34" y2="82" stroke="#E6B86E" strokeWidth="0.9" strokeOpacity="0.7" />
      <path d="M26 68 Q30 55 34 68 Q30 73 26 68 Z" fill="#FFE8A3" />
      <path d="M20 82 H40 L30 96 Z" fill="#1C2E40" stroke="#E6B86E" strokeWidth="1.2" />
    </svg>
  );
}

/** Meenakari enamel & crescent star section divider. */
export function MeenakariStarDivider({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-4 ${className}`} aria-hidden="true">
      <span className="h-px flex-1 max-w-[110px] bg-gradient-to-r from-transparent to-[#E6B86E]/60" />
      <svg viewBox="0 0 60 28" className="w-14 h-7 text-[#E6B86E] shrink-0">
        <path
          d="M30 2 L34 11 L43 14 L34 17 L30 26 L26 17 L17 14 L26 11 Z"
          fill="var(--mc-teal)"
          fillOpacity="0.35"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <circle cx="10" cy="14" r="2" fill="currentColor" fillOpacity="0.8" />
        <circle cx="50" cy="14" r="2" fill="currentColor" fillOpacity="0.8" />
      </svg>
      <span className="h-px flex-1 max-w-[110px] bg-gradient-to-l from-transparent to-[#E6B86E]/60" />
    </div>
  );
}
