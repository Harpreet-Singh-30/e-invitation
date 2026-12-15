import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  formatMinorCurrency,
  isValidUpiId,
  suggestPartnerPromoCode,
  type SupportedCurrency,
} from '@invitehub/shared';
import {
  Check,
  Copy,
  Eye,
  ExternalLink,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { api } from '../../lib/api';
import ConfirmModal from '../ConfirmModal';

interface AdminPartnersPanelProps {
  onNotify: (msg: string) => void;
}

interface PartnerSummaryDto {
  totalPartners: number;
  activePartners: number;
  totalSalesMinor: number;
  totalCommissionsMinor: number;
  pendingWithdrawalsCount: number;
  totalPaidOutMinor: number;
}

interface PartnerDirectoryRow {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string | null;
  userStatus: string;
  lastLoginAt: string | null;
  promoCode: string;
  couponActive: boolean;
  discountBps: number;
  commissionBps: number;
  status: 'ACTIVE' | 'PAUSED' | 'SUSPENDED';
  upiId: string | null;
  socialHandle: string | null;
  notes: string | null;
  walletAvailableMinor: number;
  walletPendingReserveMinor: number;
  walletPaidOutMinor: number;
  totalEarnedMinor: number;
  totalSalesMinor: number;
  totalOrders: number;
  pendingCommissionMinor: number;
  createdAt: string;
}

interface ReferralSaleRow {
  id: string;
  partnerId: string;
  partnerName: string;
  partnerEmail: string;
  promoCode: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  templateName: string;
  orderNumber: string;
  orderStatus: string;
  currency: SupportedCurrency;
  originalAmountMinor: number;
  discountBps: number;
  discountAmountMinor: number;
  finalPaidMinor: number;
  commissionBps: number;
  commissionAmountMinor: number;
  commissionStatus: 'PENDING' | 'CREDITED' | 'REVERSED';
  orderDate: string;
  creditedAt: string | null;
}

interface AdminWithdrawalRow {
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
  partner: {
    id: string;
    promoCode: string;
    walletAvailableMinor: number;
    user: { id: string; name: string; email: string; phone: string | null };
  };
  processedByAdmin?: { name: string; email: string } | null;
}

interface AdminNotificationRow {
  id: string;
  eventType: string;
  channel: 'EMAIL' | 'WHATSAPP';
  recipient: string;
  subject: string | null;
  messagePreview: string;
  deepLinkUrl: string | null;
  status: 'PENDING' | 'SENT' | 'FAILED' | 'SKIPPED_NOT_CONFIGURED';
  errorMessage: string | null;
  createdAt: string;
}

interface PartnerActivityDetail {
  partner: PartnerDirectoryRow;
  commissions: Array<{
    id: string;
    orderNumber: string;
    templateName: string;
    customerName: string;
    finalPaidMinor: number;
    commissionAmountMinor: number;
    commissionStatus: string;
    currency: SupportedCurrency;
    orderDate: string;
  }>;
  withdrawals: Array<{
    id: string;
    requestNumber: string;
    amountMinor: number;
    currency: SupportedCurrency;
    upiId: string;
    status: string;
    utrReference: string | null;
    createdAt: string;
  }>;
  walletLedger: Array<{
    id: string;
    entryType: string;
    amountMinor: number;
    balanceAfterMinor: number;
    currency: SupportedCurrency;
    referenceLabel: string;
    description: string;
    createdAt: string;
  }>;
}

type SubTab = 'directory' | 'sales' | 'withdrawals' | 'notifications';

const fmt = (minor: number, currency: SupportedCurrency = 'INR') =>
  formatMinorCurrency(minor, currency);

const badgeClasses: Record<string, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PAUSED: 'bg-[#F3E5AB]/55 text-[#8A6410] border-[#D4AF37]/45',
  SUSPENDED: 'bg-rose-50 text-rose-700 border-rose-200',
  CREDITED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PENDING: 'bg-[#F3E5AB]/55 text-[#8A6410] border-[#D4AF37]/45',
  REVERSED: 'bg-rose-50 text-rose-700 border-rose-200',
  APPROVED: 'bg-sky-50 text-sky-700 border-sky-200',
  PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
  SENT: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  FAILED: 'bg-rose-50 text-rose-700 border-rose-200',
  SKIPPED_NOT_CONFIGURED: 'bg-[#FAF9F6] text-[#4A5B78] border-[#D4AF37]/30',
};

