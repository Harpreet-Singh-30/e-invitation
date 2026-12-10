import { useEffect, useState, useCallback } from 'react';
import { formatMinorCurrency, type SupportedCurrency } from '@invitehub/shared';
import api from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import {
  clearSavedReferralPromo,
  getSavedReferralPromo,
  saveReferralPromo,
} from '../utils/referralPromo';

const RAZORPAY_SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

interface RazorpayHandlerResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

function loadRazorpayCheckoutScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay Checkout requires a browser environment.'));
  }
  if ((window as any).Razorpay) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${RAZORPAY_SCRIPT_SRC}"]`
    );
    if (existing) {
      if ((window as any).Razorpay) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Failed to load Razorpay Checkout script.')),
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error('Failed to load Razorpay Checkout script. Check network/ad-blocker settings.'));
    document.body.appendChild(script);
  });
}

function openRazorpayPopup(options: Record<string, unknown>): Promise<RazorpayHandlerResponse> {
  return new Promise((resolve, reject) => {
    const RazorpayCtor = (window as any).Razorpay;
    if (!RazorpayCtor) {
      reject(new Error('Razorpay Checkout SDK is not available.'));
      return;
    }

    let settled = false;
    let lastFailureMessage = '';

    const rzp = new RazorpayCtor({
      ...options,
      handler: (response: RazorpayHandlerResponse) => {
        settled = true;
        resolve(response);
      },
      modal: {
        ondismiss: () => {
          if (!settled) {
            settled = true;
            reject(
              new Error(
                lastFailureMessage ||
                  'Payment cancelled. You can retry before your 15-minute reservation expires.'
              )
            );
          }
        },
      },
    });

    rzp.on('payment.failed', (resp: any) => {
      const desc = resp?.error?.description || resp?.error?.reason;
      if (typeof desc === 'string' && desc.trim()) {
        lastFailureMessage = `Payment failed: ${desc}`;
      }
    });

    rzp.open();
  });
}

