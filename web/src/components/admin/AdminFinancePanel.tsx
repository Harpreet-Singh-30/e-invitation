import { useEffect, useState } from 'react';
import { formatMinorCurrency, type SupportedCurrency } from '@invitehub/shared';
import { api } from '../../lib/api';

interface Props {
  onNotify: (msg: string) => void;
}

type FinanceSubTab = 'orders' | 'quarantined' | 'refunds' | 'entitlements' | 'audit';

/** Admin Finance Ops & Immutable Audit Log viewer (Orders, Quarantined Captures, Refunds, Waivers, AuditLogs). */
export default function AdminFinancePanel({ onNotify }: Props) {
  const [subTab, setSubTab] = useState<FinanceSubTab>('orders');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [orders, setOrders] = useState<any[]>([]);
  const [quarantined, setQuarantined] = useState<any[]>([]);
  const [refunds, setRefunds] = useState<any[]>([]);
  const [entitlements, setEntitlements] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  const [refundDraft, setRefundDraft] = useState<{
    paymentId: string;
    orderNumber: string;
    currency: SupportedCurrency;
    maxRefundableMinor: number;
    amountMinor: string;
    refundScope: 'FULL_PAYMENT_REFUND' | 'PARTIAL_RETURN' | 'PRICE_ADJUSTMENT_REFUND';
    reason: string;
  } | null>(null);

  const [adjustDraft, setAdjustDraft] = useState<{
    entitlementId: string;
    invitationId: string;
    title: string;
    currency: SupportedCurrency;
    afterRequiredBackingMinor: string;
    adjustmentType: 'SHORTFALL_WAIVER' | 'PROMO_MATCH_WAIVER' | 'ADMIN_BACKING_OVERRIDE';
    reason: string;
  } | null>(null);

  const [auditResourceFilter, setAuditResourceFilter] = useState('');

  const fetchSubTab = async (tab = subTab) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      if (tab === 'orders') {
        const res = await api.get('/api/admin/orders');
        setOrders(res.data.orders || []);
      } else if (tab === 'quarantined') {
        const res = await api.get('/api/admin/payments?quarantined=true');
        setQuarantined(res.data.payments || []);
      } else if (tab === 'refunds') {
        const res = await api.get('/api/admin/refunds');
        setRefunds(res.data.refunds || []);
      } else if (tab === 'entitlements') {
        const res = await api.get('/api/admin/entitlements');
        setEntitlements(res.data.entitlements || []);
      } else if (tab === 'audit') {
        const params: Record<string, string> = {};
        if (auditResourceFilter.trim()) params.resourceType = auditResourceFilter.trim();
        const res = await api.get('/api/admin/audit-logs', { params });
        setAuditLogs(res.data.logs || []);
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Unable to load finance/audit records for your role.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchSubTab(subTab);
  }, [subTab]);

  const handleSubmitRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundDraft) return;
    try {
      const amountMinor = Number(refundDraft.amountMinor);
      await api.post('/api/admin/refunds', {
        paymentId: refundDraft.paymentId,
        amountMinor,
        refundScope: refundDraft.refundScope,
        reason: refundDraft.reason,
        idempotencyKey: `ui-refund:${refundDraft.paymentId}:${Date.now()}`,
      });
      onNotify(`Refund initiated for ${refundDraft.orderNumber}`);
      setRefundDraft(null);
      setSubTab('refunds');
    } catch (err: any) {
      onNotify(err.response?.data?.message || 'Failed to initiate refund');
    }
  };

  const handleSettleRefund = async (refundId: string, succeeded: boolean) => {
    try {
      await api.post(`/api/admin/refunds/${refundId}/settle`, {
        succeeded,
        gatewayRefundId: succeeded ? `rfnd_admin_${Date.now()}` : undefined,
        failureReason: succeeded ? undefined : 'Marked failed by Finance Ops',
      });
      onNotify(`Refund marked ${succeeded ? 'SUCCEEDED' : 'FAILED'}`);
      void fetchSubTab('refunds');
    } catch (err: any) {
      onNotify(err.response?.data?.message || 'Failed to settle refund');
    }
  };

  const handleSubmitAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustDraft) return;
    try {
      await api.post(`/api/admin/entitlements/${adjustDraft.entitlementId}/adjust`, {
        invitationId: adjustDraft.invitationId,
        adjustmentType: adjustDraft.adjustmentType,
        afterRequiredBackingMinor: Number(adjustDraft.afterRequiredBackingMinor),
        reason: adjustDraft.reason,
      });
      onNotify(`Entitlement adjusted for "${adjustDraft.title}"`);
      setAdjustDraft(null);
      void fetchSubTab('entitlements');
    } catch (err: any) {
      onNotify(err.response?.data?.message || 'Failed to apply entitlement adjustment');
    }
  };

  const subTabs: Array<{ id: FinanceSubTab; label: string }> = [
    { id: 'orders', label: 'Orders Ledger' },
    { id: 'quarantined', label: 'Quarantined Captures' },
    { id: 'refunds', label: 'Refunds Queue' },
    { id: 'entitlements', label: 'Entitlement Waivers' },
    { id: 'audit', label: 'Audit Logs' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {subTabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setSubTab(t.id)}
            className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
              subTab === t.id
                ? 'bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] text-[#0F2D56] border border-[#F3E5AB] shadow-sm'
                : 'bg-[#FFFDF9] border border-[#D4AF37]/35 text-[#4A5B78] hover:text-[#0F2D56] hover:border-[#D4AF37]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 font-medium">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-xs text-[#4A5B78] bg-[#FFFDF9] border border-[#D4AF37]/30 rounded-2xl">
          Loading ledger records...
        </div>
      ) : (
        <>
          {subTab === 'orders' && (
            <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl overflow-hidden shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF9F6] text-[#4A5B78] uppercase text-[10px] tracking-wider border-b border-[#D4AF37]/25">
                    <tr>
                      <th className="py-3.5 px-4">Order</th>
                      <th className="py-3.5 px-4">Customer &amp; Invitation</th>
                      <th className="py-3.5 px-4">Total</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D4AF37]/15">
                    {orders.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-[#4A5B78]">
                          No orders found.
                        </td>
                      </tr>
                    ) : (
                      orders.map((o) => {
                        const currency = (o.currency || 'INR') as SupportedCurrency;
                        const refundablePayment = (o.payments || []).find(
                          (p: any) =>
                            p.status === 'CAPTURED' &&
                            p.amountMinor - (p.refundedTotalMinor + p.refundPendingMinor) > 0
                        );
                        const maxRem = refundablePayment
                          ? refundablePayment.amountMinor -
                            (refundablePayment.refundedTotalMinor + refundablePayment.refundPendingMinor)
                          : 0;
                        return (
                          <tr key={o.id} className="hover:bg-[#FAF9F6]/80 transition-colors">
                            <td className="py-3.5 px-4">
                              <p className="font-mono font-bold text-[#0F2D56]">{o.orderNumber}</p>
                              <p className="text-[10px] text-[#4A5B78]">{o.orderType}</p>
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="text-[#0F2D56] font-medium">{o.invitation?.title || '—'}</p>
                              <p className="text-[10px] text-[#4A5B78]">{o.user?.email}</p>
                            </td>
                            <td className="py-3.5 px-4 font-mono text-[#8A6410] font-bold">
                              {formatMinorCurrency(o.totalPayableMinor, currency)}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                  o.status === 'PAID'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : o.status === 'FAILED' || o.status === 'REFUNDED'
                                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                                      : 'bg-[#F3E5AB]/55 text-[#8A6410] border-[#D4AF37]/40'
                                }`}
                              >
                                {o.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              {refundablePayment && (
                                <button
                                  onClick={() =>
                                    setRefundDraft({
                                      paymentId: refundablePayment.id,
                                      orderNumber: o.orderNumber,
                                      currency,
                                      maxRefundableMinor: maxRem,
                                      amountMinor: String(maxRem),
                                      refundScope: 'FULL_PAYMENT_REFUND',
                                      reason: 'Customer support refund',
                                    })
                                  }
                                  className="px-3 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-full text-[10px] font-bold cursor-pointer transition-colors"
                                >
                                  Initiate Refund
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {subTab === 'quarantined' && (
            <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl overflow-hidden shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
              <div className="p-4 border-b border-[#D4AF37]/25 text-xs text-[#4A5B78] bg-[#FAF9F6]/60">
                Captured gateway payments that could not apply to an expired order (`wasAppliedToOrder = false`).
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF9F6] text-[#4A5B78] uppercase text-[10px] tracking-wider border-b border-[#D4AF37]/25">
                    <tr>
                      <th className="py-3.5 px-4">Gateway Payment</th>
                      <th className="py-3.5 px-4">Order / User</th>
                      <th className="py-3.5 px-4">Captured Amount</th>
                      <th className="py-3.5 px-4">Refunded / Pending</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D4AF37]/15">
                    {quarantined.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-emerald-700 font-medium">
                          Zero quarantined late-capture payments. Ledger clean.
                        </td>
                      </tr>
                    ) : (
                      quarantined.map((p) => (
                        <tr key={p.id} className="hover:bg-[#FAF9F6]/80 transition-colors">
                          <td className="py-3.5 px-4 font-mono font-semibold text-[#0F2D56]">
                            {p.gatewayPaymentId || p.id}
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-mono font-semibold text-[#8A6410]">{p.order?.orderNumber}</p>
                            <p className="text-[10px] text-[#4A5B78]">{p.user?.email}</p>
                          </td>
                          <td className="py-3.5 px-4 font-mono font-bold text-[#0F2D56]">
                            {formatMinorCurrency(p.amountMinor, (p.currency || 'INR') as SupportedCurrency)}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[#4A5B78]">
                            {p.refundedTotalMinor} / {p.refundPendingMinor}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {subTab === 'refunds' && (
            <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl overflow-hidden shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF9F6] text-[#4A5B78] uppercase text-[10px] tracking-wider border-b border-[#D4AF37]/25">
                    <tr>
                      <th className="py-3.5 px-4">Order &amp; Scope</th>
                      <th className="py-3.5 px-4">Amount / Tax CN</th>
                      <th className="py-3.5 px-4">Reason</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-right">Reconcile</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D4AF37]/15">
                    {refunds.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-[#4A5B78]">
                          No refund records yet.
                        </td>
                      </tr>
                    ) : (
                      refunds.map((r) => (
                        <tr key={r.id} className="hover:bg-[#FAF9F6]/80 transition-colors">
                          <td className="py-3.5 px-4">
                            <p className="font-mono font-bold text-[#0F2D56]">{r.order?.orderNumber}</p>
                            <p className="text-[10px] text-[#4A5B78]">{r.refundScope}</p>
                          </td>
                          <td className="py-3.5 px-4 font-mono">
                            <span className="text-[#8A6410] font-bold">
                              {formatMinorCurrency(r.amountMinor, (r.currency || 'INR') as SupportedCurrency)}
                            </span>
                            <p className="text-[10px] text-[#4A5B78]">Tax CN: {r.taxCreditNoteMinor}</p>
                          </td>
                          <td className="py-3.5 px-4 text-[#0F2D56] max-w-xs truncate">{r.reason}</td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                r.status === 'SUCCEEDED'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : r.status === 'FAILED'
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : 'bg-[#F3E5AB]/55 text-[#8A6410] border-[#D4AF37]/40'
                              }`}
                            >
                              {r.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                            {(r.status === 'REQUESTED' || r.status === 'PROCESSING') && (
                              <>
                                <button
                                  onClick={() => handleSettleRefund(r.id, true)}
                                  className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-full text-[10px] font-bold cursor-pointer"
                                >
                                  Mark Succeeded
                                </button>
                                <button
                                  onClick={() => handleSettleRefund(r.id, false)}
                                  className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-full text-[10px] font-bold cursor-pointer"
                                >
                                  Mark Failed
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {subTab === 'entitlements' && (
            <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl overflow-hidden shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF9F6] text-[#4A5B78] uppercase text-[10px] tracking-wider border-b border-[#D4AF37]/25">
                    <tr>
                      <th className="py-3.5 px-4">Invitation &amp; Host</th>
                      <th className="py-3.5 px-4">Theme</th>
                      <th className="py-3.5 px-4">Required / Shortfall</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-right">Adjust</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D4AF37]/15">
                    {entitlements.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-[#4A5B78]">
                          No active entitlements yet.
                        </td>
                      </tr>
                    ) : (
                      entitlements.map((ent) => {
                        const currency = (ent.currency || 'INR') as SupportedCurrency;
                        return (
                          <tr key={ent.id} className="hover:bg-[#FAF9F6]/80 transition-colors">
                            <td className="py-3.5 px-4">
                              <p className="font-bold text-[#0F2D56]">{ent.invitation?.title}</p>
                              <p className="text-[10px] text-[#4A5B78]">{ent.user?.email}</p>
                            </td>
                            <td className="py-3.5 px-4 text-[#4A5B78]">{ent.theme?.name}</td>
                            <td className="py-3.5 px-4 font-mono text-[#0F2D56]">
                              <span>{formatMinorCurrency(ent.requiredBackingMinor, currency)}</span>
                              {ent.shortfallMinor > 0 && (
                                <span className="ml-2 text-rose-700 font-bold">
                                  Shortfall {formatMinorCurrency(ent.shortfallMinor, currency)}
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                  ent.status === 'BACKED'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-[#F3E5AB]/55 text-[#8A6410] border-[#D4AF37]/40'
                                }`}
                              >
                                {ent.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <button
                                onClick={() =>
                                  setAdjustDraft({
                                    entitlementId: ent.id,
                                    invitationId: ent.invitationId,
                                    title: ent.invitation?.title || ent.theme?.name || 'Invitation',
                                    currency,
                                    afterRequiredBackingMinor: '0',
                                    adjustmentType: 'SHORTFALL_WAIVER',
                                    reason: 'Zero-cash goodwill waiver',
                                  })
                                }
                                className="px-3 py-1 bg-[#F3E5AB]/60 hover:bg-[#F3E5AB] text-[#8A6410] border border-[#D4AF37]/45 rounded-full text-[10px] font-bold cursor-pointer"
                              >
                                Waive / Override
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {subTab === 'audit' && (
            <div className="space-y-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Filter by resourceType (theme, user, invitation, platform_setting...)"
                  value={auditResourceFilter}
                  onChange={(e) => setAuditResourceFilter(e.target.value)}
                  className="flex-1 px-4 py-2 bg-[#FFFDF9] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
                />
                <button
                  onClick={() => void fetchSubTab('audit')}
                  className="px-5 py-2 bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] hover:brightness-105 text-[#0F2D56] font-bold rounded-full text-xs border border-[#F3E5AB] shadow-sm cursor-pointer transition-all"
                >
                  Apply Filter
                </button>
              </div>
              <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl overflow-hidden shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAF9F6] text-[#4A5B78] uppercase text-[10px] tracking-wider border-b border-[#D4AF37]/25">
                      <tr>
                        <th className="py-3.5 px-4">Timestamp</th>
                        <th className="py-3.5 px-4">Actor &amp; Role</th>
                        <th className="py-3.5 px-4">Action</th>
                        <th className="py-3.5 px-4">Resource</th>
                        <th className="py-3.5 px-4">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D4AF37]/15">
                      {auditLogs.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-[#4A5B78]">
                            No matching audit log entries.
                          </td>
                        </tr>
                      ) : (
                        auditLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-[#FAF9F6]/80 transition-colors">
                            <td className="py-3.5 px-4 text-[#4A5B78] whitespace-nowrap">
                              {new Date(log.createdAt).toLocaleString()}
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="text-[#0F2D56] font-medium">{log.actorEmailSnapshot || 'System'}</p>
                              <p className="text-[10px] text-[#7A63AA] font-mono">{log.actorRoleKey}</p>
                            </td>
                            <td className="py-3.5 px-4 font-mono text-[#8A6410] font-bold">{log.action}</td>
                            <td className="py-3.5 px-4">
                              <span className="text-[#0F2D56] font-medium">{log.resourceType}</span>
                              {log.resourceId && (
                                <p className="text-[10px] text-[#4A5B78] font-mono">{log.resourceId}</p>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-[#4A5B78]">{log.reason || '—'}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {refundDraft && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2D56]/45 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Initiate Refund for ${refundDraft.orderNumber}`}
        >
          <form
            onSubmit={handleSubmitRefund}
            className="bg-[#FFFDF9] border border-[#D4AF37]/45 rounded-3xl p-6 w-full max-w-md space-y-4 shadow-[0_24px_60px_-15px_rgba(15,45,86,0.28)] animate-scaleIn"
          >
            <h3 className="text-lg font-serif font-bold text-[#0F2D56]">
              Initiate Refund — {refundDraft.orderNumber}
            </h3>
            <div>
              <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">
                Amount in Minor Units (max {refundDraft.maxRefundableMinor})
              </label>
              <input
                type="number"
                required
                min={1}
                max={refundDraft.maxRefundableMinor}
                value={refundDraft.amountMinor}
                onChange={(e) => setRefundDraft({ ...refundDraft, amountMinor: e.target.value })}
                className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">Refund Scope</label>
              <select
                value={refundDraft.refundScope}
                onChange={(e) => setRefundDraft({ ...refundDraft, refundScope: e.target.value as any })}
                className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
              >
                <option value="FULL_PAYMENT_REFUND">FULL_PAYMENT_REFUND</option>
                <option value="PARTIAL_RETURN">PARTIAL_RETURN</option>
                <option value="PRICE_ADJUSTMENT_REFUND">PRICE_ADJUSTMENT_REFUND</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">Reason</label>
              <input
                type="text"
                required
                minLength={3}
                value={refundDraft.reason}
                onChange={(e) => setRefundDraft({ ...refundDraft, reason: e.target.value })}
                className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRefundDraft(null)}
                className="px-4 py-2 bg-white hover:bg-[#FAF9F6] border border-[#D4AF37]/40 text-[#0F2D56] rounded-full text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-full text-xs cursor-pointer shadow-sm"
              >
                Submit Refund
              </button>
            </div>
          </form>
        </div>
      )}

      {adjustDraft && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2D56]/45 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Entitlement Adjustment for ${adjustDraft.title}`}
        >
          <form
            onSubmit={handleSubmitAdjustment}
            className="bg-[#FFFDF9] border border-[#D4AF37]/45 rounded-3xl p-6 w-full max-w-md space-y-4 shadow-[0_24px_60px_-15px_rgba(15,45,86,0.28)] animate-scaleIn"
          >
            <h3 className="text-lg font-serif font-bold text-[#0F2D56]">
              Entitlement Adjustment — {adjustDraft.title}
            </h3>
            <div>
              <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">Adjustment Type</label>
              <select
                value={adjustDraft.adjustmentType}
                onChange={(e) => setAdjustDraft({ ...adjustDraft, adjustmentType: e.target.value as any })}
                className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
              >
                <option value="SHORTFALL_WAIVER">SHORTFALL_WAIVER</option>
                <option value="PROMO_MATCH_WAIVER">PROMO_MATCH_WAIVER</option>
                <option value="ADMIN_BACKING_OVERRIDE">ADMIN_BACKING_OVERRIDE</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">New Required Backing (Minor Units)</label>
              <input
                type="number"
                required
                min={0}
                value={adjustDraft.afterRequiredBackingMinor}
                onChange={(e) => setAdjustDraft({ ...adjustDraft, afterRequiredBackingMinor: e.target.value })}
                className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">Reason</label>
              <input
                type="text"
                required
                minLength={3}
                value={adjustDraft.reason}
                onChange={(e) => setAdjustDraft({ ...adjustDraft, reason: e.target.value })}
                className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdjustDraft(null)}
                className="px-4 py-2 bg-white hover:bg-[#FAF9F6] border border-[#D4AF37]/40 text-[#0F2D56] rounded-full text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] hover:brightness-105 text-[#0F2D56] font-bold rounded-full text-xs border border-[#F3E5AB] shadow-sm cursor-pointer"
              >
                Apply Adjustment
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

