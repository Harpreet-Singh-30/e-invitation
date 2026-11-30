/** Minimalist circular monogram chop stamp used on the magazine masthead and cover. */
export function EditorialMonogramSeal({ p1Initial, p2Initial }: { p1Initial: string; p2Initial: string }) {
  return (
    <svg viewBox="0 0 84 84" className="w-16 h-16 text-[var(--ue-accent)]" aria-hidden="true">
      <circle cx="42" cy="42" r="39" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="2 3" />
      <circle cx="42" cy="42" r="33" fill="none" stroke="currentColor" strokeWidth="0.9" />
      <path d="M22 42 H62" stroke="currentColor" strokeWidth="0.7" strokeOpacity="0.5" />
      <text
        x="42"
        y="37"
        textAnchor="middle"
        fill="currentColor"
        fontFamily="Cormorant Garamond, Georgia, serif"
        fontSize="16"
        fontStyle="italic"
      >
        {p1Initial}
      </text>
      <text
        x="42"
        y="56"
        textAnchor="middle"
        fill="currentColor"
        fontFamily="Cormorant Garamond, Georgia, serif"
        fontSize="16"
        fontStyle="italic"
      >
        {p2Initial}
      </text>
    </svg>
  );
}

/** Fine architectural hairline Lotus Crest used delicately as an editorial section marker. */
export function CoutureLotusRule({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-4 ${className}`} aria-hidden="true">
      <span className="h-px flex-1 max-w-[110px] bg-[var(--ue-border)]" />
      <svg viewBox="0 0 44 22" className="w-9 h-4 text-[var(--ue-accent)] shrink-0">
        <path d="M22 3 C25 9 25 14 22 18 C19 14 19 9 22 3 Z" fill="none" stroke="currentColor" strokeWidth="1.1" />
        <path d="M22 18 C15 16 11 11 12 6 C16 9 19 13 22 18 Z" fill="none" stroke="currentColor" strokeWidth="1" />
        <path d="M22 18 C29 16 33 11 32 6 C28 9 25 13 22 18 Z" fill="none" stroke="currentColor" strokeWidth="1" />
      </svg>
      <span className="h-px flex-1 max-w-[110px] bg-[var(--ue-border)]" />
    </div>
  );
}

/** Minimalist 1px corner registration ticks evoking fine print editorial layouts. */
export function PrintRegistrationMarks() {
  return (
    <>
      <span className="ue-reg-mark is-tl" aria-hidden="true" />
      <span className="ue-reg-mark is-tr" aria-hidden="true" />
      <span className="ue-reg-mark is-bl" aria-hidden="true" />
      <span className="ue-reg-mark is-br" aria-hidden="true" />
    </>
  );
}
