import { Link } from 'react-router-dom';

interface BrandLogoProps {
  variant?: 'horizontal' | 'stacked' | 'symbol' | 'compact';
  theme?: 'light' | 'dark';
  showTagline?: boolean;
  to?: string;
  className?: string;
  onClick?: () => void;
}

/**
 * Crisp scalable SVG + typographic crest for THE INVITE STUDIO.
 * Pairs an open champagne-gold envelope & heart seal with watercolor blush roses,
 * midnight navy Playfair Display wordmark, and Allura script tagline.
 */
export default function BrandLogo({
  variant = 'horizontal',
  theme = 'light',
  showTagline = true,
  to,
  className = '',
  onClick,
}: BrandLogoProps) {
  const isDark = theme === 'dark';
  const titleColor = isDark ? '#FAF9F6' : '#0F2D56';
  const accentColor = isDark ? '#F3E5AB' : '#D4AF37';
  const taglineColor = isDark ? '#F7CBD3' : '#213B66';
  const envelopeFill = isDark ? '#0F2D56' : '#FFFDF9';

  const crestSvg = (
    <svg
      viewBox="0 0 180 116"
      fill="none"
      aria-hidden="true"
      className={
        variant === 'stacked'
          ? 'w-28 sm:w-32 h-auto mx-auto shrink-0'
          : variant === 'symbol'
          ? 'w-11 h-11 shrink-0'
          : variant === 'compact'
          ? 'w-11 h-auto shrink-0'
          : 'w-11 sm:w-16 h-auto shrink-0'
      }
    >
      <defs>
        <linearGradient id={`tisBrandG-${theme}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#EFD480" />
          <stop offset="50%" stopColor="#D4AF37" />
          <stop offset="100%" stopColor="#9C7314" />
        </linearGradient>
      </defs>
      {/* Sparkles rising over flap */}
      <path
        d="M96 7l2 5.2 5.2 2-5.2 2-2 5.2-2-5.2-5.2-2 5.2-2L96 7ZM72 15l1.3 3.2 3.2 1.3-3.2 1.3-1.3 3.2-1.3-3.2-3.2-1.3 3.2-1.3L72 15ZM120 15l1.3 3.2 3.2 1.3-3.2 1.3-1.3 3.2-1.3-3.2-3.2-1.3 3.2-1.3L120 15Z"
        fill={`url(#tisBrandG-${theme})`}
      />
      {/* Flourishes */}
      {variant === 'stacked' && (
        <>
          <path
            d="M52 62C30 60 12 52 3 66c-4 6-2 15 6 16 6 1 11-5 8-10"
            stroke={`url(#tisBrandG-${theme})`}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <path
            d="M140 62c22-2 40-10 49 4 4 6 2 15-6 16-6 1-11-5-8-10"
            stroke={`url(#tisBrandG-${theme})`}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </>
      )}
      {/* Envelope Outline */}
      <rect
        x="54"
        y="33"
        width="84"
        height="58"
        rx="4"
        fill={envelopeFill}
        stroke={`url(#tisBrandG-${theme})`}
        strokeWidth="3"
      />
      <path
        d="M56 35 96 66 136 35"
        stroke={`url(#tisBrandG-${theme})`}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M57 88 82 65M135 88 110 65"
        stroke={`url(#tisBrandG-${theme})`}
        strokeWidth="1.6"
        opacity="0.6"
      />
      {/* Heart Seal */}
      <path
        d="M96 76.5s-11.2-7-11.2-14c0-4 3-7.1 6.7-7.1 2.2 0 3.7 1.1 4.5 2.7.8-1.6 2.3-2.7 4.5-2.7 3.7 0 6.7 3.1 6.7 7.1 0 7-11.2 14-11.2 14Z"
        fill={`url(#tisBrandG-${theme})`}
      />
      {/* Blush Watercolor Rose Spray hugging upper-left envelope corner */}
      <g transform="translate(16 19)">
        <path
          d="M20 45c-8-4-15-10-18-17 7 2 14 7 18 17ZM27 18c-3-7-2-14 2-18 4 6 3 13-2 18ZM17 57c-8 1-14-1-17-6 6-1 13 1 17 6Z"
          fill="#8CA57B"
          opacity="0.92"
        />
        <circle cx="31" cy="39" r="14.5" fill="#F7CBD3" stroke="#DA8192" strokeWidth="1" />
        <circle cx="31" cy="39" r="9" fill="#EE9EAD" />
        <path
          d="M26 38c0-3 2.3-5.2 5-5.2s4.5 2 4.5 4.5c0 2.8-2.3 4.8-5 4.6"
          stroke="#BA566A"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <circle cx="48" cy="24" r="9.5" fill="#F7CBD3" stroke="#DA8192" strokeWidth="0.9" />
        <circle cx="48" cy="24" r="4.8" fill="#DF8596" />
        <circle cx="44" cy="54" r="7" fill="#FDE8EC" stroke="#E29AA8" strokeWidth="0.8" />
      </g>
    </svg>
  );

  const inner =
    variant === 'symbol' ? (
      crestSvg
    ) : variant === 'stacked' ? (
      <div className={`inline-flex flex-col items-center text-center select-none ${className}`}>
        {crestSvg}
        <span
          className="text-[10px] sm:text-[11px] font-serif font-bold tracking-[0.34em] uppercase mt-1 leading-none"
          style={{ color: isDark ? accentColor : titleColor }}
        >
          THE
        </span>
        <span
          className="font-serif text-2xl sm:text-3xl font-bold tracking-[0.04em] leading-tight mt-0.5"
          style={{ color: titleColor }}
        >
          INVITE STUDIO
        </span>
        {showTagline && (
          <div className="flex items-center justify-center gap-2.5 mt-1 w-full max-w-[290px]">
            <span className="h-px flex-1" style={{ backgroundColor: `${accentColor}88` }} />
            <span
              className="font-script text-lg sm:text-xl whitespace-nowrap leading-none"
              style={{ color: taglineColor }}
            >
              Your Moments, Beautifully Invited.
            </span>
            <span className="h-px flex-1" style={{ backgroundColor: `${accentColor}88` }} />
          </div>
        )}
      </div>
    ) : (
      <div
        className={`inline-flex items-center ${
          variant === 'compact' ? 'gap-2' : 'gap-1.5 sm:gap-2.5'
        } select-none min-w-0 max-w-full ${className}`}
      >
        {crestSvg}
        <div className="flex flex-col min-w-0">
          <div className="flex items-baseline gap-1 leading-none min-w-0">
            <span
              className={`font-serif font-bold uppercase shrink-0 ${
                variant === 'compact'
                  ? 'text-[7px] tracking-[0.2em]'
                  : 'text-[7px] sm:text-[9px] tracking-[0.22em] sm:tracking-[0.26em]'
              }`}
              style={{ color: accentColor }}
            >
              THE
            </span>
            <span
              className={`font-serif font-bold tracking-[0.02em] truncate ${
                variant === 'compact' ? 'text-[14px]' : 'text-[13.5px] sm:text-xl'
              }`}
              style={{ color: titleColor }}
            >
              INVITE STUDIO
            </span>
          </div>
          {showTagline && variant === 'horizontal' && (
            <span
              className="font-script text-[11px] sm:text-[15px] leading-tight truncate mt-0.5"
              style={{ color: taglineColor }}
            >
              Your Moments, Beautifully Invited.
            </span>
          )}
        </div>
      </div>
    );

  if (to) {
    return (
      <Link
        to={to}
        onClick={onClick}
        aria-label="The Invite Studio — Home"
        className="inline-flex items-center max-w-full min-w-0 group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded-xl"
      >
        {inner}
      </Link>
    );
  }

  return inner;
}

