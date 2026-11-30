/** Repeating geometric Phulkari Bagh diamond embroidery stitch band. */
export function PhulkariStitchBand({ className = '' }: { className?: string }) {
  return (
    <div className={`w-full overflow-hidden py-2 ${className}`} aria-hidden="true">
      <svg viewBox="0 0 600 28" className="w-full h-5" preserveAspectRatio="xMidYMid slice">
        {Array.from({ length: 15 }).map((_, i) => {
          const x = i * 40 + 20;
          return (
            <g key={i}>
              <polygon
                points={`${x},2 ${x + 14},14 ${x},26 ${x - 14},14`}
                fill="none"
                stroke="var(--bm-accent)"
                strokeWidth="1.8"
              />
              <polygon
                points={`${x},7 ${x + 7},14 ${x},21 ${x - 7},14`}
                fill={i % 2 === 0 ? 'var(--bm-primary)' : 'var(--bm-emerald)'}
                fillOpacity="0.85"
              />
              <circle cx={x + 20} cy="14" r="2.2" fill="var(--bm-accent)" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** Traditional Punjabi golden Kaleere hanging droplet ornament. */
export function KaleereHangings({ side }: { side: 'left' | 'right' }) {
  return (
    <svg
      viewBox="0 0 48 110"
      aria-hidden="true"
      className={`w-10 h-24 text-[var(--bm-accent)] pointer-events-none select-none ${
        side === 'right' ? 'scale-x-[-1]' : ''
      }`}
    >
      <line x1="24" y1="0" x2="24" y2="28" stroke="currentColor" strokeWidth="1.6" strokeDasharray="2 2" />
      <path d="M12 42 Q24 24 36 42 Z" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="1.5" />
      <line x1="15" y1="42" x2="12" y2="78" stroke="currentColor" strokeWidth="1.1" />
      <line x1="24" y1="42" x2="24" y2="92" stroke="currentColor" strokeWidth="1.2" />
      <line x1="33" y1="42" x2="36" y2="78" stroke="currentColor" strokeWidth="1.1" />
      <circle cx="12" cy="82" r="4" fill="var(--bm-primary)" stroke="currentColor" strokeWidth="1" />
      <circle cx="24" cy="96" r="5" fill="currentColor" />
      <circle cx="36" cy="82" r="4" fill="var(--bm-emerald)" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

/** Stitched marigold & silk chakri medallion. */
export function PhulkariChakri({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={`bm-chakri-svg ${className}`} aria-hidden="true">
      <circle cx="60" cy="60" r="54" fill="none" stroke="var(--bm-accent)" strokeWidth="1.5" strokeDasharray="4 4" />
      {Array.from({ length: 12 }).map((_, i) => (
        <g key={i} transform={`rotate(${i * 30} 60 60)`}>
          <path
            d="M60 10 L68 32 L60 50 L52 32 Z"
            fill={i % 2 === 0 ? 'var(--bm-primary)' : 'var(--bm-accent)'}
            fillOpacity="0.18"
            stroke="var(--bm-accent)"
            strokeWidth="1.1"
          />
        </g>
      ))}
      <circle cx="60" cy="60" r="14" fill="var(--bm-primary)" fillOpacity="0.15" stroke="var(--bm-primary)" strokeWidth="1.5" />
    </svg>
  );
}
