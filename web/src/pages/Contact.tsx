import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  buildWhatsAppChatUrl,
  DEFAULT_SUPPORT_WHATSAPP_NUMBER,
  normalizeWhatsAppDigits,
} from '@invitehub/shared';
import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Globe,
  Mail,
  Send,
  Sparkles,
} from 'lucide-react';
import api from '../lib/api';
import SiteHeader from '../components/SiteHeader';
import SiteFooter from '../components/SiteFooter';
import FloatingWhatsAppButton, { WhatsAppIcon } from '../components/FloatingWhatsAppButton';

const STUDIO_EMAIL = 'hello@theinvitestudio.com';

const OCCASION_TOPICS = [
  'Wedding Suite',
  'Birthday & Kids Party',
  'Baby Shower & Naming',
  'Anniversary Celebration',
  'Corporate & Gala Event',
  'Custom Bespoke Design',
  'Account or Billing Help',
] as const;

const STUDIO_FAQS = [
  {
    q: 'How fast can I customize and share my invitation?',
    a: 'Most hosts personalize names, story photos, schedules, and music within 5 minutes and publish immediately with a live link ready for WhatsApp.',
  },
  {
    q: 'Can you help tailor colors or suggest a template for our celebration?',
    a: 'Yes! Share your celebration details using the inquiry form or message us on WhatsApp, and our studio concierge will recommend curated themes and color pairings.',
  },
  {
    q: 'Can I update timings, venues, or photos after sending my link?',
    a: 'Absolutely. Updates made in your Studio Dashboard go live instantly on the exact same link without needing to resend messages to guests.',
  },
  {
    q: 'How do guests RSVP and view specific multi-day events?',
    a: 'Guests tap one RSVP button directly inside the invitation without creating an account. You can even assign household codes or event-specific visibility across multi-day weddings.',
  },
  {
    q: 'Do you support celebrations hosted outside India?',
    a: 'Yes. We support hosts across India, the UK, USA, UAE, Singapore, Canada, and Europe with global timezone dates and currency support.',
  },
] as const;

interface SubmittedInquiryResult {
  referenceId: string;
  name: string;
  occasion: string;
  message: string;
}

function formatSupportNumberDisplay(raw: string): string {
  const digits = normalizeWhatsAppDigits(raw);
  if (digits.startsWith('91') && digits.length === 12) {
    const local = digits.slice(2);
    return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  }
  return `+${digits}`;
}

/**
 * Dedicated Contact Us page pairing direct WhatsApp concierge chat, studio email copy tools,
 * a database-backed inquiry submission form (/api/public/contact), and interactive FAQs.
 */
