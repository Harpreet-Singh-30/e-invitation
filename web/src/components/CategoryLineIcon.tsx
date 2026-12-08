interface CategoryLineIconProps {
  category: string;
  className?: string;
}

/**
 * Champagne-gold delicate line icons tailored to each celebration category,
 * reflecting the reference stationery sheet iconography.
 */
export default function CategoryLineIcon({
  category,
  className = 'w-7 h-7',
}: CategoryLineIconProps) {
  const key = category.toLowerCase();

  // Weddings: Intertwined diamond rings
  if (key.includes('wedding')) {
    return (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
        <circle cx="12.5" cy="18.5" r="7" />
        <circle cx="20.5" cy="18.5" r="7" />
        <path d="M12.5 8.5 15 11.5 12.5 14 10 11.5 12.5 8.5Z" />
        <path d="M12.5 4.5v2M9 6l1 1.4M16 6l-1 1.4" strokeLinecap="round" />
      </svg>
    );
  }

  // Engagements: Diamond ring gemstone + sparkles
  if (key.includes('engagement')) {
    return (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
        <circle cx="16" cy="19.5" r="7.5" />
        <path d="M12.5 8.5h7l2 3.5-5.5 4-5.5-4 2-3.5Z" strokeLinejoin="round" />
        <path d="M16 4v2M8.5 6.5l1.2 1.2M23.5 6.5l-1.2 1.2" strokeLinecap="round" />
      </svg>
    );
  }

  // Birthdays: Tiered cake with three glowing candles
  if (key.includes('birthday')) {
    return (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
        <rect x="6" y="19" width="20" height="7.5" rx="2" />
        <rect x="9" y="12.5" width="14" height="6.5" rx="1.5" />
        <path d="M12 12.5v-3M16 12.5v-3.5M20 12.5v-3" strokeLinecap="round" />
        <circle cx="12" cy="7.5" r="1" fill="currentColor" />
        <circle cx="16" cy="7" r="1" fill="currentColor" />
        <circle cx="20" cy="7.5" r="1" fill="currentColor" />
        <path d="M9 22.5c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0" strokeLinecap="round" />
      </svg>
    );
  }

  // Baby Showers: Gentle baby footprints
  if (key.includes('baby')) {
    return (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.55" className={className} aria-hidden="true">
        <path d="M10.5 13c1.8 0 2.8 1.8 2.5 4.2-.3 2.5-1.4 3.8-2.6 3.8-1.5 0-2.5-1.5-2.3-4 .2-2.4 1.1-4 2.4-4Z" />
        <circle cx="7.5" cy="9.5" r="0.9" fill="currentColor" />
        <circle cx="9.8" cy="8.2" r="1" fill="currentColor" />
        <circle cx="12.3" cy="8.7" r="0.95" fill="currentColor" />
        <circle cx="14.1" cy="10.2" r="0.8" fill="currentColor" />
        <path d="M21 15.5c1.8 0 2.8 1.8 2.5 4.2-.3 2.5-1.4 3.8-2.6 3.8-1.5 0-2.5-1.5-2.3-4 .2-2.4 1.1-4 2.4-4Z" />
        <circle cx="18" cy="12" r="0.85" fill="currentColor" />
        <circle cx="20.4" cy="10.7" r="1" fill="currentColor" />
        <circle cx="22.8" cy="11.2" r="0.95" fill="currentColor" />
        <circle cx="24.6" cy="12.8" r="0.8" fill="currentColor" />
      </svg>
    );
  }

  // Anniversaries: Romantic heart outline + delicate inner shimmer
  if (key.includes('anniversary') || key.includes('bridal')) {
    return (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
        <path d="M16 26.5S6 20 6 12.6C6 8.8 8.8 6 12.2 6c2 0 3.3 1 3.8 2.4.5-1.4 1.8-2.4 3.8-2.4 3.4 0 6.2 2.8 6.2 6.6 0 7.4-10 13.9-10 13.9Z" strokeLinejoin="round" />
        <path d="M12.5 11.5c.8-.7 2-.8 3-.2" strokeLinecap="round" opacity="0.7" />
      </svg>
    );
  }

  // Housewarming: Warm courtyard roof & door + key dot
  if (key.includes('house')) {
    return (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
        <path d="M5.5 15.5 16 6.5l10.5 9" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M8.5 14v11.5h15V14" strokeLinejoin="round" />
        <path d="M13.5 25.5v-6a2.5 2.5 0 0 1 5 0v6" />
      </svg>
    );
  }

  // Corporate Events: Sleek briefcase / invitation card fold
  if (key.includes('corporate')) {
    return (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
        <rect x="5" y="10" width="22" height="15" rx="2.5" />
        <path d="M12 10V7.5A1.5 1.5 0 0 1 13.5 6h5A1.5 1.5 0 0 1 20 7.5V10" />
        <path d="M5.5 16.5h21" />
        <circle cx="16" cy="16.5" r="1.5" fill="currentColor" />
      </svg>
    );
  }

  // Religious / Festivals: Glowing traditional diya flame
  if (key.includes('relig') || key.includes('festival')) {
    return (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
        <path d="M16 5.5c2 3.2 3.2 5.4 3.2 7.2a3.2 3.2 0 1 1-6.4 0c0-1.8 1.2-4 3.2-7.2Z" />
        <path d="M6.5 18.5c0 4.5 4.3 7.5 9.5 7.5s9.5-3 9.5-7.5H6.5Z" strokeLinejoin="round" />
        <path d="M10.5 9.5l1.2 1.2M21.5 9.5l-1.2 1.2" strokeLinecap="round" />
      </svg>
    );
  }

  // Celebrations / Family / Party / Other: Wrapped luxury gift box
  return (
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
      <rect x="6" y="12.5" width="20" height="4" rx="1" />
      <rect x="7.5" y="16.5" width="17" height="10" rx="1.5" />
      <path d="M16 12.5v14" />
      <path d="M16 12.5c-2.2 0-4.2-1.4-4.2-3s1.8-2.6 3-1.4c.8.8 1.2 2.4 1.2 4.4ZM16 12.5c2.2 0 4.2-1.4 4.2-3s-1.8-2.6-3-1.4c-.8.8-1.2 2.4-1.2 4.4Z" />
    </svg>
  );
}

