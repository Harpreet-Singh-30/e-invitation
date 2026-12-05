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
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              subTab === t.id
                ? 'bg-amber-500 text-slate-950 shadow'
                : 'bg-slate-900 border border-slate-800 text-slate-300 hover:border-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">Loading ledger records...</div>
      ) : (
        <>
          {subTab === 'orders' && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] border-b border-slate-800">
                    <tr>
                      <th className="py-3 px-4">Order</th>
                      <th className="py-3 px-4">Customer &amp; Invitation</th>
                      <th className="py-3 px-4">Total</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {orders.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-500">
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
                          <tr key={o.id} className="hover:bg-slate-800/30">
                            <td className="py-3 px-4">
                              <p className="font-mono font-bold text-white">{o.orderNumber}</p>
                              <p className="text-[10px] text-slate-400">{o.orderType}</p>
                            </td>
                            <td className="py-3 px-4">
                              <p className="text-white font-medium">{o.invitation?.title || '—'}</p>
                              <p className="text-[10px] text-slate-400">{o.user?.email}</p>
                            </td>
                            <td className="py-3 px-4 font-mono text-amber-300 font-bold">
                              {formatMinorCurrency(o.totalPayableMinor, currency)}
                            </td>
                            <td className="py-3 px-4">
                              <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-bold">
                                {o.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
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
                                  className="px-2.5 py-1 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 rounded-lg text-[10px] font-bold cursor-pointer"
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
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
              <div className="p-4 border-b border-slate-800 text-xs text-slate-400">
                Captured gateway payments that could not apply to an expired order (`wasAppliedToOrder = false`).
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] border-b border-slate-800">
                    <tr>
                      <th className="py-3 px-4">Gateway Payment</th>
                      <th className="py-3 px-4">Order / User</th>
                      <th className="py-3 px-4">Captured Amount</th>
                      <th className="py-3 px-4">Refunded / Pending</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {quarantined.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-emerald-400">
                          Zero quarantined late-capture payments. Ledger clean.
                        </td>
                      </tr>
                    ) : (
                      quarantined.map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 px-4 font-mono text-white">{p.gatewayPaymentId || p.id}</td>
                          <td className="py-3 px-4">
                            <p className="font-mono text-amber-300">{p.order?.orderNumber}</p>
                            <p className="text-[10px] text-slate-400">{p.user?.email}</p>
                          </td>
                          <td className="py-3 px-4 font-mono font-bold">
                            {formatMinorCurrency(p.amountMinor, (p.currency || 'INR') as SupportedCurrency)}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-300">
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
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] border-b border-slate-800">
                    <tr>
                      <th className="py-3 px-4">Order &amp; Scope</th>
                      <th className="py-3 px-4">Amount / Tax CN</th>
                      <th className="py-3 px-4">Reason</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Reconcile</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {refunds.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-500">
                          No refund records yet.
                        </td>
                      </tr>
                    ) : (
                      refunds.map((r) => (
                        <tr key={r.id}>
                          <td className="py-3 px-4">
                            <p className="font-mono font-bold text-white">{r.order?.orderNumber}</p>
                            <p className="text-[10px] text-slate-400">{r.refundScope}</p>
                          </td>
                          <td className="py-3 px-4 font-mono">
                            <span className="text-amber-300 font-bold">
                              {formatMinorCurrency(r.amountMinor, (r.currency || 'INR') as SupportedCurrency)}
                            </span>
                            <p className="text-[10px] text-slate-400">Tax CN: {r.taxCreditNoteMinor}</p>
                          </td>
                          <td className="py-3 px-4 text-slate-300 max-w-xs truncate">{r.reason}</td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-bold">
                              {r.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right space-x-2">
                            {(r.status === 'REQUESTED' || r.status === 'PROCESSING') && (
                              <>
                                <button
                                  onClick={() => handleSettleRefund(r.id, true)}
                                  className="px-2.5 py-1 bg-emerald-500/20 text-emerald-300 rounded text-[10px] font-bold cursor-pointer"
                                >
                                  Mark Succeeded
                                </button>
                                <button
                                  onClick={() => handleSettleRefund(r.id, false)}
                                  className="px-2.5 py-1 bg-rose-500/20 text-rose-300 rounded text-[10px] font-bold cursor-pointer"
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
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] border-b border-slate-800">
                    <tr>
                      <th className="py-3 px-4">Invitation &amp; Host</th>
                      <th className="py-3 px-4">Theme</th>
                      <th className="py-3 px-4">Required / Shortfall</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Adjust</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {entitlements.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-500">
                          No active entitlements yet.
                        </td>
                      </tr>
                    ) : (
                      entitlements.map((ent) => {
                        const currency = (ent.currency || 'INR') as SupportedCurrency;
                        return (
                          <tr key={ent.id}>
                            <td className="py-3 px-4">
                              <p className="font-bold text-white">{ent.invitation?.title}</p>
                              <p className="text-[10px] text-slate-400">{ent.user?.email}</p>
                            </td>
                            <td className="py-3 px-4 text-slate-300">{ent.theme?.name}</td>
                            <td className="py-3 px-4 font-mono">
                              <span>{formatMinorCurrency(ent.requiredBackingMinor, currency)}</span>
                              {ent.shortfallMinor > 0 && (
                                <span className="ml-2 text-rose-400 font-bold">
                                  Shortfall {formatMinorCurrency(ent.shortfallMinor, currency)}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-bold">
                                {ent.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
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
                                className="px-2.5 py-1 bg-amber-500/20 text-amber-300 rounded text-[10px] font-bold cursor-pointer"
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
                  className="flex-1 px-3.5 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white"
                />
                <button
                  onClick={() => void fetchSubTab('audit')}
                  className="px-4 py-2 bg-amber-500 text-slate-950 font-bold rounded-xl text-xs cursor-pointer"
                >
                  Apply Filter
                </button>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] border-b border-slate-800">
                      <tr>
                        <th className="py-3 px-4">Timestamp</th>
                        <th className="py-3 px-4">Actor &amp; Role</th>
                        <th className="py-3 px-4">Action</th>
                        <th className="py-3 px-4">Resource</th>
                        <th className="py-3 px-4">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {auditLogs.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-slate-500">
                            No matching audit log entries.
                          </td>
                        </tr>
                      ) : (
                        auditLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-800/30">
                            <td className="py-3 px-4 text-slate-400 whitespace-nowrap">
                              {new Date(log.createdAt).toLocaleString()}
                            </td>
                            <td className="py-3 px-4">
                              <p className="text-white">{log.actorEmailSnapshot || 'System'}</p>
                              <p className="text-[10px] text-purple-300 font-mono">{log.actorRoleKey}</p>
                            </td>
                            <td className="py-3 px-4 font-mono text-amber-300 font-bold">{log.action}</td>
                            <td className="py-3 px-4">
                              <span className="text-slate-200">{log.resourceType}</span>
                              {log.resourceId && (
                                <p className="text-[10px] text-slate-500 font-mono">{log.resourceId}</p>
                              )}
                            </td>
                            <td className="py-3 px-4 text-slate-400">{log.reason || '—'}</td>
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
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form onSubmit={handleSubmitRefund} className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-md space-y-4">
            <h3 className="text-base font-bold text-white">Initiate Refund — {refundDraft.orderNumber}</h3>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Amount in Minor Units (max {refundDraft.maxRefundableMinor})
              </label>
              <input
                type="number"
                required
                min={1}
                max={refundDraft.maxRefundableMinor}
                value={refundDraft.amountMinor}
                onChange={(e) => setRefundDraft({ ...refundDraft, amountMinor: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Refund Scope</label>
              <select
                value={refundDraft.refundScope}
                onChange={(e) => setRefundDraft({ ...refundDraft, refundScope: e.target.value as any })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
              >
                <option value="FULL_PAYMENT_REFUND">FULL_PAYMENT_REFUND</option>
                <option value="PARTIAL_RETURN">PARTIAL_RETURN</option>
                <option value="PRICE_ADJUSTMENT_REFUND">PRICE_ADJUSTMENT_REFUND</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Reason</label>
              <input
                type="text"
                required
                minLength={3}
                value={refundDraft.reason}
                onChange={(e) => setRefundDraft({ ...refundDraft, reason: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRefundDraft(null)} className="px-3 py-1.5 bg-slate-800 rounded-lg text-xs">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 bg-rose-500 text-white font-bold rounded-lg text-xs cursor-pointer">
                Submit Refund
              </button>
            </div>
          </form>
        </div>
      )}

      {adjustDraft && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form onSubmit={handleSubmitAdjustment} className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-md space-y-4">
            <h3 className="text-base font-bold text-white">Entitlement Adjustment — {adjustDraft.title}</h3>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Adjustment Type</label>
              <select
                value={adjustDraft.adjustmentType}
                onChange={(e) => setAdjustDraft({ ...adjustDraft, adjustmentType: e.target.value as any })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
              >
                <option value="SHORTFALL_WAIVER">SHORTFALL_WAIVER</option>
                <option value="PROMO_MATCH_WAIVER">PROMO_MATCH_WAIVER</option>
                <option value="ADMIN_BACKING_OVERRIDE">ADMIN_BACKING_OVERRIDE</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">New Required Backing (Minor Units)</label>
              <input
                type="number"
                required
                min={0}
                value={adjustDraft.afterRequiredBackingMinor}
                onChange={(e) => setAdjustDraft({ ...adjustDraft, afterRequiredBackingMinor: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Reason</label>
              <input
                type="text"
                required
                minLength={3}
                value={adjustDraft.reason}
                onChange={(e) => setAdjustDraft({ ...adjustDraft, reason: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAdjustDraft(null)} className="px-3 py-1.5 bg-slate-800 rounded-lg text-xs">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 bg-amber-500 text-slate-950 font-bold rounded-lg text-xs cursor-pointer">
                Apply Adjustment
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