export default function Contact() {
  const [supportWhatsappNumber, setSupportWhatsappNumber] = useState<string>(
    DEFAULT_SUPPORT_WHATSAPP_NUMBER
  );
  const [copiedField, setCopiedField] = useState<'whatsapp' | 'email' | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [occasion, setOccasion] = useState<string>(OCCASION_TOPICS[0]);
  const [eventDate, setEventDate] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<SubmittedInquiryResult | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });

    let mounted = true;
    api
      .get('/api/public/site-config')
      .then((res) => {
        if (!mounted) return;
        const num = res.data?.supportWhatsappNumber;
        if (typeof num === 'string' && num.trim()) {
          setSupportWhatsappNumber(num.trim());
        }
      })
      .catch(() => {
        // Retain default support number gracefully
      });

    return () => {
      mounted = false;
    };
  }, []);

  const handleCopy = async (kind: 'whatsapp' | 'email', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(kind);
      setTimeout(() => setCopiedField((prev) => (prev === kind ? null : prev)), 2000);
    } catch {
      // Clipboard API unavailable in non-HTTPS contexts
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (name.trim().length < 2) {
      setErrorMsg('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!email.trim().includes('@')) {
      setErrorMsg('Please provide a valid email address so we can reply.');
      return;
    }
    if (message.trim().length < 10) {
      setErrorMsg('Please share a few details about your celebration or question (at least 10 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/api/public/contact', {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        occasion,
        eventDate: eventDate.trim(),
        message: message.trim(),
        website,
      });

      const returnedPhone = res.data?.supportWhatsappNumber;
      if (typeof returnedPhone === 'string' && returnedPhone.trim()) {
        setSupportWhatsappNumber(returnedPhone.trim());
      }

      setSubmitted({
        referenceId: res.data?.referenceId || 'TIS-CONFIRMED',
        name: name.trim(),
        occasion,
        message: message.trim(),
      });
    } catch (err: any) {
      const serverMsg =
        err?.response?.data?.message ||
        'We could not submit your inquiry right now. Please try again or reach us directly on WhatsApp.';
      setErrorMsg(serverMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setSubmitted(null);
    setErrorMsg(null);
    setMessage('');
    setEventDate('');
  };

  const directWhatsappUrl = buildWhatsAppChatUrl({
    number: supportWhatsappNumber,
    message:
      'Hi The Invite Studio concierge team! I would love assistance choosing and customizing an invitation.',
  });

  const postSubmitWhatsappUrl = submitted
    ? buildWhatsAppChatUrl({
        number: supportWhatsappNumber,
        message: `Hi The Invite Studio concierge! My name is ${submitted.name} (Ref: ${submitted.referenceId}) inquiring about "${submitted.occasion}": ${submitted.message}`,
      })
    : directWhatsappUrl;

  const formattedWhatsappDisplay = formatSupportNumberDisplay(supportWhatsappNumber);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#0F2D56] selection:bg-[#F7CBD3]/50 selection:text-[#0F2D56] overflow-x-clip">
      <SiteHeader activeNav="contact" />

      <main className="flex-1">
        {/* ========================================================
            1. CONCIERGE HEADER
        ======================================================== */}
        <section className="relative overflow-hidden border-b border-[#D4AF37]/25 bg-gradient-to-br from-[#FAF9F6] via-[#FFFDF9] to-[#A7A1D6]/15">
          <img
            src="/assets/backgrounds/ivory-silk-wash.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-55"
          />
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 relative z-10 text-center max-w-3xl">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FFFDF9]/95 border border-[#D4AF37]/50 text-[#0F2D56] text-[11px] font-semibold tracking-[0.2em] uppercase shadow-2xs mb-4">
              <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Studio Concierge &amp; Support</span>
            </div>

            <h1 className="font-serif text-3xl sm:text-5xl font-bold leading-tight text-[#0F2D56]">
              Let&apos;s Design Your{' '}
              <span className="italic font-medium text-[#B58E24]">Celebration</span> Together
            </h1>

            <p className="text-sm sm:text-base text-[#354A6A] mt-3 leading-relaxed max-w-2xl mx-auto">
              Need help matching a theme to your event colors, setting up multi-day wedding schedules, or planning custom bespoke invites? Message our concierge on WhatsApp for instant help or send a detailed note below.
            </p>
          </div>
        </section>

        {/* ========================================================
            2. DIRECT CHANNELS + CONCIERGE FORM
        ======================================================== */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Left Column: Direct Studio Support Cards */}
            <div className="lg:col-span-5 space-y-5">
              {/* WhatsApp Concierge Card */}
              <div className="rounded-3xl bg-[#FFFDF9] p-6 sm:p-7 border border-[#D4AF37]/45 shadow-[0_14px_36px_rgba(15,45,86,0.07)] relative overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ECFDF3] border border-[#9BD8B5] text-[#0F7A3E] text-[10px] font-bold uppercase tracking-wider whitespace-nowrap">
                    <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>Fastest Response</span>
                  </div>
                  <span className="text-[11px] font-medium text-[#4A5B78] whitespace-nowrap">Typically replies in minutes</span>
                </div>

                <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#0F2D56] mt-4">
                  Chat With Studio Concierge
                </h2>
                <p className="text-xs sm:text-sm text-[#4A5B78] mt-1.5 leading-relaxed">
                  Share a theme you love, ask about multi-event privacy settings, or request customization guidance directly on WhatsApp.
                </p>

                <div className="mt-4 p-3.5 rounded-2xl bg-[#FAF9F6] border border-[#D4AF37]/30 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#B58E24]">
                      Studio WhatsApp Desk
                    </div>
                    <div
                      data-testid="contact-whatsapp-number"
                      className="font-mono text-sm sm:text-base font-bold text-[#0F2D56] truncate"
                    >
                      {formattedWhatsappDisplay}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('whatsapp', formattedWhatsappDisplay)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white hover:bg-[#F7CBD3]/20 border border-[#D4AF37]/45 text-[11px] font-semibold text-[#0F2D56] transition cursor-pointer shrink-0"
                  >
                    {copiedField === 'whatsapp' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#0F7A3E]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#B58E24]" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>

                <a
                  href={directWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="contact-whatsapp-cta"
                  className="mt-4 w-full py-3 px-5 rounded-full bg-gradient-to-r from-[#25D366] to-[#128C7E] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-[0_10px_24px_rgba(18,140,126,0.28)] hover:brightness-105 transition"
                >
                  <WhatsAppIcon className="w-4 h-4 shrink-0" />
                  <span>Start WhatsApp Chat</span>
                </a>
              </div>

              {/* Email Support Card */}
              <div className="rounded-3xl bg-[#FFFDF9] p-6 border border-[#D4AF37]/35 shadow-2xs space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#FAF9F6] border border-[#D4AF37]/40 flex items-center justify-center text-[#B58E24]">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-serif text-lg font-bold text-[#0F2D56]">Email Studio Desk</h3>
                    <p className="text-[11px] text-[#4A5B78]">For detailed event briefs, billing &amp; partnerships</p>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-[#FAF9F6] border border-[#D4AF37]/25 flex items-center justify-between gap-2">
                  <a
                    href={`mailto:${STUDIO_EMAIL}`}
                    className="text-xs sm:text-sm font-semibold text-[#0F2D56] hover:text-[#B58E24] transition truncate"
                  >
                    {STUDIO_EMAIL}
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopy('email', STUDIO_EMAIL)}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white hover:bg-[#F7CBD3]/20 border border-[#D4AF37]/40 text-[11px] font-semibold text-[#0F2D56] transition cursor-pointer shrink-0"
                  >
                    {copiedField === 'email' ? (
                      <>
                        <Check className="w-3 h-3 text-[#0F7A3E]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3 text-[#B58E24]" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Hours & Worldwide Coverage Card */}
              <div className="rounded-3xl bg-[#0F2D56] text-[#FAF9F6] p-6 border border-[#D4AF37]/45 shadow-md space-y-3">
                <div className="flex items-center gap-2 text-[#F3E5AB] text-xs font-bold uppercase tracking-wider">
                  <Clock className="w-4 h-4" />
                  <span>Concierge Hours</span>
                </div>
                <p className="text-sm font-serif font-semibold">
                  Monday – Sunday · 9:00 AM – 9:00 PM IST
                </p>
                <div className="pt-2 border-t border-[#D4AF37]/25 flex items-start gap-2.5 text-xs text-[#FAF9F6]/80 leading-relaxed">
                  <Globe className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                  <span>
                    Serving celebrations globally across India, UK, USA, UAE, Singapore &amp; Canada. Looking to browse templates first?{' '}
                    <Link to="/templates" className="text-[#F3E5AB] underline hover:text-white">
                      Explore Themes
                    </Link>
                    .
                  </span>
                </div>
              </div>
            </div>

            {/* Right Column: Interactive Inquiry Form */}
            <div className="lg:col-span-7">
              <div className="rounded-3xl bg-[#FFFDF9] p-6 sm:p-9 border border-[#D4AF37]/40 shadow-[0_18px_46px_rgba(15,45,86,0.07)]">
                {submitted ? (
                  <div data-testid="contact-success-panel" className="text-center py-6 space-y-5">
                    <div className="w-16 h-16 rounded-full bg-[#FAF9F6] border-2 border-[#D4AF37] text-[#B58E24] flex items-center justify-center mx-auto shadow-sm">
                      <CheckCircle2 className="w-8 h-8" />
                    </div>
                    <div className="space-y-2">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0F2D56] text-[#F3E5AB] text-[11px] font-mono font-semibold border border-[#D4AF37]/60">
                        Reference ID: {submitted.referenceId}
                      </div>
                      <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#0F2D56]">
                        Thank You, {submitted.name}!
                      </h2>
                      <p className="text-xs sm:text-sm text-[#354A6A] max-w-md mx-auto leading-relaxed">
                        Your <strong>{submitted.occasion}</strong> inquiry has been logged for our studio concierge team. Want immediate feedback right now? Continue this message directly on WhatsApp below.
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                      <a
                        href={postSubmitWhatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full sm:w-auto px-6 py-3 rounded-full bg-gradient-to-r from-[#25D366] to-[#128C7E] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md hover:brightness-105 transition"
                      >
                        <WhatsAppIcon className="w-4 h-4 shrink-0" />
                        <span>Continue on WhatsApp</span>
                      </a>
                      <button
                        type="button"
                        onClick={handleReset}
                        className="w-full sm:w-auto px-6 py-3 rounded-full bg-[#FAF9F6] hover:bg-[#F7CBD3]/20 border border-[#0F2D56]/20 hover:border-[#D4AF37] text-[#0F2D56] font-semibold text-xs sm:text-sm transition cursor-pointer"
                      >
                        Send Another Inquiry
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} noValidate className="space-y-5">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#B58E24]">
                        Concierge Brief
                      </span>
                      <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#0F2D56] mt-1">
                        Send Us a Note
                      </h2>
                      <p className="text-xs sm:text-sm text-[#4A5B78] mt-1">
                        Tell us what you are celebrating and any theme, music, or customization help you need.
                      </p>
                    </div>

                    {/* Topic Pills */}
                    <div>
                      <span className="block text-xs font-semibold text-[#0F2D56] mb-2">
                        Celebration or Inquiry Topic
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {OCCASION_TOPICS.map((topic) => {
                          const active = occasion === topic;
                          return (
                            <button
                              key={topic}
                              type="button"
                              onClick={() => setOccasion(topic)}
                              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                                active
                                  ? 'bg-[#0F2D56] text-[#F3E5AB] border-[#D4AF37] shadow-2xs'
                                  : 'bg-[#FAF9F6] text-[#0F2D56]/80 border-[#D4AF37]/30 hover:border-[#D4AF37]'
                              }`}
                            >
                              {topic}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="contact-name" className="block text-xs font-semibold text-[#0F2D56] mb-1.5">
                          Full Name <span className="text-[#B58E24]">*</span>
                        </label>
                        <input
                          id="contact-name"
                          name="name"
                          type="text"
                          required
                          maxLength={100}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="e.g. Ananya Sharma"
                          className="w-full px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#D4AF37]/35 focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 outline-none text-sm text-[#0F2D56] placeholder:text-[#4A5B78]/50 transition"
                        />
                      </div>

                      <div>
                        <label htmlFor="contact-email" className="block text-xs font-semibold text-[#0F2D56] mb-1.5">
                          Email Address <span className="text-[#B58E24]">*</span>
                        </label>
                        <input
                          id="contact-email"
                          name="email"
                          type="email"
                          required
                          maxLength={160}
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#D4AF37]/35 focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 outline-none text-sm text-[#0F2D56] placeholder:text-[#4A5B78]/50 transition"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="contact-phone" className="block text-xs font-semibold text-[#0F2D56] mb-1.5">
                          Phone / WhatsApp <span className="text-[#4A5B78] font-normal">(optional)</span>
                        </label>
                        <input
                          id="contact-phone"
                          name="phone"
                          type="tel"
                          maxLength={32}
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 98765 43210"
                          className="w-full px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#D4AF37]/35 focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 outline-none text-sm text-[#0F2D56] placeholder:text-[#4A5B78]/50 transition"
                        />
                      </div>

                      <div>
                        <label htmlFor="contact-event-date" className="block text-xs font-semibold text-[#0F2D56] mb-1.5">
                          Target Event Date <span className="text-[#4A5B78] font-normal">(optional)</span>
                        </label>
                        <div className="relative">
                          <Calendar className="w-4 h-4 text-[#B58E24] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="contact-event-date"
                            name="eventDate"
                            type="text"
                            maxLength={40}
                            value={eventDate}
                            onChange={(e) => setEventDate(e.target.value)}
                            placeholder="e.g. Nov 2026 or 18 Dec"
                            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#D4AF37]/35 focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 outline-none text-sm text-[#0F2D56] placeholder:text-[#4A5B78]/50 transition"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label htmlFor="contact-message" className="block text-xs font-semibold text-[#0F2D56]">
                          Your Celebration Vision or Question <span className="text-[#B58E24]">*</span>
                        </label>
                        <span className="text-[11px] text-[#4A5B78]">{message.length}/2000</span>
                      </div>
                      <textarea
                        id="contact-message"
                        name="message"
                        required
                        rows={4}
                        maxLength={2000}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Share preferred template names, event count, custom color ideas, or any support question..."
                        className="w-full px-4 py-3 rounded-xl bg-[#FAF9F6] border border-[#D4AF37]/35 focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 outline-none text-sm text-[#0F2D56] placeholder:text-[#4A5B78]/50 transition resize-y"
                      />
                    </div>

                    {/* Bot honeypot field */}
                    <input
                      type="text"
                      name="website"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      tabIndex={-1}
                      autoComplete="off"
                      aria-hidden="true"
                      className="hidden"
                    />

                    {errorMsg && (
                      <div
                        role="alert"
                        className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-medium"
                      >
                        {errorMsg}
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                      <p className="text-[11px] text-[#4A5B78]">
                        Your details are used solely to assist with your studio inquiry.
                      </p>
                      <button
                        type="submit"
                        disabled={submitting}
                        data-testid="contact-submit-btn"
                        className="w-full sm:w-auto px-7 py-3.5 rounded-full bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] hover:brightness-105 disabled:opacity-60 font-bold text-xs sm:text-sm tracking-wide text-[#0F2D56] shadow-gold-soft active:scale-95 transition-all border border-[#F3E5AB] inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                        <span>{submitting ? 'Sending Inquiry...' : 'Send Concierge Inquiry'}</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ========================================================
            3. STUDIO FAQ ACCORDION
        ======================================================== */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
          <div className="text-center mb-8">
            <span className="inline-block text-[11px] font-bold tracking-[0.22em] uppercase text-[#B58E24] mb-2">
              Quick Answers
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#0F2D56]">
              Frequently Asked Studio Questions
            </h2>
          </div>

          <div className="space-y-3">
            {STUDIO_FAQS.map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={faq.q}
                  className="rounded-2xl bg-[#FFFDF9] border border-[#D4AF37]/35 overflow-hidden shadow-2xs"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#FAF9F6] transition cursor-pointer"
                  >
                    <span className="font-serif text-base font-bold text-[#0F2D56]">{faq.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#B58E24] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm text-[#4A5B78] leading-relaxed border-t border-[#D4AF37]/15 pt-3">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-10 text-center">
            <Link
              to="/about"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F2D56] hover:text-[#B58E24] transition-colors"
            >
              <span>Learn more about our craftsmanship on the About page</span>
              <ArrowRight className="w-4 h-4 text-[#D4AF37]" />
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter bottomPad="pb-12" />
      <FloatingWhatsAppButton whatsappNumber={supportWhatsappNumber} />
    </div>
  );
}

