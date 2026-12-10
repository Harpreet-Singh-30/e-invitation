import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  formatMinorCurrency,
  isValidUpiId,
  suggestInfluencerPromoCode,
  type SupportedCurrency,
} from '@invitehub/shared';
import { api } from '../../lib/api';

interface AdminInfluencersPanelProps {
  onNotify: (msg: string) => void;
}

interface InfluencerSummaryDto {
  totalInfluencers: number;
  activeInfluencers: number;
  totalSalesMinor: number;
  totalCommissionsMinor: number;
  pendingWithdrawalsCount: number;
  totalPaidOutMinor: number;
}

interface InfluencerDirectoryRow {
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
  influencerId: string;
  influencerName: string;
  influencerEmail: string;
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
  influencer: {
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

type SubTab = 'directory' | 'sales' | 'withdrawals' | 'notifications';

const fmt = (minor: number, currency: SupportedCurrency = 'INR') =>
  formatMinorCurrency(minor, currency);

const badgeClasses: Record<string, string> = {
  ACTIVE: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  PAUSED: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
  SUSPENDED: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
  CREDITED: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  PENDING: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
  REVERSED: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
  APPROVED: 'bg-sky-500/10 text-sky-300 border-sky-500/30',
  PAID: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  REJECTED: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
  SENT: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  FAILED: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
  SKIPPED_NOT_CONFIGURED: 'bg-slate-700/60 text-slate-300 border-slate-600',
};

export default function AdminInfluencersPanel({ onNotify }: AdminInfluencersPanelProps) {
  const [subTab, setSubTab] = useState<SubTab>('directory');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;
  const didMountDirRef = useRef(false);
  const didMountSalesRef = useRef(false);
  const didMountWdRef = useRef(false);

  const [summary, setSummary] = useState<InfluencerSummaryDto | null>(null);
  const [influencers, setInfluencers] = useState<InfluencerDirectoryRow[]>([]);
  const [sales, setSales] = useState<ReferralSaleRow[]>([]);
  const [withdrawals, setWithdrawals] = useState<AdminWithdrawalRow[]>([]);
  const [notifications, setNotifications] = useState<AdminNotificationRow[]>([]);

  const [dirSearch, setDirSearch] = useState('');
  const [dirStatus, setDirStatus] = useState('ALL');
  const [salesSearch, setSalesSearch] = useState('');
  const [salesStatus, setSalesStatus] = useState('ALL');
  const [wdStatus, setWdStatus] = useState('ALL');
  const [copiedUpiId, setCopiedUpiId] = useState<string | null>(null);

  // Create/Edit Influencer Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<InfluencerDirectoryRow | null>(null);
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

  // Mark Paid / Reject Modal
  const [markPaidTarget, setMarkPaidTarget] = useState<AdminWithdrawalRow | null>(null);
  const [utrInput, setUtrInput] = useState('');
  const [paymentNotesInput, setPaymentNotesInput] = useState('');
  const [rejectTarget, setRejectTarget] = useState<AdminWithdrawalRow | null>(null);
  const [rejectReasonInput, setRejectReasonInput] = useState('');
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [modalError, setModalError] = useState('');

  const fetchDirectory = useCallback(async (search = dirSearch, status = dirStatus) => {
    const res = await api.get('/api/admin/influencers', {
      params: { search: search || undefined, status },
    });
    setInfluencers(res.data.influencers || []);
    setSummary(res.data.summary || null);
  }, [dirSearch, dirStatus]);

  const fetchSales = useCallback(async (search = salesSearch, status = salesStatus) => {
    const res = await api.get('/api/admin/influencers/sales', {
      params: { search: search || undefined, status },
    });
    setSales(res.data.sales || []);
  }, [salesSearch, salesStatus]);

  const fetchWithdrawals = useCallback(async (status = wdStatus) => {
    const res = await api.get('/api/admin/influencers/withdrawals', {
      params: { status },
    });
    setWithdrawals(res.data.withdrawals || []);
  }, [wdStatus]);

  const fetchNotifications = useCallback(async () => {
    const res = await api.get('/api/admin/influencers/notifications');
    setNotifications(res.data.notifications || []);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [dirRes, salesRes, wdRes, notifRes] = await Promise.all([
        api.get('/api/admin/influencers', { params: { status: 'ALL' } }),
        api.get('/api/admin/influencers/sales', { params: { status: 'ALL' } }),
        api.get('/api/admin/influencers/withdrawals', { params: { status: 'ALL' } }),
        api.get('/api/admin/influencers/notifications'),
      ]);
      setInfluencers(dirRes.data.influencers || []);
      setSummary(dirRes.data.summary || null);
      setSales(salesRes.data.sales || []);
      setWithdrawals(wdRes.data.withdrawals || []);
      setNotifications(notifRes.data.notifications || []);
    } catch (err: any) {
      const msg = err.response?.data?.message || err.response?.data?.error || 'Failed to load influencer program data';
      setLoadError(msg);
      onNotifyRef.current(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Debounced per-tab filter reloads (never re-trigger all 4 tabs or depend on onNotify)
  useEffect(() => {
    if (!didMountDirRef.current) {
      didMountDirRef.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      void fetchDirectory(dirSearch, dirStatus).catch((err: any) => {
        onNotifyRef.current(err.response?.data?.message || 'Failed to filter influencers');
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
      void fetchSales(salesSearch, salesStatus).catch((err: any) => {
        onNotifyRef.current(err.response?.data?.message || 'Failed to filter referral sales');
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [salesSearch, salesStatus, fetchSales]);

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

  const openEditModal = (row: InfluencerDirectoryRow) => {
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

  const handleSaveInfluencer = async (e: FormEvent) => {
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
        await api.put(`/api/admin/influencers/${editingRow.id}`, payload);
        onNotify(`Updated influencer partner ${payload.name} (${payload.promoCode})`);
      } else {
        payload.email = formState.email.trim().toLowerCase();
        payload.password = formState.password;
        await api.post('/api/admin/influencers', payload);
        onNotify(`Created influencer partner ${payload.name} with code ${payload.promoCode}`);
      }

      setFormOpen(false);
      await fetchDirectory();
    } catch (err: any) {
      setFormError(err.response?.data?.message || 'Failed to save influencer account');
    } finally {
      setFormSaving(false);
    }
  };

  const handleCopyUpi = async (id: string, upi: string) => {
    try {
      await navigator.clipboard.writeText(upi);
      setCopiedUpiId(id);
      window.setTimeout(() => setCopiedUpiId(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleApproveWithdrawal = async (row: AdminWithdrawalRow) => {
    setActionBusyId(row.id);
    try {
      await api.post(`/api/admin/influencers/withdrawals/${row.id}/approve`);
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
      setModalError('Provide a short rejection reason for the influencer.');
      return;
    }

    setActionBusyId(rejectTarget.id);
    try {
      await api.post(`/api/admin/influencers/withdrawals/${rejectTarget.id}/reject`, {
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
      await api.post(`/api/admin/influencers/withdrawals/${markPaidTarget.id}/mark-paid`, {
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
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Total Influencers
            </p>
            <p className="text-2xl font-black text-white mt-1">{summary.totalInfluencers}</p>
            <p className="text-[11px] text-emerald-400">{summary.activeInfluencers} active</p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Referral Sales
            </p>
            <p className="text-xl font-black text-white mt-1">{fmt(summary.totalSalesMinor)}</p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Total Commission
            </p>
            <p className="text-xl font-black text-amber-400 mt-1">
              {fmt(summary.totalCommissionsMinor ?? 0)}
            </p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Payout Queue
            </p>
            <p className="text-2xl font-black text-sky-400 mt-1">
              {summary.pendingWithdrawalsCount ?? 0}
            </p>
            <p className="text-[11px] text-slate-400">Pending / Approved</p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 col-span-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Total Paid Out via Manual GPay / UPI
            </p>
            <p className="text-2xl font-black text-emerald-400 mt-1">
              {fmt(summary.totalPaidOutMinor ?? 0)}
            </p>
          </div>
        </div>
      )}

      {/* Sub-Tabs & Actions Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-2xl p-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'directory', label: `Partners (${influencers.length})` },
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
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                subTab === t.id
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-950 text-slate-300 hover:bg-slate-800 border border-slate-800'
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
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 text-xs font-semibold transition"
          >
            🔄 Refresh
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition"
          >
            + Create Influencer Account
          </button>
        </div>
      </div>

      {loadError && !loading && (
        <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs text-rose-300">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-semibold shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-400">
          Loading influencer workspace…
        </div>
      ) : (
        <>
          {/* SUB-TAB 1: DIRECTORY */}
          {subTab === 'directory' && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap gap-3 items-center justify-between">
                <input
                  type="text"
                  value={dirSearch}
                  onChange={(e) => setDirSearch(e.target.value)}
                  placeholder="Search by name, email, promo code, handle…"
                  className="flex-1 min-w-[220px] px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                />
                <select
                  value={dirStatus}
                  onChange={(e) => setDirStatus(e.target.value)}
                  className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="PAUSED">Paused</option>
                  <option value="SUSPENDED">Suspended</option>
                </select>
              </div>

              {influencers.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-xl">
                  No influencer accounts found. Click &ldquo;+ Create Influencer Account&rdquo; above to add your first creator partner.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="py-3 pr-4">Influencer</th>
                        <th className="py-3 pr-4">Promo &amp; Rates</th>
                        <th className="py-3 pr-4 text-right">Sales / Orders</th>
                        <th className="py-3 pr-4 text-right">Wallet (Avail / Paid)</th>
                        <th className="py-3 pr-4">UPI ID</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {influencers.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-800/40">
                          <td className="py-3.5 pr-4">
                            <div className="font-bold text-white">{row.name}</div>
                            <div className="text-[11px] text-slate-400">{row.email}</div>
                            {row.socialHandle && (
                              <div className="text-[10px] text-amber-300">{row.socialHandle}</div>
                            )}
                          </td>
                          <td className="py-3.5 pr-4">
                            <span className="font-mono font-bold text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded">
                              {row.promoCode}
                            </span>
                            <div className="text-[11px] text-slate-400 mt-1">
                              {Number((row.discountBps / 100).toFixed(2))}% off ·{' '}
                              <span className="text-emerald-400">
                                {Number((row.commissionBps / 100).toFixed(2))}% comm
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 pr-4 text-right">
                            <div className="font-semibold text-white">
                              {fmt(row.totalSalesMinor)}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {row.totalOrders} orders
                            </div>
                          </td>
                          <td className="py-3.5 pr-4 text-right">
                            <div className="font-bold text-emerald-400">
                              {fmt(row.walletAvailableMinor)} avail
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {fmt(row.walletPaidOutMinor)} paid
                              {row.walletPendingReserveMinor > 0
                                ? ` · ${fmt(row.walletPendingReserveMinor)} reserved`
                                : ''}
                            </div>
                          </td>
                          <td className="py-3.5 pr-4 font-mono text-[11px] text-slate-300">
                            {row.upiId || <span className="text-slate-500">Not set</span>}
                          </td>
                          <td className="py-3.5 pr-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                                badgeClasses[row.status] || 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>
                          <td className="py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => openEditModal(row)}
                              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold"
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB 2: REFERRAL SALES */}
          {subTab === 'sales' && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap gap-3 items-center justify-between">
                <input
                  type="text"
                  value={salesSearch}
                  onChange={(e) => setSalesSearch(e.target.value)}
                  placeholder="Search order #, promo code, customer, template, influencer…"
                  className="flex-1 min-w-[220px] px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                />
                <select
                  value={salesStatus}
                  onChange={(e) => setSalesStatus(e.target.value)}
                  className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="CREDITED">Credited</option>
                  <option value="PENDING">Pending</option>
                  <option value="REVERSED">Reversed</option>
                </select>
              </div>

              {sales.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-xl">
                  No promo-attributed referral sales recorded yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="py-3 pr-4">Order &amp; Date</th>
                        <th className="py-3 pr-4">Influencer / Code</th>
                        <th className="py-3 pr-4">Customer Details</th>
                        <th className="py-3 pr-4">Template</th>
                        <th className="py-3 pr-4 text-right">Original</th>
                        <th className="py-3 pr-4 text-right">Discount</th>
                        <th className="py-3 pr-4 text-right">Final Paid</th>
                        <th className="py-3 pr-4 text-right">Commission</th>
                        <th className="py-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {sales.map((s) => (
                        <tr key={s.id} className="hover:bg-slate-800/40">
                          <td className="py-3 pr-4">
                            <div className="font-mono font-bold text-white">{s.orderNumber}</div>
                            <div className="text-[11px] text-slate-400">
                              {new Date(s.orderDate).toLocaleString()}
                            </div>
                          </td>
                          <td className="py-3 pr-4">
                            <div className="font-semibold text-white">{s.influencerName}</div>
                            <span className="font-mono text-[10px] text-amber-400">
                              {s.promoCode}
                            </span>
                          </td>
                          <td className="py-3 pr-4">
                            <div className="text-white font-medium">{s.customerName}</div>
                            <div className="text-[11px] text-slate-400">{s.customerEmail}</div>
                            {s.customerPhone && (
                              <div className="text-[10px] text-slate-500">{s.customerPhone}</div>
                            )}
                          </td>
                          <td className="py-3 pr-4 text-slate-200">{s.templateName}</td>
                          <td className="py-3 pr-4 text-right text-slate-400">
                            {fmt(s.originalAmountMinor, s.currency)}
                          </td>
                          <td className="py-3 pr-4 text-right text-amber-300">
                            -{fmt(s.discountAmountMinor, s.currency)}
                          </td>
                          <td className="py-3 pr-4 text-right font-semibold text-white">
                            {fmt(s.finalPaidMinor, s.currency)}
                          </td>
                          <td className="py-3 pr-4 text-right font-bold text-emerald-400">
                            {fmt(s.commissionAmountMinor, s.currency)}
                          </td>
                          <td className="py-3 text-right">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                                badgeClasses[s.commissionStatus] || 'bg-slate-800 text-slate-300'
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
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Manual GPay / UPI Withdrawal Queue &amp; Payout History
                  </h3>
                  <p className="text-xs text-slate-400">
                    Transfer manually via Google Pay using the registered UPI ID, then record the UTR reference below.
                  </p>
                </div>
                <select
                  value={wdStatus}
                  onChange={(e) => setWdStatus(e.target.value)}
                  className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                >
                  <option value="ALL">All Requests</option>
                  <option value="PENDING">Pending Approval</option>
                  <option value="APPROVED">Approved (Ready to Transfer)</option>
                  <option value="PAID">Paid</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </div>

              {withdrawals.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-xl">
                  No withdrawal requests matching this filter.
                </div>
              ) : (
                <div className="space-y-3">
                  {withdrawals.map((w) => (
                    <div
                      key={w.id}
                      className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-amber-400">
                            {w.requestNumber}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                              badgeClasses[w.status] || 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {w.status}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            Requested {new Date(w.createdAt).toLocaleString()}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-baseline gap-3">
                          <span className="text-xl font-black text-white">
                            {fmt(w.amountMinor, w.currency)}
                          </span>
                          <span className="text-xs font-semibold text-slate-200">
                            {w.influencer.user.name} ({w.influencer.promoCode})
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {w.influencer.user.email}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="text-slate-400">UPI ID:</span>
                          <span className="font-mono font-bold text-emerald-300 bg-slate-900 border border-slate-700 px-2 py-0.5 rounded">
                            {w.upiId}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyUpi(w.id, w.upiId)}
                            className="text-[11px] text-amber-400 hover:underline font-semibold"
                          >
                            {copiedUpiId === w.id ? 'Copied!' : 'Copy UPI'}
                          </button>
                        </div>

                        {w.utrReference && (
                          <p className="text-xs text-emerald-300">
                            UTR: <strong className="font-mono">{w.utrReference}</strong>
                            {w.paymentNotes ? ` · ${w.paymentNotes}` : ''}
                            {w.processedByAdmin
                              ? ` · Processed by ${w.processedByAdmin.name}`
                              : ''}
                          </p>
                        )}
                        {w.rejectionReason && (
                          <p className="text-xs text-rose-400">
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
                            className="px-3.5 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/30 text-xs font-bold"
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
                              className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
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
                              className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-xs font-bold"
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
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Email &amp; WhatsApp Admin Alerts History
                  </h3>
                  <p className="text-xs text-slate-400">
                    Audit log of automated Email and WhatsApp dispatches triggered on promo code sales and withdrawal requests.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void fetchNotifications()}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
                >
                  Refresh
                </button>
              </div>

              {notifications.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-xl">
                  No admin notifications logged yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-slate-800 text-amber-300 font-mono text-[10px] font-bold">
                            {n.channel}
                          </span>
                          <span className="text-xs font-bold text-white">{n.subject}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              badgeClasses[n.status] || 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {n.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300">{n.messagePreview}</p>
                        <p className="text-[11px] text-slate-500">
                          To: {n.recipient} · {new Date(n.createdAt).toLocaleString()}
                          {n.errorMessage ? ` · ${n.errorMessage}` : ''}
                        </p>
                      </div>

                      {n.deepLinkUrl && (
                        <a
                          href={n.deepLinkUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-300 text-xs font-bold"
                        >
                          Open WhatsApp Link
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

      {/* Create / Edit Influencer Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveInfluencer}
            className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-lg space-y-4 shadow-2xl my-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">
                  {editingRow ? `Edit Partner: ${editingRow.name}` : 'Create Influencer Account'}
                </h3>
                <p className="text-[11px] text-slate-400">
                  Assign login credentials, unique promo code, discount %, and commission %.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="text-slate-400 hover:text-white text-sm px-2 py-1"
              >
                ✕
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-300">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Influencer Name *</label>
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
                          ? suggestInfluencerPromoCode(
                              nextName,
                              Number(prev.discountPercent) || 20
                            )
                          : prev.promoCode,
                    }));
                  }}
                  placeholder="Ansh Verma"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Promo Code *</label>
                <input
                  type="text"
                  required
                  value={formState.promoCode}
                  onChange={(e) => {
                    setPromoManuallyEdited(true);
                    setFormState({ ...formState, promoCode: e.target.value.toUpperCase() });
                  }}
                  placeholder="ANSH20"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-amber-300 font-mono font-bold focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Partner Email *</label>
                <input
                  type="email"
                  required
                  disabled={Boolean(editingRow)}
                  value={formState.email}
                  onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                  placeholder="ansh@creator.in"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white disabled:opacity-60 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  {editingRow ? 'Reset Password (optional)' : 'Initial Password *'}
                </label>
                <input
                  type="password"
                  required={!editingRow}
                  value={formState.password}
                  onChange={(e) => setFormState({ ...formState, password: e.target.value })}
                  placeholder={editingRow ? 'Leave blank to keep unchanged' : 'Min 8 chars (Aa1...)'}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Customer Disc %</label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  step="0.5"
                  value={formState.discountPercent}
                  onChange={(e) => setFormState({ ...formState, discountPercent: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Commission %</label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  step="0.5"
                  value={formState.commissionPercent}
                  onChange={(e) =>
                    setFormState({ ...formState, commissionPercent: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Account Status</label>
                <select
                  value={formState.status}
                  onChange={(e) =>
                    setFormState({
                      ...formState,
                      status: e.target.value as 'ACTIVE' | 'PAUSED' | 'SUSPENDED',
                    })
                  }
                  className="w-full px-2.5 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-amber-500"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="PAUSED">PAUSED</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Social Handle</label>
                <input
                  type="text"
                  value={formState.socialHandle}
                  onChange={(e) => setFormState({ ...formState, socialHandle: e.target.value })}
                  placeholder="@anshcreates"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">UPI ID (optional)</label>
                <input
                  type="text"
                  value={formState.upiId}
                  onChange={(e) => setFormState({ ...formState, upiId: e.target.value })}
                  placeholder="ansh@okaxis"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white font-mono focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Phone Number</label>
                <input
                  type="text"
                  value={formState.phone}
                  onChange={(e) => setFormState({ ...formState, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Internal Notes</label>
                <input
                  type="text"
                  value={formState.notes}
                  onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
                  placeholder="Instagram Reel Q4 Campaign"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={formSaving}
                className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold disabled:opacity-50"
              >
                {formSaving
                  ? 'Saving…'
                  : editingRow
                  ? 'Save Partner Changes'
                  : 'Create Influencer Account'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Mark Paid Modal (GPay UTR & Notes) */}
      {markPaidTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmMarkPaid}
            className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-md space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">
                  Confirm Manual GPay / UPI Payout
                </h3>
                <p className="text-xs text-slate-400">
                  {markPaidTarget.requestNumber} ·{' '}
                  <strong className="text-emerald-400">
                    {fmt(markPaidTarget.amountMinor, markPaidTarget.currency)}
                  </strong>{' '}
                  to <span className="font-mono text-white">{markPaidTarget.upiId}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMarkPaidTarget(null)}
                className="text-slate-400 hover:text-white text-sm px-2"
              >
                ✕
              </button>
            </div>

            {modalError && (
              <div className="p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-300">
                {modalError}
              </div>
            )}

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                GPay / UPI UTR / Transaction Reference *
              </label>
              <input
                type="text"
                required
                value={utrInput}
                onChange={(e) => setUtrInput(e.target.value)}
                placeholder="e.g. 432918273645"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Payment Notes (optional)
              </label>
              <textarea
                rows={2}
                value={paymentNotesInput}
                onChange={(e) => setPaymentNotesInput(e.target.value)}
                placeholder="Transferred via GPay"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setMarkPaidTarget(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-bold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusyId === markPaidTarget.id}
                className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold disabled:opacity-50"
              >
                {actionBusyId === markPaidTarget.id ? 'Recording…' : 'Mark as Paid'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reject Withdrawal Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmReject}
            className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-md space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">Reject Withdrawal Request</h3>
                <p className="text-xs text-slate-400">
                  {rejectTarget.requestNumber} ·{' '}
                  {fmt(rejectTarget.amountMinor, rejectTarget.currency)} (releases reserved balance back to wallet)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="text-slate-400 hover:text-white text-sm px-2"
              >
                ✕
              </button>
            </div>

            {modalError && (
              <div className="p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-300">
                {modalError}
              </div>
            )}

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Rejection Reason *
              </label>
              <textarea
                rows={3}
                required
                value={rejectReasonInput}
                onChange={(e) => setRejectReasonInput(e.target.value)}
                placeholder="e.g. UPI ID verification failed / Invalid VPA"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-bold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusyId === rejectTarget.id}
                className="flex-1 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold disabled:opacity-50"
              >
                {actionBusyId === rejectTarget.id ? 'Rejecting…' : 'Confirm Reject'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

