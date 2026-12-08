import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import FloatingWhatsAppButton from '../components/FloatingWhatsAppButton';
import TemplateThumbnail from '../components/TemplateThumbnail';
import {
  Sparkles,
  Search,
  Plus,
  ArrowRight,
  CheckCircle2,
  Pause,
  Play,
  ChevronRight,
  Crown,
  Calendar,
  Gift,
  MessageCircle,
  Star,
  Heart,
  Flame,
  Home as HomeIcon,
  Cake,
  LayoutTemplate,
  Grid,
  UserCheck
} from 'lucide-react';

const HERO_SHOWCASE_TEMPLATES = [
  {
    slug: 'gulab-mahal',
    name: 'Gulab Mahal',
    tagline: 'Ivory Floral Romance',
    category: 'wedding',
    templateComponent: 'GulabMahalTemplate',
  },
  {
    slug: 'royal-jaipur',
    name: 'Royal Jaipur',
    tagline: 'Heritage Haveli',
    category: 'wedding',
    templateComponent: 'RoyalJaipurTemplate',
  },
  {
    slug: 'mughal-charbagh',
    name: 'Noor-e-Charbagh',
    tagline: 'Moonlit Courtyard',
    category: 'wedding',
    templateComponent: 'MughalCharbaghTemplate',
  },
] as const;

