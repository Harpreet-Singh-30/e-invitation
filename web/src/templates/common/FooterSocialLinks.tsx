export interface FooterSocialLinkItem {
  key: string;
  label: string;
  url: string;
}

const SOCIAL_PATHS: Record<string, string> = {
  instagram:
    'M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Zm5 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm5.2-.8a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z',
  facebook: 'M14 8h2.5V4.5H14c-2.2 0-3.5 1.3-3.5 3.5v2H8v3h2.5v7H14v-7h2.5l.5-3H14V8Z',
  youtube:
    'M21 8.2a2.5 2.5 0 0 0-1.8-1.8C17.6 6 12 6 12 6s-5.6 0-7.2.4A2.5 2.5 0 0 0 3 8.2 26 26 0 0 0 2.6 12a26 26 0 0 0 .4 3.8 2.5 2.5 0 0 0 1.8 1.8c1.6.4 7.2.4 7.2.4s5.6 0 7.2-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 21.4 12a26 26 0 0 0-.4-3.8ZM10 15V9l5 3-5 3Z',
  location:
    'M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10Zm0-8a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
};

export function extractFooterSocialLinks(
  footerCfg: Record<string, any> | undefined | null,
  safeHref: (url: unknown) => string
): FooterSocialLinkItem[] {
  if (!footerCfg) return [];
  return [
    { key: 'instagram', label: 'Instagram', url: safeHref(footerCfg.instagram_url) },
    { key: 'facebook', label: 'Facebook', url: safeHref(footerCfg.facebook_url) },
    { key: 'youtube', label: 'YouTube', url: safeHref(footerCfg.youtube_url) },
    { key: 'location', label: 'Venue Map', url: safeHref(footerCfg.location_url) },
  ].filter((item) => item.url !== '#');
}

export default function FooterSocialLinks({
  links,
  className = 'flex items-center justify-center gap-3',
  itemClassName = 'w-9 h-9 rounded-full border border-current/30 flex items-center justify-center hover:opacity-80 transition',
}: {
  links: FooterSocialLinkItem[];
  className?: string;
  itemClassName?: string;
}) {
  if (!links.length) return null;
  return (
    <div className={className}>
      {links.map((soc) => (
        <a
          key={soc.key}
          href={soc.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={soc.label}
          title={soc.label}
          className={itemClassName}
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            aria-hidden="true"
          >
            <path d={SOCIAL_PATHS[soc.key] || SOCIAL_PATHS.location} />
          </svg>
        </a>
      ))}
    </div>
  );
}

