import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  DEFAULT_MIN_WITHDRAWAL_MINOR,
  formatMinorCurrency,
  isValidUpiId,
  type SupportedCurrency,
} from '@invitehub/shared';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Handshake,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  UserCog,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import BrandLogo from '../../components/BrandLogo';
import api from '../../lib/api';

interface PartnerProfileDto {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  promoCode: string;
  discountBps: number;
  discountPercent: number;
  commissionBps: number;
  commissionPercent: number;
  status: 'ACTIVE' | 'PAUSED' | 'SUSPENDED';
  upiId: string | null;
  socialHandle: string | null;
  createdAt: string;
}

interface PartnerMetricsDto {
  currency: SupportedCurrency;
  totalSalesMinor: number;
  totalOrders: number;
  totalCommissionEarnedMinor: number;
  availableBalanceMinor: number;
  pendingCommissionMinor: number;
  pendingWithdrawalMinor: number;
  paidCommissionMinor: number;
  minWithdrawalMinor: number;
}

interface CommissionRowDto {
  id: string;
  orderNumber: string;
  orderStatus: string;
  promoCode: string;
  customerName: string;
  templateName: string;
  currency: SupportedCurrency;
  originalAmountMinor: number;
  discountAmountMinor: number;
  finalPaidMinor: number;
  commissionBps: number;
  commissionAmountMinor: number;
  status: 'PENDING' | 'CREDITED' | 'REVERSED';
  orderDate: string;
  creditedAt: string | null;
}

interface WithdrawalRowDto {
  id: string;
  requestNumber: string;
  amountMinor: number;
  currency: SupportedCurrency;
  upiId: string;
  status: 'PENDING' | 'APPROVED' | 'PAID' | 'REJECTED';
  utrReference: string | null;
  paymentNotes: string | null;
  rejectionReason: string | null;
  approvedAt: string | null;
  paidAt: string | null;
  rejectedAt: string | null;
  createdAt: string;
}

interface WalletLedgerRowDto {
  id: string;
  entryType: string;
  amountMinor: number;
  balanceAfterMinor: number;
  currency: SupportedCurrency;
  referenceLabel: string | null;
  description: string;
  createdAt: string;
}

type ActiveSection = 'overview' | 'marketing' | 'sales' | 'payouts' | 'ledger' | 'profile';

const statusBadgeStyles: Record<string, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PAUSED: 'bg-[#F3E5AB]/55 text-[#8A6410] border-[#D4AF37]/45',
  SUSPENDED: 'bg-rose-50 text-rose-700 border-rose-200',
  CREDITED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PENDING: 'bg-[#F3E5AB]/55 text-[#8A6410] border-[#D4AF37]/45',
  REVERSED: 'bg-rose-50 text-rose-700 border-rose-200',
  APPROVED: 'bg-sky-50 text-sky-700 border-sky-200',
  PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
};

const CAMPAIGN_TARGETS = [
  { id: 'all', label: 'All Celebration Themes', path: '/templates' },
  { id: 'wedding', label: 'Wedding Suites', path: '/templates?category=wedding' },
  { id: 'engagement', label: 'Engagement & Roka Suites', path: '/templates?category=engagement' },
  { id: 'birthday', label: 'Birthday Invitations', path: '/templates?category=birthday' },
  { id: 'anniversary', label: 'Anniversary Suites', path: '/templates?category=anniversary' },
  { id: 'baby_shower', label: 'Baby Showers', path: '/templates?category=baby_shower' },
  { id: 'housewarming', label: 'Housewarming', path: '/templates?category=housewarming' },
  { id: 'other', label: 'Corporate & Galas', path: '/templates?category=other' },
] as const;