export default function Home() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroShowcaseIdx, setHeroShowcaseIdx] = useState(0);
  const [heroPreviewPaused, setHeroPreviewPaused] = useState(false);
  const [isCompactHeroPhone, setIsCompactHeroPhone] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const syncWidth = () => setIsCompactHeroPhone(window.innerWidth < 640);
    window.addEventListener('resize', syncWidth);
    return () => window.removeEventListener('resize', syncWidth);
  }, []);

  const activeShowcase = HERO_SHOWCASE_TEMPLATES[heroShowcaseIdx] || HERO_SHOWCASE_TEMPLATES[0];
  const heroFrameWidth = isCompactHeroPhone ? 248 : 276;
  const heroFrameHeight = isCompactHeroPhone ? 416 : 478;

  // Interactive Confetti Particle System
  const triggerConfetti = (e?: React.MouseEvent) => {
    let originX = window.innerWidth / 2;
    let originY = window.innerHeight * 0.45;

    if (e && e.currentTarget) {
      const rect = e.currentTarget.getBoundingClientRect();
      originX = rect.left + rect.width / 2;
      originY = rect.top + rect.height / 2;
    }

    const colors = ['#f59e0b', '#be123c', '#d4af37', '#eab308', '#991b1b', '#003f3c', '#ffffff'];
    const count = 35;

    for (let i = 0; i < count; i++) {
      const p = document.createElement('div');
      p.className = 'confetti-particle';

      const size = Math.random() * 7 + 4;
      const angle = Math.PI * 2 * Math.random() - Math.PI / 2;
      const dist = Math.random() * 150 + 50;
      const dx = Math.cos(angle) * dist + 'px';
      const dy = Math.sin(angle) * dist - 40 + 'px';
      const rot = Math.random() * 720 - 360 + 'deg';

      p.style.width = `${size}px`;
      p.style.height = `${size}px`;
      p.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
      p.style.left = `${originX - size / 2}px`;
      p.style.top = `${originY - size / 2}px`;
      p.style.setProperty('--dx', dx);
      p.style.setProperty('--dy', dy);
      p.style.setProperty('--rot', rot);

      document.body.appendChild(p);

      setTimeout(() => {
        if (p.parentNode) p.parentNode.removeChild(p);
      }, 1200);
    }
  };

  return (
    <div className="kora-bg text-slate-800 font-sans antialiased selection:bg-amber-200 selection:text-red-950 overflow-x-hidden min-h-screen flex flex-col justify-between">
      {/* ========================================================
          STICKY HEADER / NAVIGATION BAR
      ======================================================== */}
      <header className="sticky top-0 z-50 glass-nav border-b border-amber-200/70 transition-all duration-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between">
          {/* Brand Logo: Royal Diya / Indo-Chic Accent */}
          <Link to="/" aria-label="InviteHub Home" className="flex items-center gap-2.5 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary via-primary-container to-amber-600 flex items-center justify-center text-amber-200 shadow-gold-soft border border-amber-300/40 group-hover:scale-105 transition-transform">
              <svg className="w-5 h-5 text-amber-200" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2C12 2 15.5 6.5 15.5 9.5C15.5 11.5 14 13 12 13C10 13 8.5 11.5 8.5 9.5C8.5 6.5 12 2 12 2Z" />
                <path d="M4 14C4 18.4 7.6 22 12 22C16.4 22 20 18.4 20 14C20 13.5 19.5 13 19 13H5C4.5 13 4 13.5 4 14Z" opacity="0.85" />
                <circle cx="12" cy="7" fill="#FFF275" r="1.5" />
              </svg>
            </div>
            <div className="flex flex-col">
              <span className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-slate-900 leading-none">
                Invite<span className="text-primary font-bold">Hub</span>
              </span>
              <span className="text-[9px] uppercase tracking-[0.22em] text-secondary font-bold mt-0.5">
                Indo-Chic Invitations
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center space-x-7 text-sm font-medium text-slate-700">
            <a href="#occasions" className="hover:text-primary transition-colors">
              Occasions
            </a>
            <Link to="/templates" className="hover:text-primary transition-colors flex items-center gap-1">
              <span>Catalog</span>
              <span className="text-[10px] bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded-full border border-amber-300">New</span>
            </Link>
            <a href="#how-it-works" className="hover:text-primary transition-colors">
              How It Works
            </a>
            <a href="#templates" className="hover:text-primary transition-colors">
              Masterpieces
            </a>
          </nav>

          {/* Right Action Buttons */}
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/templates"
              aria-label="Search Occasions"
              className="w-9 h-9 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-900 flex items-center justify-center transition-colors active:scale-95 border border-amber-200/80"
              title="Search Templates"
            >
              <Search className="w-4 h-4" />
            </Link>

            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                <Link
                  to="/dashboard"
                  className="hidden sm:inline-flex px-4 py-2 rounded-xl text-slate-800 hover:text-primary font-medium text-xs transition border border-amber-200 bg-white/80"
                >
                  Dashboard
                </Link>
                <Link
                  to="/invitations/new"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-primary via-primary-container to-amber-700 text-white font-semibold text-xs shadow-md shadow-red-900/20 active:scale-95 transition-all border border-amber-300/40"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Create</span>
                </Link>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="hidden sm:inline-flex px-3.5 py-2 rounded-xl text-slate-700 hover:text-primary font-medium text-xs transition"
                >
                  Sign In
                </Link>
                <Link
                  to="/invitations/new"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-primary via-primary-container to-amber-700 text-white font-semibold text-xs shadow-md shadow-red-900/20 active:scale-95 transition-all border border-amber-300/40"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Create Free</span>
                </Link>
              </div>
            )}

            {/* Mobile menu hamburger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-amber-100/50"
              aria-label="Toggle navigation menu"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                {mobileMenuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile dropdown menu */}
        {mobileMenuOpen && (
          <div className="md:hidden px-4 pt-2 pb-4 bg-white/95 border-b border-amber-200/80 space-y-2">
            <a
              href="#occasions"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm font-medium text-slate-700 hover:bg-amber-50 rounded-lg"
            >
              Occasions
            </a>
            <Link
              to="/templates"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm font-medium text-slate-700 hover:bg-amber-50 rounded-lg"
            >
              Templates Catalog
            </Link>
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm font-medium text-slate-700 hover:bg-amber-50 rounded-lg"
            >
              How It Works
            </a>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 text-sm font-medium text-primary hover:bg-amber-50 rounded-lg"
              >
                My Dashboard
              </Link>
            ) : (
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 text-sm font-medium text-primary hover:bg-amber-50 rounded-lg"
              >
                Sign In / Register
              </Link>
            )}
          </div>
        )}
      </header>

      {/* ========================================================
          MAIN CONTENT AREA (Expansive Responsive 12-Column Layout)
      ======================================================== */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative overflow-hidden pb-24 flex-grow w-full">
        {/* Traditional Auspicious Ambient Accents */}
        <div className="absolute -top-12 -left-16 w-96 h-96 bg-amber-300/20 rounded-full blur-3xl pointer-events-none -z-10" />
        <div className="absolute top-48 -right-20 w-[30rem] h-[30rem] bg-red-400/15 rounded-full blur-3xl pointer-events-none -z-10" />
        <div className="absolute top-[850px] -left-12 w-96 h-96 bg-amber-400/20 rounded-full blur-3xl pointer-events-none -z-10" />

        {/* ----------------------------------------------------
            HERO SECTION (12-Column Asymmetrical Editorial Grid)
        ---------------------------------------------------- */}
        <section className="pt-8 sm:pt-12 lg:pt-16 pb-10 lg:pb-16" id="hero-section">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left Column (7 cols): Editorial Copy & Primary CTAs */}
            <div className="lg:col-span-7 flex flex-col items-center lg:items-start text-center lg:text-left">
              {/* Top Auspicious Micro Badge */}
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-100/90 to-red-50 border border-amber-300 text-primary text-xs font-semibold tracking-wide shadow-xs mb-4">
                <span className="text-amber-600">✦</span>
                <span className="font-serif italic text-xs sm:text-sm">Shubh Vivaha &amp; Modern Utsavs</span>
                <span className="text-amber-600">✦</span>
              </div>

              {/* Main Heading */}
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif text-slate-900 leading-[1.12] font-bold tracking-tight">
                Royal Grandeur, <br />
                <span className="italic font-serif text-primary">Effortlessly Digital</span>
              </h1>

              <p className="mt-5 text-slate-600 text-sm sm:text-base lg:text-lg leading-relaxed max-w-xl">
                Bespoke wedding and celebration e-cards inspired by heritage jaali, royal pichwai craft, and modern luxury.
                Delivered instantly with seamless RSVP tracking via WhatsApp.
              </p>

              {/* Primary Action Buttons */}
              <div className="mt-8 flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
                <Link
                  to="/templates"
                  className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-gradient-to-r from-primary via-primary-container to-amber-700 text-white font-semibold text-sm shadow-sindoor-soft active:scale-[0.98] transition-all flex items-center justify-center gap-2.5 border border-amber-300/40 hover:brightness-105"
                >
                  <span>Explore Royal Templates</span>
                  <ArrowRight className="w-4 h-4 text-amber-200" />
                </Link>

                <a
                  href="#occasions"
                  className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-white/95 border border-amber-200 text-secondary font-semibold text-sm hover:bg-amber-50 active:scale-[0.98] transition-all shadow-xs flex items-center justify-center"
                >
                  Curated Occasions
                </a>
              </div>

              {/* Value Props Micro Highlights */}
              <div className="mt-7 flex flex-wrap items-center justify-center lg:justify-start gap-4 sm:gap-6 text-xs font-medium text-amber-900/80">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-primary stroke-[2.5]" />
                  <span>Instant WhatsApp Share</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-primary stroke-[2.5]" />
                  <span>Live Shagun &amp; RSVP</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-primary stroke-[2.5]" />
                  <span>Multi-Event Itinerary</span>
                </div>
              </div>

              {/* Micro Trust Stats */}
              <div className="mt-8 pt-6 border-t border-amber-200/60 grid grid-cols-3 gap-4 w-full max-w-md text-center lg:text-left">
                <div>
                  <div className="font-serif text-xl sm:text-2xl font-bold text-slate-900">18,000+</div>
                  <div className="text-[11px] text-slate-500 font-medium">Couples Celebrated</div>
                </div>
                <div>
                  <div className="font-serif text-xl sm:text-2xl font-bold text-primary">100%</div>
                  <div className="text-[11px] text-slate-500 font-medium">WhatsApp Delivery</div>
                </div>
                <div>
                  <div className="font-serif text-xl sm:text-2xl font-bold text-amber-700">4.96 ★</div>
                  <div className="text-[11px] text-slate-500 font-medium">Guest Satisfaction</div>
                </div>
              </div>
            </div>

            {/* Right Column (5 cols): Automatic Scrolling Royal Template Showcase */}
            <div className="lg:col-span-5 flex flex-col items-center w-full mt-2 lg:mt-0">
              <div className="relative flex flex-col items-center" id="invitation-hero">
                {/* Floating Gold Foil Stamped Badge */}
                <div className="self-start mb-2 ml-2 z-20 bg-gradient-to-r from-amber-600 via-amber-700 to-primary text-amber-100 border border-amber-300/80 text-[11px] font-bold px-3.5 py-1 rounded-full shadow-md flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" aria-hidden="true" />
                  <span>Live Auto-Scroll · {activeShowcase.name}</span>
                </div>

                {/* Golden Smartphone Frame */}
                <div
                  className="relative rounded-[38px] p-[9px] bg-gradient-to-b from-[#FFFDF9] to-[#F5E9D4] border-2 border-amber-300/90 shadow-card-royal"
                  style={{ width: heroFrameWidth + 22 }}
                >
                  {/* Play / Pause Auto-Scroll Toggle */}
                  <button
                    type="button"
                    onClick={() => setHeroPreviewPaused((prev) => !prev)}
                    aria-label={heroPreviewPaused ? 'Resume auto-scroll preview' : 'Pause auto-scroll preview'}
                    title={heroPreviewPaused ? 'Resume auto-scroll' : 'Pause auto-scroll'}
                    className="absolute top-3.5 right-3.5 z-30 w-8 h-8 rounded-full bg-[#1A1423]/80 hover:bg-[#1A1423] text-amber-200 border border-amber-300/60 shadow-md flex items-center justify-center backdrop-blur-sm cursor-pointer transition-transform active:scale-95"
                  >
                    {heroPreviewPaused ? <Play className="w-3.5 h-3.5 fill-current ml-0.5" /> : <Pause className="w-3.5 h-3.5" />}
                  </button>

                  {/* Phone Screen Viewport */}
                  <div
                    className="relative rounded-[29px] overflow-hidden bg-[#14111E] border border-amber-200/70"
                    style={{ width: heroFrameWidth, height: heroFrameHeight }}
                  >
                    {/* Subtle Phone Notch */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-16 h-2.5 bg-[#FFFDF9] rounded-b-lg z-20 shadow-xs"
                    />

                    <TemplateThumbnail
                      key={activeShowcase.slug}
                      slug={activeShowcase.slug}
                      name={activeShowcase.name}
                      templateComponent={activeShowcase.templateComponent}
                      category={activeShowcase.category}
                      description={activeShowcase.tagline}
                      variant="phone"
                      hovered={!heroPreviewPaused}
                      frameWidth={heroFrameWidth}
                      frameHeight={heroFrameHeight}
                    />

                    {/* Subtle Gradient Overlay CTA at bottom edge */}
                    <Link
                      to={`/templates/${activeShowcase.slug}`}
                      className="absolute inset-x-0 bottom-0 z-20 pt-8 pb-3 px-3 bg-gradient-to-t from-[#1A0D10]/85 via-[#1A0D10]/35 to-transparent flex items-center justify-center"
                    >
                      <span className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-primary via-primary-container to-amber-700 text-white text-[11px] font-semibold tracking-wide border border-amber-300/70 shadow-md flex items-center gap-1.5 hover:brightness-110 transition-all">
                        <span>Preview Full Invitation</span>
                        <ArrowRight className="w-3 h-3 text-amber-200" />
                      </span>
                    </Link>
                  </div>
                </div>

                {/* Compact Showcase Switcher Pills (Desktop & Mobile) */}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
                  {HERO_SHOWCASE_TEMPLATES.map((tpl, idx) => {
                    const active = idx === heroShowcaseIdx;
                    return (
                      <button
                        key={tpl.slug}
                        type="button"
                        onClick={() => {
                          setHeroShowcaseIdx(idx);
                          setHeroPreviewPaused(false);
                        }}
                        className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer border ${
                          active
                            ? 'bg-primary text-amber-50 border-amber-400 shadow-xs'
                            : 'bg-white/90 text-slate-700 border-amber-200/80 hover:border-amber-400'
                        }`}
                      >
                        {tpl.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ----------------------------------------------------
            CURATED OCCASIONS CAROUSEL / GRID SECTION
        ---------------------------------------------------- */}
        <section className="pt-6 pb-8" id="occasions">
          <div className="mb-6 flex items-end justify-between">
            <div>
              <span className="text-[10px] sm:text-xs font-bold text-primary tracking-widest uppercase">
                Curated Celebrations
              </span>
              <h2 className="text-2xl sm:text-3xl font-serif font-bold text-slate-900 mt-1">
                Festive &amp; Global Occasions
              </h2>
            </div>
            <Link
              to="/templates"
              className="text-xs sm:text-sm font-semibold text-primary hover:text-red-900 flex items-center gap-0.5 group"
            >
              <span>View All</span>
              <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>

          {/* Responsive Layout: Smooth swipeable row on mobile, full 5-column grid on md/lg */}
          <div className="flex md:grid md:grid-cols-3 lg:grid-cols-5 gap-4 overflow-x-auto md:overflow-x-visible no-scrollbar pb-3 md:pb-0 pt-1 scroll-smooth snap-x snap-mandatory">
            {/* Occasion 1: Wedding */}
            <div
              onClick={() => navigate('/templates?category=wedding')}
              className="snap-start shrink-0 w-44 md:w-auto p-5 rounded-2xl bg-white/95 border border-amber-200 shadow-xs flex flex-col items-center text-center cursor-pointer active:scale-95 transition-all hover:border-amber-400 hover:shadow-md group"
            >
              <div className="w-14 h-14 rounded-2xl bg-red-50 text-primary flex items-center justify-center mb-3 border border-red-100 group-hover:scale-105 transition-transform">
                <Heart className="w-7 h-7" />
              </div>
              <span className="text-sm font-bold text-slate-900">Wedding &amp; Pre-Wedding</span>
              <span className="text-xs text-amber-700 mt-1">Sangeet, Haldi, Mehendi</span>
            </div>

            {/* Occasion 2: Puja & Rituals */}
            <div
              onClick={() => navigate('/templates?category=religious')}
              className="snap-start shrink-0 w-44 md:w-auto p-5 rounded-2xl bg-white/95 border border-amber-200 shadow-xs flex flex-col items-center text-center cursor-pointer active:scale-95 transition-all hover:border-amber-400 hover:shadow-md group"
            >
              <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center mb-3 border border-amber-100 group-hover:scale-105 transition-transform">
                <Flame className="w-7 h-7" />
              </div>
              <span className="text-sm font-bold text-slate-900">Puja &amp; Rituals</span>
              <span className="text-xs text-amber-700 mt-1">Satyanarayan, Anand Karaj</span>
            </div>

            {/* Occasion 3: Griha Pravesh */}
            <div
              onClick={() => navigate('/templates?category=housewarming')}
              className="snap-start shrink-0 w-44 md:w-auto p-5 rounded-2xl bg-white/95 border border-amber-200 shadow-xs flex flex-col items-center text-center cursor-pointer active:scale-95 transition-all hover:border-amber-400 hover:shadow-md group"
            >
              <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mb-3 border border-amber-100 group-hover:scale-105 transition-transform">
                <HomeIcon className="w-7 h-7" />
              </div>
              <span className="text-sm font-bold text-slate-900">Griha Pravesh</span>
              <span className="text-xs text-amber-700 mt-1">Housewarming Puja</span>
            </div>

            {/* Occasion 4: Milestone Birthdays */}
            <div
              onClick={() => navigate('/templates?category=birthday')}
              className="snap-start shrink-0 w-44 md:w-auto p-5 rounded-2xl bg-white/95 border border-amber-200 shadow-xs flex flex-col items-center text-center cursor-pointer active:scale-95 transition-all hover:border-amber-400 hover:shadow-md group"
            >
              <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-700 flex items-center justify-center mb-3 border border-red-100 group-hover:scale-105 transition-transform">
                <Cake className="w-7 h-7" />
              </div>
              <span className="text-sm font-bold text-slate-900">Milestone Birthdays</span>
              <span className="text-xs text-amber-700 mt-1">1st Year, 30th, 50th Jubilee</span>
            </div>

            {/* Occasion 5: Royal Galas */}
            <div
              onClick={() => navigate('/templates?category=anniversary')}
              className="snap-start shrink-0 w-44 md:w-auto p-5 rounded-2xl bg-white/95 border border-amber-200 shadow-xs flex flex-col items-center text-center cursor-pointer active:scale-95 transition-all hover:border-amber-400 hover:shadow-md group"
            >
              <div className="w-14 h-14 rounded-2xl bg-amber-50 text-secondary flex items-center justify-center mb-3 border border-amber-100 group-hover:scale-105 transition-transform">
                <Crown className="w-7 h-7" />
              </div>
              <span className="text-sm font-bold text-slate-900">Royal Galas</span>
              <span className="text-xs text-amber-700 mt-1">Silver &amp; Golden Jubilee</span>
            </div>
          </div>
        </section>

        {/* ----------------------------------------------------
            HOW IT WORKS: 3 SIMPLE STEPS
        ---------------------------------------------------- */}
        <section className="mt-8 px-6 sm:px-10 lg:px-14 py-10 lg:py-14 bg-white/90 rounded-3xl border border-amber-200 shadow-sm" id="how-it-works">
          <div className="text-center mb-8 sm:mb-10">
            <span className="text-[10px] sm:text-xs font-bold tracking-widest uppercase text-primary bg-red-50 px-3.5 py-1.5 rounded-full border border-red-200">
              Simplicity Meets Elegance
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-bold text-slate-900 mt-3">
              Bespoke Invitations in 3 Steps
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-xl mx-auto">
              Design, personalize ceremonies, and manage guest RSVPs seamlessly across timezones.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            {/* Step 1 */}
            <div className="flex flex-col items-start p-6 rounded-2xl bg-amber-50/50 border border-amber-100 hover:border-amber-300 transition-colors">
              <div className="w-11 h-11 rounded-2xl bg-primary text-white font-bold text-base flex items-center justify-center mb-4 shadow-xs">
                1
              </div>
              <h3 className="text-base font-bold text-slate-900">Choose an Indo-Chic Theme</h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                Select from Royal Pichwai, Mughal Jaali filigree, or Modern Minimal Lotus palettes.
              </p>
            </div>

            {/* Step 2 */}
            <div className="flex flex-col items-start p-6 rounded-2xl bg-amber-50/50 border border-amber-100 hover:border-amber-300 transition-colors">
              <div className="w-11 h-11 rounded-2xl bg-amber-600 text-white font-bold text-base flex items-center justify-center mb-4 shadow-xs">
                2
              </div>
              <h3 className="text-base font-bold text-slate-900">Add Itinerary &amp; Custom Details</h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                Map out Sangeet, Baraat, Pheras timing, Google Map venue directions, and dress codes.
              </p>
            </div>

            {/* Step 3 */}
            <div className="flex flex-col items-start p-6 rounded-2xl bg-amber-50/50 border border-amber-100 hover:border-amber-300 transition-colors">
              <div className="w-11 h-11 rounded-2xl bg-secondary text-white font-bold text-base flex items-center justify-center mb-4 shadow-xs">
                3
              </div>
              <h3 className="text-base font-bold text-slate-900">Share via WhatsApp with Live RSVP</h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                Send directly to guest lists with personalized greeting cards and instant digital Shagun tracking.
              </p>
            </div>
          </div>

          <div className="mt-8 sm:mt-10 text-center">
            <Link
              to="/invitations/new"
              className="inline-flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-xl bg-gradient-to-r from-primary via-primary-container to-amber-700 text-white font-semibold text-xs sm:text-sm tracking-wider uppercase shadow-gold-soft active:scale-95 transition-all border border-amber-300/40 hover:brightness-105"
            >
              <span>Start Your Invitation Free</span>
              <ChevronRight className="w-4 h-4 text-amber-200" />
            </Link>
          </div>
        </section>

        {/* ----------------------------------------------------
            MASTERPIECE TEMPLATES SHOWCASE
        ---------------------------------------------------- */}
        <section className="mt-12 sm:mt-16" id="templates">
          <div className="flex items-end justify-between mb-6">
            <div>
              <span className="text-[10px] sm:text-xs font-bold text-primary tracking-widest uppercase">
                Masterpiece Collection
              </span>
              <h2 className="text-2xl sm:text-3xl font-serif font-bold text-slate-900 mt-1">
                Popular Invitations
              </h2>
            </div>
            <span className="text-xs text-amber-800 font-semibold bg-amber-100/70 px-3.5 py-1 rounded-full border border-amber-300/50">
              Bespoke 2026/27
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Card 1: The Royal Darbar / Imperial Burgundy */}
            <div className="bg-gradient-to-b from-[#1C1427] to-[#120B1C] rounded-3xl overflow-hidden border-2 border-amber-400/60 shadow-xl relative text-white flex flex-col justify-between">
              <div>
                {/* Top Decorative Header */}
                <div className="p-4 sm:p-5 bg-gradient-to-r from-primary/90 via-red-950 to-amber-950 border-b border-amber-400/40 flex items-center justify-between">
                  <span className="px-3.5 py-1 rounded-full bg-amber-400/20 text-amber-300 border border-amber-300/40 text-[11px] font-bold tracking-wider flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5 text-amber-300" />
                    Heritage Pichwai &amp; Gold Foil
                  </span>
                  <span className="text-[10px] font-semibold text-amber-200 bg-amber-950/80 px-2.5 py-0.5 rounded border border-amber-500/40">
                    Royal Edition
                  </span>
                </div>

                {/* Content */}
                <div className="p-6 sm:p-8 text-center relative">
                  <span className="inline-block text-[11px] uppercase tracking-[0.2em] text-amber-400 font-semibold">
                    Sangeet &amp; Wedding Gala
                  </span>
                  <h3 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white mt-2 gold-foil-shimmer">
                    The Royal Darbar
                  </h3>
                  <p className="text-xs sm:text-sm text-amber-100/80 font-serif italic mt-1.5">
                    Imperial Burgundy &amp; Antique Gold Filigree
                  </p>

                  {/* Badges */}
                  <div className="mt-6 pt-5 border-t border-amber-400/20 flex flex-wrap items-center justify-center gap-2.5">
                    <span className="px-3 py-1 rounded-full bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-[11px] font-medium flex items-center gap-1.5">
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp Ready
                    </span>
                    <span className="px-3 py-1 rounded-full bg-amber-950/80 border border-amber-500/40 text-amber-300 text-[11px] font-medium flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      Multi-Event Schedule
                    </span>
                    <span className="px-3 py-1 rounded-full bg-red-950/80 border border-red-500/40 text-red-200 text-[11px] font-medium flex items-center gap-1.5">
                      <Gift className="w-3.5 h-3.5" />
                      Live Shagun Registry
                    </span>
                  </div>
                </div>
              </div>

              {/* Bottom bar */}
              <div className="p-4 sm:p-5 flex items-center justify-between bg-white text-slate-900 border-t border-amber-200">
                <div>
                  <div className="text-xs sm:text-sm font-bold text-slate-900">Udaipur Heritage Suite</div>
                  <div className="text-[10px] sm:text-xs text-slate-500">Gold foil embossing • Traditional music sync</div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/templates/imperial-burgundy')}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-primary to-amber-700 text-white text-xs sm:text-sm font-semibold hover:opacity-95 active:scale-95 transition-all shadow-xs cursor-pointer"
                >
                  Customize
                </button>
              </div>
            </div>

            {/* Card 2: Modern Minimal Lotus / Coastal Pearl */}
            <div className="bg-gradient-to-b from-[#FFFDF9] to-[#FAF3E8] rounded-3xl overflow-hidden border border-amber-200/90 shadow-md flex flex-col justify-between">
              <div>
                <div className="p-4 sm:p-5 bg-gradient-to-r from-amber-50 to-rose-50 border-b border-amber-200/60 flex items-center justify-between">
                  <span className="px-3.5 py-1 rounded-full bg-rose-100 text-rose-900 border border-rose-300 text-[11px] font-bold tracking-wide">
                    Rose Gold &amp; Ivory
                  </span>
                  <span className="text-[10px] font-semibold text-amber-800 bg-amber-100/70 px-2.5 py-0.5 rounded border border-amber-300/50">
                    Cocktail &amp; Reception
                  </span>
                </div>

                <div className="p-6 sm:p-8 text-center">
                  <div className="w-9 h-9 mx-auto rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700 mb-2">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                      <path d="M12 3c-1.5 3-4 6-4 9 0 2.2 1.8 4 4 4s4-1.8 4-4c0-3-2.5-6-4-9z" />
                      <path d="M12 16c-3 0-6-1.5-8-4 0 4 3 8 8 8s8-4 8-8c-2 2.5-5 4-8 4z" />
                    </svg>
                  </div>
                  <span className="text-[11px] uppercase tracking-[0.2em] text-secondary font-semibold">
                    Contemporary Indo-Western
                  </span>
                  <h3 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 mt-1.5">
                    Modern Minimal Lotus
                  </h3>
                  <p className="text-xs sm:text-sm font-serif italic text-slate-500 mt-1.5">
                    Subtle floral borders • Smart RSVP manager
                  </p>

                  <div className="mt-6 pt-5 border-t border-amber-100 flex flex-wrap items-center justify-center gap-2.5">
                    <span className="px-3 py-1 rounded-full bg-white border border-amber-200 text-slate-700 text-[11px] font-medium shadow-2xs">
                      WhatsApp 1-Click Send
                    </span>
                    <span className="px-3 py-1 rounded-full bg-white border border-amber-200 text-slate-700 text-[11px] font-medium shadow-2xs">
                      Guest Dietary Selection
                    </span>
                    <span className="px-3 py-1 rounded-full bg-white border border-amber-200 text-slate-700 text-[11px] font-medium shadow-2xs">
                      Photo Gallery
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-4 sm:p-5 flex items-center justify-between bg-white border-t border-amber-100">
                <div>
                  <div className="text-xs sm:text-sm font-bold text-slate-900">Ivory Rose Elegance</div>
                  <div className="text-[10px] sm:text-xs text-slate-500">The Taj Mahal Palace, Mumbai Edition</div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/templates/coastal-pearl')}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-primary text-white text-xs sm:text-sm font-semibold hover:opacity-95 active:scale-95 transition-all shadow-xs cursor-pointer"
                >
                  Customize
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ----------------------------------------------------
            SOCIAL PROOF & TESTIMONIALS
        ---------------------------------------------------- */}
        <section className="mt-12 sm:mt-16">
          <div className="rounded-3xl bg-white p-8 sm:p-12 border border-amber-200 shadow-sm text-center relative overflow-hidden max-w-4xl mx-auto">
            <div className="flex items-center justify-center gap-1.5 text-amber-500 mb-3">
              <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
              <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
              <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
              <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
              <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
            </div>
            <div className="text-lg sm:text-xl font-bold text-slate-900 font-serif">
              4.96 / 5 from over 18,000+ Celebrations
            </div>
            <p className="text-sm sm:text-base text-slate-600 mt-3 italic leading-relaxed font-serif max-w-2xl mx-auto">
              “Our families in India &amp; the US loved the WhatsApp invite! So regal yet modern. It made tracking 400+ guests for our Sangeet and Pheras totally effortless.”
            </p>
            <div className="mt-4 text-xs sm:text-sm font-semibold text-slate-800">
              — Priyal &amp; Sameer, <span className="text-amber-800 font-normal">Delhi &amp; San Francisco</span>
            </div>
          </div>
        </section>

        {/* ----------------------------------------------------
            BOTTOM CALL TO ACTION BANNER
        ---------------------------------------------------- */}
        <section className="mt-12 sm:mt-16">
          <div className="p-8 sm:p-12 lg:p-16 rounded-3xl bg-gradient-to-tr from-[#1A1423] via-[#2A161E] to-[#760009] text-white text-center shadow-xl relative overflow-hidden border border-amber-400/40">
            <div className="relative z-10 max-w-2xl mx-auto">
              <span className="inline-block text-amber-300 text-xs font-bold tracking-widest uppercase mb-2">
                Begin Your Celebration
              </span>
              <h3 className="font-serif text-2xl sm:text-4xl lg:text-5xl font-bold text-white mb-3">
                Craft Your Royal Invitation Today
              </h3>
              <p className="text-xs sm:text-base text-amber-100/80 mb-7 leading-relaxed">
                Instant WhatsApp delivery, live guest counts, and opulent Indo-Chic designs that leave a lasting impression.
              </p>
              <button
                type="button"
                onClick={(e) => {
                  triggerConfetti(e);
                  setTimeout(() => navigate('/invitations/new'), 500);
                }}
                className="w-full sm:w-auto px-10 py-4 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-amber-600 hover:opacity-95 font-bold text-xs sm:text-sm tracking-wider uppercase text-slate-950 shadow-md active:scale-95 transition-all border border-amber-200 cursor-pointer"
              >
                Create Royal Invitation Free
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* ========================================================
          SITE FOOTER (Regal Midnight)
      ======================================================== */}
      <footer className="bg-regal-midnight text-amber-100/70 pt-12 pb-24 sm:pb-12 border-t border-amber-900/60 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
            {/* Brand column */}
            <div className="md:col-span-1">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-primary to-amber-600 text-amber-200 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <span className="font-serif text-xl font-bold text-white tracking-tight">
                  Invite<span className="text-amber-400">Hub</span>
                </span>
              </div>
              <p className="text-xs text-amber-200/70 leading-relaxed font-serif">
                Modern Indo-Chic and global luxury digital invitations crafted with regal grandeur and instant WhatsApp RSVP tracking.
              </p>
            </div>

            {/* Column 2: Occasions */}
            <div>
              <span className="font-semibold text-white text-xs sm:text-sm block mb-3">Occasions</span>
              <ul className="space-y-2 text-xs text-amber-200/60">
                <li><Link to="/templates?category=wedding" className="hover:text-white transition-colors">Weddings &amp; Pheras</Link></li>
                <li><Link to="/templates?category=wedding" className="hover:text-white transition-colors">Sangeet &amp; Haldi</Link></li>
                <li><Link to="/templates?category=housewarming" className="hover:text-white transition-colors">Griha Pravesh</Link></li>
                <li><Link to="/templates?category=religious" className="hover:text-white transition-colors">Puja &amp; Anand Karaj</Link></li>
                <li><Link to="/templates?category=birthday" className="hover:text-white transition-colors">Milestone Birthdays</Link></li>
              </ul>
            </div>

            {/* Column 3: Features */}
            <div>
              <span className="font-semibold text-white text-xs sm:text-sm block mb-3">Features</span>
              <ul className="space-y-2 text-xs text-amber-200/60">
                <li><a href="#hero-section" className="hover:text-white transition-colors">WhatsApp 1-Click Send</a></li>
                <li><a href="#how-it-works" className="hover:text-white transition-colors">Multi-Day Itinerary</a></li>
                <li><a href="#hero-section" className="hover:text-white transition-colors">Live Shagun &amp; Gifting</a></li>
                <li><Link to="/dashboard" className="hover:text-white transition-colors">Guest Manager &amp; RSVPs</Link></li>
                <li><Link to="/admin/studio" className="hover:text-white transition-colors">AI Template Studio</Link></li>
              </ul>
            </div>

            {/* Column 4: Company */}
            <div>
              <span className="font-semibold text-white text-xs sm:text-sm block mb-3">Company</span>
              <ul className="space-y-2 text-xs text-amber-200/60">
                <li><a href="#" className="hover:text-white transition-colors">About InviteHub</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Royal Stories &amp; Press</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Privacy &amp; Security</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Concierge &amp; Support</a></li>
              </ul>
            </div>
          </div>

          <div className="pt-6 border-t border-amber-900/40 text-[11px] text-amber-300/50 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>© 2026/27 InviteHub. All rights reserved.</span>
            <span>Crafted with Shubh Sankalp &amp; Modern Indo-Chic Precision</span>
          </div>
        </div>
      </footer>

      {/* ========================================================
          STICKY MOBILE GLASS DOCK
      ======================================================== */}
      <nav className="fixed bottom-0 inset-x-0 z-50 glass-dock border-t border-amber-500/30 py-2.5 px-6 sm:hidden" data-purpose="mobile-dock">
        <div className="flex items-center justify-around max-w-md mx-auto">
          <a href="#hero-section" className="flex flex-col items-center gap-1 text-amber-400">
            <HomeIcon className="w-5 h-5" />
            <span className="text-[10px] font-semibold">Home</span>
          </a>
          <a href="#occasions" className="flex flex-col items-center gap-1 text-amber-100/70 hover:text-amber-300 transition-colors">
            <Grid className="w-5 h-5" />
            <span className="text-[10px] font-medium">Categories</span>
          </a>
          <Link to="/templates" className="flex flex-col items-center gap-1 text-amber-100/70 hover:text-amber-300 transition-colors">
            <LayoutTemplate className="w-5 h-5" />
            <span className="text-[10px] font-medium">Templates</span>
          </Link>
          <Link to={isAuthenticated ? "/dashboard" : "/login"} className="flex flex-col items-center gap-1 text-amber-100/70 hover:text-amber-300 transition-colors">
            <UserCheck className="w-5 h-5" />
            <span className="text-[10px] font-medium">My RSVPs</span>
          </Link>
        </div>
      </nav>

      <FloatingWhatsAppButton bottomClassName="bottom-20 sm:bottom-6" />
    </div>
  );
}