export default function AdminPartnersPanel({ onNotify }: AdminPartnersPanelProps) {
  const [subTab, setSubTab] = useState<SubTab>('directory');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;
  const didMountDirRef = useRef(false);
  const didMountSalesRef = useRef(false);
  const didMountWdRef = useRef(false);

  const [summary, setSummary] = useState<PartnerSummaryDto | null>(null);
  const [partners, setPartners] = useState<PartnerDirectoryRow[]>([]);
  const [sales, setSales] = useState<ReferralSaleRow[]>([]);
  const [withdrawals, setWithdrawals] = useState<AdminWithdrawalRow[]>([]);
  const [notifications, setNotifications] = useState<AdminNotificationRow[]>([]);

  const [dirSearch, setDirSearch] = useState('');
  const [dirStatus, setDirStatus] = useState('ALL');
  const [salesSearch, setSalesSearch] = useState('');
  const [salesStatus, setSalesStatus] = useState('ALL');
  const [salesPartnerId, setSalesPartnerId] = useState('ALL');
  const [wdStatus, setWdStatus] = useState('ALL');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Create/Edit Partner Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<PartnerDirectoryRow | null>(null);
  const [promoManuallyEdited, setPromoManuallyEdited] = useState(false);
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [formState, setFormState] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    promoCode: '',
    discountPercent: '20',
    commissionPercent: '40',
    status: 'ACTIVE' as 'ACTIVE' | 'PAUSED' | 'SUSPENDED',
    upiId: '',
    socialHandle: '',
    notes: '',
  });

  // Partner Activity Detail Modal
  const [activityOpen, setActivityOpen] = useState(false);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityDetail, setActivityDetail] = useState<PartnerActivityDetail | null>(null);

  // Quick Status Confirmation Modal
  const [statusConfirm, setStatusConfirm] = useState<{
    row: PartnerDirectoryRow;
    nextStatus: 'ACTIVE' | 'PAUSED';
  } | null>(null);

  // Mark Paid / Reject Modal
  const [markPaidTarget, setMarkPaidTarget] = useState<AdminWithdrawalRow | null>(null);
  const [utrInput, setUtrInput] = useState('');
  const [paymentNotesInput, setPaymentNotesInput] = useState('');
  const [rejectTarget, setRejectTarget] = useState<AdminWithdrawalRow | null>(null);
  const [rejectReasonInput, setRejectReasonInput] = useState('');
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [modalError, setModalError] = useState('');

  const fetchDirectory = useCallback(async (search = dirSearch, status = dirStatus) => {
    const res = await api.get('/api/admin/partners', {
      params: { search: search || undefined, status },
    });
    setPartners(res.data.partners || []);
    setSummary(res.data.summary || null);
  }, [dirSearch, dirStatus]);

  const fetchSales = useCallback(
    async (search = salesSearch, status = salesStatus, partnerId = salesPartnerId) => {
      const res = await api.get('/api/admin/partners/sales', {
        params: {
          search: search || undefined,
          status,
          partnerId: partnerId !== 'ALL' ? partnerId : undefined,
        },
      });
      setSales(res.data.sales || []);
    },
    [salesSearch, salesStatus, salesPartnerId]
  );

  const fetchWithdrawals = useCallback(async (status = wdStatus) => {
    const res = await api.get('/api/admin/partners/withdrawals', {
      params: { status },
    });
    setWithdrawals(res.data.withdrawals || []);
  }, [wdStatus]);

  const fetchNotifications = useCallback(async () => {
    const res = await api.get('/api/admin/partners/notifications');
    setNotifications(res.data.notifications || []);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [dirRes, salesRes, wdRes, notifRes] = await Promise.all([
        api.get('/api/admin/partners', { params: { status: 'ALL' } }),
        api.get('/api/admin/partners/sales', { params: { status: 'ALL' } }),
        api.get('/api/admin/partners/withdrawals', { params: { status: 'ALL' } }),
        api.get('/api/admin/partners/notifications'),
      ]);
      setPartners(dirRes.data.partners || []);
      setSummary(dirRes.data.summary || null);
      setSales(salesRes.data.sales || []);
      setWithdrawals(wdRes.data.withdrawals || []);
      setNotifications(notifRes.data.notifications || []);
    } catch (err: any) {
      const msg = err.response?.data?.message || err.response?.data?.error || 'Failed to load partner program data';
      setLoadError(msg);
      onNotifyRef.current(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!didMountDirRef.current) {
      didMountDirRef.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      void fetchDirectory(dirSearch, dirStatus).catch((err: any) => {
        onNotifyRef.current(err.response?.data?.message || 'Failed to filter partners');
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [dirSearch, dirStatus, fetchDirectory]);

  useEffect(() => {
    if (!didMountSalesRef.current) {
      didMountSalesRef.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      void fetchSales(salesSearch, salesStatus, salesPartnerId).catch((err: any) => {
        onNotifyRef.current(err.response?.data?.message || 'Failed to filter referral sales');
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [salesSearch, salesStatus, salesPartnerId, fetchSales]);

  useEffect(() => {
    if (!didMountWdRef.current) {
      didMountWdRef.current = true;
      return;
    }
    void fetchWithdrawals(wdStatus).catch((err: any) => {
      onNotifyRef.current(err.response?.data?.message || 'Failed to filter withdrawal requests');
    });
  }, [wdStatus, fetchWithdrawals]);

  const handleSelectSubTab = (tab: SubTab) => {
    setSubTab(tab);
  };

  const openCreateModal = () => {
    setEditingRow(null);
    setPromoManuallyEdited(false);
    setFormError('');
    setFormState({
      name: '',
      email: '',
      password: '',
      phone: '',
      promoCode: '',
      discountPercent: '20',
      commissionPercent: '40',
      status: 'ACTIVE',
      upiId: '',
      socialHandle: '',
      notes: '',
    });
    setFormOpen(true);
  };

  const openEditModal = (row: PartnerDirectoryRow) => {
    setEditingRow(row);
    setPromoManuallyEdited(true);
    setFormError('');
    setFormState({
      name: row.name,
      email: row.email,
      password: '',
      phone: row.phone || '',
      promoCode: row.promoCode,
      discountPercent: String(Number((row.discountBps / 100).toFixed(2))),
      commissionPercent: String(Number((row.commissionBps / 100).toFixed(2))),
      status: row.status,
      upiId: row.upiId || '',
      socialHandle: row.socialHandle || '',
      notes: row.notes || '',
    });
    setFormOpen(true);
  };

  const openActivityModal = async (row: PartnerDirectoryRow) => {
    setActivityOpen(true);
    setActivityLoading(true);
    setActivityDetail(null);
    try {
      const res = await api.get(`/api/admin/partners/${row.id}`);
      setActivityDetail(res.data);
    } catch (err: any) {
      onNotifyRef.current(err.response?.data?.message || 'Failed to load partner activity');
      setActivityOpen(false);
    } finally {
      setActivityLoading(false);
    }
  };

  const handleConfirmQuickStatus = async () => {
    if (!statusConfirm) return;
    const { row, nextStatus } = statusConfirm;
    setStatusConfirm(null);
    setActionBusyId(row.id);
    try {
      await api.put(`/api/admin/partners/${row.id}`, { status: nextStatus });
      onNotify(
        `Partner ${row.name} (${row.promoCode}) set to ${nextStatus}`
      );
      await fetchDirectory();
    } catch (err: any) {
      onNotify(err.response?.data?.message || 'Failed to update partner status');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleSavePartner = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    const discountPct = Number(formState.discountPercent);
    const commissionPct = Number(formState.commissionPercent);
    const discountBps = Math.round(discountPct * 100);
    const commissionBps = Math.round(commissionPct * 100);

    if (!Number.isFinite(discountPct) || discountBps < 100 || discountBps > 9000) {
      setFormError('Discount percentage must be between 1% and 90%.');
      return;
    }
    if (!Number.isFinite(commissionPct) || commissionBps < 100 || commissionBps > 9000) {
      setFormError('Commission percentage must be between 1% and 90%.');
      return;
    }

    const cleanedUpi = formState.upiId.trim().toLowerCase();
    if (cleanedUpi && !isValidUpiId(cleanedUpi)) {
      setFormError('Enter a valid UPI ID (or leave empty).');
      return;
    }

    setFormSaving(true);
    try {
      const payload: Record<string, any> = {
        name: formState.name.trim(),
        phone: formState.phone.trim() || null,
        promoCode: formState.promoCode.trim().toUpperCase(),
        discountBps,
        commissionBps,
        status: formState.status,
        upiId: cleanedUpi || null,
        socialHandle: formState.socialHandle.trim() || null,
        notes: formState.notes.trim() || null,
      };

      if (editingRow) {
        if (formState.password.trim()) {
          payload.password = formState.password.trim();
        }
        await api.put(`/api/admin/partners/${editingRow.id}`, payload);
        onNotify(`Updated partner ${payload.name} (${payload.promoCode})`);
      } else {
        payload.email = formState.email.trim().toLowerCase();
        payload.password = formState.password;
        await api.post('/api/admin/partners', payload);
        onNotify(`Created partner ${payload.name} with promo code ${payload.promoCode}`);
      }

      setFormOpen(false);
      await fetchDirectory();
    } catch (err: any) {
      setFormError(err.response?.data?.message || 'Failed to save partner account');
    } finally {
      setFormSaving(false);
    }
  };

  const handleCopyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleApproveWithdrawal = async (row: AdminWithdrawalRow) => {
    setActionBusyId(row.id);
    try {
      await api.post(`/api/admin/partners/withdrawals/${row.id}/approve`);
      onNotify(`Approved withdrawal ${row.requestNumber}. Ready for manual GPay transfer.`);
      await Promise.all([fetchWithdrawals(), fetchDirectory()]);
    } catch (err: any) {
      onNotify(err.response?.data?.message || 'Failed to approve withdrawal');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleConfirmReject = async (e: FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setModalError('');
    if (rejectReasonInput.trim().length < 3) {
      setModalError('Provide a short rejection reason for the partner.');
      return;
    }

    setActionBusyId(rejectTarget.id);
    try {
      await api.post(`/api/admin/partners/withdrawals/${rejectTarget.id}/reject`, {
        reason: rejectReasonInput.trim(),
      });
      onNotify(`Rejected ${rejectTarget.requestNumber}; reserved balance refunded.`);
      setRejectTarget(null);
      setRejectReasonInput('');
      await Promise.all([fetchWithdrawals(), fetchDirectory()]);
    } catch (err: any) {
      setModalError(err.response?.data?.message || 'Could not reject withdrawal');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleConfirmMarkPaid = async (e: FormEvent) => {
    e.preventDefault();
    if (!markPaidTarget) return;
    setModalError('');
    if (utrInput.trim().length < 4) {
      setModalError('Enter the GPay / UPI transaction reference or UTR number.');
      return;
    }

    setActionBusyId(markPaidTarget.id);
    try {
      await api.post(`/api/admin/partners/withdrawals/${markPaidTarget.id}/mark-paid`, {
        utrReference: utrInput.trim(),
        paymentNotes: paymentNotesInput.trim() || null,
      });
      onNotify(`Marked ${markPaidTarget.requestNumber} PAID (UTR: ${utrInput.trim()})`);
      setMarkPaidTarget(null);
      setUtrInput('');
      setPaymentNotesInput('');
      await Promise.all([fetchWithdrawals(), fetchDirectory()]);
    } catch (err: any) {
      setModalError(err.response?.data?.message || 'Could not mark payout as paid');
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Overview */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
          <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-4 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#4A5B78]">
              Total Partners
            </p>
            <p className="text-2xl font-serif font-bold text-[#0F2D56] mt-1 tabular-nums">
              {summary.totalPartners}
            </p>
            <p className="text-[11px] font-semibold text-emerald-700">{summary.activePartners} active</p>
          </div>
          <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-4 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#4A5B78]">
              Referral Sales
            </p>
            <p className="text-xl font-serif font-bold text-[#0F2D56] mt-1 tabular-nums">
              {fmt(summary.totalSalesMinor)}
            </p>
          </div>
          <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-4 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#4A5B78]">
              Partner Commissions
            </p>
            <p className="text-xl font-serif font-bold text-[#8A6410] mt-1 tabular-nums">
              {fmt(summary.totalCommissionsMinor ?? 0)}
            </p>
          </div>
          <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-4 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#4A5B78]">
              Payout Queue
            </p>
            <p className="text-2xl font-serif font-bold text-sky-700 mt-1 tabular-nums">
              {summary.pendingWithdrawalsCount ?? 0}
            </p>
            <p className="text-[11px] text-[#4A5B78]">Pending / Approved</p>
          </div>
          <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-4 col-span-2 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#4A5B78]">
              Total Paid Out via Manual GPay / UPI
            </p>
            <p className="text-2xl font-serif font-bold text-emerald-700 mt-1 tabular-nums">
              {fmt(summary.totalPaidOutMinor ?? 0)}
            </p>
          </div>
        </div>
      )}

      {/* Sub-Tabs & Actions Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-3.5 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'directory', label: `Partners (${partners.length})` },
              { id: 'sales', label: `Referral Sales (${sales.length})` },
              {
                id: 'withdrawals',
                label: `Payout Requests (${
                  withdrawals.filter((w) => w.status === 'PENDING' || w.status === 'APPROVED').length
                } open)`,
              },
              { id: 'notifications', label: `Alerts Log (${notifications.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSelectSubTab(t.id)}
              className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
                subTab === t.id
                  ? 'bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] text-[#0F2D56] border border-[#F3E5AB] shadow-sm'
                  : 'bg-[#FAF9F6] text-[#4A5B78] hover:text-[#0F2D56] border border-[#D4AF37]/30 hover:border-[#D4AF37]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-[#FAF9F6] disabled:opacity-50 text-[#0F2D56] border border-[#D4AF37]/40 text-xs font-semibold transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#B58E24] ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] hover:brightness-105 text-[#0F2D56] border border-[#F3E5AB] shadow-sm text-xs font-bold transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Create Partner Account</span>
          </button>
        </div>
      </div>

      {loadError && !loading && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs text-rose-700 font-medium">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="px-3.5 py-1.5 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-800 font-semibold shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-[#FFFDF9] border border-[#D4AF37]/30 rounded-2xl p-10 text-center text-xs text-[#4A5B78]">
          Loading partner workspace…
        </div>
      ) : (
        <>
          {/* SUB-TAB 1: DIRECTORY */}
          {subTab === 'directory' && (
            <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-5 space-y-4 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
              <div className="flex flex-wrap gap-3 items-center justify-between">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-[#B58E24] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={dirSearch}
                    onChange={(e) => setDirSearch(e.target.value)}
                    placeholder="Search partner name, email, promo code, handle…"
                    className="w-full pl-10 pr-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
                  />
                </div>
                <select
                  value={dirStatus}
                  onChange={(e) => setDirStatus(e.target.value)}
                  className="px-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="PAUSED">Paused</option>
                  <option value="SUSPENDED">Suspended</option>
                </select>
              </div>

              {partners.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#4A5B78] border border-dashed border-[#D4AF37]/40 bg-[#FAF9F6]/60 rounded-xl">
                  No partner accounts found. Click &ldquo;Create Partner Account&rdquo; above to onboard your first partner.
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#D4AF37]/25 bg-[#FAF9F6] text-[10px] uppercase tracking-wider text-[#4A5B78]">
                        <tr>
                          <th className="py-3.5 px-3">Partner</th>
                          <th className="py-3.5 px-3">Promo &amp; Rates</th>
                          <th className="py-3.5 px-3 text-right">Sales / Orders</th>
                          <th className="py-3.5 px-3 text-right">Wallet (Avail / Paid)</th>
                          <th className="py-3.5 px-3">UPI ID</th>
                          <th className="py-3.5 px-3">Status</th>
                          <th className="py-3.5 px-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#D4AF37]/15">
                        {partners.map((row) => (
                          <tr key={row.id} className="hover:bg-[#FAF9F6]/80 transition-colors">
                            <td className="py-3.5 px-3">
                              <div className="font-bold text-[#0F2D56]">{row.name}</div>
                              <div className="text-[11px] text-[#4A5B78]">{row.email}</div>
                              {row.socialHandle && (
                                <div className="text-[10px] font-medium text-[#8A6410]">{row.socialHandle}</div>
                              )}
                            </td>
                            <td className="py-3.5 px-3">
                              <div className="inline-flex items-center gap-1.5">
                                <span className="font-mono font-bold text-[#8A6410] bg-[#F3E5AB]/55 border border-[#D4AF37]/40 px-2 py-0.5 rounded-lg">
                                  {row.promoCode}
                                </span>
                                <button
                                  type="button"
                                  title="Copy promo code"
                                  onClick={() => void handleCopyText(`code:${row.id}`, row.promoCode)}
                                  className="p-1 text-[#4A5B78] hover:text-[#0F2D56] cursor-pointer"
                                >
                                  {copiedKey === `code:${row.id}` ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
                              <div className="text-[11px] text-[#4A5B78] mt-1">
                                {Number((row.discountBps / 100).toFixed(2))}% off ·{' '}
                                <span className="text-emerald-700 font-semibold">
                                  {Number((row.commissionBps / 100).toFixed(2))}% comm
                                </span>
                              </div>
                            </td>
                            <td className="py-3.5 px-3 text-right">
                              <div className="font-semibold text-[#0F2D56]">
                                {fmt(row.totalSalesMinor)}
                              </div>
                              <div className="text-[11px] text-[#4A5B78]">
                                {row.totalOrders} orders
                              </div>
                            </td>
                            <td className="py-3.5 px-3 text-right">
                              <div className="font-bold text-emerald-700">
                                {fmt(row.walletAvailableMinor)} avail
                              </div>
                              <div className="text-[11px] text-[#4A5B78]">
                                {fmt(row.walletPaidOutMinor)} paid
                                {row.walletPendingReserveMinor > 0
                                  ? ` · ${fmt(row.walletPendingReserveMinor)} reserved`
                                  : ''}
                              </div>
                            </td>
                            <td className="py-3.5 px-3 font-mono text-[11px] text-[#0F2D56]">
                              {row.upiId || <span className="text-[#4A5B78]/70">Not set</span>}
                            </td>
                            <td className="py-3.5 px-3">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                                  badgeClasses[row.status] || 'bg-[#FAF9F6] text-[#4A5B78] border-[#D4AF37]/30'
                                }`}
                              >
                                {row.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-3 text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  title="View partner activity"
                                  onClick={() => void openActivityModal(row)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white hover:bg-[#FAF9F6] border border-[#D4AF37]/40 text-[#0F2D56] text-[11px] font-semibold cursor-pointer"
                                >
                                  <Eye className="w-3 h-3 text-[#B58E24]" />
                                  <span>Activity</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={actionBusyId === row.id}
                                  title={row.status === 'ACTIVE' ? 'Pause partner promo code' : 'Activate partner'}
                                  onClick={() =>
                                    setStatusConfirm({
                                      row,
                                      nextStatus: row.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE',
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white hover:bg-[#FAF9F6] border border-[#D4AF37]/40 text-[#0F2D56] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  {row.status === 'ACTIVE' ? (
                                    <>
                                      <PauseCircle className="w-3 h-3 text-amber-600" />
                                      <span>Pause</span>
                                    </>
                                  ) : (
                                    <>
                                      <PlayCircle className="w-3 h-3 text-emerald-600" />
                                      <span>Activate</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(row)}
                                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#0F2D56] hover:bg-[#193d70] text-[#F3E5AB] text-[11px] font-semibold cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>Edit</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="md:hidden space-y-3">
                    {partners.map((row) => (
                      <div
                        key={row.id}
                        className="rounded-2xl border border-[#D4AF37]/30 bg-white p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-[#0F2D56] truncate">{row.name}</p>
                            <p className="text-[11px] text-[#4A5B78] truncate">{row.email}</p>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border shrink-0 ${
                              badgeClasses[row.status] || 'bg-[#FAF9F6]'
                            }`}
                          >
                            {row.status}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FAF9F6] rounded-xl p-2.5 text-xs">
                          <span className="font-mono font-bold text-[#8A6410]">{row.promoCode}</span>
                          <span className="text-[#4A5B78]">
                            {Number((row.discountBps / 100).toFixed(2))}% off ·{' '}
                            <strong className="text-emerald-700">
                              {Number((row.commissionBps / 100).toFixed(2))}% comm
                            </strong>
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div>
                            <span className="text-[10px] text-[#4A5B78] block">Sales ({row.totalOrders})</span>
                            <span className="font-bold text-[#0F2D56]">{fmt(row.totalSalesMinor)}</span>
                          </div>
                          <div className="text-right">
                            <span className="text-[10px] text-[#4A5B78] block">Wallet Avail</span>
                            <span className="font-bold text-emerald-700">{fmt(row.walletAvailableMinor)}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-2 border-t border-[#D4AF37]/15">
                          <button
                            type="button"
                            onClick={() => void openActivityModal(row)}
                            className="flex-1 py-1.5 rounded-full border border-[#D4AF37]/40 text-xs font-semibold text-[#0F2D56]"
                          >
                            Activity
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setStatusConfirm({
                                row,
                                nextStatus: row.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE',
                              })
                            }
                            className="flex-1 py-1.5 rounded-full border border-[#D4AF37]/40 text-xs font-semibold text-[#0F2D56]"
                          >
                            {row.status === 'ACTIVE' ? 'Pause' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(row)}
                            className="flex-1 py-1.5 rounded-full bg-[#0F2D56] text-[#F3E5AB] text-xs font-bold"
                          >
                            Edit
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* SUB-TAB 2: REFERRAL SALES */}
          {subTab === 'sales' && (
            <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-5 space-y-4 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
              <div className="flex flex-wrap gap-3 items-center justify-between">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-[#B58E24] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={salesSearch}
                    onChange={(e) => setSalesSearch(e.target.value)}
                    placeholder="Search order #, promo code, customer, template, partner…"
                    className="w-full pl-10 pr-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
                  />
                </div>
                <select
                  value={salesPartnerId}
                  onChange={(e) => setSalesPartnerId(e.target.value)}
                  className="px-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
                >
                  <option value="ALL">All Partners</option>
                  {partners.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.promoCode})
                    </option>
                  ))}
                </select>
                <select
                  value={salesStatus}
                  onChange={(e) => setSalesStatus(e.target.value)}
                  className="px-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="CREDITED">Credited</option>
                  <option value="PENDING">Pending</option>
                  <option value="REVERSED">Reversed</option>
                </select>
              </div>

              {sales.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#4A5B78] border border-dashed border-[#D4AF37]/40 bg-[#FAF9F6]/60 rounded-xl">
                  No promo-attributed referral sales recorded yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#D4AF37]/25 bg-[#FAF9F6] text-[10px] uppercase tracking-wider text-[#4A5B78]">
                      <tr>
                        <th className="py-3.5 px-3">Order &amp; Date</th>
                        <th className="py-3.5 px-3">Partner / Code</th>
                        <th className="py-3.5 px-3">Customer Details</th>
                        <th className="py-3.5 px-3">Template</th>
                        <th className="py-3.5 px-3 text-right">Original</th>
                        <th className="py-3.5 px-3 text-right">Discount</th>
                        <th className="py-3.5 px-3 text-right">Final Paid</th>
                        <th className="py-3.5 px-3 text-right">Commission</th>
                        <th className="py-3.5 px-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D4AF37]/15">
                      {sales.map((s) => (
                        <tr key={s.id} className="hover:bg-[#FAF9F6]/80 transition-colors">
                          <td className="py-3.5 px-3">
                            <div className="font-mono font-bold text-[#0F2D56]">{s.orderNumber}</div>
                            <div className="text-[11px] text-[#4A5B78]">
                              {new Date(s.orderDate).toLocaleString()}
                            </div>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="font-semibold text-[#0F2D56]">{s.partnerName}</div>
                            <span className="font-mono text-[10px] font-bold text-[#8A6410]">
                              {s.promoCode}
                            </span>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="text-[#0F2D56] font-medium">{s.customerName}</div>
                            <div className="text-[11px] text-[#4A5B78]">{s.customerEmail}</div>
                            {s.customerPhone && (
                              <div className="text-[10px] text-[#4A5B78]/80">{s.customerPhone}</div>
                            )}
                          </td>
                          <td className="py-3.5 px-3 text-[#0F2D56] font-medium">{s.templateName}</td>
                          <td className="py-3.5 px-3 text-right text-[#4A5B78]">
                            {fmt(s.originalAmountMinor, s.currency)}
                          </td>
                          <td className="py-3.5 px-3 text-right text-[#8A6410] font-medium">
                            -{fmt(s.discountAmountMinor, s.currency)}
                          </td>
                          <td className="py-3.5 px-3 text-right font-semibold text-[#0F2D56]">
                            {fmt(s.finalPaidMinor, s.currency)}
                          </td>
                          <td className="py-3.5 px-3 text-right font-bold text-emerald-700">
                            {fmt(s.commissionAmountMinor, s.currency)}
                          </td>
                          <td className="py-3.5 px-3 text-right">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                                badgeClasses[s.commissionStatus] || 'bg-[#FAF9F6] text-[#4A5B78] border-[#D4AF37]/30'
                              }`}
                            >
                              {s.commissionStatus}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB 3: MANUAL PAYOUT REQUESTS */}
          {subTab === 'withdrawals' && (
            <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-5 space-y-4 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-serif font-bold text-[#0F2D56]">
                    Manual GPay / UPI Withdrawal Queue &amp; Payout History
                  </h3>
                  <p className="text-xs text-[#4A5B78]">
                    Transfer manually via Google Pay using the partner&apos;s registered UPI ID, then record the UTR reference below.
                  </p>
                </div>
                <select
                  value={wdStatus}
                  onChange={(e) => setWdStatus(e.target.value)}
                  className="px-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
                >
                  <option value="ALL">All Requests</option>
                  <option value="PENDING">Pending Approval</option>
                  <option value="APPROVED">Approved (Ready to Transfer)</option>
                  <option value="PAID">Paid</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </div>

              {withdrawals.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#4A5B78] border border-dashed border-[#D4AF37]/40 bg-[#FAF9F6]/60 rounded-xl">
                  No withdrawal requests matching this filter.
                </div>
              ) : (
                <div className="space-y-3">
                  {withdrawals.map((w) => (
                    <div
                      key={w.id}
                      className="rounded-2xl border border-[#D4AF37]/30 bg-[#FAF9F6]/80 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-[#D4AF37]/60 transition-colors"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#8A6410]">
                            {w.requestNumber}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                              badgeClasses[w.status] || 'bg-[#FAF9F6] text-[#4A5B78] border-[#D4AF37]/30'
                            }`}
                          >
                            {w.status}
                          </span>
                          <span className="text-[11px] text-[#4A5B78]">
                            Requested {new Date(w.createdAt).toLocaleString()}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-baseline gap-3">
                          <span className="text-xl font-serif font-bold text-[#0F2D56] tabular-nums">
                            {fmt(w.amountMinor, w.currency)}
                          </span>
                          <span className="text-xs font-semibold text-[#0F2D56]">
                            {w.partner.user.name} ({w.partner.promoCode})
                          </span>
                          <span className="text-[11px] text-[#4A5B78]">
                            {w.partner.user.email}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="text-[#4A5B78]">UPI ID:</span>
                          <span className="font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg">
                            {w.upiId}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyText(`upi:${w.id}`, w.upiId)}
                            className="text-[11px] text-[#8A6410] hover:underline font-semibold cursor-pointer"
                          >
                            {copiedKey === `upi:${w.id}` ? 'Copied!' : 'Copy UPI'}
                          </button>
                        </div>

                        {w.utrReference && (
                          <p className="text-xs text-emerald-700">
                            UTR: <strong className="font-mono">{w.utrReference}</strong>
                            {w.paymentNotes ? ` · ${w.paymentNotes}` : ''}
                            {w.processedByAdmin
                              ? ` · Processed by ${w.processedByAdmin.name}`
                              : ''}
                          </p>
                        )}
                        {w.rejectionReason && (
                          <p className="text-xs text-rose-700 font-medium">
                            Rejected: {w.rejectionReason}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2 shrink-0">
                        {w.status === 'PENDING' && (
                          <button
                            type="button"
                            disabled={actionBusyId === w.id}
                            onClick={() => void handleApproveWithdrawal(w)}
                            className="px-4 py-2 rounded-full bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-bold cursor-pointer"
                          >
                            Approve
                          </button>
                        )}
                        {(w.status === 'PENDING' || w.status === 'APPROVED') && (
                          <>
                            <button
                              type="button"
                              disabled={actionBusyId === w.id}
                              onClick={() => {
                                setModalError('');
                                setUtrInput('');
                                setPaymentNotesInput('');
                                setMarkPaidTarget(w);
                              }}
                              className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm cursor-pointer"
                            >
                              Mark Paid (UTR)
                            </button>
                            <button
                              type="button"
                              disabled={actionBusyId === w.id}
                              onClick={() => {
                                setModalError('');
                                setRejectReasonInput('');
                                setRejectTarget(w);
                              }}
                              className="px-4 py-2 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB 4: ADMIN NOTIFICATIONS LOG */}
          {subTab === 'notifications' && (
            <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-5 space-y-4 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-serif font-bold text-[#0F2D56]">
                    Email &amp; WhatsApp Admin Alerts History
                  </h3>
                  <p className="text-xs text-[#4A5B78]">
                    Audit log of automated Email and WhatsApp dispatches triggered on partner promo sales and withdrawal requests.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void fetchNotifications()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-[#FAF9F6] border border-[#D4AF37]/40 text-[#0F2D56] text-xs font-semibold cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3 text-[#B58E24]" />
                  <span>Refresh</span>
                </button>
              </div>

              {notifications.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#4A5B78] border border-dashed border-[#D4AF37]/40 bg-[#FAF9F6]/60 rounded-xl">
                  No admin notifications logged yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl border border-[#D4AF37]/30 bg-[#FAF9F6]/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#F3E5AB]/55 text-[#8A6410] border border-[#D4AF37]/40 font-mono text-[10px] font-bold">
                            {n.channel}
                          </span>
                          <span className="text-xs font-bold text-[#0F2D56]">{n.subject}</span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                              badgeClasses[n.status] || 'bg-[#FAF9F6] text-[#4A5B78] border-[#D4AF37]/30'
                            }`}
                          >
                            {n.status}
                          </span>
                        </div>
                        <p className="text-xs text-[#4A5B78]">{n.messagePreview}</p>
                        <p className="text-[11px] text-[#4A5B78]/85">
                          To: {n.recipient} · {new Date(n.createdAt).toLocaleString()}
                          {n.errorMessage ? ` · ${n.errorMessage}` : ''}
                        </p>
                      </div>

                      {n.deepLinkUrl && (
                        <a
                          href={n.deepLinkUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-bold"
                        >
                          <span>Open WhatsApp Link</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Partner Activity & Detail Modal */}
      {activityOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2D56]/45 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Partner Profile and Activity"
        >
          <div className="bg-[#FFFDF9] border border-[#D4AF37]/45 rounded-3xl p-6 w-full max-w-2xl space-y-5 shadow-[0_24px_60px_-15px_rgba(15,45,86,0.28)] my-auto max-h-[90vh] overflow-y-auto animate-scaleIn">
            <div className="flex items-center justify-between border-b border-[#D4AF37]/25 pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#B58E24]">
                  Partner Profile &amp; Activity
                </p>
                <h3 className="text-lg font-serif font-bold text-[#0F2D56]">
                  {activityDetail?.partner?.name || 'Loading Partner…'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActivityOpen(false)}
                className="p-1.5 rounded-lg text-[#4A5B78] hover:text-[#0F2D56] hover:bg-[#FAF9F6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activityLoading || !activityDetail ? (
              <div className="py-10 text-center text-xs text-[#4A5B78]">Loading partner activity…</div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-xl bg-[#FAF9F6] border border-[#D4AF37]/25 p-3">
                    <span className="text-[10px] text-[#4A5B78] block">Promo Code</span>
                    <span className="font-mono font-bold text-[#8A6410]">{activityDetail.partner.promoCode}</span>
                  </div>
                  <div className="rounded-xl bg-[#FAF9F6] border border-[#D4AF37]/25 p-3">
                    <span className="text-[10px] text-[#4A5B78] block">Available Wallet</span>
                    <span className="font-bold text-emerald-700">{fmt(activityDetail.partner.walletAvailableMinor)}</span>
                  </div>
                  <div className="rounded-xl bg-[#FAF9F6] border border-[#D4AF37]/25 p-3">
                    <span className="text-[10px] text-[#4A5B78] block">Total Earned</span>
                    <span className="font-bold text-[#0F2D56]">{fmt(activityDetail.partner.totalEarnedMinor)}</span>
                  </div>
                  <div className="rounded-xl bg-[#FAF9F6] border border-[#D4AF37]/25 p-3">
                    <span className="text-[10px] text-[#4A5B78] block">Paid Out</span>
                    <span className="font-bold text-[#0F2D56]">{fmt(activityDetail.partner.walletPaidOutMinor)}</span>
                  </div>
                </div>

                {activityDetail.partner.notes && (
                  <div className="rounded-xl bg-[#FAF9F6] border border-[#D4AF37]/25 px-3.5 py-2.5 text-xs text-[#4A5B78]">
                    <strong className="text-[#0F2D56]">Notes:</strong> {activityDetail.partner.notes}
                  </div>
                )}

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#4A5B78] mb-2">
                    Recent Referral Sales ({activityDetail.commissions.length})
                  </h4>
                  {activityDetail.commissions.length === 0 ? (
                    <p className="text-xs text-[#4A5B78] italic">No sales attributed yet.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                      {activityDetail.commissions.map((c) => (
                        <div
                          key={c.id}
                          className="rounded-xl border border-[#D4AF37]/20 bg-white px-3 py-2 flex items-center justify-between text-xs"
                        >
                          <div>
                            <span className="font-mono font-bold text-[#0F2D56]">{c.orderNumber}</span> ·{' '}
                            <span>{c.templateName}</span>
                            <span className="text-[11px] text-[#4A5B78] block">Buyer: {c.customerName}</span>
                          </div>
                          <div className="text-right">
                            <span className="font-bold text-emerald-700 block">
                              {fmt(c.commissionAmountMinor, c.currency)}
                            </span>
                            <span className="text-[10px] uppercase font-semibold text-[#4A5B78]">
                              {c.commissionStatus}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#4A5B78] mb-2">
                    Withdrawal History ({activityDetail.withdrawals.length})
                  </h4>
                  {activityDetail.withdrawals.length === 0 ? (
                    <p className="text-xs text-[#4A5B78] italic">No withdrawal requests submitted yet.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                      {activityDetail.withdrawals.map((w) => (
                        <div
                          key={w.id}
                          className="rounded-xl border border-[#D4AF37]/20 bg-white px-3 py-2 flex items-center justify-between text-xs"
                        >
                          <div>
                            <span className="font-mono font-bold text-[#0F2D56]">{w.requestNumber}</span> ·{' '}
                            <span className="font-mono text-[#4A5B78]">{w.upiId}</span>
                            {w.utrReference && (
                              <span className="block text-[10px] text-emerald-700">UTR: {w.utrReference}</span>
                            )}
                          </div>
                          <div className="text-right">
                            <span className="font-bold text-[#0F2D56] block">
                              {fmt(w.amountMinor, w.currency)}
                            </span>
                            <span className="text-[10px] uppercase font-semibold text-[#4A5B78]">{w.status}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Partner Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2D56]/45 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={editingRow ? `Edit Partner: ${editingRow.name}` : 'Create Partner Account'}
        >
          <form
            onSubmit={handleSavePartner}
            className="bg-[#FFFDF9] border border-[#D4AF37]/45 rounded-3xl p-6 w-full max-w-lg space-y-4 shadow-[0_24px_60px_-15px_rgba(15,45,86,0.28)] my-auto animate-scaleIn"
          >
            <div className="flex items-center justify-between border-b border-[#D4AF37]/25 pb-3">
              <div>
                <h3 className="text-lg font-serif font-bold text-[#0F2D56]">
                  {editingRow ? `Edit Partner: ${editingRow.name}` : 'Create Partner Account'}
                </h3>
                <p className="text-[11px] text-[#4A5B78]">
                  Assign login credentials, unique promo code, customer discount %, and partner commission %.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1.5 rounded-lg text-[#4A5B78] hover:text-[#0F2D56] hover:bg-[#FAF9F6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">Partner Name *</label>
                <input
                  type="text"
                  required
                  value={formState.name}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    setFormState((prev) => ({
                      ...prev,
                      name: nextName,
                      promoCode:
                        !editingRow && !promoManuallyEdited
                          ? suggestPartnerPromoCode(
                              nextName,
                              Number(prev.discountPercent) || 20
                            )
                          : prev.promoCode,
                    }));
                  }}
                  placeholder="Ansh Verma"
                  className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">Partner Promo Code *</label>
                <input
                  type="text"
                  required
                  value={formState.promoCode}
                  onChange={(e) => {
                    setPromoManuallyEdited(true);
                    setFormState({ ...formState, promoCode: e.target.value.toUpperCase() });
                  }}
                  placeholder="ANSH20"
                  className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#8A6410] font-mono font-bold focus:outline-none focus:border-[#B58E24]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">Partner Email *</label>
                <input
                  type="email"
                  required
                  disabled={Boolean(editingRow)}
                  value={formState.email}
                  onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                  placeholder="partner@example.in"
                  className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] disabled:opacity-60 focus:outline-none focus:border-[#B58E24]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">
                  {editingRow ? 'Reset Password (optional)' : 'Initial Password *'}
                </label>
                <input
                  type="password"
                  required={!editingRow}
                  value={formState.password}
                  onChange={(e) => setFormState({ ...formState, password: e.target.value })}
                  placeholder={editingRow ? 'Leave blank to keep unchanged' : 'Min 8 chars (Aa1...)'}
                  className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">Customer Disc %</label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  step="0.5"
                  value={formState.discountPercent}
                  onChange={(e) => setFormState({ ...formState, discountPercent: e.target.value })}
                  className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">Commission %</label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  step="0.5"
                  value={formState.commissionPercent}
                  onChange={(e) =>
                    setFormState({ ...formState, commissionPercent: e.target.value })
                  }
                  className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">Account Status</label>
                <select
                  value={formState.status}
                  onChange={(e) =>
                    setFormState({
                      ...formState,
                      status: e.target.value as 'ACTIVE' | 'PAUSED' | 'SUSPENDED',
                    })
                  }
                  className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="PAUSED">PAUSED</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">Social / Brand Handle</label>
                <input
                  type="text"
                  value={formState.socialHandle}
                  onChange={(e) => setFormState({ ...formState, socialHandle: e.target.value })}
                  placeholder="@studiopartner"
                  className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">UPI ID (optional)</label>
                <input
                  type="text"
                  value={formState.upiId}
                  onChange={(e) => setFormState({ ...formState, upiId: e.target.value })}
                  placeholder="partner@okaxis"
                  className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] font-mono focus:outline-none focus:border-[#B58E24]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">Phone Number</label>
                <input
                  type="text"
                  value={formState.phone}
                  onChange={(e) => setFormState({ ...formState, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">Internal Notes</label>
                <input
                  type="text"
                  value={formState.notes}
                  onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
                  placeholder="Wedding Planner Partner Q4"
                  className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
                />
              </div>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="flex-1 py-2.5 rounded-full bg-white hover:bg-[#FAF9F6] border border-[#D4AF37]/40 text-xs font-bold text-[#0F2D56] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={formSaving}
                className="flex-1 py-2.5 rounded-full bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] hover:brightness-105 text-[#0F2D56] border border-[#F3E5AB] shadow-sm text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {formSaving
                  ? 'Saving…'
                  : editingRow
                  ? 'Save Partner Changes'
                  : 'Create Partner Account'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Mark Paid Modal (GPay UTR & Notes) */}
      {markPaidTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2D56]/45 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Manual GPay / UPI Payout"
        >
          <form
            onSubmit={handleConfirmMarkPaid}
            className="bg-[#FFFDF9] border border-[#D4AF37]/45 rounded-3xl p-6 w-full max-w-md space-y-4 shadow-[0_24px_60px_-15px_rgba(15,45,86,0.28)] animate-scaleIn"
          >
            <div className="flex items-center justify-between border-b border-[#D4AF37]/25 pb-3">
              <div>
                <h3 className="text-base font-serif font-bold text-[#0F2D56]">
                  Confirm Manual GPay / UPI Payout
                </h3>
                <p className="text-xs text-[#4A5B78]">
                  {markPaidTarget.requestNumber} ·{' '}
                  <strong className="text-emerald-700">
                    {fmt(markPaidTarget.amountMinor, markPaidTarget.currency)}
                  </strong>{' '}
                  to <span className="font-mono font-semibold text-[#0F2D56]">{markPaidTarget.upiId}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMarkPaidTarget(null)}
                className="p-1.5 rounded-lg text-[#4A5B78] hover:text-[#0F2D56] hover:bg-[#FAF9F6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium">
                {modalError}
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">
                GPay / UPI UTR / Transaction Reference *
              </label>
              <input
                type="text"
                required
                value={utrInput}
                onChange={(e) => setUtrInput(e.target.value)}
                placeholder="e.g. 432918273645"
                className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] font-mono focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">
                Payment Notes (optional)
              </label>
              <textarea
                rows={2}
                value={paymentNotesInput}
                onChange={(e) => setPaymentNotesInput(e.target.value)}
                placeholder="Transferred via GPay"
                className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setMarkPaidTarget(null)}
                className="flex-1 py-2.5 rounded-full bg-white hover:bg-[#FAF9F6] border border-[#D4AF37]/40 text-xs font-bold text-[#0F2D56] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusyId === markPaidTarget.id}
                className="flex-1 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50 shadow-sm cursor-pointer"
              >
                {actionBusyId === markPaidTarget.id ? 'Recording…' : 'Mark as Paid'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reject Withdrawal Modal */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2D56]/45 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Reject Withdrawal Request"
        >
          <form
            onSubmit={handleConfirmReject}
            className="bg-[#FFFDF9] border border-[#D4AF37]/45 rounded-3xl p-6 w-full max-w-md space-y-4 shadow-[0_24px_60px_-15px_rgba(15,45,86,0.28)] animate-scaleIn"
          >
            <div className="flex items-center justify-between border-b border-[#D4AF37]/25 pb-3">
              <div>
                <h3 className="text-base font-serif font-bold text-[#0F2D56]">Reject Withdrawal Request</h3>
                <p className="text-xs text-[#4A5B78]">
                  {rejectTarget.requestNumber} ·{' '}
                  {fmt(rejectTarget.amountMinor, rejectTarget.currency)} (releases reserved balance back to wallet)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="p-1.5 rounded-lg text-[#4A5B78] hover:text-[#0F2D56] hover:bg-[#FAF9F6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium">
                {modalError}
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">
                Rejection Reason *
              </label>
              <textarea
                rows={3}
                required
                value={rejectReasonInput}
                onChange={(e) => setRejectReasonInput(e.target.value)}
                placeholder="e.g. UPI ID verification failed / Invalid VPA"
                className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="flex-1 py-2.5 rounded-full bg-white hover:bg-[#FAF9F6] border border-[#D4AF37]/40 text-xs font-bold text-[#0F2D56] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusyId === rejectTarget.id}
                className="flex-1 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50 shadow-sm cursor-pointer"
              >
                {actionBusyId === rejectTarget.id ? 'Rejecting…' : 'Confirm Reject'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Quick Status Toggle Confirmation */}
      <ConfirmModal
        open={statusConfirm !== null}
        title={
          statusConfirm?.nextStatus === 'PAUSED'
            ? 'Pause Partner Promo Code?'
            : 'Activate Partner Account?'
        }
        message={
          statusConfirm?.nextStatus === 'PAUSED'
            ? `Pausing ${statusConfirm.row.name} will temporarily deactivate promo code ${statusConfirm.row.promoCode} at checkout until reactivated.`
            : `Activating ${statusConfirm?.row.name} will enable their partner login and promo code ${statusConfirm?.row.promoCode}.`
        }
        confirmLabel={statusConfirm?.nextStatus === 'PAUSED' ? 'Pause Partner' : 'Activate Partner'}
        variant={statusConfirm?.nextStatus === 'PAUSED' ? 'warning' : 'info'}
        onCancel={() => setStatusConfirm(null)}
        onConfirm={() => void handleConfirmQuickStatus()}
      />
    </div>
  );
}

