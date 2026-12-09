import { CampaignStatus, DiscountType, StackingPolicy, TaxMode, EntitlementStatus, PromoTargetScope } from '@prisma/client';
import { computeTaxExclusiveSplit, computeTaxInclusiveSplit, OrderType } from '@invitehub/shared';
import { DomainError } from '../common/errors';
import { DbClient, getPlatformSetting } from '../common/locks';

export type QuoteAction =
  | 'ALREADY_OWNED'
  | 'FREE_LATERAL_SWAP'
  | 'BALANCE_SETTLEMENT'
  | 'INITIAL_PURCHASE'
  | 'TEMPLATE_UPGRADE'
  | 'LATERAL_SWITCH_FEE';

export interface AppliedCampaignLine {
  campaignId: string;
  campaignName: string;
  ruleId: string;
  ruleName: string;
  scopeType: PromoTargetScope;
  discountType: DiscountType;
  discountValue: number;
  discountAmountMinor: number;
}

export interface PricingQuote {
  invitationId: string;
  themeId: string;
  themeName: string;
  themeSlug: string;
  currency: string;
  action: QuoteAction;
  requiresOrderPayment: boolean;
  orderType: OrderType | null;
  taxMode: TaxMode;
  taxRateBps: number;
  gstSacCode: string;
  subtotalMinor: number;
  templatePromoDiscountMinor: number;
  campaignDiscountMinor: number;
  couponDiscountMinor: number;
  afterTemplatePromoMinor: number;
  afterCampaignPromoMinor: number;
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
  appliedCampaigns: AppliedCampaignLine[];
  appliedCoupon: {
    id: string;
    code: string;
    discountAmountMinor: number;
    isInfluencerPromo?: boolean;
    influencerId?: string;
    influencerName?: string;
    discountBps?: number;
  } | null;
  targetEntitlementId: string | null;
  explanationSummary: string;
}

function computeDiscountAmount(
  eligibleMinor: number,
  discountType: DiscountType,
  discountValue: number,
  maxDiscountMinor?: number | null
): number {
  if (eligibleMinor <= 0 || discountType === DiscountType.NONE || discountValue <= 0) {
    return 0;
  }
  let discount: number;
  if (discountType === DiscountType.FIXED_AMOUNT) {
    discount = discountValue;
  } else if (discountType === DiscountType.OVERRIDE_PRICE) {
    discount = Math.max(0, eligibleMinor - discountValue);
  } else {
    discount = Math.round((eligibleMinor * discountValue) / 10000);
  }
  if (maxDiscountMinor !== null && maxDiscountMinor !== undefined) {
    discount = Math.min(discount, maxDiscountMinor);
  }
  return Math.max(0, Math.min(eligibleMinor, discount));
}

function doesTargetMatchTheme(
  scopeType: PromoTargetScope,
  targets: Array<{ themeId: string | null; contentTypeId: string | null; termId: string | null }>,
  theme: { id: string; primaryContentTypeId: string | null; termIds: string[] }
): boolean {
  if (scopeType === PromoTargetScope.ALL_TEMPLATES) return true;
  if (scopeType === PromoTargetScope.TEMPLATE) {
    return targets.some((t) => t.themeId === theme.id);
  }
  if (scopeType === PromoTargetScope.CONTENT_TYPE) {
    return Boolean(theme.primaryContentTypeId && targets.some((t) => t.contentTypeId === theme.primaryContentTypeId));
  }
  if (scopeType === PromoTargetScope.TAXONOMY_TERM) {
    return targets.some((t) => t.termId !== null && theme.termIds.includes(t.termId));
  }
  return false;
}

/**
 * Authoritative server-side PricingEngine (strictly minor integer units, never trusts client prices).
 * Evaluates template pricing, promotions, coupon, available credit, swap allowances, and GST breakdown.
 */
