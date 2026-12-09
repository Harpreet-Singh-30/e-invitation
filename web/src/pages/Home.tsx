import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import SiteHeader from '../components/SiteHeader';
import SiteFooter from '../components/SiteFooter';
import BrandLogo from '../components/BrandLogo';
import CategoryLineIcon from '../components/CategoryLineIcon';
import TemplateThumbnail from '../components/TemplateThumbnail';
import FloatingWhatsAppButton from '../components/FloatingWhatsAppButton';
import UgcStoriesSection from '../components/UgcStoriesSection';
import {
  ArrowRight,
  CheckCircle2,
  Home as HomeIcon,
  LayoutTemplate,
  Grid,
  Pause,
  Play,
  Sparkles,
  Star,
  UserCheck,
} from 'lucide-react';

const HERO_SHOWCASE_TEMPLATES = [
  {
    slug: 'gulab-mahal',
    name: 'Gulab Mahal',
    tagline: 'Watercolor Rose Wedding Suite',
    category: 'wedding',
    templateComponent: 'GulabMahalTemplate',
  },
  {
    slug: 'fairy-petal-baby-girl',
    name: 'Butterfly Conservatory',
    tagline: '1st Birthday Tea Party',
    category: 'birthday',
    templateComponent: 'FairyPetalBabyGirlTemplate',
  },
  {
    slug: 'royal-jaipur',
    name: 'Royal Jaipur',
    tagline: 'Heritage Haveli Celebration',
    category: 'wedding',
    templateComponent: 'RoyalJaipurTemplate',
  },
  {
    slug: 'aura-grand-gala',
    name: 'Aura Grand Gala',
    tagline: 'Executive Evening & Honors',
    category: 'other',
    templateComponent: 'AuraGrandGalaTemplate',
  },
] as const;

const STUDIO_CATEGORIES = [
  {
    id: 'wedding',
    title: 'Weddings',
    subtitle: 'Floral, Champagne Gold & Navy',
    image: '/assets/categories/weddings.jpg',
    tint: 'bg-[#F7CBD3]/25 border-[#D4AF37]/40',
    to: '/templates?category=wedding',
  },
  {
    id: 'engagements',
    title: 'Engagements',
    subtitle: 'Romantic Gold Detailing',
    image: '/assets/categories/engagements.jpg',
    tint: 'bg-[#F3E5AB]/25 border-[#D4AF37]/40',
    to: '/templates?category=wedding&search=proposal',
  },
  {
    id: 'birthday',
    title: 'Birthdays',
    subtitle: 'Playful Pastels & Milestones',
    image: '/assets/categories/birthdays.jpg',
    tint: 'bg-[#FCEEF1] border-[#D4AF37]/35',
    to: '/templates?category=birthday',
  },
  {
    id: 'anniversary',
    title: 'Anniversaries',
    subtitle: 'Timeless Romantic Keepsakes',
    image: '/assets/categories/anniversaries.jpg',
    tint: 'bg-[#F2F0FA] border-[#A7A1D6]/45',
    to: '/templates?category=anniversary',
  },
  {
    id: 'baby_shower',
    title: 'Baby Showers',
    subtitle: 'Dreamy Clouds & Gentle Pastels',
    image: '/assets/categories/baby-showers.jpg',
    tint: 'bg-[#F2F0FA] border-[#A7A1D6]/45',
    to: '/templates?category=baby_shower',
  },
  {
    id: 'bridal_shower',
    title: 'Bridal Showers',
    subtitle: 'Soft Roses & Champagne Soirées',
    image: '/assets/categories/bridal-showers.jpg',
    tint: 'bg-[#FCEEF1] border-[#F7CBD3]',
    to: '/templates?category=party',
  },
  {
    id: 'corporate',
    title: 'Corporate Events',
    subtitle: 'Minimal Midnight Navy & Gold',
    image: '/assets/categories/corporate.jpg',
    tint: 'bg-[#E9EEF6] border-[#0F2D56]/25',
    to: '/templates?category=other',
  },
  {
    id: 'religious',
    title: 'Festivals & Puja',
    subtitle: 'Sacred Glow & Heritage Joy',
    image: '/assets/categories/festivals.jpg',
    tint: 'bg-[#FBF7E9] border-[#D4AF37]/45',
    to: '/templates?category=religious',
  },
  {
    id: 'housewarming',
    title: 'Housewarming',
    subtitle: 'Warm Haven & Courtyard Invites',
    image: '/assets/categories/special-occasions.jpg',
    tint: 'bg-[#FAF9F6] border-[#D4AF37]/40',
    to: '/templates?category=housewarming',
  },
  {
    id: 'family_celebration',
    title: 'Family & More',
    subtitle: 'Reunions & Generational Galas',
    image: '/assets/categories/family.jpg',
    tint: 'bg-[#FBF7E9] border-[#D4AF37]/40',
    to: '/templates?category=family_celebration',
  },
] as const;

