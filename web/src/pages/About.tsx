import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  HeartHandshake,
  Lock,
  Palette,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import SiteHeader from '../components/SiteHeader';
import SiteFooter from '../components/SiteFooter';
import BrandLogo from '../components/BrandLogo';
import CategoryLineIcon from '../components/CategoryLineIcon';
import FloatingWhatsAppButton from '../components/FloatingWhatsAppButton';

const STUDIO_METRICS = [
  { value: '18,000+', label: 'Celebrations Hosted' },
  { value: '10 Worlds', label: 'Distinct Occasion Aesthetics' },
  { value: '4.96 ★', label: 'Verified Host Rating' },
  { value: '< 5 Min', label: 'Custom Setup & Preview' },
] as const;

const DESIGN_PILLARS = [
  {
    icon: Palette,
    title: 'Every Milestone Gets Its Own Aesthetic',
    body: 'Weddings carry delicate watercolor blooms and champagne wax seals; kids birthdays celebrate playful storytelling; corporate galas hold architectural Midnight Navy poise.',
    accent: 'bg-[#F7CBD3]/25 text-[#0F2D56] border-[#D4AF37]/40',
  },
  {
    icon: Smartphone,
    title: 'Crafted Mobile-First for Every Guest',
    body: 'No PDF pinch-zooming or app downloads. One WhatsApp link opens an animated keepsake with music, venue directions, itineraries, and one-tap RSVPs.',
    accent: 'bg-[#F3E5AB]/30 text-[#0F2D56] border-[#D4AF37]/45',
  },
  {
    icon: Lock,
    title: 'Thoughtful Privacy for Real Families',
    body: 'Protect intimate gatherings with household passcodes, event-level guest visibility, moderate guestbook wishes, and export organized guest counts anytime.',
    accent: 'bg-[#A7A1D6]/20 text-[#0F2D56] border-[#A7A1D6]/50',
  },
  {
    icon: HeartHandshake,
    title: 'Human Concierge Support on Call',
    body: 'Whether pairing a photo palette or structuring a multi-day itinerary across three timezones, our studio team is one WhatsApp message or email away.',
    accent: 'bg-[#FAF9F6] text-[#0F2D56] border-[#D4AF37]/40',
  },
] as const;

const FEATURED_WORLDS = [
  {
    category: 'wedding',
    title: 'Royal & Modern Weddings',
    desc: 'Watercolor roses, animated gate reveals, heritage mandaps, and multi-event itineraries.',
    image: '/assets/categories/weddings.jpg',
    to: '/templates?category=wedding',
  },
  {
    category: 'birthday',
    title: 'Milestone & Kids Birthdays',
    desc: 'Interactive candle cakes, festive typography, and lively party schedules.',
    image: '/assets/categories/birthdays.jpg',
    to: '/templates?category=birthday',
  },
  {
    category: 'baby_shower',
    title: 'Baby Showers & Naming',
    desc: 'Soft blush & lavender pastels, sweet storytelling blocks, and blessing boards.',
    image: '/assets/categories/baby-showers.jpg',
    to: '/templates?category=baby_shower',
  },
  {
    category: 'other',
    title: 'Executive & Gala Evenings',
    desc: 'Midnight Navy & Champagne Gold formal invitations with crisp schedule clarity.',
    image: '/assets/categories/corporate.jpg',
    to: '/templates?category=other',
  },
] as const;

const STUDIO_PROCESS = [
  {
    step: '01',
    title: 'Curate Your Mood',
    detail:
      'Explore bespoke themes crafted independently for weddings, birthdays, baby showers, anniversaries, and executive galas — previewing real mobile scrolling live.',
  },
  {
    step: '02',
    title: 'Personalize Every Detail',
    detail:
      'Swap names, typography, story photos, background music, ceremony locations, and RSVP questions effortlessly in real time with instant preview updates.',
  },
  {
    step: '03',
    title: 'Share & Celebrate',
    detail:
      'Send your unique link over WhatsApp or email across cities worldwide, track instant meal & attendance responses, and update event details anytime without reprinting.',
  },
] as const;

/**
 * Dedicated About Us page presenting THE INVITE STUDIO brand story, design philosophy,
 * occasion worlds, craftsmanship workflow, and direct concierge pathways.
 */
