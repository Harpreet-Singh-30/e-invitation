import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  FileEdit,
  Home,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Pencil,
  Plus,
  PlusCircle,
  RefreshCw,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import api from '../lib/api';
import PaymentModal from '../components/PaymentModal';
import BrandLogo from '../components/BrandLogo';

interface Invitation {
  id: string;
  title: string;
  slug: string;
  occasionType: string;
  isPublished: boolean;
  isLive: boolean;
  createdAt: string;
  stats: {
    eventCount: number;
    guestCount: number;
  };
}

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activePaymentInvitation, setActivePaymentInvitation] = useState<Invitation | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  useEffect(() => {
    void fetchInvitations();
  }, []);

  const fetchInvitations = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await api.get('/api/host/invitations');
      setInvitations(response.data.invitations || []);
    } catch (err: any) {
      console.error('Failed to fetch invitations:', err);
      setError(err.response?.data?.message || 'Failed to load invitations');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const getOccasionLabel = (type: string) => {
    return type.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
  };

  const stats = {
    total: invitations.length,
    published: invitations.filter((i) => i.isPublished).length,
    draft: invitations.filter((i) => !i.isPublished).length,
  };

  const userInitial = user?.name?.trim()?.charAt(0)?.toUpperCase() || 'H';

  return (
    <div className="min-h-screen tis-ivory-bg text-[#0F2D56] flex flex-col md:flex-row font-sans antialiased">
      {/* Mobile Top Bar */}
      <header className="md:hidden sticky top-0 z-20 bg-[#FAF9F6]/95 backdrop-blur-md border-b border-[#D4AF37]/30 px-3.5 h-16 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation menu"
            className="p-2 rounded-xl text-[#0F2D56] hover:bg-[#F7CBD3]/25 border border-[#D4AF37]/30 shrink-0 transition"
          >
            <Menu className="w-5 h-5" />
          </button>
          <BrandLogo to="/" variant="compact" theme="light" showTagline={false} />
        </div>

        <Link
          to="/invitations/new"
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] text-[#0F2D56] font-bold text-xs shadow-sm border border-[#F3E5AB] shrink-0"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>Create</span>
        </Link>
      </header>

      {/* Sticky Viewport-Height Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } md:translate-x-0 fixed md:sticky top-0 left-0 z-40 md:z-20 h-screen w-72 md:w-64 lg:w-[272px] shrink-0 bg-[#FFFDF9]/95 backdrop-blur-md border-r border-[#D4AF37]/30 shadow-[4px_0_24px_rgba(15,45,86,0.04)] transition-transform duration-300 ease-in-out flex flex-col overflow-hidden`}
      >
        {/* Top Brand Slot */}
        <div className="px-4 py-4 border-b border-[#D4AF37]/25 flex items-center justify-between gap-2 shrink-0">
          <BrandLogo
            to="/"
            variant="compact"
            theme="light"
            showTagline={false}
            onClick={() => setSidebarOpen(false)}
          />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation menu"
            className="md:hidden p-1.5 rounded-lg text-[#4A5B78] hover:text-[#0F2D56] hover:bg-[#FAF9F6] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3.5 py-5 space-y-1.5" aria-label="Host Dashboard Navigation">
          <Link
            to="/dashboard"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-3 px-4 py-3 text-sm font-semibold text-[#0F2D56] bg-gradient-to-r from-[#F7CBD3]/25 via-[#F3E5AB]/25 to-transparent border border-[#D4AF37]/45 rounded-xl shadow-2xs"
          >
            <LayoutDashboard className="w-4 h-4 text-[#B58E24] shrink-0" />
            <span>Dashboard</span>
          </Link>

          <Link
            to="/invitations/new"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-[#4A5B78] hover:text-[#0F2D56] hover:bg-[#FAF9F6] border border-transparent hover:border-[#D4AF37]/25 rounded-xl transition"
          >
            <PlusCircle className="w-4 h-4 text-[#B58E24] shrink-0" />
            <span>Create Invitation</span>
          </Link>

          <Link
            to="/templates"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-[#4A5B78] hover:text-[#0F2D56] hover:bg-[#FAF9F6] border border-transparent hover:border-[#D4AF37]/25 rounded-xl transition"
          >
            <Sparkles className="w-4 h-4 text-[#B58E24] shrink-0" />
            <span>Browse Themes</span>
          </Link>

          <Link
            to="/"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-[#4A5B78] hover:text-[#0F2D56] hover:bg-[#FAF9F6] border border-transparent hover:border-[#D4AF37]/25 rounded-xl transition"
          >
            <Home className="w-4 h-4 text-[#B58E24] shrink-0" />
            <span>Home Page</span>
          </Link>
        </nav>

        {/* Sticky Bottom Profile & Logout Footer */}
        <div className="shrink-0 mt-auto p-4 border-t border-[#D4AF37]/25 bg-[#FAF9F6]/80">
          <div className="flex items-center gap-3 px-2.5 py-2 mb-2.5 rounded-xl bg-[#FFFDF9] border border-[#D4AF37]/25">
            <div className="w-10 h-10 rounded-full bg-[#0F2D56] border border-[#D4AF37] flex items-center justify-center text-[#F3E5AB] font-serif font-bold shrink-0 shadow-xs">
              {userInitial}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[#0F2D56] truncate">
                {user?.name || 'Host'}
              </p>
              <p className="text-[11px] text-[#4A5B78] truncate">{user?.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full px-4 py-2.5 text-xs font-semibold text-[#0F2D56] bg-white hover:bg-[#F7CBD3]/25 border border-[#D4AF37]/35 hover:border-[#D4AF37] rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 text-[#B58E24]" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-[#0F2D56]/40 backdrop-blur-[2px] z-30 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-9 space-y-7">
          {/* Header Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F7CBD3]/25 border border-[#D4AF37]/40 text-[#0F2D56] text-[11px] font-semibold uppercase tracking-wider mb-2.5">
                <Sparkles className="w-3 h-3 text-[#B58E24]" />
                <span>Host Studio</span>
              </span>
              <h1 className="font-serif text-2xl sm:text-4xl font-bold text-[#0F2D56] tracking-tight">
                Welcome back, {user?.name || 'Host'}
              </h1>
              <p className="text-sm text-[#4A5B78] mt-1">
                Craft, customize, and share your digital celebration suites &amp; RSVP tracking.
              </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => void fetchInvitations()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-[#D4AF37]/45 bg-[#FFFDF9] text-[#0F2D56] hover:bg-[#FAF9F6] text-xs font-semibold transition disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#B58E24] ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>

              <Link
                to="/invitations/new"
                className="hidden sm:inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] text-[#0F2D56] font-bold text-xs tracking-wide shadow-[0_8px_22px_-6px_rgba(212,175,55,0.45)] hover:brightness-105 active:scale-95 transition-all border border-[#F3E5AB] whitespace-nowrap"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Create Invitation</span>
              </Link>
            </div>
          </div>

          {/* KPI Stats Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
            <div className="bg-[#FFFDF9] rounded-2xl p-5 sm:p-6 border border-[#D4AF37]/30 shadow-[0_10px_28px_rgba(15,45,86,0.05)] hover:border-[#D4AF37]/55 transition">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#4A5B78]">
                  Total Invitations
                </h3>
                <div className="w-9 h-9 rounded-full bg-[#0F2D56]/5 border border-[#D4AF37]/35 flex items-center justify-center">
                  <Mail className="w-4 h-4 text-[#0F2D56]" />
                </div>
              </div>
              <p className="font-serif text-3xl font-bold text-[#0F2D56] tabular-nums">
                {stats.total}
              </p>
              <p className="text-xs text-[#4A5B78] mt-1">All celebration suites</p>
            </div>

            <div className="bg-[#FFFDF9] rounded-2xl p-5 sm:p-6 border border-[#D4AF37]/30 shadow-[0_10px_28px_rgba(15,45,86,0.05)] hover:border-[#D4AF37]/55 transition">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#4A5B78]">
                  Published &amp; Live
                </h3>
                <div className="w-9 h-9 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                </div>
              </div>
              <p className="font-serif text-3xl font-bold text-emerald-700 tabular-nums">
                {stats.published}
              </p>
              <p className="text-xs text-[#4A5B78] mt-1">Active guest links</p>
            </div>

            <div className="bg-[#FFFDF9] rounded-2xl p-5 sm:p-6 border border-[#D4AF37]/30 shadow-[0_10px_28px_rgba(15,45,86,0.05)] hover:border-[#D4AF37]/55 transition">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#4A5B78]">
                  Saved Drafts
                </h3>
                <div className="w-9 h-9 rounded-full bg-[#F3E5AB]/45 border border-[#D4AF37]/40 flex items-center justify-center">
                  <FileEdit className="w-4 h-4 text-[#9C7314]" />
                </div>
              </div>
              <p className="font-serif text-3xl font-bold text-[#B58E24] tabular-nums">
                {stats.draft}
              </p>
              <p className="text-xs text-[#4A5B78] mt-1">Ready to customize &amp; publish</p>
            </div>
          </div>

          {/* Invitations Directory Card */}
          <div className="bg-[#FFFDF9] rounded-2xl sm:rounded-3xl shadow-[0_14px_38px_-14px_rgba(15,45,86,0.09)] border border-[#D4AF37]/35 overflow-hidden">
            <div className="px-6 py-4 border-b border-[#D4AF37]/25 bg-[#FAF9F6]/60 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-lg sm:text-xl font-bold text-[#0F2D56]">
                  Your Invitations
                </h2>
                <p className="text-xs text-[#4A5B78]">
                  Manage guest lists, RSVPs, design themes, and publishing status
                </p>
              </div>
              {invitations.length > 0 && (
                <span className="px-3 py-1 rounded-full bg-[#0F2D56]/5 border border-[#D4AF37]/35 text-xs font-semibold text-[#0F2D56] tabular-nums">
                  {invitations.length} {invitations.length === 1 ? 'suite' : 'suites'}
                </span>
              )}
            </div>

            {loading ? (
              <div className="p-14 text-center">
                <div className="animate-spin rounded-full h-10 w-10 border-2 border-[#D4AF37] border-t-transparent mx-auto mb-3.5" />
                <p className="text-xs font-semibold uppercase tracking-widest text-[#4A5B78]">
                  Loading your invitations…
                </p>
              </div>
            ) : error ? (
              <div className="p-12 text-center space-y-4">
                <div className="w-12 h-12 rounded-full bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
                  <X className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#0F2D56]">
                    Unable to load invitations
                  </p>
                  <p className="text-xs text-rose-600 mt-1">{error}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void fetchInvitations()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0F2D56] hover:bg-[#1E4276] text-[#FAF9F6] text-xs font-semibold transition shadow-sm cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Try Again</span>
                </button>
              </div>
            ) : invitations.length === 0 ? (
              <div className="p-12 sm:p-16 text-center max-w-md mx-auto">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#F7CBD3]/40 to-[#F3E5AB]/50 border border-[#D4AF37]/50 flex items-center justify-center mx-auto mb-5 shadow-xs">
                  <Sparkles className="w-7 h-7 text-[#B58E24]" />
                </div>
                <h3 className="font-serif text-2xl font-bold text-[#0F2D56] mb-2">
                  Begin Your First Celebration
                </h3>
                <p className="text-sm text-[#4A5B78] mb-6 leading-relaxed">
                  Choose from our editorial wedding, birthday, and milestone templates and launch a personalized invitation site in minutes.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Link
                    to="/invitations/new"
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] text-[#0F2D56] font-bold text-xs tracking-wide shadow-[0_8px_22px_-6px_rgba(212,175,55,0.45)] hover:brightness-105 border border-[#F3E5AB] transition"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                    <span>Create Your First Invitation</span>
                  </Link>
                  <Link
                    to="/templates"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white border border-[#D4AF37]/45 text-[#0F2D56] hover:bg-[#FAF9F6] font-semibold text-xs transition"
                  >
                    <span>Browse Themes</span>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-[#D4AF37]/20">
                {invitations.map((invitation) => (
                  <div
                    key={invitation.id}
                    className="p-5 sm:p-6 hover:bg-[#FAF9F6]/80 transition"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      {/* Left: Suite Details */}
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h3 className="font-serif text-lg sm:text-xl font-bold text-[#0F2D56] truncate">
                            {invitation.title}
                          </h3>
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F7CBD3]/25 text-[#0F2D56] border border-[#D4AF37]/35">
                            {getOccasionLabel(invitation.occasionType)}
                          </span>
                          {invitation.isPublished ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Live Site</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F3E5AB]/45 text-[#8A6410] border border-[#D4AF37]/45">
                              Draft
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#4A5B78]">
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-[#B58E24]" />
                            <span className="tabular-nums">{invitation.stats.eventCount}</span>{' '}
                            {invitation.stats.eventCount === 1 ? 'event' : 'events'}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-[#B58E24]" />
                            <span className="tabular-nums">{invitation.stats.guestCount}</span>{' '}
                            {invitation.stats.guestCount === 1 ? 'guest party' : 'guest parties'}
                          </span>

                          {invitation.isPublished ? (
                            <div className="inline-flex items-center gap-1.5 bg-emerald-50/80 text-emerald-800 px-2.5 py-0.5 rounded-full font-mono text-[11px] border border-emerald-200">
                              <span>/i/{invitation.slug}</span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigator.clipboard.writeText(
                                    `${window.location.origin}/i/${invitation.slug}`
                                  );
                                  setCopiedSlug(invitation.slug);
                                  setTimeout(() => setCopiedSlug(null), 2500);
                                }}
                                className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-950 font-sans font-bold ml-1 hover:underline cursor-pointer"
                              >
                                {copiedSlug === invitation.slug ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    <span>Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>
                            </div>
                          ) : (
                            <span className="font-mono text-[11px] text-[#4A5B78]/80">
                              /{invitation.slug}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Right: Actions */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {invitation.isPublished ? (
                          <a
                            href={`/i/${invitation.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0F2D56] hover:bg-[#1E4276] text-[#FAF9F6] text-xs font-semibold transition shadow-xs"
                          >
                            <span>Open Site</span>
                            <ExternalLink className="w-3.5 h-3.5 text-[#D4AF37]" />
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setActivePaymentInvitation(invitation)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] hover:brightness-105 text-[#0F2D56] text-xs font-bold transition shadow-xs border border-[#F3E5AB] cursor-pointer"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>Pay &amp; Publish</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => navigate(`/invitations/${invitation.id}/manage`)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-[#FAF9F6] text-[#0F2D56] border border-[#0F2D56]/20 hover:border-[#D4AF37] text-xs font-semibold transition cursor-pointer"
                        >
                          <Users className="w-3.5 h-3.5 text-[#B58E24]" />
                          <span>Manage</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => navigate(`/invitations/${invitation.id}/edit`)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F7CBD3]/25 hover:bg-[#F7CBD3]/45 text-[#0F2D56] border border-[#D4AF37]/40 text-xs font-semibold transition cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5 text-[#B58E24]" />
                          <span>Edit</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Payment Gateway Modal */}
      {activePaymentInvitation && (
        <PaymentModal
          isOpen={Boolean(activePaymentInvitation)}
          onClose={() => setActivePaymentInvitation(null)}
          invitationId={activePaymentInvitation.id}
          invitationTitle={activePaymentInvitation.title}
          invitationSlug={activePaymentInvitation.slug}
          occasionType={activePaymentInvitation.occasionType}
          onPaymentSuccess={() => {
            void fetchInvitations();
          }}
        />
      )}
    </div>
  );
}