export default function Home() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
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

  const activeShowcase =
    HERO_SHOWCASE_TEMPLATES[heroShowcaseIdx] || HERO_SHOWCASE_TEMPLATES[0];
  const heroFrameWidth = isCompactHeroPhone ? 248 : 276;
  const heroFrameHeight = isCompactHeroPhone ? 416 : 478;

  // Interactive Celebratory Confetti Burst
  const triggerConfetti = (e?: React.MouseEvent) => {
    let originX = window.innerWidth / 2;
    let originY = window.innerHeight * 0.45;
    if (e?.currentTarget) {
      const rect = e.currentTarget.getBoundingClientRect();
      originX = rect.left + rect.width / 2;
      originY = rect.top + rect.height / 2;
    }
    const colors = ['#D4AF37', '#F7CBD3', '#A7A1D6', '#0F2D56', '#F3E5AB', '#FFFFFF'];
    for (let i = 0; i < 32; i++) {
      const p = document.createElement('div');
      p.className = 'confetti-particle';
      const size = Math.random() * 7 + 4;
      const angle = Math.PI * 2 * Math.random() - Math.PI / 2;
      const dist = Math.random() * 140 + 45;
      p.style.width = `${size}px`;
      p.style.height = `${size}px`;
      p.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
      p.style.left = `${originX - size / 2}px`;
      p.style.top = `${originY - size / 2}px`;
      p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
      p.style.setProperty('--dy', `${Math.sin(angle) * dist - 40}px`);
      p.style.setProperty('--rot', `${Math.random() * 720 - 360}deg`);
      document.body.appendChild(p);
      setTimeout(() => p.parentNode?.removeChild(p), 1150);
    }
  };

  return (
    <div className="tis-ivory-bg text-[#0F2D56] font-sans antialiased selection:bg-[#D4AF37]/30 selection:text-[#0F2D56] overflow-x-hidden min-h-screen flex flex-col justify-between">
      <SiteHeader activeNav="home" />

      <main className="flex-grow w-full">
        {/* ========================================================
            1. HERO SECTION — Editorial Watercolor & Auto-Scroll Phone
        ======================================================== */}
        <section
          id="hero-section"
          className="relative overflow-hidden border-b border-[#D4AF37]/25 bg-[#FAF9F6]"
        >
          {/* Layered Luminous Backdrop + Subtle Corner Watercolor Blooms */}
          <img
            src="/assets/hero/hero-backdrop.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-85"
          />
          <img
            src="/assets/floral/rose-corner-bl.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none select-none hidden sm:block absolute -left-8 -bottom-8 w-56 lg:w-72 h-auto opacity-90 z-[1]"
          />
          <img
            src="/assets/floral/rose-corner-tr.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none select-none hidden lg:block absolute -right-10 -top-10 w-64 h-auto opacity-75 z-[1]"
          />

          {/* Soft ambient lavender & champagne highlights */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-16 left-1/3 w-80 h-80 rounded-full bg-[#A7A1D6]/15 blur-3xl z-0"
          />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 lg:pt-14 pb-12 lg:pb-16 relative z-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-9 lg:gap-10 items-center">
              {/* Left Column (7 cols): Brand Messaging & CTAs */}
              <div className="lg:col-span-7 flex flex-col items-center lg:items-start text-center lg:text-left bg-[#FAF9F6]/70 sm:bg-transparent rounded-3xl p-4 sm:p-0 backdrop-blur-[2px] sm:backdrop-blur-none">
                {/* Decorative Gold Tagline Pill */}
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FFFDF9]/95 border border-[#D4AF37]/50 text-[#0F2D56] text-xs font-medium shadow-xs mb-4">
                  <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span className="font-script text-lg sm:text-xl leading-none text-[#0F2D56]">
                    Your Moments, Beautifully Invited.
                  </span>
                </div>

                <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.5rem] font-bold text-[#0F2D56] leading-[1.1] tracking-tight">
                  Celebrate Life&apos;s <br />
                  <span className="italic font-semibold text-[#B58E24]">
                    Special Moments
                  </span>
                </h1>

                <p className="mt-4 text-base sm:text-lg font-serif italic text-[#0F2D56]/90">
                  Beautiful Invitations for Every Occasion
                </p>

                <p className="mt-2.5 text-sm sm:text-base text-[#354A6A] leading-relaxed max-w-xl">
                  From romantic floral weddings and cheerful kids&apos; birthdays to dreamy pastel baby showers and refined executive galas — craft and share personalized digital stationery with instant RSVP tracking.
                </p>

                {/* Primary & Secondary CTAs */}
                <div className="mt-7 flex flex-col sm:flex-row items-center gap-3.5 w-full sm:w-auto">
                  <Link
                    to="/templates"
                    className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] text-[#0F2D56] font-bold text-sm shadow-[0_12px_28px_-6px_rgba(212,175,55,0.45)] hover:brightness-105 active:scale-[0.98] transition-all flex items-center justify-center gap-2 border border-[#F3E5AB]"
                  >
                    <span>Explore Themes</span>
                    <ArrowRight className="w-4 h-4 stroke-[2.25]" />
                  </Link>

                  <Link
                    to={isAuthenticated ? '/invitations/new' : '/templates'}
                    className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-[#FFFDF9]/95 border border-[#0F2D56]/25 text-[#0F2D56] font-semibold text-sm hover:border-[#D4AF37] hover:bg-[#FAF9F6] active:scale-[0.98] transition-all shadow-xs flex items-center justify-center"
                  >
                    Create Your Invitation
                  </Link>
                </div>

                {/* Highlight Row */}
                <div className="mt-6 flex flex-wrap items-center justify-center lg:justify-start gap-4 sm:gap-6 text-xs font-medium text-[#354A6A]">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#D4AF37]" />
                    Instant Link &amp; WhatsApp Share
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#D4AF37]" />
                    Distinct Themes for Every Age
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#D4AF37]" />
                    Live RSVP Dashboard
                  </span>
                </div>

                {/* Trust Stats */}
                <div className="mt-7 pt-5 border-t border-[#D4AF37]/30 grid grid-cols-3 gap-4 w-full max-w-md text-center lg:text-left">
                  <div>
                    <div className="font-serif text-xl sm:text-2xl font-bold text-[#0F2D56]">18,000+</div>
                    <div className="text-[11px] text-[#4A5B78] font-medium">Events Celebrated</div>
                  </div>
                  <div>
                    <div className="font-serif text-xl sm:text-2xl font-bold text-[#B58E24]">10</div>
                    <div className="text-[11px] text-[#4A5B78] font-medium">Occasion Worlds</div>
                  </div>
                  <div>
                    <div className="font-serif text-xl sm:text-2xl font-bold text-[#0F2D56]">4.96 ★</div>
                    <div className="text-[11px] text-[#4A5B78] font-medium">Host Satisfaction</div>
                  </div>
                </div>
              </div>

              {/* Right Column (5 cols): Automatic Scrolling Live Template Showcase (Desktop & Mobile) */}
              <div className="lg:col-span-5 flex flex-col items-center w-full mt-2 lg:mt-0">
                <div className="relative flex flex-col items-center" id="invitation-hero">
                  <div className="self-start mb-2 ml-2 z-20 bg-[#0F2D56] text-[#F3E5AB] border border-[#D4AF37]/70 text-[11px] font-semibold px-3.5 py-1 rounded-full shadow-md flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#F7CBD3] animate-pulse" aria-hidden="true" />
                    <span>Live Auto-Scroll · {activeShowcase.name}</span>
                  </div>

                  {/* Champagne Gold & Midnight Navy Phone Frame */}
                  <div
                    className="relative rounded-[38px] p-[9px] bg-gradient-to-b from-[#FFFDF9] via-[#FAF9F6] to-[#F3E5AB]/55 border-2 border-[#D4AF37]/80 shadow-[0_24px_54px_-12px_rgba(15,45,86,0.22)]"
                    style={{ width: heroFrameWidth + 22 }}
                  >
                    <button
                      type="button"
                      onClick={() => setHeroPreviewPaused((prev) => !prev)}
                      aria-label={heroPreviewPaused ? 'Resume auto-scroll preview' : 'Pause auto-scroll preview'}
                      title={heroPreviewPaused ? 'Resume auto-scroll' : 'Pause auto-scroll'}
                      className="absolute top-3.5 right-3.5 z-30 w-8 h-8 rounded-full bg-[#0F2D56]/90 hover:bg-[#0F2D56] text-[#F3E5AB] border border-[#D4AF37]/70 shadow-md flex items-center justify-center backdrop-blur-sm cursor-pointer transition-transform active:scale-95"
                    >
                      {heroPreviewPaused ? (
                        <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                      ) : (
                        <Pause className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <div
                      className="relative rounded-[29px] overflow-hidden bg-[#0F2D56] border border-[#D4AF37]/50"
                      style={{ width: heroFrameWidth, height: heroFrameHeight }}
                    >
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

                      <Link
                        to={`/templates/${activeShowcase.slug}`}
                        className="absolute inset-x-0 bottom-0 z-20 pt-8 pb-3 px-3 bg-gradient-to-t from-[#0F2D56]/90 via-[#0F2D56]/40 to-transparent flex items-center justify-center"
                      >
                        <span className="px-4 py-1.5 rounded-full bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] text-[#0F2D56] text-[11px] font-bold tracking-wide border border-[#F3E5AB] shadow-md flex items-center gap-1.5 hover:brightness-105 transition-all">
                          <span>Preview Full Invitation</span>
                          <ArrowRight className="w-3 h-3 stroke-[2.5]" />
                        </span>
                      </Link>
                    </div>
                  </div>

                  {/* Multi-Occasion Live Preview Switcher */}
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 max-w-xs sm:max-w-sm">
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
                          className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer border ${active
                            ? 'bg-[#0F2D56] text-[#F3E5AB] border-[#D4AF37] shadow-xs'
                            : 'bg-[#FFFDF9]/95 text-[#0F2D56]/80 border-[#D4AF37]/35 hover:border-[#D4AF37]'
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
          </div>

          {/* Bottom Strip of Reference Signature Icons directly integrated into the Hero Base */}
          <div className="relative z-10 bg-[#FFFDF9]/90 backdrop-blur-sm border-t border-[#D4AF37]/25">
            <div className="max-w-6xl mx-auto px-4 py-4 grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4">
              {[
                { key: 'wedding', label: 'Weddings', bg: 'bg-[#F7CBD3]/30', to: '/templates?category=wedding' },
                { key: 'birthday', label: 'Birthdays', bg: 'bg-[#F3E5AB]/35', to: '/templates?category=birthday' },
                { key: 'baby_shower', label: 'Baby Showers', bg: 'bg-[#A7A1D6]/20', to: '/templates?category=baby_shower' },
                { key: 'anniversary', label: 'Anniversaries', bg: 'bg-[#F7CBD3]/25', to: '/templates?category=anniversary' },
                { key: 'corporate', label: 'Corporate', bg: 'bg-[#0F2D56]/10', to: '/templates?category=other' },
              ].map((item) => (
                <Link
                  key={item.key}
                  to={item.to}
                  className="group flex items-center justify-center sm:justify-start gap-3 px-3 py-2 rounded-2xl hover:bg-[#FAF9F6] border border-transparent hover:border-[#D4AF37]/35 transition-all"
                >
                  <span
                    className={`w-10 h-10 rounded-full ${item.bg} border border-[#D4AF37]/45 text-[#B58E24] flex items-center justify-center group-hover:scale-105 transition-transform shrink-0`}
                  >
                    <CategoryLineIcon category={item.key} className="w-5 h-5" />
                  </span>
                  <span className="font-serif text-sm font-semibold text-[#0F2D56] group-hover:text-[#B58E24] transition-colors">
                    {item.label}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* ========================================================
            2. CELEBRATION CATEGORIES — Distinct Art for Every Milestone
        ======================================================== */}
        <section id="occasions" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-9">
            <div>
              <div className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.2em] uppercase text-[#B58E24] mb-2">
                <span>Celebrations Directory</span>
              </div>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#0F2D56]">
                Every Occasion Has Its Own Aesthetic
              </h2>
              <p className="text-sm sm:text-base text-[#4A5B78] mt-1.5 max-w-2xl">
                Curated personalities across weddings, playful kids &amp; milestone birthdays, serene baby showers, anniversaries, festivals, and corporate galas.
              </p>
            </div>
            <Link
              to="/templates"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F2D56] hover:text-[#B58E24] transition-colors whitespace-nowrap"
            >
              <span>Browse All Themes</span>
              <ArrowRight className="w-4 h-4 text-[#D4AF37]" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-5">
            {STUDIO_CATEGORIES.map((cat) => (
              <Link
                key={cat.id}
                to={cat.to}
                className="group bg-[#FFFDF9] rounded-2xl border border-[#D4AF37]/30 hover:border-[#D4AF37] shadow-[0_6px_22px_rgba(15,45,86,0.05)] hover:shadow-[0_18px_36px_rgba(15,45,86,0.12)] overflow-hidden flex flex-col transition-all duration-300 hover:-translate-y-1"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-[#F5F2EB]">
                  <img
                    src={cat.image}
                    alt={cat.title}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0F2D56]/45 via-transparent to-transparent opacity-80" />
                  <span
                    className={`absolute bottom-2.5 left-2.5 w-9 h-9 rounded-full bg-[#FFFDF9]/95 border border-[#D4AF37]/60 text-[#B58E24] flex items-center justify-center shadow-sm`}
                  >
                    <CategoryLineIcon category={cat.id} className="w-5 h-5" />
                  </span>
                </div>
                <div className="p-4 flex flex-col flex-grow justify-between">
                  <div>
                    <h3 className="font-serif text-lg font-bold text-[#0F2D56] group-hover:text-[#B58E24] transition-colors">
                      {cat.title}
                    </h3>
                    <p className="text-xs text-[#4A5B78] mt-1 leading-relaxed">
                      {cat.subtitle}
                    </p>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-[#D4AF37]/20 flex items-center justify-between text-[11px] font-semibold text-[#0F2D56]">
                    <span>View Themes</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#D4AF37] group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* ========================================================
            3. STATIONERY ARTISTRY & ABOUT STUDIO (#about)
        ======================================================== */}
        <section
          id="about"
          className="relative py-14 sm:py-18 border-y border-[#D4AF37]/25 bg-[#FFFDF9] overflow-hidden"
        >
          <img
            src="/assets/backgrounds/ivory-silk-wash.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-70"
          />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              {/* Stationery Pair Preview (Light Floral Ivory + Midnight Navy Gold) */}
              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-[#FAF9F6] p-2.5 rounded-2xl border border-[#D4AF37]/45 shadow-[0_14px_34px_rgba(15,45,86,0.09)] hover:-translate-y-1 transition-transform">
                  <img
                    src="/assets/invitations/stationery-light.jpg"
                    alt="The Invite Studio ivory floral stationery design"
                    className="w-full aspect-[90/62] object-cover rounded-xl"
                  />
                  <div className="px-2 pt-2.5 pb-1 flex items-center justify-between text-xs">
                    <span className="font-serif font-bold text-[#0F2D56]">Ivory &amp; Blush Suite</span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#B58E24]">Romantic</span>
                  </div>
                </div>

                <div className="bg-[#0F2D56] p-2.5 rounded-2xl border border-[#D4AF37]/55 shadow-[0_16px_38px_rgba(15,45,86,0.18)] sm:translate-y-5 hover:-translate-y-1 sm:hover:translate-y-4 transition-transform">
                  <img
                    src="/assets/invitations/stationery-navy.jpg"
                    alt="The Invite Studio midnight navy and champagne gold stationery design"
                    className="w-full aspect-[90/62] object-cover rounded-xl"
                  />
                  <div className="px-2 pt-2.5 pb-1 flex items-center justify-between text-xs">
                    <span className="font-serif font-bold text-[#FAF9F6]">Midnight Gold Suite</span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#F3E5AB]">Executive</span>
                  </div>
                </div>
              </div>

              {/* Studio Story & 3 Simple Steps */}
              <div className="lg:col-span-6 space-y-5 lg:pl-4">
                <span className="inline-block text-[11px] font-bold tracking-[0.22em] uppercase text-[#B58E24]">
                  Crafted Beyond Ordinary Templates
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#0F2D56] leading-tight">
                  Stationery Craft Meets Effortless Digital Delivery
                </h2>
                <p className="text-sm sm:text-base text-[#354A6A] leading-relaxed">
                  At <strong>The Invite Studio</strong>, every invitation opens like bespoke correspondence — whether your celebration calls for romantic watercolor blooms, playful kids&apos; storytelling, or architectural navy minimalism.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  {[
                    {
                      num: '01',
                      title: 'Choose Theme',
                      desc: 'Pick from distinct worlds built for every age & occasion.',
                    },
                    {
                      num: '02',
                      title: 'Customize Live',
                      desc: 'Edit names, fonts, schedules, music & photos effortlessly.',
                    },
                    {
                      num: '03',
                      title: 'Share & Track',
                      desc: 'Send anywhere via WhatsApp with real-time RSVP management.',
                    },
                  ].map((step) => (
                    <div
                      key={step.num}
                      className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#D4AF37]/30 shadow-2xs"
                    >
                      <span className="font-serif text-lg font-bold text-[#D4AF37]">
                        {step.num}
                      </span>
                      <h3 className="font-serif text-base font-bold text-[#0F2D56] mt-1">
                        {step.title}
                      </h3>
                      <p className="text-xs text-[#4A5B78] mt-1 leading-relaxed">
                        {step.desc}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="pt-2">
                  <Link
                    to="/templates"
                    className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-[#0F2D56] text-[#FAF9F6] font-semibold text-xs sm:text-sm tracking-wide hover:bg-[#1E4276] shadow-md transition-all"
                  >
                    <span>Explore Curated Designs</span>
                    <ArrowRight className="w-4 h-4 text-[#D4AF37]" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================================
            4. REAL HOST UGC VIDEO STORIES
        ======================================================== */}
        <UgcStoriesSection />

        {/* ========================================================
            5. HOST TESTIMONIAL & SOCIAL PROOF
        ======================================================== */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14">
          <div className="rounded-3xl bg-[#FFFDF9] p-8 sm:p-11 border border-[#D4AF37]/35 shadow-[0_14px_34px_rgba(15,45,86,0.06)] text-center relative overflow-hidden">
            <img
              src="/assets/decorations/gold-divider.svg"
              alt=""
              aria-hidden="true"
              className="w-56 mx-auto mb-4 opacity-90"
            />
            <div className="flex items-center justify-center gap-1.5 text-[#D4AF37] mb-3">
              {[0, 1, 2, 3, 4].map((i) => (
                <Star key={i} className="w-5 h-5 fill-[#D4AF37] text-[#D4AF37]" />
              ))}
            </div>
            <div className="font-serif text-xl sm:text-2xl font-bold text-[#0F2D56]">
              4.96 / 5 from 18,000+ Memorable Celebrations
            </div>
            <p className="text-sm sm:text-base text-[#354A6A] mt-3 italic leading-relaxed font-serif max-w-2xl mx-auto">
              &ldquo;We used The Invite Studio for both our wedding weekend and my daughter&apos;s first birthday — completely different moods, zero template repetition, and effortless WhatsApp RSVPs for guests across three timezones.&rdquo;
            </p>
            <div className="mt-4 text-xs sm:text-sm font-semibold text-[#0F2D56]">
              — Ananya &amp; Siddharth, <span className="text-[#B58E24] font-normal">Mumbai &amp; London</span>
            </div>
          </div>
        </section>

        {/* ========================================================
            6. BOTTOM MIDNIGHT NAVY CTA BANNER
        ======================================================== */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
          <div className="p-8 sm:p-12 lg:p-16 rounded-3xl bg-gradient-to-br from-[#0F2D56] via-[#133666] to-[#0A1E3B] text-white text-center shadow-xl relative overflow-hidden border border-[#D4AF37]/45">
            <img
              src="/assets/decorations/gold-sparkles.svg"
              alt=""
              aria-hidden="true"
              className="w-20 mx-auto mb-3 opacity-85"
            />
            <div className="relative z-10 max-w-2xl mx-auto">
              <BrandLogo variant="stacked" theme="dark" showTagline={false} className="mb-3" />
              <p className="font-script text-2xl sm:text-3xl text-[#F7CBD3] mb-3">
                Your Moments, Beautifully Invited.
              </p>
              <p className="text-xs sm:text-base text-[#FAF9F6]/80 mb-7 leading-relaxed">
                Start customizing your celebration suite in minutes — complete with music, event itineraries, photo galleries, and instant RSVP tracking.
              </p>
              <button
                type="button"
                onClick={(e) => {
                  triggerConfetti(e);
                  setTimeout(() => navigate(isAuthenticated ? '/invitations/new' : '/templates'), 420);
                }}
                className="w-full sm:w-auto px-9 py-4 rounded-full bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] hover:brightness-105 font-bold text-xs sm:text-sm tracking-wider uppercase text-[#0F2D56] shadow-gold-soft active:scale-95 transition-all border border-[#F3E5AB] cursor-pointer"
              >
                Create Your Invitation Free
              </button>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter bottomPad="pb-24 sm:pb-12" />

      {/* Mobile Glass Bottom Navigation Dock */}
      <nav
        className="fixed bottom-0 inset-x-0 z-50 glass-dock border-t border-[#D4AF37]/35 py-2.5 px-6 sm:hidden"
        aria-label="Mobile quick dock"
      >
        <div className="flex items-center justify-around max-w-md mx-auto">
          <a href="#hero-section" className="flex flex-col items-center gap-1 text-[#F3E5AB]">
            <HomeIcon className="w-5 h-5" />
            <span className="text-[10px] font-semibold">Home</span>
          </a>
          <a href="#occasions" className="flex flex-col items-center gap-1 text-[#FAF9F6]/75 hover:text-[#F3E5AB] transition-colors">
            <Grid className="w-5 h-5" />
            <span className="text-[10px] font-medium">Categories</span>
          </a>
          <Link to="/templates" className="flex flex-col items-center gap-1 text-[#FAF9F6]/75 hover:text-[#F3E5AB] transition-colors">
            <LayoutTemplate className="w-5 h-5" />
            <span className="text-[10px] font-medium">Themes</span>
          </Link>
          <Link
            to={isAuthenticated ? '/dashboard' : '/login'}
            className="flex flex-col items-center gap-1 text-[#FAF9F6]/75 hover:text-[#F3E5AB] transition-colors"
          >
            <UserCheck className="w-5 h-5" />
            <span className="text-[10px] font-medium">{isAuthenticated ? 'Dashboard' : 'Sign In'}</span>
          </Link>
        </div>
      </nav>

      <FloatingWhatsAppButton bottomClassName="bottom-20 sm:bottom-6" />
    </div>
  );
}