export default function PartnerDashboard() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [profile, setProfile] = useState<PartnerProfileDto | null>(null);
  const [metrics, setMetrics] = useState<PartnerMetricsDto | null>(null);
  const [commissions, setCommissions] = useState<CommissionRowDto[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRowDto[]>([]);
  const [walletLedger, setWalletLedger] = useState<WalletLedgerRowDto[]>([]);

  const [activeTab, setActiveTab] = useState<ActiveSection>('overview');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Marketing Kit link builder state
  const [selectedCampaignTarget, setSelectedCampaignTarget] = useState<string>('all');

  // Sales search & filter
  const [salesSearch, setSalesSearch] = useState('');
  const [salesStatusFilter, setSalesStatusFilter] = useState('ALL');

  // UPI & Profile settings form
  const [upiInput, setUpiInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [socialHandleInput, setSocialHandleInput] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileToast, setProfileToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Withdrawal Modal
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [withdrawRupees, setWithdrawRupees] = useState('');
  const [withdrawUpi, setWithdrawUpi] = useState('');
  const [submittingWithdraw, setSubmittingWithdraw] = useState(false);
  const [withdrawError, setWithdrawError] = useState('');
  const [withdrawSuccessMsg, setWithdrawSuccessMsg] = useState('');

  const fetchDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError('');
    try {
      const res = await api.get('/api/partner/dashboard');
      const data = res.data;
      setProfile(data.profile);
      setMetrics(data.metrics);
      setCommissions(data.commissions || []);
      setWithdrawals(data.withdrawals || []);
      setWalletLedger(data.walletLedger || []);

      setUpiInput(data.profile?.upiId || '');
      setPhoneInput(data.profile?.phone || '');
      setSocialHandleInput(data.profile?.socialHandle || '');
      setWithdrawUpi(data.profile?.upiId || '');
    } catch (err: any) {
      setError(
        err.response?.data?.message || 'Unable to load your Partner Portal right now.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchDashboard();
  }, [fetchDashboard]);

  const currency = (metrics?.currency || 'INR') as SupportedCurrency;
  const fmt = (minor: number) => formatMinorCurrency(minor, currency);

  const shareLink = profile
    ? `${window.location.origin}/templates?promo=${encodeURIComponent(profile.promoCode)}`
    : '';

  const targetedShareLink = useMemo(() => {
    if (!profile) return '';
    const target = CAMPAIGN_TARGETS.find((c) => c.id === selectedCampaignTarget) || CAMPAIGN_TARGETS[0];
    const sep = target.path.includes('?') ? '&' : '?';
    return `${window.location.origin}${target.path}${sep}promo=${encodeURIComponent(profile.promoCode)}`;
  }, [profile, selectedCampaignTarget]);

  const filteredCommissions = useMemo(() => {
    const q = salesSearch.trim().toLowerCase();
    return commissions.filter((row) => {
      if (salesStatusFilter !== 'ALL' && row.status !== salesStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        row.orderNumber.toLowerCase().includes(q) ||
        row.templateName.toLowerCase().includes(q) ||
        row.customerName.toLowerCase().includes(q) ||
        row.promoCode.toLowerCase().includes(q)
      );
    });
  }, [commissions, salesSearch, salesStatusFilter]);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/partner/login', { replace: true });
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileToast(null);
    const cleanedUpi = upiInput.trim().toLowerCase();
    if (!isValidUpiId(cleanedUpi)) {
      setProfileToast({
        type: 'err',
        text: 'Enter a valid UPI ID (e.g. yourname@okicici or 9876543210@ybl).',
      });
      return;
    }

    setSavingProfile(true);
    try {
      const res = await api.put('/api/partner/profile', {
        upiId: cleanedUpi,
        phone: phoneInput.trim() || null,
        socialHandle: socialHandleInput.trim() || null,
      });
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              upiId: res.data.upiId,
              socialHandle: res.data.socialHandle,
              phone: phoneInput.trim() || null,
            }
          : prev
      );
      setWithdrawUpi(res.data.upiId);
      setProfileToast({
        type: 'ok',
        text: res.data.message || 'UPI ID & partner profile saved cleanly.',
      });
    } catch (err: any) {
      setProfileToast({
        type: 'err',
        text: err.response?.data?.message || 'Failed to update partner profile.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const openWithdrawalModal = () => {
    setWithdrawError('');
    setWithdrawSuccessMsg('');
    const avail = metrics?.availableBalanceMinor || 0;
    setWithdrawRupees(avail > 0 ? String(Math.floor(avail / 100)) : '');
    setWithdrawUpi(profile?.upiId || '');
    setWithdrawModalOpen(true);
  };

  const handleRequestWithdrawal = async (e: FormEvent) => {
    e.preventDefault();
    setWithdrawError('');

    const parsedRupees = Number(withdrawRupees);
    const amountMinor = Math.round(parsedRupees * 100);
    const minMinor = metrics?.minWithdrawalMinor ?? DEFAULT_MIN_WITHDRAWAL_MINOR;

    if (!Number.isFinite(parsedRupees) || amountMinor <= 0) {
      setWithdrawError('Enter a valid withdrawal amount.');
      return;
    }
    if (amountMinor < minMinor) {
      setWithdrawError(`Minimum withdrawal amount is ${fmt(minMinor)}.`);
      return;
    }
    if (metrics && amountMinor > metrics.availableBalanceMinor) {
      setWithdrawError(
        `Requested amount exceeds available wallet balance (${fmt(metrics.availableBalanceMinor)}).`
      );
      return;
    }

    const cleanedUpi = withdrawUpi.trim().toLowerCase();
    if (!isValidUpiId(cleanedUpi)) {
      setWithdrawError('Enter a valid UPI ID for manual GPay transfer (e.g. partner@okaxis).');
      return;
    }

    setSubmittingWithdraw(true);
    try {
      const res = await api.post('/api/partner/withdrawals', {
        amountMinor,
        upiId: cleanedUpi,
      });
      setWithdrawModalOpen(false);
      setWithdrawSuccessMsg(
        res.data.message || 'Withdrawal request submitted and reserved for Admin payout!'
      );
      setActiveTab('payouts');
      await fetchDashboard(true);
    } catch (err: any) {
      setWithdrawError(err.response?.data?.message || 'Could not submit withdrawal request.');
    } finally {
      setSubmittingWithdraw(false);
    }
  };

  const selectSection = (tab: ActiveSection) => {
    setActiveTab(tab);
    setSidebarOpen(false);
  };

  const navItems: Array<{
    id: ActiveSection;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: string;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'marketing', label: 'Marketing & Promo Kit', icon: Megaphone },
    {
      id: 'sales',
      label: 'Referral Sales',
      icon: ShoppingBag,
      badge: commissions.length > 0 ? String(commissions.length) : undefined,
    },
    {
      id: 'payouts',
      label: 'Payouts & Withdrawals',
      icon: Wallet,
      badge: withdrawals.filter((w) => w.status === 'PENDING' || w.status === 'APPROVED').length > 0
        ? String(withdrawals.filter((w) => w.status === 'PENDING' || w.status === 'APPROVED').length)
        : undefined,
    },
    { id: 'ledger', label: 'Wallet Ledger', icon: BookOpen },
    { id: 'profile', label: 'Profile & Settings', icon: UserCog },
  ];

  const sectionHeading: Record<ActiveSection, { title: string; subtitle: string }> = {
    overview: {
      title: `Welcome, ${profile?.name || 'Partner'}`,
      subtitle: 'Monitor your referral promo performance, commission wallet, and payout readiness',
    },
    marketing: {
      title: 'Marketing & Promo Kit',
      subtitle: 'Generate category referral links and copy ready-to-share promotional messages',
    },
    sales: {
      title: 'Referral Orders & Commissions',
      subtitle: 'Track every customer checkout attributed to your partner promo code',
    },
    payouts: {
      title: 'Payouts & Withdrawal Requests',
      subtitle: 'Request GPay / UPI payouts from your available wallet and track UTR settlements',
    },
    ledger: {
      title: 'Wallet Transaction Ledger',
      subtitle: 'Immutable audit trail of every commission credit, reversal, and settled payout',
    },
    profile: {
      title: 'Partner Profile & Payout Settings',
      subtitle: 'Manage your verified UPI destination, social handle, and contact details',
    },
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0F2D56]/60">
            Loading Partner Portal…
          </p>
        </div>
      </div>
    );
  }

  const partnerInitial = profile?.name?.trim()?.charAt(0)?.toUpperCase() || 'P';

  return (
    <div className="min-h-screen tis-ivory-bg text-[#0F2D56] flex flex-col md:flex-row font-sans antialiased">
      {/* Mobile Top Bar */}
      <header className="md:hidden sticky top-0 z-30 bg-[#FAF9F6]/95 backdrop-blur-md border-b border-[#D4AF37]/30 px-3.5 h-16 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open partner navigation"
            className="p-2 rounded-xl text-[#0F2D56] hover:bg-[#F7CBD3]/25 border border-[#D4AF37]/30 shrink-0 transition"
          >
            <Menu className="w-5 h-5" />
          </button>
          <BrandLogo to="/partner/dashboard" variant="compact" theme="light" showTagline={false} />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void fetchDashboard(true)}
            disabled={refreshing}
            aria-label="Refresh dashboard"
            className="p-2 rounded-full border border-[#D4AF37]/40 bg-white text-[#0F2D56]"
          >
            <RefreshCw className={`w-4 h-4 text-[#B58E24] ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={openWithdrawalModal}
            disabled={!metrics || metrics.availableBalanceMinor < metrics.minWithdrawalMinor}
            className="px-3 py-1.5 rounded-full bg-gradient-to-r from-[#DFBA52] to-[#B58E24] text-[#0F2D56] font-bold text-xs disabled:opacity-50"
          >
            Withdraw
          </button>
        </div>
      </header>

      {/* Sticky Responsive Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } md:translate-x-0 fixed md:sticky top-0 left-0 z-40 md:z-20 h-screen w-72 md:w-64 lg:w-[272px] shrink-0 bg-[#FFFDF9]/95 backdrop-blur-md border-r border-[#D4AF37]/30 shadow-[4px_0_24px_rgba(15,45,86,0.04)] transition-transform duration-300 ease-in-out flex flex-col overflow-hidden`}
      >
        <div className="px-4 py-4 border-b border-[#D4AF37]/25 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <BrandLogo
              to="/partner/dashboard"
              variant="compact"
              theme="light"
              showTagline={false}
              onClick={() => setSidebarOpen(false)}
            />
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0F2D56] text-[#F3E5AB] text-[9px] font-bold uppercase tracking-wider border border-[#D4AF37]/50 shrink-0">
              <Handshake className="w-2.5 h-2.5 text-[#D4AF37]" />
              Partner
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation menu"
            className="md:hidden p-1.5 rounded-lg text-[#4A5B78] hover:text-[#0F2D56] hover:bg-[#FAF9F6] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3.5 py-5 space-y-1.5" aria-label="Partner Portal Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSection(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-4 py-3 text-sm rounded-xl transition cursor-pointer ${
                  active
                    ? 'font-semibold text-[#0F2D56] bg-gradient-to-r from-[#F7CBD3]/25 via-[#F3E5AB]/25 to-transparent border border-[#D4AF37]/45 shadow-2xs'
                    : 'font-medium text-[#4A5B78] hover:text-[#0F2D56] hover:bg-[#FAF9F6] border border-transparent hover:border-[#D4AF37]/25'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 text-[#B58E24] shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge && (
                  <span className="px-2 py-0.5 rounded-full bg-[#0F2D56] text-[#F3E5AB] text-[10px] font-bold tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sticky Bottom Partner Profile & Sign Out */}
        <div className="shrink-0 mt-auto p-4 border-t border-[#D4AF37]/25 bg-[#FAF9F6]/80">
          {profile && (
            <div className="px-3 py-2 mb-2.5 rounded-xl bg-[#FFFDF9] border border-[#D4AF37]/25 space-y-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-[#0F2D56] border border-[#D4AF37] flex items-center justify-center text-[#F3E5AB] font-serif font-bold shrink-0 shadow-xs">
                  {partnerInitial}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-[#0F2D56] truncate">{profile.name}</p>
                  <p className="text-[10px] text-[#4A5B78] truncate">{profile.email}</p>
                </div>
              </div>
              <div className="flex items-center justify-between pt-1.5 border-t border-[#D4AF37]/15 text-[10px]">
                <span className="font-mono font-bold text-[#8A6410]">{profile.promoCode}</span>
                <span
                  className={`px-2 py-0.5 rounded-full font-bold uppercase border ${
                    statusBadgeStyles[profile.status] || 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {profile.status}
                </span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleLogout()}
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

      {/* Main Workspace */}
      <main className="flex-1 min-w-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8 space-y-6">
          {/* Top Page Heading */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F7CBD3]/25 border border-[#D4AF37]/40 text-[#0F2D56] text-[11px] font-semibold uppercase tracking-wider mb-2">
                <Sparkles className="w-3 h-3 text-[#B58E24]" />
                <span>Invite Studio Partner Program</span>
              </span>
              <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#0F2D56] tracking-tight">
                {sectionHeading[activeTab].title}
              </h1>
              <p className="text-xs sm:text-sm text-[#4A5B78] mt-1">
                {sectionHeading[activeTab].subtitle}
              </p>
            </div>

            <div className="hidden md:flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => void fetchDashboard(true)}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D4AF37]/45 bg-[#FFFDF9] text-[#0F2D56] hover:bg-[#FAF9F6] text-xs font-semibold transition disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#B58E24] ${refreshing ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
              {metrics && (
                <button
                  type="button"
                  onClick={openWithdrawalModal}
                  disabled={metrics.availableBalanceMinor < metrics.minWithdrawalMinor}
                  title={
                    metrics.availableBalanceMinor < metrics.minWithdrawalMinor
                      ? `Minimum withdrawal threshold is ${fmt(metrics.minWithdrawalMinor)}`
                      : 'Request a manual GPay / UPI withdrawal'
                  }
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] text-[#0F2D56] font-bold text-xs shadow-sm border border-[#F3E5AB] hover:brightness-105 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
                >
                  <Wallet className="w-3.5 h-3.5" />
                  <span>Request Payout</span>
                </button>
              )}
            </div>
          </div>

          {error && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-center justify-between gap-3">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => void fetchDashboard(true)}
                className="text-xs font-bold underline shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {withdrawSuccessMsg && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 flex items-center justify-between gap-3">
              <span className="font-medium">{withdrawSuccessMsg}</span>
              <button
                type="button"
                onClick={() => setWithdrawSuccessMsg('')}
                className="text-emerald-700 hover:text-emerald-950"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {profile && metrics && (
            <>
              {/* VIEW 1: OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  {profile.status !== 'ACTIVE' && (
                    <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex items-center justify-between gap-3">
                      <span>
                        Your promo code <strong className="font-mono">{profile.promoCode}</strong> is currently{' '}
                        <strong>{profile.status}</strong>. Contact Studio Admin if you believe this is unexpected.
                      </span>
                    </div>
                  )}

                  {/* Hero Promo & Wallet Banner */}
                  <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    <div className="lg:col-span-7 rounded-3xl border border-[#D4AF37]/35 bg-[#FFFDF9] p-5 sm:p-7 shadow-[0_16px_48px_-24px_rgba(15,45,86,0.14)] flex flex-col justify-between gap-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#B58E24] mb-1">
                            Active Partner Code
                          </p>
                          <div className="flex flex-wrap items-baseline gap-2.5">
                            <span className="font-mono text-3xl sm:text-4xl font-extrabold tracking-widest text-[#0F2D56]">
                              {profile.promoCode}
                            </span>
                          </div>
                          <p className="text-xs text-[#4A5B78] mt-1.5">
                            {profile.email}
                            {profile.socialHandle ? ` · ${profile.socialHandle}` : ''}
                          </p>
                        </div>

                        <span
                          className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border ${
                            statusBadgeStyles[profile.status] || 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {profile.status}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#F7CBD3]/35 text-[#0F2D56] border border-[#D4AF37]/30">
                          {profile.discountPercent}% Customer Discount
                        </span>
                        <span className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {profile.commissionPercent}% Partner Commission
                        </span>
                      </div>

                      <div className="rounded-2xl bg-[#FAF9F6] border border-[#D4AF37]/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#4A5B78]">
                            Shareable Referral URL
                          </p>
                          <p className="font-mono text-xs text-[#0F2D56] truncate mt-0.5">{shareLink}</p>
                        </div>
                        <div className="flex flex-wrap gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleCopy(profile.promoCode, 'code')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F2D56] text-[#F3E5AB] hover:bg-[#193d70] text-xs font-bold transition cursor-pointer"
                          >
                            {copiedKey === 'code' ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-300" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5 text-[#D4AF37]" />
                                <span>Copy Code</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCopy(shareLink, 'link')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D4AF37]/50 bg-white text-[#0F2D56] hover:bg-[#FAF9F6] text-xs font-bold transition cursor-pointer"
                          >
                            {copiedKey === 'link' ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Link Copied</span>
                              </>
                            ) : (
                              <>
                                <Share2 className="w-3.5 h-3.5 text-[#B58E24]" />
                                <span>Copy Link</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Right: Wallet Action Card */}
                    <div className="lg:col-span-5 rounded-3xl bg-gradient-to-br from-[#0F2D56] via-[#133666] to-[#0A1F3D] text-[#FAF9F6] p-5 sm:p-7 shadow-[0_20px_56px_-22px_rgba(15,45,86,0.45)] border border-[#D4AF37]/40 flex flex-col justify-between gap-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#F3E5AB]/85">
                            Available Wallet Balance
                          </p>
                          <p className="font-sans tabular-nums text-3xl sm:text-4xl font-extrabold tracking-tight text-white mt-1.5">
                            {fmt(metrics.availableBalanceMinor)}
                          </p>
                        </div>
                        <div className="w-11 h-11 rounded-2xl bg-[#D4AF37]/20 border border-[#D4AF37]/40 flex items-center justify-center shrink-0">
                          <Wallet className="w-5 h-5 text-[#F3E5AB]" />
                        </div>
                      </div>

                      <div className="space-y-1.5 text-xs text-[#FAF9F6]/80">
                        <div className="flex justify-between">
                          <span>Reserved in Pending Requests:</span>
                          <span className="font-semibold text-[#F3E5AB]">
                            {fmt(metrics.pendingWithdrawalMinor)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Registered GPay / UPI ID:</span>
                          <span className="font-mono font-semibold text-white">
                            {profile.upiId || 'Not configured'}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          onClick={openWithdrawalModal}
                          disabled={metrics.availableBalanceMinor < metrics.minWithdrawalMinor}
                          className="flex-1 min-w-[160px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] text-[#0F2D56] font-bold text-xs sm:text-sm hover:brightness-105 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md cursor-pointer"
                        >
                          Request Withdrawal
                        </button>
                        <button
                          type="button"
                          onClick={() => selectSection('profile')}
                          className="px-4 py-2.5 rounded-xl border border-white/25 text-white hover:border-[#D4AF37] text-xs font-semibold transition-all cursor-pointer"
                        >
                          {profile.upiId ? 'Manage UPI' : 'Add UPI ID'}
                        </button>
                      </div>

                      {metrics.availableBalanceMinor < metrics.minWithdrawalMinor && (
                        <p className="text-[11px] text-[#F3E5AB]/80 -mt-2">
                          Minimum withdrawal threshold is {fmt(metrics.minWithdrawalMinor)}.
                        </p>
                      )}
                    </div>
                  </section>

                  {/* 6 Core Performance Metrics */}
                  <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5 sm:gap-4">
                    <MetricCard
                      icon={<IndianRupee className="w-4 h-4 text-[#B58E24]" />}
                      label="Total Sales Generated"
                      value={fmt(metrics.totalSalesMinor)}
                    />
                    <MetricCard
                      icon={<ShoppingBag className="w-4 h-4 text-[#0F2D56]" />}
                      label="Orders via Promo"
                      value={String(metrics.totalOrders)}
                    />
                    <MetricCard
                      icon={<Sparkles className="w-4 h-4 text-[#B58E24]" />}
                      label="Total Commission"
                      value={fmt(metrics.totalCommissionEarnedMinor)}
                    />
                    <MetricCard
                      icon={<Wallet className="w-4 h-4 text-emerald-600" />}
                      label="Available Wallet"
                      value={fmt(metrics.availableBalanceMinor)}
                    />
                    <MetricCard
                      icon={<Clock className="w-4 h-4 text-amber-600" />}
                      label="Pending Commission"
                      value={fmt(metrics.pendingCommissionMinor)}
                    />
                    <MetricCard
                      icon={<BadgeCheck className="w-4 h-4 text-emerald-700" />}
                      label="Successfully Paid"
                      value={fmt(metrics.paidCommissionMinor)}
                    />
                  </section>

                  {/* Quick Recent Activity Grid */}
                  <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <div className="rounded-3xl border border-[#D4AF37]/30 bg-[#FFFDF9] p-5 shadow-xs space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-serif text-lg font-bold text-[#0F2D56]">Recent Referral Sales</h2>
                        <button
                          type="button"
                          onClick={() => selectSection('sales')}
                          className="text-xs font-bold text-[#B58E24] hover:text-[#0F2D56] cursor-pointer"
                        >
                          View All →
                        </button>
                      </div>
                      {commissions.length === 0 ? (
                        <div className="py-8 text-center border border-dashed border-[#D4AF37]/35 rounded-2xl bg-[#FAF9F6] px-4">
                          <p className="text-sm font-semibold text-[#0F2D56]">No referral sales yet</p>
                          <p className="text-xs text-[#4A5B78] mt-1">
                            Visit your Marketing &amp; Promo Kit to share your link and earn {profile.commissionPercent}% commission.
                          </p>
                          <button
                            type="button"
                            onClick={() => selectSection('marketing')}
                            className="mt-3 px-4 py-1.5 rounded-full bg-[#0F2D56] text-[#F3E5AB] text-xs font-bold cursor-pointer"
                          >
                            Open Promo Kit
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {commissions.slice(0, 4).map((row) => (
                            <div
                              key={row.id}
                              className="rounded-xl border border-[#D4AF37]/20 bg-white px-3.5 py-2.5 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#0F2D56] truncate">{row.templateName}</p>
                                <p className="text-[11px] text-[#4A5B78] truncate">
                                  {row.orderNumber} · {row.customerName}
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                <p className="text-xs font-bold text-emerald-700 tabular-nums">
                                  +{fmt(row.commissionAmountMinor)}
                                </p>
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-bold uppercase border ${
                                    statusBadgeStyles[row.status] || 'bg-slate-100'
                                  }`}
                                >
                                  {row.status}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="rounded-3xl border border-[#D4AF37]/30 bg-[#FFFDF9] p-5 shadow-xs space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-serif text-lg font-bold text-[#0F2D56]">Recent Payout Requests</h2>
                        <button
                          type="button"
                          onClick={() => selectSection('payouts')}
                          className="text-xs font-bold text-[#B58E24] hover:text-[#0F2D56] cursor-pointer"
                        >
                          Manage Payouts →
                        </button>
                      </div>
                      {withdrawals.length === 0 ? (
                        <div className="py-8 text-center border border-dashed border-[#D4AF37]/35 rounded-2xl bg-[#FAF9F6] px-4">
                          <p className="text-sm font-semibold text-[#0F2D56]">No payout requests yet</p>
                          <p className="text-xs text-[#4A5B78] mt-1">
                            Once your available balance reaches {fmt(metrics.minWithdrawalMinor)}, you can withdraw via UPI / GPay.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {withdrawals.slice(0, 4).map((w) => (
                            <div
                              key={w.id}
                              className="rounded-xl border border-[#D4AF37]/20 bg-white px-3.5 py-2.5 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="font-mono text-xs font-bold text-[#0F2D56]">{w.requestNumber}</p>
                                <p className="text-[11px] text-[#4A5B78] truncate">UPI: {w.upiId}</p>
                              </div>
                              <div className="text-right shrink-0">
                                <p className="text-xs font-bold text-[#0F2D56] tabular-nums">
                                  {fmt(w.amountMinor)}
                                </p>
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-bold uppercase border ${
                                    statusBadgeStyles[w.status] || 'bg-slate-100'
                                  }`}
                                >
                                  {w.status}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </section>
                </div>
              )}

              {/* VIEW 2: MARKETING & PROMO KIT */}
              {activeTab === 'marketing' && (
                <div className="space-y-5">
                  <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {/* Custom Link Builder */}
                    <div className="lg:col-span-7 rounded-3xl border border-[#D4AF37]/35 bg-[#FFFDF9] p-5 sm:p-6 shadow-xs space-y-4">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#B58E24]">
                          Referral Link Generator
                        </p>
                        <h2 className="font-serif text-xl font-bold text-[#0F2D56] mt-0.5">
                          Tailored Category Share Links
                        </h2>
                        <p className="text-xs text-[#4A5B78] mt-1">
                          Send guests straight to a curated occasion catalog with your promo code{' '}
                          <strong className="font-mono text-[#0F2D56]">{profile.promoCode}</strong> automatically pre-applied at checkout.
                        </p>
                      </div>

                      <div>
                        <label htmlFor="campaign-target" className="block text-xs font-semibold text-[#0F2D56] mb-1.5">
                          Destination Catalog Page
                        </label>
                        <select
                          id="campaign-target"
                          value={selectedCampaignTarget}
                          onChange={(e) => setSelectedCampaignTarget(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4AF37]/40 bg-[#FAF9F6] text-xs sm:text-sm text-[#0F2D56] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                        >
                          {CAMPAIGN_TARGETS.map((ct) => (
                            <option key={ct.id} value={ct.id}>
                              {ct.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="rounded-2xl bg-[#FAF9F6] border border-[#D4AF37]/30 p-3.5 space-y-2.5">
                        <div className="font-mono text-xs text-[#0F2D56] break-all">{targetedShareLink}</div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => void handleCopy(targetedShareLink, 'targeted-link')}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F2D56] text-[#F3E5AB] hover:bg-[#193d70] text-xs font-bold transition cursor-pointer"
                          >
                            {copiedKey === 'targeted-link' ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-300" />
                                <span>Copied Custom Link</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5 text-[#D4AF37]" />
                                <span>Copy Custom Link</span>
                              </>
                            )}
                          </button>
                          <a
                            href={targetedShareLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#D4AF37]/50 bg-white text-[#0F2D56] hover:bg-[#FAF9F6] text-xs font-bold transition"
                          >
                            <span>Preview Catalog</span>
                            <ExternalLink className="w-3.5 h-3.5 text-[#B58E24]" />
                          </a>
                        </div>
                      </div>
                    </div>

                    {/* Partner Terms Summary */}
                    <div className="lg:col-span-5 rounded-3xl border border-[#D4AF37]/35 bg-[#FFFDF9] p-5 sm:p-6 shadow-xs space-y-4">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#B58E24]">
                          Program Terms
                        </p>
                        <h2 className="font-serif text-xl font-bold text-[#0F2D56] mt-0.5">
                          Your Partner Incentives
                        </h2>
                      </div>
                      <div className="space-y-3 text-xs">
                        <div className="flex items-center justify-between py-2 border-b border-[#D4AF37]/20">
                          <span className="text-[#4A5B78]">Assigned Promo Code</span>
                          <span className="font-mono font-extrabold text-sm text-[#0F2D56]">{profile.promoCode}</span>
                        </div>
                        <div className="flex items-center justify-between py-2 border-b border-[#D4AF37]/20">
                          <span className="text-[#4A5B78]">Customer Discount</span>
                          <span className="font-bold text-[#0F2D56]">{profile.discountPercent}% OFF</span>
                        </div>
                        <div className="flex items-center justify-between py-2 border-b border-[#D4AF37]/20">
                          <span className="text-[#4A5B78]">Partner Commission Rate</span>
                          <span className="font-bold text-emerald-700">{profile.commissionPercent}% of Paid Order</span>
                        </div>
                        <div className="flex items-center justify-between py-2">
                          <span className="text-[#4A5B78]">Minimum Payout Threshold</span>
                          <span className="font-semibold text-[#0F2D56]">{fmt(metrics.minWithdrawalMinor)}</span>
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* Ready-to-Share Copy Templates */}
                  <section className="rounded-3xl border border-[#D4AF37]/30 bg-[#FFFDF9] p-5 sm:p-6 shadow-xs space-y-4">
                    <div>
                      <h2 className="font-serif text-lg font-bold text-[#0F2D56]">
                        Ready-to-Share Promotional Messages
                      </h2>
                      <p className="text-xs text-[#4A5B78]">
                        One-click copy templates customized with your promo code and {profile.discountPercent}% offer.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {[
                        {
                          id: 'whatsapp-msg',
                          channel: 'WhatsApp / Direct Message',
                          text: `Planning a wedding, birthday, or family celebration? Create a luxury digital invitation suite on The Invite Studio with live RSVP tracking and event schedules. Use my partner code ${profile.promoCode} for an instant ${profile.discountPercent}% off: ${targetedShareLink}`,
                        },
                        {
                          id: 'social-caption',
                          channel: 'Instagram / Social Caption',
                          text: `Elevate your celebration invitations with custom editorial suites, photo galleries & WhatsApp RSVP links ✨ Get ${profile.discountPercent}% off your Invite Studio suite using code ${profile.promoCode} at checkout! Link: ${targetedShareLink}`,
                        },
                        {
                          id: 'event-planner-pitch',
                          channel: 'Client Recommendation Note',
                          text: `For your upcoming celebration, I recommend The Invite Studio for interactive digital invitations and effortless guest RSVP management. Apply partner code ${profile.promoCode} to enjoy ${profile.discountPercent}% off your selected theme: ${targetedShareLink}`,
                        },
                      ].map((tpl) => (
                        <div
                          key={tpl.id}
                          className="rounded-2xl border border-[#D4AF37]/25 bg-[#FAF9F6] p-4 flex flex-col justify-between gap-3"
                        >
                          <div className="space-y-1.5">
                            <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#B58E24]">
                              {tpl.channel}
                            </span>
                            <p className="text-xs text-[#354A6A] leading-relaxed">{tpl.text}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleCopy(tpl.text, tpl.id)}
                            className="w-full py-2 rounded-xl border border-[#D4AF37]/45 bg-white hover:bg-[#F3E5AB]/25 text-[#0F2D56] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                          >
                            {copiedKey === tpl.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Copied Message</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5 text-[#B58E24]" />
                                <span>Copy Message</span>
                              </>
                            )}
                          </button>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              )}

              {/* VIEW 3: REFERRAL SALES */}
              {activeTab === 'sales' && (
                <section className="rounded-3xl border border-[#D4AF37]/30 bg-[#FFFDF9] p-4 sm:p-6 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="w-4 h-4 text-[#B58E24] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={salesSearch}
                        onChange={(e) => setSalesSearch(e.target.value)}
                        placeholder="Search order #, buyer name, or template…"
                        className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-[#D4AF37]/40 bg-[#FAF9F6] text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
                      />
                    </div>
                    <select
                      value={salesStatusFilter}
                      onChange={(e) => setSalesStatusFilter(e.target.value)}
                      className="px-3.5 py-2 rounded-xl border border-[#D4AF37]/40 bg-[#FAF9F6] text-xs text-[#0F2D56] focus:outline-none"
                    >
                      <option value="ALL">All Commission Statuses</option>
                      <option value="CREDITED">Credited</option>
                      <option value="PENDING">Pending</option>
                      <option value="REVERSED">Reversed</option>
                    </select>
                  </div>

                  {filteredCommissions.length === 0 ? (
                    <div className="py-12 text-center border border-dashed border-[#D4AF37]/35 rounded-2xl bg-[#FAF9F6]">
                      <p className="font-serif text-lg font-semibold text-[#0F2D56]">
                        {commissions.length === 0 ? 'No referral sales yet' : 'No matching referral orders'}
                      </p>
                      <p className="text-xs text-[#4A5B78] mt-1 max-w-md mx-auto">
                        {commissions.length === 0
                          ? `Share your promo code ${profile.promoCode} or custom promo link to earn ${profile.commissionPercent}% commission on every order.`
                          : 'Try adjusting your search query or commission status filter.'}
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* Desktop Table */}
                      <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-[#D4AF37]/25 text-[#4A5B78] uppercase tracking-wider text-[10px]">
                            <tr>
                              <th className="py-3 pr-4">Order</th>
                              <th className="py-3 pr-4">Customer &amp; Template</th>
                              <th className="py-3 pr-4 text-right">Original</th>
                              <th className="py-3 pr-4 text-right">Discount</th>
                              <th className="py-3 pr-4 text-right">Final Paid</th>
                              <th className="py-3 pr-4 text-right">Commission</th>
                              <th className="py-3 text-right">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#D4AF37]/15">
                            {filteredCommissions.map((row) => (
                              <tr key={row.id} className="hover:bg-[#FAF9F6]/80">
                                <td className="py-3.5 pr-4">
                                  <div className="font-mono font-bold text-[#0F2D56]">
                                    {row.orderNumber}
                                  </div>
                                  <div className="text-[11px] text-[#4A5B78]">
                                    {new Date(row.orderDate).toLocaleDateString()}
                                  </div>
                                </td>
                                <td className="py-3.5 pr-4">
                                  <div className="font-semibold text-[#0F2D56]">{row.templateName}</div>
                                  <div className="text-[11px] text-[#4A5B78]">
                                    Buyer: {row.customerName}
                                  </div>
                                </td>
                                <td className="py-3.5 pr-4 text-right text-[#4A5B78]">
                                  {fmt(row.originalAmountMinor)}
                                </td>
                                <td className="py-3.5 pr-4 text-right text-amber-700 font-medium">
                                  -{fmt(row.discountAmountMinor)}
                                </td>
                                <td className="py-3.5 pr-4 text-right font-semibold text-[#0F2D56]">
                                  {fmt(row.finalPaidMinor)}
                                </td>
                                <td className="py-3.5 pr-4 text-right font-bold text-emerald-700">
                                  {fmt(row.commissionAmountMinor)}
                                </td>
                                <td className="py-3.5 text-right">
                                  <span
                                    className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                                      statusBadgeStyles[row.status] || 'bg-slate-100'
                                    }`}
                                  >
                                    {row.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* Mobile Cards */}
                      <div className="md:hidden space-y-3">
                        {filteredCommissions.map((row) => (
                          <div
                            key={row.id}
                            className="rounded-2xl border border-[#D4AF37]/25 bg-white p-4 space-y-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="font-mono text-xs font-bold text-[#0F2D56]">
                                  {row.orderNumber}
                                </div>
                                <div className="text-sm font-semibold text-[#0F2D56]">
                                  {row.templateName}
                                </div>
                                <div className="text-[11px] text-[#4A5B78]">
                                  Buyer: {row.customerName} ·{' '}
                                  {new Date(row.orderDate).toLocaleDateString()}
                                </div>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                                  statusBadgeStyles[row.status] || 'bg-slate-100'
                                }`}
                              >
                                {row.status}
                              </span>
                            </div>

                            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#D4AF37]/15 text-xs">
                              <div>
                                <span className="text-[10px] text-[#4A5B78] block">Original</span>
                                <span>{fmt(row.originalAmountMinor)}</span>
                              </div>
                              <div>
                                <span className="text-[10px] text-[#4A5B78] block">Paid</span>
                                <span className="font-semibold">{fmt(row.finalPaidMinor)}</span>
                              </div>
                              <div className="text-right">
                                <span className="text-[10px] text-[#4A5B78] block">Commission</span>
                                <span className="font-bold text-emerald-700">
                                  {fmt(row.commissionAmountMinor)}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </section>
              )}

              {/* VIEW 4: PAYOUTS & WITHDRAWALS */}
              {activeTab === 'payouts' && (
                <div className="space-y-5">
                  {/* UPI Readiness & Wallet Summary Bar */}
                  <section className="rounded-3xl border border-[#D4AF37]/30 bg-[#FFFDF9] p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[#0F2D56]">Destination UPI ID:</span>
                        {profile.upiId ? (
                          <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {profile.upiId}
                          </span>
                        ) : (
                          <span className="text-xs font-semibold text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-lg border border-amber-200">
                            Not configured yet
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#4A5B78]">
                        Available: <strong className="text-[#0F2D56]">{fmt(metrics.availableBalanceMinor)}</strong> ·
                        Reserved: <strong>{fmt(metrics.pendingWithdrawalMinor)}</strong> ·
                        Min threshold: <strong>{fmt(metrics.minWithdrawalMinor)}</strong>
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => selectSection('profile')}
                        className="px-4 py-2 rounded-xl border border-[#D4AF37]/45 bg-white text-[#0F2D56] text-xs font-bold hover:bg-[#FAF9F6] transition cursor-pointer"
                      >
                        {profile.upiId ? 'Update UPI Details' : 'Set UPI ID'}
                      </button>
                      <button
                        type="button"
                        onClick={openWithdrawalModal}
                        disabled={metrics.availableBalanceMinor < metrics.minWithdrawalMinor}
                        className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] text-[#0F2D56] text-xs font-bold hover:brightness-105 disabled:opacity-50 transition-all cursor-pointer"
                      >
                        + Request Withdrawal
                      </button>
                    </div>
                  </section>

                  <section className="rounded-3xl border border-[#D4AF37]/30 bg-[#FFFDF9] p-5 sm:p-6 shadow-xs">
                    <div className="mb-4">
                      <h2 className="font-serif text-lg sm:text-xl font-bold text-[#0F2D56]">
                        Withdrawal History &amp; UTR Receipts
                      </h2>
                      <p className="text-xs text-[#4A5B78]">
                        Track approval status, GPay UTR numbers, and payout notes.
                      </p>
                    </div>

                    {withdrawals.length === 0 ? (
                      <div className="py-12 text-center border border-dashed border-[#D4AF37]/35 rounded-2xl bg-[#FAF9F6]">
                        <p className="font-serif text-base font-semibold text-[#0F2D56]">
                          No withdrawal requests yet
                        </p>
                        <p className="text-xs text-[#4A5B78] mt-1">
                          Once your available balance reaches {fmt(metrics.minWithdrawalMinor)}, click Request Withdrawal above.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {withdrawals.map((w) => (
                          <div
                            key={w.id}
                            className="rounded-2xl border border-[#D4AF37]/25 bg-white p-4 space-y-2"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <span className="font-mono text-xs font-bold text-[#0F2D56]">
                                  {w.requestNumber}
                                </span>
                                <p className="font-sans tabular-nums text-xl font-extrabold text-[#0F2D56]">
                                  {fmt(w.amountMinor)}
                                </p>
                                <p className="text-[11px] text-[#4A5B78]">
                                  UPI: <span className="font-mono text-[#0F2D56]">{w.upiId}</span> ·{' '}
                                  {new Date(w.createdAt).toLocaleString()}
                                </p>
                              </div>
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                                  statusBadgeStyles[w.status] || 'bg-slate-100'
                                }`}
                              >
                                {w.status}
                              </span>
                            </div>

                            {w.utrReference && (
                              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-900">
                                <span className="font-semibold">GPay / UTR Ref:</span>{' '}
                                <span className="font-mono font-bold">{w.utrReference}</span>
                                {w.paidAt && (
                                  <span className="text-emerald-700 ml-2">
                                    (Paid {new Date(w.paidAt).toLocaleDateString()})
                                  </span>
                                )}
                                {w.paymentNotes && (
                                  <p className="text-[11px] text-emerald-800 mt-0.5">
                                    Note: {w.paymentNotes}
                                  </p>
                                )}
                              </div>
                            )}

                            {w.rejectionReason && (
                              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">
                                <span className="font-semibold">Rejection Reason:</span>{' '}
                                {w.rejectionReason}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              )}

              {/* VIEW 5: WALLET LEDGER */}
              {activeTab === 'ledger' && (
                <section className="rounded-3xl border border-[#D4AF37]/30 bg-[#FFFDF9] p-4 sm:p-6 shadow-xs">
                  {walletLedger.length === 0 ? (
                    <div className="py-12 text-center border border-dashed border-[#D4AF37]/35 rounded-2xl bg-[#FAF9F6] text-xs text-[#4A5B78]">
                      No wallet ledger entries yet.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {walletLedger.map((entry) => {
                        const isCredit = entry.amountMinor > 0;
                        return (
                          <div
                            key={entry.id}
                            className="rounded-2xl border border-[#D4AF37]/20 bg-white px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div className="flex items-start gap-3">
                              <div
                                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                                  isCredit
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-amber-50 text-amber-800'
                                }`}
                              >
                                {isCredit ? (
                                  <ArrowDownLeft className="w-4 h-4" />
                                ) : (
                                  <ArrowUpRight className="w-4 h-4" />
                                )}
                              </div>
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs font-bold text-[#0F2D56]">
                                    {entry.entryType.replace(/_/g, ' ')}
                                  </span>
                                  {entry.referenceLabel && (
                                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#FAF9F6] border border-[#D4AF37]/30 text-[#4A5B78]">
                                      {entry.referenceLabel}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-[#4A5B78] mt-0.5">{entry.description}</p>
                                <p className="text-[10px] text-[#64748B] mt-0.5">
                                  {new Date(entry.createdAt).toLocaleString()}
                                </p>
                              </div>
                            </div>

                            <div className="sm:text-right shrink-0 pl-11 sm:pl-0">
                              <div
                                className={`text-sm font-bold ${
                                  isCredit ? 'text-emerald-700' : 'text-[#0F2D56]'
                                }`}
                              >
                                {isCredit ? '+' : ''}
                                {fmt(entry.amountMinor)}
                              </div>
                              <div className="text-[11px] text-[#4A5B78]">
                                Avail Balance: {fmt(entry.balanceAfterMinor)}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {/* VIEW 6: PARTNER PROFILE & PAYOUT SETTINGS */}
              {activeTab === 'profile' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <section className="lg:col-span-5 rounded-3xl border border-[#D4AF37]/30 bg-[#FFFDF9] p-5 sm:p-6 shadow-xs space-y-4 h-fit">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-[#0F2D56] text-[#F3E5AB] border border-[#D4AF37]/50 flex items-center justify-center font-serif text-xl font-bold">
                        {partnerInitial}
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-serif text-lg font-bold text-[#0F2D56] truncate">
                          {profile.name}
                        </h2>
                        <p className="text-xs text-[#4A5B78] truncate">{profile.email}</p>
                      </div>
                    </div>

                    <div className="space-y-2.5 text-xs pt-2 border-t border-[#D4AF37]/20">
                      <div className="flex justify-between py-1">
                        <span className="text-[#4A5B78]">Account Role</span>
                        <span className="font-bold text-[#0F2D56]">Partner</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-[#4A5B78]">Account Status</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                            statusBadgeStyles[profile.status] || 'bg-slate-100'
                          }`}
                        >
                          {profile.status}
                        </span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-[#4A5B78]">Promo Code</span>
                        <span className="font-mono font-bold text-[#8A6410]">{profile.promoCode}</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-[#4A5B78]">Customer Discount</span>
                        <span className="font-semibold text-[#0F2D56]">{profile.discountPercent}%</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-[#4A5B78]">Commission Rate</span>
                        <span className="font-semibold text-emerald-700">{profile.commissionPercent}%</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-[#4A5B78]">Partner Since</span>
                        <span className="text-[#0F2D56]">
                          {new Date(profile.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    <p className="text-[11px] text-[#4A5B78] bg-[#FAF9F6] border border-[#D4AF37]/25 rounded-xl p-3">
                      To modify your promo code or commission rate, please contact The Invite Studio Admin team.
                    </p>
                  </section>

                  <section className="lg:col-span-7 rounded-3xl border border-[#D4AF37]/30 bg-[#FFFDF9] p-5 sm:p-6 shadow-xs h-fit">
                    <div className="flex items-center gap-2.5 mb-4">
                      <div className="w-9 h-9 rounded-xl bg-[#0F2D56] text-[#F3E5AB] flex items-center justify-center">
                        <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
                      </div>
                      <div>
                        <h2 className="font-serif text-lg font-bold text-[#0F2D56]">
                          Payout UPI &amp; Contact Settings
                        </h2>
                        <p className="text-[11px] text-[#4A5B78]">
                          Admin transfers payouts via Google Pay (GPay) to your verified UPI ID.
                        </p>
                      </div>
                    </div>

                    {profileToast && (
                      <div
                        className={`mb-4 rounded-xl px-3.5 py-2.5 text-xs border ${
                          profileToast.type === 'ok'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-rose-50 border-rose-200 text-rose-700'
                        }`}
                      >
                        {profileToast.text}
                      </div>
                    )}

                    <form onSubmit={handleSaveProfile} className="space-y-4">
                      <div>
                        <label htmlFor="upi-input" className="block text-xs font-semibold text-[#0F2D56] mb-1">
                          Verified UPI ID (GPay / PhonePe / Paytm) *
                        </label>
                        <input
                          id="upi-input"
                          type="text"
                          value={upiInput}
                          onChange={(e) => setUpiInput(e.target.value)}
                          placeholder="e.g. partner.name@okicici"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4AF37]/40 bg-white text-sm text-[#0F2D56] font-mono focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                        />
                      </div>

                      <div>
                        <label htmlFor="social-handle" className="block text-xs font-semibold text-[#0F2D56] mb-1">
                          Primary Social / Brand Handle
                        </label>
                        <input
                          id="social-handle"
                          type="text"
                          value={socialHandleInput}
                          onChange={(e) => setSocialHandleInput(e.target.value)}
                          placeholder="@studiopartner"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4AF37]/40 bg-white text-sm text-[#0F2D56] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                        />
                      </div>

                      <div>
                        <label htmlFor="partner-phone" className="block text-xs font-semibold text-[#0F2D56] mb-1">
                          WhatsApp / Contact Phone
                        </label>
                        <input
                          id="partner-phone"
                          type="text"
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value)}
                          placeholder="+91 98765 43210"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4AF37]/40 bg-white text-sm text-[#0F2D56] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="w-full py-2.5 rounded-xl bg-[#0F2D56] text-[#F3E5AB] text-xs sm:text-sm font-bold hover:bg-[#193d70] disabled:opacity-50 transition-all cursor-pointer"
                      >
                        {savingProfile ? 'Saving Partner Profile…' : 'Save & Verify Partner Profile'}
                      </button>
                    </form>
                  </section>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {/* Request Withdrawal Modal */}
      {withdrawModalOpen && profile && metrics && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2D56]/45 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Request Wallet Withdrawal"
        >
          <div className="max-w-md w-full rounded-3xl border border-[#D4AF37]/45 bg-[#FFFDF9] p-6 shadow-[0_24px_60px_-15px_rgba(15,45,86,0.28)] space-y-4 animate-scaleIn text-[#0F2D56]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#B58E24]">
                  Manual GPay / UPI Payout
                </p>
                <h3 className="font-serif text-xl font-bold text-[#0F2D56]">
                  Request Wallet Withdrawal
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setWithdrawModalOpen(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-full bg-white hover:bg-[#FAF9F6] border border-[#D4AF37]/40 text-[#4A5B78] hover:text-[#0F2D56] flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#FAF9F6] border border-[#D4AF37]/25 px-4 py-3 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-[#4A5B78]">Available Balance</span>
                <span className="font-bold text-[#0F2D56]">
                  {fmt(metrics.availableBalanceMinor)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4A5B78]">Minimum Withdrawal</span>
                <span className="font-semibold text-[#4A5B78]">
                  {fmt(metrics.minWithdrawalMinor)}
                </span>
              </div>
            </div>

            {withdrawError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
                {withdrawError}
              </div>
            )}

            <form onSubmit={handleRequestWithdrawal} className="space-y-3.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="withdraw-amount" className="text-xs font-semibold text-[#0F2D56]">
                    Amount (INR ₹) *
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setWithdrawRupees(String(Math.floor(metrics.availableBalanceMinor / 100)))
                    }
                    className="text-[11px] font-bold text-[#B58E24] hover:text-[#0F2D56] cursor-pointer"
                  >
                    Withdraw Max
                  </button>
                </div>
                <input
                  id="withdraw-amount"
                  type="number"
                  min={Math.ceil(metrics.minWithdrawalMinor / 100)}
                  max={metrics.availableBalanceMinor / 100}
                  step="1"
                  value={withdrawRupees}
                  onChange={(e) => setWithdrawRupees(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4AF37]/40 bg-white text-sm text-[#0F2D56] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                />
              </div>

              <div>
                <label htmlFor="withdraw-upi" className="block text-xs font-semibold text-[#0F2D56] mb-1">
                  Destination UPI ID *
                </label>
                <input
                  id="withdraw-upi"
                  type="text"
                  value={withdrawUpi}
                  onChange={(e) => setWithdrawUpi(e.target.value)}
                  placeholder="partner@okaxis"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4AF37]/40 bg-white text-sm text-[#0F2D56] font-mono focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                />
              </div>

              <p className="text-[11px] text-[#4A5B78] leading-relaxed">
                Submitting reserves this amount immediately from your available wallet balance while
                our Admin approves and sends the payout manually via Google Pay (GPay).
              </p>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setWithdrawModalOpen(false)}
                  className="flex-1 py-2.5 rounded-full bg-white hover:bg-[#FAF9F6] border border-[#D4AF37]/40 text-xs font-bold text-[#0F2D56] cursor-pointer transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingWithdraw}
                  className="flex-1 py-2.5 rounded-full bg-[#0F2D56] text-[#F3E5AB] text-xs font-bold hover:bg-[#1E4276] disabled:opacity-50 cursor-pointer transition shadow-xs"
                >
                  {submittingWithdraw ? 'Submitting…' : 'Confirm Withdrawal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function MetricCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#FFFDF9] p-4 shadow-xs flex flex-col justify-between gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-[#4A5B78] leading-tight">{label}</span>
        <span className="w-7 h-7 rounded-xl bg-[#FAF9F6] border border-[#D4AF37]/20 flex items-center justify-center shrink-0">
          {icon}
        </span>
      </div>
      <div className="font-sans tabular-nums text-lg sm:text-xl font-extrabold text-[#0F2D56]">{value}</div>
    </div>
  );
}