interface PricingQuote {
  invitationId: string;
  themeId: string;
  themeName: string;
  themeSlug: string;
  currency: SupportedCurrency;
  action:
    | 'ALREADY_OWNED'
    | 'FREE_CLAIM'
    | 'FREE_LATERAL_SWAP'
    | 'BALANCE_SETTLEMENT'
    | 'INITIAL_PURCHASE'
    | 'TEMPLATE_UPGRADE'
    | 'LATERAL_SWITCH_FEE';
  requiresOrderPayment: boolean;
  orderType: string | null;
  taxMode: 'TAX_INCLUSIVE' | 'TAX_EXCLUSIVE';
  taxRateBps: number;
  gstSacCode: string;
  subtotalMinor: number;
  templatePromoDiscountMinor: number;
  campaignDiscountMinor: number;
  couponDiscountMinor: number;
  afterCouponMinor: number;
  availableCreditMinor: number;
  creditAppliedMinor: number;
  switchFeeMinor: number;
  taxableAmountMinor: number;
  taxInvoiceMinor: number;
  taxAddedMinor: number;
  totalPayableMinor: number;
  lateralSwapsUsed: number;
  maxLateralSwapsAllowed: number;
  lateralSwapsRemaining: number;
  appliedCoupon: {
    id: string;
    code: string;
    discountAmountMinor: number;
    isInfluencerPromo?: boolean;
    influencerId?: string;
    influencerName?: string;
    discountBps?: number;
  } | null;
  explanationSummary: string;
}

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  invitationId: string;
  invitationTitle: string;
  invitationSlug: string;
  occasionType?: string;
  themeId?: string;
  onPaymentSuccess: (data: any) => void;
}

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `chk_${crypto.randomUUID()}`;
  }
  return `chk_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

export default function PaymentModal({
  isOpen,
  onClose,
  invitationId,
  invitationTitle,
  invitationSlug,
  occasionType = 'wedding',
  themeId: propThemeId,
  onPaymentSuccess,
}: PaymentModalProps) {
  const { user } = useAuth();
  const [resolvedThemeId, setResolvedThemeId] = useState<string>(propThemeId || '');
  const [quote, setQuote] = useState<PricingQuote | null>(null);
  const [checkoutMode, setCheckoutMode] = useState<'razorpay' | 'simulated' | 'disabled'>('simulated');
  const [razorpayTestMode, setRazorpayTestMode] = useState(false);
  const [loadingQuote, setLoadingQuote] = useState(false);

  const [couponInput, setCouponInput] = useState('');
  const [activeCouponCode, setActiveCouponCode] = useState<string | null>(null);
  const [couponError, setCouponError] = useState('');
  const [couponBusyAction, setCouponBusyAction] = useState<'apply' | 'remove' | null>(null);

  const [paymentMethod, setPaymentMethod] = useState<'card' | 'upi' | 'netbanking'>('card');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStep, setProcessingStep] = useState('');
  const [paymentSuccess, setPaymentSuccess] = useState<any>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => createIdempotencyKey());

  // Card / UPI demo form inputs
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardName, setCardName] = useState('');
  const [upiId, setUpiId] = useState('');

  const fetchAuthoritativeQuote = useCallback(
    async (couponToTry: string | null, fallbackOnInvalid = false): Promise<boolean> => {
      if (!invitationId) return false;
      setLoadingQuote(true);
      setError('');
      setCouponError('');
      try {
        let targetThemeId = propThemeId || resolvedThemeId;
        if (!targetThemeId) {
          const invRes = await api.get(`/api/host/invitations/${invitationId}`);
          targetThemeId =
            invRes.data?.invitation?.draftThemeId ||
            invRes.data?.invitation?.themeId ||
            invRes.data?.invitation?.theme?.id ||
            '';
          if (targetThemeId) {
            setResolvedThemeId(targetThemeId);
          }
        }
        if (!targetThemeId) {
          throw new Error('Could not resolve target template theme for this invitation.');
        }

        const quoteRes = await api.post(`/api/host/invitations/${invitationId}/quote`, {
          themeId: targetThemeId,
          currency: 'INR',
          couponCode: couponToTry || undefined,
        });

        const nextQuote: PricingQuote = quoteRes.data.quote;
        setQuote(nextQuote);
        if (nextQuote.appliedCoupon?.code) {
          setActiveCouponCode(nextQuote.appliedCoupon.code);
          setCouponInput(nextQuote.appliedCoupon.code);
        } else {
          setActiveCouponCode(null);
        }
        if (quoteRes.data.checkoutMode) {
          setCheckoutMode(quoteRes.data.checkoutMode);
        }
        setRazorpayTestMode(Boolean(quoteRes.data.razorpayTestMode));
        setIdempotencyKey(createIdempotencyKey());
        return true;
      } catch (err: any) {
        const msg = err.response?.data?.message || err.message || 'Unable to load pricing quote.';
        if (couponToTry) {
          if (fallbackOnInvalid) {
            clearSavedReferralPromo();
            setActiveCouponCode(null);
            setCouponInput('');
            setCouponError(msg);
            // Fall back cleanly to base quote so modal remains usable even if saved referral promo is ineligible
            try {
              const fallbackRes = await api.post(`/api/host/invitations/${invitationId}/quote`, {
                themeId: propThemeId || resolvedThemeId,
                currency: 'INR',
              });
              setQuote(fallbackRes.data.quote);
              if (fallbackRes.data.checkoutMode) {
                setCheckoutMode(fallbackRes.data.checkoutMode);
              }
              setRazorpayTestMode(Boolean(fallbackRes.data.razorpayTestMode));
              setIdempotencyKey(createIdempotencyKey());
            } catch {
              // Ignore secondary quote error; primary error is shown
            }
          } else {
            setCouponError(msg);
          }
        } else {
          setError(msg);
        }
        return false;
      } finally {
        setLoadingQuote(false);
      }
    },
    [invitationId, propThemeId, resolvedThemeId]
  );

  useEffect(() => {
    if (!isOpen) return;
    setPaymentSuccess(null);
    setError('');
    setCouponError('');
    setResolvedThemeId(propThemeId || '');
    const savedPromo = getSavedReferralPromo();
    if (savedPromo) {
      setCouponInput(savedPromo);
      setActiveCouponCode(savedPromo);
      void fetchAuthoritativeQuote(savedPromo, true);
    } else {
      setActiveCouponCode(null);
      setCouponInput('');
      void fetchAuthoritativeQuote(null);
    }
  }, [isOpen, invitationId, propThemeId]);

  if (!isOpen) return null;

  const publicUrl = `${window.location.origin}/i/${invitationSlug}`;
  const fmt = (minor: number) =>
    formatMinorCurrency(minor, (quote?.currency || 'INR') as SupportedCurrency);

  const handleApplyCoupon = async () => {
    const cleaned = couponInput.trim().toUpperCase();
    if (!cleaned || loadingQuote) return;
    setCouponBusyAction('apply');
    try {
      const ok = await fetchAuthoritativeQuote(cleaned);
      if (ok) {
        setActiveCouponCode(cleaned);
        saveReferralPromo(cleaned);
      }
    } finally {
      setCouponBusyAction(null);
    }
  };

  const handleClearCoupon = async () => {
    if (loadingQuote) return;
    setCouponBusyAction('remove');
    setCouponInput('');
    setActiveCouponCode(null);
    clearSavedReferralPromo();
    try {
      await fetchAuthoritativeQuote(null);
    } finally {
      setCouponBusyAction(null);
    }
  };

  const handleFillDemoCard = () => {
    setCardNumber('4532 •••• •••• 8892');
    setCardExpiry('12/28');
    setCardCvv('789');
    setCardName('Harpreet Singh');
    setError('');
  };

  const handleFillDemoUpi = () => {
    setUpiId('celebrations@upi');
    setError('');
  };

  const handleProcessCheckout = async () => {
    if (!quote) return;
    const targetThemeId = propThemeId || resolvedThemeId || quote.themeId;

    try {
      setIsProcessing(true);
      setError('');

      if (!quote.requiresOrderPayment) {
        setProcessingStep('Applying design entitlement & credit balance...');
        await api.post(`/api/host/invitations/${invitationId}/switch-theme`, {
          themeId: targetThemeId,
          currency: quote.currency,
          couponCode: activeCouponCode || undefined,
        });

        setProcessingStep('Publishing invitation website...');
        const pubRes = await api.post(`/api/host/invitations/${invitationId}/publish`);

        const resultPayload = {
          success: true,
          quote,
          payment: {
            transactionId: 'ENTITLEMENT_CREDITED',
            amountMinor: 0,
            currency: quote.currency,
          },
          invitation: pubRes.data?.invitation,
        };
        setPaymentSuccess(resultPayload);
        onPaymentSuccess(resultPayload);
        return;
      }

      setProcessingStep('Creating GST-compliant checkout order...');
      const checkoutRes = await api.post(`/api/host/invitations/${invitationId}/checkout`, {
        themeId: targetThemeId,
        currency: quote.currency,
        couponCode: activeCouponCode || undefined,
        idempotencyKey,
      });

      const order = checkoutRes.data?.order;
      const serverCheckoutMode: string = checkoutRes.data?.checkoutMode || 'disabled';
      const firstPayment = order?.payments?.[0];

      if (!firstPayment?.id) {
        throw new Error('Checkout order did not initialize a payment attempt.');
      }

      if (order?.status === 'PAID' || firstPayment?.status === 'CAPTURED' || quote.totalPayableMinor === 0) {
        setProcessingStep('Promo verified! Publishing invitation website...');
        const pubRes = await api.post(`/api/host/invitations/${invitationId}/publish`);

        const resultPayload = {
          success: true,
          order,
          quote,
          payment: {
            transactionId: order?.orderNumber || firstPayment.id || 'FREE_SETTLEMENT',
            amountMinor: 0,
            currency: quote.currency,
          },
          invitation: pubRes.data?.invitation,
        };
        setPaymentSuccess(resultPayload);
        onPaymentSuccess(resultPayload);
        return;
      }

      if (serverCheckoutMode === 'disabled') {
        throw new Error(
          `Order ${order.orderNumber} created, but Razorpay gateway keys are not configured on this server yet.`
        );
      }

      let capturePayload: Record<string, unknown>;

      if (serverCheckoutMode === 'razorpay') {
        const razorpayKeyId = checkoutRes.data?.razorpayKeyId as string | null | undefined;
        const gatewayOrderId =
          (checkoutRes.data?.gatewayOrderId as string | null | undefined) ||
          firstPayment.gatewayOrderId;

        if (!razorpayKeyId || !gatewayOrderId) {
          throw new Error(
            `Order ${order.orderNumber} reserved, but Razorpay order initialization did not return a gatewayOrderId.`
          );
        }

        setProcessingStep('Opening Razorpay secure checkout...');
        await loadRazorpayCheckoutScript();
        const rzpResponse = await openRazorpayPopup({
          key: razorpayKeyId,
          amount: firstPayment.amountMinor,
          currency: quote.currency,
          order_id: gatewayOrderId,
          name: 'The Invite Studio',
          description: `${quote.themeName} — ${invitationTitle}`,
          prefill: {
            name: user?.name || undefined,
            email: user?.email || undefined,
          },
          notes: {
            orderNumber: order.orderNumber,
            invitationId,
          },
          theme: {
            color: '#f59e0b',
          },
        });

        setProcessingStep('Verifying Razorpay payment signature & settling order...');
        capturePayload = {
          paymentId: firstPayment.id,
          mode: 'razorpay',
          gatewayOrderId: rzpResponse.razorpay_order_id,
          gatewayPaymentId: rzpResponse.razorpay_payment_id,
          gatewaySignature: rzpResponse.razorpay_signature,
        };
      } else {
        setProcessingStep(`Verifying ${paymentMethod.toUpperCase()} settlement (${fmt(quote.totalPayableMinor)})...`);
        capturePayload = {
          paymentId: firstPayment.id,
          mode: 'simulated',
          method: paymentMethod,
        };
      }

      const captureRes = await api.post(`/api/host/invitations/${invitationId}/checkout/capture`, capturePayload);

      if (captureRes.data?.outcome === 'LATE_CAPTURE_QUARANTINED') {
        setIdempotencyKey(createIdempotencyKey());
        throw new Error(
          'Your checkout reservation expired before capture completed. The payment was quarantined for automatic refund — please start a fresh checkout.'
        );
      }

      setProcessingStep('Activating public domain slug & publishing website...');
      const pubRes = await api.post(`/api/host/invitations/${invitationId}/publish`);

      const resultPayload = {
        success: true,
        order,
        quote,
        payment: {
          transactionId: order.orderNumber || captureRes.data?.paymentId,
          amountMinor: quote.totalPayableMinor,
          currency: quote.currency,
        },
        invitation: pubRes.data?.invitation,
      };
      setPaymentSuccess(resultPayload);
      onPaymentSuccess(resultPayload);
    } catch (err: any) {
      console.error('Checkout failure:', err);
      setError(
        err.response?.data?.message ||
          err.message ||
          'Checkout could not be completed. Please try again.'
      );
    } finally {
      setIsProcessing(false);
      setProcessingStep('');
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const discountTotalMinor = quote
    ? quote.templatePromoDiscountMinor + quote.campaignDiscountMinor + quote.couponDiscountMinor
    : 0;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="relative w-full max-w-xl bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl text-slate-100 overflow-hidden animate-scaleIn">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-28 bg-gradient-to-b from-amber-500/20 via-rose-500/10 to-transparent blur-2xl pointer-events-none" />

        {/* Modal Header */}
        <div className="px-6 pt-6 pb-4 border-b border-slate-800 flex justify-between items-center relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-rose-600 flex items-center justify-center text-lg shadow-lg">
              ✨
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                {paymentSuccess ? 'Celebration Website Activated!' : 'Publish Celebration Website'}
              </h2>
              <p className="text-xs text-slate-400">
                {paymentSuccess
                  ? 'Your custom invitation link is now live'
                  : quote?.themeName
                    ? `Template: ${quote.themeName}`
                    : 'Loading authoritative pricing quote...'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center text-sm transition"
          >
            ✕
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 relative z-10">
          {error && (
            <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 text-red-300 rounded-xl text-xs flex items-center gap-2">
              <span>⚠️</span>
              <span>{error}</span>
            </div>
          )}

          {paymentSuccess ? (
            <div className="space-y-6 text-center">
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-400 flex items-center justify-center text-3xl mx-auto shadow-[0_0_30px_rgba(16,185,129,0.3)] animate-bounce">
                🎉
              </div>

              <div>
                <span className="px-3 py-1 bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 rounded-full text-xs font-semibold uppercase tracking-wider">
                  {quote && quote.totalPayableMinor > 0
                    ? `Payment Verified (${fmt(quote.totalPayableMinor)})`
                    : 'Entitlement Verified & Published'}
                </span>
                <h3 className="text-xl font-bold text-white mt-2">
                  {invitationTitle} is Officially Live!
                </h3>
                <p className="text-xs text-slate-400 mt-1 font-mono">
                  Ref: {paymentSuccess.payment?.transactionId || 'PUBLISHED'}
                </p>
              </div>

              <div className="p-4 bg-slate-950 border border-amber-500/30 rounded-2xl text-left">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-400 mb-1.5">
                  Your Public Shareable Invitation Link:
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={publicUrl}
                    className="w-full bg-slate-900 border border-slate-700 text-white font-mono text-xs px-3 py-2.5 rounded-xl select-all focus:outline-none"
                  />
                  <button
                    onClick={handleCopyLink}
                    className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap ${
                      copied
                        ? 'bg-emerald-600 text-white'
                        : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                    }`}
                  >
                    <span>{copied ? '✓ Copied!' : '📋 Copy Link'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <a
                  href={publicUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-3 px-4 bg-gradient-to-r from-amber-500 to-rose-600 hover:from-amber-400 hover:to-rose-500 text-slate-950 font-bold rounded-xl text-xs transition shadow-lg flex items-center justify-center gap-2"
                >
                  <span>🌐 Open Live Website</span>
                  <span>↗</span>
                </a>

                <a
                  href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                    `✨ You're invited to celebrate with us! View our invitation website here: ${publicUrl}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition shadow-lg flex items-center justify-center gap-2"
                >
                  <span>💬 Share on WhatsApp</span>
                </a>
              </div>

              <div className="pt-2">
                <button
                  onClick={onClose}
                  className="text-xs text-slate-400 hover:text-white transition"
                >
                  Done, return to editor
                </button>
              </div>
            </div>
          ) : loadingQuote && !quote ? (
            <div className="py-12 text-center space-y-3">
              <div className="animate-spin rounded-full h-8 w-8 border-2 border-amber-400 border-t-transparent mx-auto" />
              <p className="text-xs text-slate-400">Calculating pricing, credits &amp; GST...</p>
            </div>
          ) : quote ? (
            <div className="space-y-5">
              {/* Authoritative Quote Summary */}
              <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex justify-between items-start gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-white text-sm">{invitationTitle}</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 uppercase">
                        {occasionType}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 font-mono">
                      Slug: /i/{invitationSlug}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    {discountTotalMinor > 0 && (
                      <div className="text-xs text-slate-500 line-through">
                        {fmt(quote.subtotalMinor)}
                      </div>
                    )}
                    <div className="text-lg font-extrabold text-white">
                      {fmt(quote.totalPayableMinor)}
                    </div>
                    <span className="text-[10px] text-emerald-400 font-semibold">
                      {quote.action.replace(/_/g, ' ')}
                    </span>
                  </div>
                </div>

                {/* Financial Breakdown */}
                <div className="border-t border-slate-800/80 pt-2.5 space-y-1.5 text-xs">
                  {quote.subtotalMinor > 0 && (
                    <div className="flex justify-between text-slate-400">
                      <span>Original Price</span>
                      <span>{fmt(quote.subtotalMinor)}</span>
                    </div>
                  )}
                  {quote.templatePromoDiscountMinor > 0 && (
                    <div className="flex justify-between text-emerald-400">
                      <span>Template Promo Discount</span>
                      <span>-{fmt(quote.templatePromoDiscountMinor)}</span>
                    </div>
                  )}
                  {quote.campaignDiscountMinor > 0 && (
                    <div className="flex justify-between text-emerald-400">
                      <span>Promotional Campaign</span>
                      <span>-{fmt(quote.campaignDiscountMinor)}</span>
                    </div>
                  )}
                  {quote.couponDiscountMinor > 0 && (
                    <div className="flex justify-between text-emerald-400 font-medium">
                      <span>
                        {quote.appliedCoupon?.isInfluencerPromo
                          ? `Promo Discount (${quote.appliedCoupon.code}${
                              quote.appliedCoupon.discountBps
                                ? ` · ${Math.round(quote.appliedCoupon.discountBps / 100)}% OFF`
                                : ''
                            })`
                          : `Coupon (${quote.appliedCoupon?.code})`}
                      </span>
                      <span>-{fmt(quote.couponDiscountMinor)}</span>
                    </div>
                  )}
                  {quote.creditAppliedMinor > 0 && (
                    <div className="flex justify-between text-amber-300">
                      <span>Applied Purchase Credit</span>
                      <span>-{fmt(quote.creditAppliedMinor)}</span>
                    </div>
                  )}
                  {quote.switchFeeMinor > 0 && (
                    <div className="flex justify-between text-slate-300">
                      <span>Post-Allowance Design Switch Fee</span>
                      <span>{fmt(quote.switchFeeMinor)}</span>
                    </div>
                  )}
                  {quote.totalPayableMinor > 0 && (
                    <div className="flex justify-between text-slate-400">
                      <span>
                        GST ({(quote.taxRateBps / 100).toFixed(0)}%, SAC {quote.gstSacCode},{' '}
                        {quote.taxMode === 'TAX_INCLUSIVE' ? 'incl.' : 'excl.'})
                      </span>
                      <span>{fmt(quote.taxInvoiceMinor)}</span>
                    </div>
                  )}
                  <div className="border-t border-slate-800 pt-2 mt-1 flex justify-between text-sm font-bold text-white">
                    <span>Final Payable Amount</span>
                    <span className="text-amber-300">{fmt(quote.totalPayableMinor)}</span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-300 bg-slate-900/90 border border-slate-800 rounded-xl px-3 py-2">
                  {quote.explanationSummary}
                </p>
              </div>

              {/* Coupon Box (only when paying/upgrading) */}
              {quote.requiresOrderPayment && quote.action !== 'LATERAL_SWITCH_FEE' && quote.action !== 'BALANCE_SETTLEMENT' && (
                <div className="space-y-1.5">
                  <div className="flex gap-2 min-w-0">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Promo / Coupon code (optional)"
                      className="flex-1 min-w-0 px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 font-mono focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                    {activeCouponCode && couponBusyAction !== 'apply' ? (
                      <button
                        type="button"
                        onClick={handleClearCoupon}
                        disabled={loadingQuote || couponBusyAction !== null}
                        className="shrink-0 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-slate-200 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        {couponBusyAction === 'remove' && (
                          <span className="w-3 h-3 border-2 border-slate-200 border-t-transparent rounded-full animate-spin" />
                        )}
                        <span>{couponBusyAction === 'remove' ? 'Removing...' : 'Remove'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleApplyCoupon}
                        disabled={loadingQuote || couponBusyAction !== null || !couponInput.trim()}
                        className="shrink-0 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-amber-300 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        {couponBusyAction === 'apply' && (
                          <span className="w-3 h-3 border-2 border-amber-300 border-t-transparent rounded-full animate-spin" />
                        )}
                        <span>{couponBusyAction === 'apply' ? 'Applying...' : 'Apply'}</span>
                      </button>
                    )}
                  </div>
                  {couponError && <p className="text-[11px] text-red-400">{couponError}</p>}
                </div>
              )}

              {/* Payment Method Selector (only when cash checkout > 0 is required) */}
              {quote.requiresOrderPayment && quote.totalPayableMinor > 0 && checkoutMode === 'disabled' && (
                <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-xs text-amber-200 space-y-1.5">
                  <div className="font-bold text-amber-300 flex items-center gap-1.5">
                    <span>⚠️</span>
                    <span>Demo Payment Disabled in Production</span>
                  </div>
                  <p className="text-amber-100/80 leading-relaxed">
                    Simulated Demo Card / UPI checkout is only active in development mode. To publish in Production without live Razorpay keys, apply a <strong>100% Promo Coupon</strong> above, or configure Razorpay keys on the server.
                  </p>
                </div>
              )}

              {quote.requiresOrderPayment && quote.totalPayableMinor > 0 && checkoutMode === 'razorpay' && (
                <div className="p-4 bg-slate-950/80 border border-slate-800 rounded-2xl space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white flex items-center gap-2">
                      <span>🔐</span>
                      <span>Razorpay Secure Checkout</span>
                    </span>
                    {razorpayTestMode && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        Test Mode Sandbox
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Clicking below opens Razorpay’s secure popup supporting <strong>UPI / QR</strong>, <strong>Credit &amp; Debit Cards</strong>, <strong>Net Banking</strong>, and <strong>Wallets</strong>.
                  </p>
                  {razorpayTestMode && (
                    <div className="text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-2 space-y-0.5">
                      <div><strong>Sandbox UPI:</strong> <code>success@razorpay</code> (or <code>failure@razorpay</code>)</div>
                      <div><strong>Sandbox Card:</strong> <code>4100 2800 0000 1007</code> · any future expiry/CVV · 4–10 digit OTP</div>
                    </div>
                  )}
                </div>
              )}

              {quote.requiresOrderPayment && quote.totalPayableMinor > 0 && checkoutMode === 'simulated' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                      Select Payment Method:
                    </label>
                    <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
                      {(['card', 'upi', 'netbanking'] as const).map((method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setPaymentMethod(method)}
                          className={`py-2.5 px-2 sm:px-3 rounded-xl border text-[11px] sm:text-xs font-semibold transition flex flex-col items-center gap-1 min-w-0 ${
                            paymentMethod === method
                              ? 'bg-amber-500/10 border-amber-500/60 text-amber-300 shadow-sm'
                              : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          <span className="text-base">
                            {method === 'card' ? '💳' : method === 'upi' ? '📱' : '🏦'}
                          </span>
                          <span>
                            {method === 'card' ? 'Card' : method === 'upi' ? 'UPI / QR' : 'Net Banking'}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {paymentMethod === 'card' && (
                    <div className="space-y-3 p-4 bg-slate-950/70 border border-slate-800 rounded-2xl">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-xs font-bold text-slate-300">Credit / Debit Card</span>
                        <button
                          type="button"
                          onClick={handleFillDemoCard}
                          className="text-[11px] text-amber-400 hover:underline flex items-center gap-1"
                        >
                          <span>🔑 Fill Demo Card</span>
                        </button>
                      </div>
                      <input
                        type="text"
                        placeholder="Cardholder Name"
                        value={cardName}
                        onChange={(e) => setCardName(e.target.value)}
                        className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                      <input
                        type="text"
                        placeholder="Card Number"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500 font-mono"
                      />
                      <div className="grid grid-cols-2 gap-3">
                        <input
                          type="text"
                          placeholder="MM / YY"
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500 font-mono"
                        />
                        <input
                          type="password"
                          placeholder="CVV"
                          maxLength={4}
                          value={cardCvv}
                          onChange={(e) => setCardCvv(e.target.value)}
                          className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500 font-mono"
                        />
                      </div>
                    </div>
                  )}

                  {paymentMethod === 'upi' && (
                    <div className="space-y-3 p-4 bg-slate-950/70 border border-slate-800 rounded-2xl">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-xs font-bold text-slate-300">Virtual Payment Address (VPA)</span>
                        <button
                          type="button"
                          onClick={handleFillDemoUpi}
                          className="text-[11px] text-amber-400 hover:underline flex items-center gap-1"
                        >
                          <span>⚡ Fill Demo VPA</span>
                        </button>
                      </div>
                      <input
                        type="text"
                        placeholder="e.g. yourname@okhdfcbank"
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500 font-mono"
                      />
                    </div>
                  )}

                  {paymentMethod === 'netbanking' && (
                    <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-2xl space-y-2">
                      <span className="text-xs font-bold text-slate-300">Popular Indian Banks</span>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        {['HDFC Bank', 'ICICI Bank', 'State Bank of India', 'Axis Bank'].map((bank) => (
                          <div
                            key={bank}
                            className="p-2.5 bg-slate-900 border border-slate-800 rounded-xl text-slate-300 flex items-center gap-2"
                          >
                            <span>🏛️</span>
                            <span className="truncate">{bank}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Submit Checkout CTA */}
              <button
                type="button"
                onClick={handleProcessCheckout}
                disabled={
                  isProcessing ||
                  loadingQuote ||
                  (quote.requiresOrderPayment && quote.totalPayableMinor > 0 && checkoutMode === 'disabled')
                }
                className="w-full py-3.5 px-4 bg-gradient-to-r from-amber-500 via-amber-600 to-rose-600 hover:from-amber-400 hover:to-rose-500 text-slate-950 font-bold rounded-xl text-sm transition shadow-[0_0_25px_rgba(245,158,11,0.3)] disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isProcessing ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-slate-950 border-t-transparent" />
                    <span>{processingStep || 'Processing...'}</span>
                  </>
                ) : quote.requiresOrderPayment && quote.totalPayableMinor === 0 ? (
                  <>
                    <span>🎉 Claim 100% Discount &amp; Publish Free</span>
                    <span>→</span>
                  </>
                ) : quote.requiresOrderPayment ? (
                  <>
                    <span>🔒 Pay {fmt(quote.totalPayableMinor)} &amp; Publish Invitation</span>
                    <span>→</span>
                  </>
                ) : (
                  <>
                    <span>✨ Activate &amp; Publish Invitation (Free)</span>
                    <span>→</span>
                  </>
                )}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