export async function computePricingQuote(
  db: DbClient,
  input: {
    userId: string;
    invitationId: string;
    themeId: string;
    currency?: string;
    couponCode?: string | null;
    now?: Date;
  }
): Promise<PricingQuote> {
  const now = input.now ?? new Date();
  const currency = (input.currency || 'INR').toUpperCase();

  const settingsRows = await db.platformSetting.findMany({
    where: {
      key: {
        in: [
          'tax.gst_sac_code',
          'tax.gst_rate_bps',
          'tax.default_mode',
          'credits.free_lateral_swap_allowance',
          'credits.post_allowance_switch_fee_minor',
        ],
      },
    },
    select: { key: true, valueJson: true },
  });
  const settingsMap = new Map(settingsRows.map((r) => [r.key, r.valueJson]));
  const gstSacCode = (settingsMap.get('tax.gst_sac_code') as string) ?? '997331';
  const gstRateBps = (settingsMap.get('tax.gst_rate_bps') as number) ?? 1800;
  const defaultTaxMode = (settingsMap.get('tax.default_mode') as TaxMode) ?? TaxMode.TAX_INCLUSIVE;
  const defaultSwapAllowance = (settingsMap.get('credits.free_lateral_swap_allowance') as number) ?? 2;
  const postAllowanceFeeMinor = (settingsMap.get('credits.post_allowance_switch_fee_minor') as number) ?? 14900;

  const invitation = await db.invitation.findFirst({
    where: { id: input.invitationId, deletedAt: null },
    include: { creditAccount: true },
  });
  if (!invitation) {
    throw new DomainError(404, 'INVITATION_NOT_FOUND', 'Invitation not found');
  }
  if (invitation.userId !== input.userId) {
    throw new DomainError(403, 'FORBIDDEN', 'Only the invitation owner can quote or purchase designs');
  }

  const theme = await db.theme.findFirst({
    where: { id: input.themeId, deletedAt: null },
    include: {
      pricing: { where: { currency, isActive: true } },
      entityTerms: { select: { termId: true } },
    },
  });
  if (!theme) {
    throw new DomainError(404, 'THEME_NOT_FOUND', 'Template theme not found');
  }

  const pricing = theme.pricing[0];
  if (!pricing) {
    throw new DomainError(400, 'THEME_PRICING_UNAVAILABLE', `Template "${theme.name}" is not priced in ${currency}`);
  }
  if (pricing.basePriceMinor <= 0) {
    throw new DomainError(409, 'FREE_TIER_DISABLED', 'All templates require paid publication pricing; free templates are disabled.');
  }

  const creditAccount = invitation.creditAccount;
  if (creditAccount && creditAccount.currency !== currency) {
    throw new DomainError(409, 'CURRENCY_MISMATCH', `Invitation currency is ${creditAccount.currency}, not ${currency}`);
  }

  const availableCreditMinor = creditAccount?.availableCreditMinor ?? 0;
  const totalCreatedMinor = creditAccount?.totalCreatedMinor ?? 0;
  const totalRefundedMinor = creditAccount?.totalRefundedMinor ?? 0;
  const effectiveRemainingPool = totalCreatedMinor - totalRefundedMinor;
  const lateralSwapsUsed = creditAccount?.lateralSwapsUsed ?? 0;
  const maxLateralSwapsAllowed = creditAccount?.maxLateralSwapsAllowed ?? defaultSwapAllowance;
  const lateralSwapsRemaining = Math.max(0, maxLateralSwapsAllowed - lateralSwapsUsed);

  const existingEntitlement = await db.invitationEntitlement.findFirst({
    where: {
      invitationId: invitation.id,
      themeId: theme.id,
      status: { in: [EntitlementStatus.ACTIVE, EntitlementStatus.SUSPENDED_BALANCE_DUE] },
    },
  });

  // 1. Check already owned or suspended balance settlement
  if (existingEntitlement?.status === EntitlementStatus.ACTIVE) {
    return {
      invitationId: invitation.id,
      themeId: theme.id,
      themeName: theme.name,
      themeSlug: theme.slug,
      currency,
      action: 'ALREADY_OWNED',
      requiresOrderPayment: false,
      orderType: null,
      taxMode: defaultTaxMode,
      taxRateBps: gstRateBps,
      gstSacCode,
      subtotalMinor: 0,
      templatePromoDiscountMinor: 0,
      campaignDiscountMinor: 0,
      couponDiscountMinor: 0,
      afterTemplatePromoMinor: 0,
      afterCampaignPromoMinor: 0,
      afterCouponMinor: 0,
      availableCreditMinor,
      creditAppliedMinor: 0,
      switchFeeMinor: 0,
      taxableAmountMinor: 0,
      taxInvoiceMinor: 0,
      taxAddedMinor: 0,
      totalPayableMinor: 0,
      lateralSwapsUsed,
      maxLateralSwapsAllowed,
      lateralSwapsRemaining,
      appliedCampaigns: [],
      appliedCoupon: null,
      targetEntitlementId: existingEntitlement.id,
      explanationSummary: `You already own "${theme.name}" on this invitation — switching back is free.`,
    };
  }

  if (existingEntitlement?.status === EntitlementStatus.SUSPENDED_BALANCE_DUE && existingEntitlement.shortfallMinor > 0) {
    const shortfall = existingEntitlement.shortfallMinor;
    const taxSplit =
      defaultTaxMode === TaxMode.TAX_INCLUSIVE
        ? computeTaxInclusiveSplit(shortfall, gstRateBps)
        : computeTaxExclusiveSplit(shortfall, gstRateBps);
    return {
      invitationId: invitation.id,
      themeId: theme.id,
      themeName: theme.name,
      themeSlug: theme.slug,
      currency,
      action: 'BALANCE_SETTLEMENT',
      requiresOrderPayment: true,
      orderType: 'BALANCE_SETTLEMENT',
      taxMode: defaultTaxMode,
      taxRateBps: gstRateBps,
      gstSacCode,
      subtotalMinor: shortfall,
      templatePromoDiscountMinor: 0,
      campaignDiscountMinor: 0,
      couponDiscountMinor: 0,
      afterTemplatePromoMinor: shortfall,
      afterCampaignPromoMinor: shortfall,
      afterCouponMinor: shortfall,
      availableCreditMinor,
      creditAppliedMinor: 0,
      switchFeeMinor: 0,
      taxableAmountMinor: taxSplit.taxableMinor,
      taxInvoiceMinor: taxSplit.taxInvoiceMinor,
      taxAddedMinor: taxSplit.taxAddedMinor,
      totalPayableMinor: taxSplit.totalMinor,
      lateralSwapsUsed,
      maxLateralSwapsAllowed,
      lateralSwapsRemaining,
      appliedCampaigns: [],
      appliedCoupon: null,
      targetEntitlementId: existingEntitlement.id,
      explanationSummary: `Settle ₹${(shortfall / 100).toFixed(2)} shortfall from prior refund to reactivate "${theme.name}".`,
    };
  }

  // 2. Compute discount chain on catalog price
  const subtotalMinor = pricing.basePriceMinor;
  const promoWindowActive =
    pricing.promoDiscountType !== DiscountType.NONE &&
    (!pricing.promoStartsAt || pricing.promoStartsAt <= now) &&
    (!pricing.promoEndsAt || pricing.promoEndsAt >= now);

  const templatePromoDiscountMinor = promoWindowActive
    ? computeDiscountAmount(subtotalMinor, pricing.promoDiscountType, pricing.promoDiscountValue)
    : 0;
  const afterTemplatePromoMinor = subtotalMinor - templatePromoDiscountMinor;

  const themeMatchMeta = {
    id: theme.id,
    primaryContentTypeId: theme.primaryContentTypeId,
    termIds: theme.entityTerms.map((t) => t.termId),
  };

  // Evaluate active campaigns in ascending priority
  const activeCampaigns = await db.promotionCampaign.findMany({
    where: {
      currency,
      status: CampaignStatus.ACTIVE,
      startsAt: { lte: now },
      endsAt: { gte: now },
    },
    include: {
      rules: {
        where: { isActive: true },
        orderBy: [{ priority: 'asc' }],
        include: { targets: true },
      },
    },
    orderBy: [{ priority: 'asc' }, { id: 'asc' }],
  });

  let runningMinor = afterTemplatePromoMinor;
  let campaignDiscountMinor = 0;
  let allowCouponWithCampaign = true;
  const appliedCampaigns: AppliedCampaignLine[] = [];

  for (const camp of activeCampaigns) {
    if (
      camp.maxTotalRedemptions !== null &&
      camp.currentRedemptions + camp.reservedRedemptions >= camp.maxTotalRedemptions
    ) {
      continue;
    }

    for (const rule of camp.rules) {
      if (templatePromoDiscountMinor > 0 && !rule.combinableWithTemplatePromo) {
        continue;
      }
      if (rule.minOrderAmountMinor !== null && subtotalMinor < rule.minOrderAmountMinor) {
        continue;
      }
      if (!doesTargetMatchTheme(rule.scopeType, rule.targets, themeMatchMeta)) {
        continue;
      }

      let rawDisc = computeDiscountAmount(runningMinor, rule.discountType, rule.discountValue, rule.maxDiscountMinor);
      if (camp.budgetCapMinor !== null) {
        const remainingBudget = camp.budgetCapMinor - (camp.budgetUsedMinor + camp.reservedBudgetMinor);
        rawDisc = Math.min(rawDisc, Math.max(0, remainingBudget));
      }

      if (rawDisc > 0) {
        campaignDiscountMinor += rawDisc;
        runningMinor -= rawDisc;
        allowCouponWithCampaign = allowCouponWithCampaign && rule.combinableWithCoupons;
        appliedCampaigns.push({
          campaignId: camp.id,
          campaignName: camp.name,
          ruleId: rule.id,
          ruleName: rule.name,
          scopeType: rule.scopeType,
          discountType: rule.discountType,
          discountValue: rule.discountValue,
          discountAmountMinor: rawDisc,
        });
        if (camp.stackingPolicy === StackingPolicy.EXCLUSIVE) {
          break;
        }
      }
    }

    if (appliedCampaigns.length > 0 && camp.stackingPolicy === StackingPolicy.EXCLUSIVE) {
      break;
    }
  }

  const afterCampaignPromoMinor = runningMinor;

  // Evaluate explicit coupon if provided
  let couponDiscountMinor = 0;
  let appliedCoupon: PricingQuote['appliedCoupon'] = null;

  if (input.couponCode && input.couponCode.trim()) {
    const cleanCode = input.couponCode.trim().toUpperCase();
    const coupon = await db.couponCode.findUnique({
      where: { code: cleanCode },
      include: {
        targets: true,
        influencerProfile: {
          select: {
            id: true,
            userId: true,
            promoCode: true,
            discountBps: true,
            commissionBps: true,
            status: true,
            user: { select: { name: true } },
          },
        },
      },
    });
    if (!coupon || !coupon.isActive || coupon.currency !== currency || coupon.startsAt > now || coupon.endsAt < now) {
      throw new DomainError(400, 'INVALID_COUPON', `Promo or coupon code "${cleanCode}" is invalid or expired`);
    }
    if (coupon.influencerProfile) {
      if (coupon.influencerProfile.status !== 'ACTIVE') {
        throw new DomainError(400, 'INVALID_COUPON', `Promo code "${cleanCode}" is currently inactive`);
      }
      if (coupon.influencerProfile.userId === input.userId) {
        throw new DomainError(403, 'SELF_REFERRAL_FORBIDDEN', 'Influencers cannot apply their own promotional code');
      }
    }
    if (!pricing.isCouponEligible) {
      throw new DomainError(400, 'COUPON_INELIGIBLE', `Template "${theme.name}" is excluded from promo code discounts`);
    }
    if (campaignDiscountMinor > 0 && (!coupon.isCombinableWithCampaign || !allowCouponWithCampaign)) {
      throw new DomainError(400, 'COUPON_NOT_COMBINABLE', 'Coupon cannot be stacked with active campaign discount');
    }
    if (coupon.minOrderAmountMinor !== null && subtotalMinor < coupon.minOrderAmountMinor) {
      throw new DomainError(400, 'COUPON_MIN_AMOUNT', 'Order subtotal does not meet coupon minimum requirement');
    }
    if (coupon.maxTotalUses !== null && coupon.currentUses + coupon.reservedUses >= coupon.maxTotalUses) {
      throw new DomainError(400, 'COUPON_EXHAUSTED', 'Coupon redemption limit reached');
    }
    if (coupon.maxUsesPerUser !== null) {
      const userUses = await db.couponRedemption.count({
        where: { couponId: coupon.id, userId: input.userId, status: { in: ['RESERVED', 'APPLIED'] } },
      });
      if (userUses >= coupon.maxUsesPerUser) {
        throw new DomainError(400, 'COUPON_USER_LIMIT', 'You have already redeemed this coupon');
      }
    }
    if (!doesTargetMatchTheme(coupon.scopeType, coupon.targets, themeMatchMeta)) {
      throw new DomainError(400, 'COUPON_TARGET_MISMATCH', 'Coupon is not valid for this template');
    }

    couponDiscountMinor = computeDiscountAmount(
      afterCampaignPromoMinor,
      coupon.discountType,
      coupon.discountValue,
      coupon.maxDiscountMinor
    );
    if (couponDiscountMinor > 0) {
      appliedCoupon = {
        id: coupon.id,
        code: coupon.code,
        discountAmountMinor: couponDiscountMinor,
        ...(coupon.influencerProfile
          ? {
              isInfluencerPromo: true,
              influencerId: coupon.influencerProfile.id,
              influencerName: coupon.influencerProfile.user?.name || 'Partner Creator',
              discountBps:
                coupon.discountType === DiscountType.PERCENTAGE
                  ? coupon.discountValue
                  : coupon.influencerProfile.discountBps,
            }
          : {}),
      };
    }
  }

  const afterCouponMinor = afterCampaignPromoMinor - couponDiscountMinor;

  // 3. Determine action based on existing invitation credit pool & lateral swap allowance
  // Note: No template is free to publish; if promo/coupon brings first-time price to 0, require a settled paid/zero-total order flow or admin comp rather than unrecorded free claim.
  if (availableCreditMinor === 0) {
    const taxSplit =
      defaultTaxMode === TaxMode.TAX_INCLUSIVE
        ? computeTaxInclusiveSplit(afterCouponMinor, gstRateBps)
        : computeTaxExclusiveSplit(afterCouponMinor, gstRateBps);

    return {
      invitationId: invitation.id,
      themeId: theme.id,
      themeName: theme.name,
      themeSlug: theme.slug,
      currency,
      action: 'INITIAL_PURCHASE',
      requiresOrderPayment: true,
      orderType: 'INITIAL_PURCHASE',
      taxMode: defaultTaxMode,
      taxRateBps: gstRateBps,
      gstSacCode,
      subtotalMinor,
      templatePromoDiscountMinor,
      campaignDiscountMinor,
      couponDiscountMinor,
      afterTemplatePromoMinor,
      afterCampaignPromoMinor,
      afterCouponMinor,
      availableCreditMinor: 0,
      creditAppliedMinor: 0,
      switchFeeMinor: 0,
      taxableAmountMinor: taxSplit.taxableMinor,
      taxInvoiceMinor: taxSplit.taxInvoiceMinor,
      taxAddedMinor: taxSplit.taxAddedMinor,
      totalPayableMinor: taxSplit.totalMinor,
      lateralSwapsUsed,
      maxLateralSwapsAllowed,
      lateralSwapsRemaining,
      appliedCampaigns,
      appliedCoupon,
      targetEntitlementId: null,
      explanationSummary: `Initial purchase of "${theme.name}": net price ${(afterCouponMinor / 100).toFixed(2)} ${currency}.`,
    };
  }

  // Upgrade (target exceeds available credit)
  if (afterCouponMinor > availableCreditMinor) {
    const netDeltaMinor = afterCouponMinor - availableCreditMinor;
    const taxSplit =
      defaultTaxMode === TaxMode.TAX_INCLUSIVE
        ? computeTaxInclusiveSplit(netDeltaMinor, gstRateBps)
        : computeTaxExclusiveSplit(netDeltaMinor, gstRateBps);

    return {
      invitationId: invitation.id,
      themeId: theme.id,
      themeName: theme.name,
      themeSlug: theme.slug,
      currency,
      action: 'TEMPLATE_UPGRADE',
      requiresOrderPayment: true,
      orderType: 'TEMPLATE_UPGRADE',
      taxMode: defaultTaxMode,
      taxRateBps: gstRateBps,
      gstSacCode,
      subtotalMinor,
      templatePromoDiscountMinor,
      campaignDiscountMinor,
      couponDiscountMinor,
      afterTemplatePromoMinor,
      afterCampaignPromoMinor,
      afterCouponMinor,
      availableCreditMinor,
      creditAppliedMinor: availableCreditMinor,
      switchFeeMinor: 0,
      taxableAmountMinor: taxSplit.taxableMinor,
      taxInvoiceMinor: taxSplit.taxInvoiceMinor,
      taxAddedMinor: taxSplit.taxAddedMinor,
      totalPayableMinor: taxSplit.totalMinor,
      lateralSwapsUsed,
      maxLateralSwapsAllowed,
      lateralSwapsRemaining,
      appliedCampaigns,
      appliedCoupon,
      targetEntitlementId: null,
      explanationSummary: `Upgrade to "${theme.name}": price ${(afterCouponMinor / 100).toFixed(2)} - prior credit ${(availableCreditMinor / 100).toFixed(2)} = ${(netDeltaMinor / 100).toFixed(2)} ${currency} difference.`,
    };
  }

  // Equal or lower price with available credit -> check lateral swap allowance
  if (lateralSwapsRemaining > 0) {
    return {
      invitationId: invitation.id,
      themeId: theme.id,
      themeName: theme.name,
      themeSlug: theme.slug,
      currency,
      action: 'FREE_LATERAL_SWAP',
      requiresOrderPayment: false,
      orderType: null,
      taxMode: defaultTaxMode,
      taxRateBps: gstRateBps,
      gstSacCode,
      subtotalMinor,
      templatePromoDiscountMinor,
      campaignDiscountMinor,
      couponDiscountMinor,
      afterTemplatePromoMinor,
      afterCampaignPromoMinor,
      afterCouponMinor,
      availableCreditMinor,
      creditAppliedMinor: 0,
      switchFeeMinor: 0,
      taxableAmountMinor: 0,
      taxInvoiceMinor: 0,
      taxAddedMinor: 0,
      totalPayableMinor: 0,
      lateralSwapsUsed,
      maxLateralSwapsAllowed,
      lateralSwapsRemaining,
      appliedCampaigns,
      appliedCoupon,
      targetEntitlementId: null,
      explanationSummary: `Free lateral swap to "${theme.name}" using existing purchase credit (${lateralSwapsRemaining} free swap(s) remaining).`,
    };
  }

  // Lateral swap allowance exhausted -> charge postAllowanceFeeMinor (non-creditable switch fee)
  const feeSplit =
    defaultTaxMode === TaxMode.TAX_INCLUSIVE
      ? computeTaxInclusiveSplit(postAllowanceFeeMinor, gstRateBps)
      : computeTaxExclusiveSplit(postAllowanceFeeMinor, gstRateBps);

  return {
    invitationId: invitation.id,
    themeId: theme.id,
    themeName: theme.name,
    themeSlug: theme.slug,
    currency,
    action: 'LATERAL_SWITCH_FEE',
    requiresOrderPayment: true,
    orderType: 'LATERAL_SWITCH_FEE',
    taxMode: defaultTaxMode,
    taxRateBps: gstRateBps,
    gstSacCode,
    subtotalMinor: postAllowanceFeeMinor,
    templatePromoDiscountMinor: 0,
    campaignDiscountMinor: 0,
    couponDiscountMinor: 0,
    afterTemplatePromoMinor: postAllowanceFeeMinor,
    afterCampaignPromoMinor: postAllowanceFeeMinor,
    afterCouponMinor: postAllowanceFeeMinor,
    availableCreditMinor,
    creditAppliedMinor: 0,
    switchFeeMinor: postAllowanceFeeMinor,
    taxableAmountMinor: feeSplit.taxableMinor,
    taxInvoiceMinor: feeSplit.taxInvoiceMinor,
    taxAddedMinor: feeSplit.taxAddedMinor,
    totalPayableMinor: feeSplit.totalMinor,
    lateralSwapsUsed,
    maxLateralSwapsAllowed,
    lateralSwapsRemaining: 0,
    appliedCampaigns: [],
    appliedCoupon: null,
    targetEntitlementId: null,
    explanationSummary: `Free swap allowance used (${lateralSwapsUsed}/${maxLateralSwapsAllowed}); switching to "${theme.name}" incurs a ${(postAllowanceFeeMinor / 100).toFixed(2)} ${currency} switching fee.`,
  };
}

