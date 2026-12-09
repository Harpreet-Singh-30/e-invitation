import { FormEvent, useCallback, useEffect, useState } from 'react';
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
  Check,
  Clock,
  Copy,
  IndianRupee,
  LogOut,
  RefreshCw,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import BrandLogo from '../../components/BrandLogo';
import api from '../../lib/api';

interface InfluencerProfileDto {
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

interface InfluencerMetricsDto {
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

type ActiveSection = 'sales' | 'payouts' | 'ledger';

const statusBadgeStyles: Record<string, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PAUSED: 'bg-amber-50 text-amber-800 border-amber-200',
  SUSPENDED: 'bg-rose-50 text-rose-700 border-rose-200',
  CREDITED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  REVERSED: 'bg-rose-50 text-rose-700 border-rose-200',
  APPROVED: 'bg-sky-50 text-sky-700 border-sky-200',
  PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function InfluencerDashboard() {
  const { logout } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [profile, setProfile] = useState<InfluencerProfileDto | null>(null);
  const [metrics, setMetrics] = useState<InfluencerMetricsDto | null>(null);
  const [commissions, setCommissions] = useState<CommissionRowDto[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRowDto[]>([]);
  const [walletLedger, setWalletLedger] = useState<WalletLedgerRowDto[]>([]);

  const [activeTab, setActiveTab] = useState<ActiveSection>('sales');
  const [copiedKey, setCopiedKey] = useState<'code' | 'link' | null>(null);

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
      const res = await api.get('/api/influencer/dashboard');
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
        err.response?.data?.message || 'Unable to load your Creator Partner dashboard right now.'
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

  const handleCopy = async (text: string, which: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(which);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard fallback ignored
    }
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
      const res = await api.put('/api/influencer/profile', {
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
      setWithdrawError('Enter a valid UPI ID for manual GPay transfer (e.g. ansh@okaxis).');
      return;
    }

    setSubmittingWithdraw(true);
    try {
      const res = await api.post('/api/influencer/withdrawals', {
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

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0F2D56]/60">
            Loading Creator Portal…
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#0F2D56] font-sans antialiased flex flex-col">
      {/* Partner Portal Top Bar — Isolated from Customer & Admin routes */}
      <header className="sticky top-0 z-40 bg-[#FAF9F6]/95 backdrop-blur-md border-b border-[#D4AF37]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo variant="horizontal" showTagline={false} to="/influencer/dashboard" />
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#0F2D56] text-[#F3E5AB] text-[10px] font-bold uppercase tracking-wider border border-[#D4AF37]/50">
              <Sparkles className="w-3 h-3 text-[#D4AF37]" />
              Creator Partner
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => void fetchDashboard(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#0F2D56]/15 bg-white text-[#0F2D56] hover:border-[#D4AF37] text-xs font-semibold transition-all disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0F2D56] text-[#FAF9F6] hover:bg-[#193d70] text-xs font-semibold transition-all"
            >
              <LogOut className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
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
            {/* Hero Partner Promo & Wallet Banner */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Promo Code & Referral Link */}
              <div className="lg:col-span-7 rounded-3xl border border-[#D4AF37]/35 bg-[#FFFDF9] p-5 sm:p-7 shadow-[0_16px_48px_-24px_rgba(15,45,86,0.14)] flex flex-col justify-between gap-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#B58E24] mb-1">
                      Invite Studio Partner Program
                    </p>
                    <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#0F2D56]">
                      Welcome, {profile.name}
                    </h1>
                    <p className="text-xs sm:text-sm text-[#4A5B78] mt-1">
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

                {/* Promo Code Strip */}
                <div className="rounded-2xl bg-[#FAF9F6] border border-[#D4AF37]/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#4A5B78]">
                      Your Unique Promotional Code
                    </p>
                    <div className="flex flex-wrap items-baseline gap-2.5 mt-1">
                      <span className="font-mono text-2xl sm:text-3xl font-extrabold tracking-widest text-[#0F2D56]">
                        {profile.promoCode}
                      </span>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#F7CBD3]/40 text-[#0F2D56]">
                        {profile.discountPercent}% Customer Discount
                      </span>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {profile.commissionPercent}% Commission
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopy(profile.promoCode, 'code')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F2D56] text-[#F3E5AB] hover:bg-[#193d70] text-xs font-bold transition-all"
                    >
                      {copiedKey === 'code' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-300" />
                          <span>Copied Code</span>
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
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D4AF37]/50 bg-white text-[#0F2D56] hover:bg-[#FAF9F6] text-xs font-bold transition-all"
                    >
                      {copiedKey === 'link' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Link Copied</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="w-3.5 h-3.5 text-[#B58E24]" />
                          <span>Copy Promo Link</span>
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
                      {profile.upiId || 'Not set yet'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={openWithdrawalModal}
                    disabled={metrics.availableBalanceMinor < metrics.minWithdrawalMinor}
                    className="flex-1 min-w-[170px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] text-[#0F2D56] font-bold text-xs sm:text-sm hover:brightness-105 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md"
                  >
                    Request Withdrawal
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('payouts')}
                    className="px-4 py-2.5 rounded-xl border border-white/25 text-white hover:border-[#D4AF37] text-xs font-semibold transition-all"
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

            {/* Workspace Sub-Navigation Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D4AF37]/25 pb-3">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'sales', label: `Referral Sales (${commissions.length})` },
                    { id: 'payouts', label: `Payouts & UPI (${withdrawals.length})` },
                    { id: 'ledger', label: `Wallet Ledger (${walletLedger.length})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all ${
                      activeTab === tab.id
                        ? 'bg-[#0F2D56] text-[#F3E5AB] shadow-sm'
                        : 'bg-white border border-[#D4AF37]/30 text-[#0F2D56] hover:border-[#D4AF37]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* TAB 1: Referral Sales */}
            {activeTab === 'sales' && (
              <section className="rounded-3xl border border-[#D4AF37]/30 bg-[#FFFDF9] p-4 sm:p-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div>
                    <h2 className="font-serif text-lg sm:text-xl font-bold text-[#0F2D56]">
                      Referral Orders &amp; Commissions
                    </h2>
                    <p className="text-xs text-[#4A5B78]">
                      Every template purchase using <span className="font-mono font-semibold">{profile.promoCode}</span> is tracked here automatically.
                    </p>
                  </div>
                </div>

                {commissions.length === 0 ? (
                  <div className="py-12 text-center border border-dashed border-[#D4AF37]/35 rounded-2xl bg-[#FAF9F6]">
                    <p className="font-serif text-lg font-semibold text-[#0F2D56]">
                      No referral sales yet
                    </p>
                    <p className="text-xs text-[#4A5B78] mt-1 max-w-md mx-auto">
                      Share your promo code <strong className="font-mono">{profile.promoCode}</strong> or your promo link on Instagram, YouTube, or WhatsApp to earn {profile.commissionPercent}% commission on every order.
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
                          {commissions.map((row) => (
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
                      {commissions.map((row) => (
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

            {/* TAB 2: Payouts & Verified UPI */}
            {activeTab === 'payouts' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* UPI & Contact Settings Form */}
                <section className="lg:col-span-5 rounded-3xl border border-[#D4AF37]/30 bg-[#FFFDF9] p-5 sm:p-6 shadow-xs h-fit">
                  <div className="flex items-center gap-2.5 mb-4">
                    <div className="w-9 h-9 rounded-xl bg-[#0F2D56] text-[#F3E5AB] flex items-center justify-center">
                      <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
                    </div>
                    <div>
                      <h2 className="font-serif text-lg font-bold text-[#0F2D56]">
                        Payout UPI Details
                      </h2>
                      <p className="text-[11px] text-[#4A5B78]">
                        Admin transfers payouts via Google Pay (GPay) to this UPI ID.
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

                  <form onSubmit={handleSaveProfile} className="space-y-3.5">
                    <div>
                      <label htmlFor="upi-input" className="block text-xs font-semibold text-[#0F2D56] mb-1">
                        Verified UPI ID (GPay / PhonePe / Paytm) *
                      </label>
                      <input
                        id="upi-input"
                        type="text"
                        value={upiInput}
                        onChange={(e) => setUpiInput(e.target.value)}
                        placeholder="e.g. ansh.verma@okaxis"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4AF37]/40 bg-white text-sm text-[#0F2D56] font-mono focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                      />
                    </div>

                    <div>
                      <label htmlFor="social-handle" className="block text-xs font-semibold text-[#0F2D56] mb-1">
                        Primary Social Handle
                      </label>
                      <input
                        id="social-handle"
                        type="text"
                        value={socialHandleInput}
                        onChange={(e) => setSocialHandleInput(e.target.value)}
                        placeholder="@anshcreates"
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
                      className="w-full py-2.5 rounded-xl bg-[#0F2D56] text-[#F3E5AB] text-xs sm:text-sm font-bold hover:bg-[#193d70] disabled:opacity-50 transition-all"
                    >
                      {savingProfile ? 'Saving UPI Profile…' : 'Save & Verify UPI ID'}
                    </button>
                  </form>
                </section>

                {/* Withdrawal Requests History */}
                <section className="lg:col-span-7 rounded-3xl border border-[#D4AF37]/30 bg-[#FFFDF9] p-5 sm:p-6 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div>
                      <h2 className="font-serif text-lg sm:text-xl font-bold text-[#0F2D56]">
                        Withdrawal Requests &amp; Payouts
                      </h2>
                      <p className="text-xs text-[#4A5B78]">
                        Track approval status, GPay UTR numbers, and payout notes.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={openWithdrawalModal}
                      disabled={metrics.availableBalanceMinor < metrics.minWithdrawalMinor}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] text-[#0F2D56] text-xs font-bold hover:brightness-105 disabled:opacity-50 transition-all"
                    >
                      + Request Withdrawal
                    </button>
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

            {/* TAB 3: Wallet Transaction Ledger */}
            {activeTab === 'ledger' && (
              <section className="rounded-3xl border border-[#D4AF37]/30 bg-[#FFFDF9] p-4 sm:p-6 shadow-xs">
                <div className="mb-4">
                  <h2 className="font-serif text-lg sm:text-xl font-bold text-[#0F2D56]">
                    Wallet Transaction Ledger
                  </h2>
                  <p className="text-xs text-[#4A5B78]">
                    Immutable audit log of every commission credit, reversal, withdrawal reserve, and paid payout.
                  </p>
                </div>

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
          </>
        )}
      </main>

      {/* Request Withdrawal Modal */}
      {withdrawModalOpen && profile && metrics && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-3xl border border-[#D4AF37]/40 bg-[#FFFDF9] p-6 shadow-2xl space-y-4">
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
                className="p-1.5 rounded-lg text-[#4A5B78] hover:text-[#0F2D56] hover:bg-[#FAF9F6]"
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
                    className="text-[11px] font-bold text-[#B58E24] hover:text-[#0F2D56]"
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
                  placeholder="ansh@okaxis"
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
                  className="flex-1 py-2.5 rounded-xl border border-[#0F2D56]/20 text-xs font-bold text-[#0F2D56] hover:bg-[#FAF9F6]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingWithdraw}
                  className="flex-1 py-2.5 rounded-xl bg-[#0F2D56] text-[#F3E5AB] text-xs font-bold hover:bg-[#193d70] disabled:opacity-50"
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