export default function About() {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#0F2D56] selection:bg-[#F7CBD3]/50 selection:text-[#0F2D56] overflow-x-clip">
      <SiteHeader activeNav="about" />

      <main className="flex-1">
        {/* ========================================================
            1. EDITORIAL HERO — BRAND STORYTELLING
        ======================================================== */}
        <section className="relative overflow-hidden border-b border-[#D4AF37]/25 bg-gradient-to-br from-[#FAF9F6] via-[#FFFDF9] to-[#F7CBD3]/25">
          <img
            src="/assets/hero/hero-backdrop.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-55"
          />
          <img
            src="/assets/floral/rose-corner-tr.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none select-none hidden md:block absolute top-0 right-0 w-44 lg:w-60 opacity-65 mix-blend-multiply"
          />
          <img
            src="/assets/floral/rose-corner-bl.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none select-none hidden md:block absolute bottom-0 left-0 w-40 lg:w-56 opacity-65 mix-blend-multiply"
          />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20 relative z-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-6 space-y-5 text-center lg:text-left">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FFFDF9]/90 border border-[#D4AF37]/50 text-[#0F2D56] text-[11px] font-semibold tracking-[0.2em] uppercase shadow-2xs">
                  <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>About The Invite Studio</span>
                </div>

                <h1 className="font-serif text-3xl sm:text-5xl font-bold leading-[1.1] tracking-tight text-[#0F2D56]">
                  Stationery Craftsmanship,{' '}
                  <span className="italic font-medium text-[#B58E24]">Reimagined</span> for Modern Celebrations
                </h1>

                <p className="font-script text-2xl sm:text-3xl text-[#B58E24]">
                  Your Moments, Beautifully Invited.
                </p>

                <p className="text-sm sm:text-base text-[#354A6A] leading-relaxed max-w-xl mx-auto lg:mx-0">
                  We founded <strong>The Invite Studio</strong> because a joyful milestone deserves more than a generic flyer or costly reprinting every time a venue detail shifts. We unite tactile fine-stationery artistry — watercolor botanicals, embossed monograms, and champagne-gold typography — with interactive mobile storytelling, music, and effortless WhatsApp RSVPs.
                </p>

                <div className="pt-2 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3">
                  <Link
                    to="/templates"
                    className="w-full sm:w-auto px-7 py-3.5 rounded-full bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] text-[#0F2D56] font-bold text-xs sm:text-sm tracking-wide shadow-gold-soft hover:brightness-105 transition-all flex items-center justify-center gap-2 border border-[#F3E5AB]"
                  >
                    <span>Explore 50+ Themes</span>
                    <ArrowRight className="w-4 h-4 stroke-[2.3]" />
                  </Link>
                  <Link
                    to="/contact"
                    className="w-full sm:w-auto px-7 py-3.5 rounded-full bg-[#FFFDF9] hover:bg-white border border-[#0F2D56]/20 hover:border-[#D4AF37] text-[#0F2D56] font-semibold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 shadow-2xs"
                  >
                    <span>Speak With Concierge</span>
                  </Link>
                </div>
              </div>

              {/* Right Column: Editorial Stationery Composition */}
              <div className="lg:col-span-6">
                <div className="relative mx-auto max-w-lg lg:max-w-none">
                  <div className="relative rounded-3xl overflow-hidden border-2 border-[#D4AF37]/45 bg-[#FFFDF9] p-2.5 shadow-[0_24px_56px_-12px_rgba(15,45,86,0.18)]">
                    <img
                      src="/assets/hero/hero-couple-arch.jpg"
                      alt="Celebrate Life's Special Moments at The Invite Studio"
                      className="w-full aspect-[16/10] object-cover rounded-2xl"
                    />
                    <div className="hidden sm:block absolute top-6 left-6 max-w-[210px] rounded-2xl bg-[#FFFDF9]/92 backdrop-blur-md border border-[#D4AF37]/45 p-3.5 shadow-sm">
                      <img
                        src="/assets/brand/brand-symbol.svg"
                        alt=""
                        aria-hidden="true"
                        className="w-8 h-8 mb-1.5"
                      />
                      <p className="font-serif text-sm font-bold text-[#0F2D56] leading-snug">
                        Heirloom Polish, Zero Print Delay
                      </p>
                      <p className="text-[11px] text-[#4A5B78] mt-1 leading-snug">
                        Handcrafted palettes tailored to weddings, kids, families &amp; galas.
                      </p>
                    </div>
                  </div>

                  {/* Overlapping Dual Stationery Cards */}
                  <div className="grid grid-cols-2 gap-3 sm:gap-4 mt-4 sm:-mt-10 sm:mx-5 relative z-20">
                    <div className="rounded-2xl bg-[#FAF9F6] p-2 border border-[#D4AF37]/45 shadow-[0_12px_30px_rgba(15,45,86,0.12)]">
                      <img
                        src="/assets/invitations/stationery-light.jpg"
                        alt="Ivory and blush floral suite preview"
                        className="w-full aspect-[90/62] object-cover rounded-xl"
                      />
                      <div className="pt-2 px-1 flex items-center justify-between text-[11px]">
                        <span className="font-serif font-bold text-[#0F2D56]">Ivory &amp; Blush</span>
                        <span className="text-[#B58E24] font-semibold uppercase tracking-wider text-[9px]">Floral</span>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#0F2D56] p-2 border border-[#D4AF37]/60 shadow-[0_14px_32px_rgba(15,45,86,0.22)]">
                      <img
                        src="/assets/invitations/stationery-navy.jpg"
                        alt="Midnight navy and gold suite preview"
                        className="w-full aspect-[90/62] object-cover rounded-xl"
                      />
                      <div className="pt-2 px-1 flex items-center justify-between text-[11px]">
                        <span className="font-serif font-bold text-[#FAF9F6]">Midnight Gold</span>
                        <span className="text-[#F3E5AB] font-semibold uppercase tracking-wider text-[9px]">Gala</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================================
            2. STUDIO METRICS STRIP
        ======================================================== */}
        <section className="bg-[#FFFDF9] border-b border-[#D4AF37]/25">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8 text-center">
              {STUDIO_METRICS.map((item) => (
                <div key={item.label} className="space-y-1">
                  <div className="font-serif text-2xl sm:text-3xl font-bold text-[#0F2D56]">
                    {item.value}
                  </div>
                  <div className="text-xs sm:text-sm text-[#4A5B78] font-medium">
                    {item.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ========================================================
            3. FOUR PILLARS OF STUDIO DESIGN
        ======================================================== */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18">
          <div className="text-center max-w-2xl mx-auto mb-11">
            <span className="inline-block text-[11px] font-bold tracking-[0.22em] uppercase text-[#B58E24] mb-2">
              Design Philosophy
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#0F2D56]">
              Designed Beyond Templates
            </h2>
            <p className="text-sm sm:text-base text-[#4A5B78] mt-2 leading-relaxed">
              Rather than forcing every occasion into one mold, our studio builds expressive, customizable digital worlds around how families and teams actually celebrate.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6">
            {DESIGN_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <article
                  key={pillar.title}
                  className="bg-[#FFFDF9] rounded-3xl p-6 sm:p-7 border border-[#D4AF37]/35 shadow-[0_10px_30px_rgba(15,45,86,0.05)] hover:border-[#D4AF37] transition-all flex gap-4 sm:gap-5 items-start"
                >
                  <div
                    className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 shadow-2xs ${pillar.accent}`}
                  >
                    <Icon className="w-5 h-5 text-[#B58E24]" />
                  </div>
                  <div>
                    <h3 className="font-serif text-lg sm:text-xl font-bold text-[#0F2D56]">
                      {pillar.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#354A6A] mt-2 leading-relaxed">
                      {pillar.body}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* ========================================================
            4. DISTINCT CELEBRATION WORLDS SHOWCASE
        ======================================================== */}
        <section className="relative py-14 sm:py-18 border-y border-[#D4AF37]/25 bg-[#FFFDF9] overflow-hidden">
          <img
            src="/assets/backgrounds/ivory-silk-wash.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-65"
          />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-9">
              <div>
                <span className="inline-block text-[11px] font-bold tracking-[0.22em] uppercase text-[#B58E24] mb-2">
                  Curated Craft Across Ages
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#0F2D56]">
                  One Brand, Expressive Worlds
                </h2>
              </div>
              <Link
                to="/templates"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F2D56] hover:text-[#B58E24] transition-colors"
              >
                <span>View All 10 Categories</span>
                <ArrowRight className="w-4 h-4 text-[#D4AF37]" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {FEATURED_WORLDS.map((world) => (
                <Link
                  key={world.title}
                  to={world.to}
                  className="group rounded-2xl bg-[#FAF9F6] border border-[#D4AF37]/30 hover:border-[#D4AF37] overflow-hidden shadow-[0_8px_24px_rgba(15,45,86,0.06)] hover:-translate-y-1 transition-all flex flex-col"
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-[#F5F2EB]">
                    <img
                      src={world.image}
                      alt={world.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <span className="absolute bottom-2.5 left-2.5 w-9 h-9 rounded-full bg-[#FFFDF9]/95 border border-[#D4AF37]/60 text-[#B58E24] flex items-center justify-center shadow-sm">
                      <CategoryLineIcon category={world.category} className="w-5 h-5" />
                    </span>
                  </div>
                  <div className="p-4 flex flex-col flex-1 justify-between">
                    <div>
                      <h3 className="font-serif text-lg font-bold text-[#0F2D56] group-hover:text-[#B58E24] transition-colors">
                        {world.title}
                      </h3>
                      <p className="text-xs text-[#4A5B78] mt-1 leading-relaxed">
                        {world.desc}
                      </p>
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-[#D4AF37]/20 flex items-center justify-between text-[11px] font-semibold text-[#0F2D56]">
                      <span>Explore Collection</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#D4AF37] group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* ========================================================
            5. HOW A STUDIO SUITE COMES TO LIFE
        ======================================================== */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-4 space-y-3">
              <span className="inline-block text-[11px] font-bold tracking-[0.22em] uppercase text-[#B58E24]">
                Studio Workflow
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#0F2D56]">
                From First Draft to Opening Envelope
              </h2>
              <p className="text-sm text-[#4A5B78] leading-relaxed">
                Everything is built so hosts can launch an extraordinary invite before dinner — without waiting weeks on print proofs.
              </p>
              <ul className="space-y-2 pt-2 text-xs font-medium text-[#0F2D56]">
                {[
                  'Live real-time customization editor',
                  'Instant bilingual / English formatting',
                  'Dedicated WhatsApp concierge assistance',
                ].map((point) => (
                  <li key={point} className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#D4AF37] shrink-0" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
              {STUDIO_PROCESS.map((item) => (
                <div
                  key={item.step}
                  className="bg-[#FFFDF9] rounded-3xl p-6 border border-[#D4AF37]/35 shadow-2xs flex flex-col justify-between"
                >
                  <div>
                    <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#0F2D56] text-[#F3E5AB] font-serif font-bold text-sm border border-[#D4AF37]/70 mb-4">
                      {item.step}
                    </div>
                    <h3 className="font-serif text-lg font-bold text-[#0F2D56]">{item.title}</h3>
                    <p className="text-xs sm:text-sm text-[#4A5B78] mt-2 leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ========================================================
            6. BOTTOM MIDNIGHT NAVY CTA BANNER
        ======================================================== */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
          <div className="p-8 sm:p-12 rounded-3xl bg-gradient-to-br from-[#0F2D56] via-[#133666] to-[#0A1E3B] text-white text-center shadow-xl relative overflow-hidden border border-[#D4AF37]/45">
            <img
              src="/assets/decorations/gold-sparkles.svg"
              alt=""
              aria-hidden="true"
              className="w-20 mx-auto mb-3 opacity-85"
            />
            <div className="relative z-10 max-w-2xl mx-auto">
              <BrandLogo variant="stacked" theme="dark" showTagline={false} className="mb-3" />
              <p className="font-script text-2xl sm:text-3xl text-[#F7CBD3] mb-3">
                Ready to invite your favorite people?
              </p>
              <p className="text-xs sm:text-base text-[#FAF9F6]/80 mb-7 leading-relaxed">
                Start browsing handcrafted themes right away or message our concierge desk for personalized guidance on your celebration.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link
                  to="/templates"
                  className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] hover:brightness-105 font-bold text-xs sm:text-sm tracking-wider uppercase text-[#0F2D56] shadow-gold-soft transition-all border border-[#F3E5AB]"
                >
                  Browse Invitation Themes
                </Link>
                <Link
                  to="/contact"
                  className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-white/10 hover:bg-white/20 border border-[#D4AF37]/60 text-[#FAF9F6] font-semibold text-xs sm:text-sm transition-all"
                >
                  Contact Concierge
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter bottomPad="pb-12" />
      <FloatingWhatsAppButton />
    </div>
  );
}

