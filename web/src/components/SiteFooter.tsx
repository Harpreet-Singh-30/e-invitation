import { Link } from 'react-router-dom';
import BrandLogo from './BrandLogo';

/**
 * Midnight Navy (#0F2D56) brand footer with Champagne Gold (#D4AF37) hairline details
 * matching the Dark Theme Variant in THE INVITE STUDIO brand sheet.
 */
export default function SiteFooter({ bottomPad = 'pb-24 sm:pb-12' }: { bottomPad?: string }) {
  return (
    <footer
      id="contact"
      className={`bg-[#0F2D56] text-[#FAF9F6]/85 pt-14 ${bottomPad} border-t-2 border-[#D4AF37]/50 relative overflow-hidden mt-auto`}
    >
      {/* Delicate Champagne Gold Botanical Corner Flourishes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 -right-16 w-72 h-72 rounded-full bg-[#A7A1D6]/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -left-16 w-72 h-72 rounded-full bg-[#F7CBD3]/10 blur-3xl"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 pb-10 border-b border-[#D4AF37]/25">
          {/* Brand Column */}
          <div className="md:col-span-4 space-y-3">
            <BrandLogo to="/" variant="horizontal" theme="dark" />
            <p className="text-xs text-[#FAF9F6]/70 leading-relaxed max-w-sm">
              Bespoke digital stationery for life&apos;s treasured milestones — weddings, birthdays, baby showers, anniversaries, festive celebrations, and executive galas.
            </p>
          </div>

          {/* Navigation */}
          <div className="md:col-span-2">
            <span className="font-serif text-sm font-semibold text-[#F3E5AB] block mb-3 tracking-wide">
              Navigation
            </span>
            <ul className="space-y-2 text-xs text-[#FAF9F6]/75">
              <li><Link to="/" className="hover:text-[#F3E5AB] transition-colors">Home</Link></li>
              <li><Link to="/templates" className="hover:text-[#F3E5AB] transition-colors">Explore Themes</Link></li>
              <li><Link to="/about" className="hover:text-[#F3E5AB] transition-colors">About Studio</Link></li>
              <li><Link to="/contact" className="hover:text-[#F3E5AB] transition-colors">Contact Us</Link></li>
              <li><Link to="/dashboard" className="hover:text-[#F3E5AB] transition-colors">My Dashboard</Link></li>
              <li><Link to="/invitations/new" className="hover:text-[#F3E5AB] transition-colors">Create Invitation</Link></li>
            </ul>
          </div>

          {/* Celebration Categories */}
          <div className="md:col-span-3">
            <span className="font-serif text-sm font-semibold text-[#F3E5AB] block mb-3 tracking-wide">
              Celebrations
            </span>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-[#FAF9F6]/75">
              <li><Link to="/templates?category=wedding" className="hover:text-[#F3E5AB] transition-colors">Weddings</Link></li>
              <li><Link to="/templates?category=engagement" className="hover:text-[#F3E5AB] transition-colors">Engagements</Link></li>
              <li><Link to="/templates?category=birthday" className="hover:text-[#F3E5AB] transition-colors">Birthdays</Link></li>
              <li><Link to="/templates?category=baby_shower" className="hover:text-[#F3E5AB] transition-colors">Baby Showers</Link></li>
              <li><Link to="/templates?category=anniversary" className="hover:text-[#F3E5AB] transition-colors">Anniversaries</Link></li>
              <li><Link to="/templates?category=religious" className="hover:text-[#F3E5AB] transition-colors">Festivals &amp; Puja</Link></li>
              <li><Link to="/templates?category=other" className="hover:text-[#F3E5AB] transition-colors">Corporate Events</Link></li>
            </ul>
          </div>

          {/* Contact & Social */}
          <div className="md:col-span-3 space-y-3">
            <span className="font-serif text-sm font-semibold text-[#F3E5AB] block tracking-wide">
              Connect With Us
            </span>
            <p className="text-xs text-[#FAF9F6]/75 leading-relaxed">
              Studio Support:{' '}
              <a href="mailto:hello@theinvitestudio.com" className="text-[#F3E5AB] hover:underline">
                hello@theinvitestudio.com
              </a>
            </p>
            <p className="text-xs">
              <Link to="/contact" className="text-[#F3E5AB] hover:underline font-medium">
                Send an inquiry or chat on WhatsApp &rarr;
              </Link>
            </p>
            <div className="flex items-center gap-2.5 pt-1">
              {[
                { label: 'Instagram', path: 'M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Zm5 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm5.2-.8a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z' },
                { label: 'Facebook', path: 'M14 8h2.5V4.5H14c-2.2 0-3.5 1.3-3.5 3.5v2H8v3h2.5v7H14v-7h2.5l.5-3H14V8Z' },
                { label: 'YouTube', path: 'M21 8.2a2.5 2.5 0 0 0-1.8-1.8C17.6 6 12 6 12 6s-5.6 0-7.2.4A2.5 2.5 0 0 0 3 8.2 26 26 0 0 0 2.6 12a26 26 0 0 0 .4 3.8 2.5 2.5 0 0 0 1.8 1.8c1.6.4 7.2.4 7.2.4s5.6 0 7.2-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 21.4 12a26 26 0 0 0-.4-3.8ZM10 15V9l5 3-5 3Z' },
                { label: 'Pinterest', path: 'M12 2a10 10 0 0 0-3.6 19.3c-.1-.8-.1-2 .1-2.8l1-4.3s-.2-.5-.2-1.2c0-1.2.7-2 1.5-2 .7 0 1 .5 1 1.2 0 .7-.5 1.8-.7 2.8-.2.8.4 1.5 1.2 1.5 1.5 0 2.6-1.5 2.6-3.7 0-1.9-1.4-3.3-3.3-3.3-2.3 0-3.6 1.7-3.6 3.5 0 .7.3 1.4.6 1.8.1.1.1.2.1.3l-.2.9c0 .1-.1.2-.3.1-1-.5-1.6-1.9-1.6-3.1 0-2.5 1.8-4.8 5.2-4.8 2.8 0 4.9 2 4.9 4.6 0 2.8-1.7 5-4.1 5-.8 0-1.6-.4-1.8-.9l-.5 1.9c-.2.7-.7 1.6-1 2.2A10 10 0 1 0 12 2Z' },
              ].map((s) => (
                <Link
                  key={s.label}
                  to="/templates"
                  aria-label={s.label}
                  className="w-8 h-8 rounded-full border border-[#D4AF37]/45 text-[#F3E5AB] hover:bg-[#D4AF37]/15 flex items-center justify-center transition-colors"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                    <path d={s.path} />
                  </svg>
                </Link>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-6 text-[11px] text-[#FAF9F6]/60 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>© 2026/27 The Invite Studio. All rights reserved.</span>
          <span className="font-script text-base text-[#F7CBD3]/90">
            Your Moments, Beautifully Invited.
          </span>
        </div>
      </div>
    </footer>
  );
}

