import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { isAdminRole, isPartnerRole } from '@invitehub/shared';
import { useAuth } from '../contexts/AuthContext';
import { prefetchTemplateGalleryExperience } from '../lib/publicThemesCache';
import BrandLogo from './BrandLogo';

interface SiteHeaderProps {
  /** Highlight active link when needed */
  activeNav?: 'home' | 'themes' | 'about' | 'contact';
}

/**
 * Unified Ivory (#FAF9F6), Midnight Navy (#0F2D56), and Champagne Gold (#D4AF37)
 * platform header matching THE INVITE STUDIO brand manual.
 */
export default function SiteHeader({ activeNav }: SiteHeaderProps) {
  const { isAuthenticated, user } = useAuth();
  const isPartner = isPartnerRole(user?.role);
  const isAdmin = isAdminRole(user?.role);
  const dashboardPath = isPartner
    ? '/partner/dashboard'
    : isAdmin
    ? '/admin/dashboard'
    : '/dashboard';
  const dashboardLabel = isPartner ? 'Partner Portal' : isAdmin ? 'Admin Console' : 'Dashboard';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { pathname, hash } = useLocation();

  const currentNav =
    activeNav ||
    (pathname.startsWith('/templates')
      ? 'themes'
      : pathname === '/about' || hash === '#about'
      ? 'about'
      : pathname === '/contact' || hash === '#contact'
      ? 'contact'
      : pathname === '/'
      ? 'home'
      : undefined);

  const navLinkClass = (isActive: boolean) =>
    `text-sm font-medium transition-colors py-1 border-b-2 ${
      isActive
        ? 'text-[#0F2D56] font-semibold border-[#D4AF37]'
        : 'text-[#0F2D56]/80 border-transparent hover:text-[#0F2D56] hover:border-[#D4AF37]/60'
    }`;

  return (
    <header className="sticky top-0 z-50 bg-[#FAF9F6]/95 backdrop-blur-md border-b border-[#D4AF37]/30 shadow-[0_2px_18px_rgba(15,45,86,0.04)] transition-all">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-[74px] flex items-center justify-between gap-2 sm:gap-4">
        <BrandLogo to="/" variant="horizontal" theme="light" className="min-w-0 shrink" />

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center space-x-7" aria-label="Primary Navigation">
          <Link to="/" className={navLinkClass(currentNav === 'home')}>
            Home
          </Link>
          <Link
            to="/templates"
            onMouseEnter={prefetchTemplateGalleryExperience}
            onPointerDown={prefetchTemplateGalleryExperience}
            onFocus={prefetchTemplateGalleryExperience}
            onTouchStart={prefetchTemplateGalleryExperience}
            className={navLinkClass(currentNav === 'themes')}
          >
            Themes
          </Link>
          <Link to="/about" className={navLinkClass(currentNav === 'about')}>
            About
          </Link>
          <Link to="/contact" className={navLinkClass(currentNav === 'contact')}>
            Contact
          </Link>
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <Link
            to="/templates"
            onMouseEnter={prefetchTemplateGalleryExperience}
            onPointerDown={prefetchTemplateGalleryExperience}
            onFocus={prefetchTemplateGalleryExperience}
            aria-label="Search Templates"
            className="p-1.5 sm:p-2 rounded-full bg-[#FAF9F6] border border-[#D4AF37]/40 text-[#0F2D56] hover:bg-[#F7CBD3]/25 transition-colors shadow-2xs"
          >
            <Search className="w-4 h-4 text-[#B58E24]" />
          </Link>

          {isAuthenticated ? (
            <Link
              to={dashboardPath}
              className="hidden sm:inline-flex items-center px-3.5 py-2 rounded-full border border-[#0F2D56]/20 bg-white text-[#0F2D56] hover:border-[#D4AF37] font-semibold text-xs transition-all"
            >
              {dashboardLabel}
            </Link>
          ) : (
            <Link
              to="/login"
              className="hidden sm:inline-flex items-center px-3.5 py-2 rounded-full border border-[#0F2D56]/20 bg-white text-[#0F2D56] hover:border-[#D4AF37] font-semibold text-xs transition-all"
            >
              Sign In
            </Link>
          )}

          {!isPartner && (
            <Link
              to={isAuthenticated ? '/invitations/new' : '/templates'}
              onMouseEnter={() => {
                if (!isAuthenticated) prefetchTemplateGalleryExperience();
              }}
              onPointerDown={() => {
                if (!isAuthenticated) prefetchTemplateGalleryExperience();
              }}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-3 sm:px-5 py-1.5 sm:py-2.5 rounded-full bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] text-[#0F2D56] font-bold text-[11px] sm:text-xs tracking-wide shadow-[0_8px_22px_-6px_rgba(212,175,55,0.45)] hover:brightness-105 active:scale-95 transition-all whitespace-nowrap border border-[#F3E5AB]"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>
                Create <span className="hidden sm:inline">Invitation</span>
              </span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden p-1.5 sm:p-2 rounded-xl text-[#0F2D56] hover:bg-[#F7CBD3]/25 border border-[#D4AF37]/30 transition-colors shrink-0"
            aria-label="Toggle Menu"
            aria-expanded={mobileMenuOpen}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {mobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-[#FAF9F6] border-t border-[#D4AF37]/25 px-4 py-3 space-y-1.5 shadow-lg">
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3.5 py-2.5 text-sm font-medium text-[#0F2D56] hover:bg-[#F7CBD3]/20 rounded-xl"
          >
            Home
          </Link>
          <Link
            to="/templates"
            onMouseEnter={prefetchTemplateGalleryExperience}
            onPointerDown={prefetchTemplateGalleryExperience}
            onTouchStart={prefetchTemplateGalleryExperience}
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3.5 py-2.5 text-sm font-medium text-[#0F2D56] hover:bg-[#F7CBD3]/20 rounded-xl"
          >
            Themes Catalog
          </Link>
          <Link
            to="/about"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3.5 py-2.5 text-sm font-medium text-[#0F2D56] hover:bg-[#F7CBD3]/20 rounded-xl"
          >
            About The Invite Studio
          </Link>
          <Link
            to="/contact"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3.5 py-2.5 text-sm font-medium text-[#0F2D56] hover:bg-[#F7CBD3]/20 rounded-xl"
          >
            Contact
          </Link>
          {isAuthenticated ? (
            <Link
              to={dashboardPath}
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3.5 py-2.5 text-sm font-semibold text-[#0F2D56] bg-[#F7CBD3]/20 rounded-xl"
            >
              {isPartner ? 'Partner Dashboard' : isAdmin ? 'Admin Console' : 'My Dashboard'}
            </Link>
          ) : (
            <Link
              to="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3.5 py-2.5 text-sm font-semibold text-[#0F2D56] bg-[#F7CBD3]/20 rounded-xl"
            >
              Sign In / Register
            </Link>
          )}
        </div>
      )}
    </header>
  );
}

