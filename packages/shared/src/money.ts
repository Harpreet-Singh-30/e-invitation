import type { SupportedCurrency } from './enums.js';

export interface TaxSplitMinor {
  taxableMinor: number;
  taxInvoiceMinor: number;
  taxAddedMinor: number;
  totalMinor: number;
}

/** Convert decimal major currency units (e.g. INR/USD) into integer minor units (`100` minor = 1 major). */
export function toMinorUnits(majorAmount: number): number {
  if (!Number.isFinite(majorAmount) || majorAmount < 0) {
    throw new RangeError(`Invalid currency amount: ${majorAmount}`);
  }
  return Math.round(majorAmount * 100);
}

/** Format integer minor units cleanly for display without floating-point drift. */
export function formatMinorCurrency(amountMinor: number, currency: SupportedCurrency = 'INR'): string {
  const major = amountMinor / 100;
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: amountMinor % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(major);
}

/** Extract inclusive GST/tax components from gross customer payment (`10000` bps = `100%`). */
export function computeTaxInclusiveSplit(grossMinor: number, taxRateBps: number): TaxSplitMinor {
  if (!Number.isInteger(grossMinor) || grossMinor < 0) {
    throw new RangeError(`grossMinor must be a non-negative integer, got ${grossMinor}`);
  }
  if (!Number.isInteger(taxRateBps) || taxRateBps < 0) {
    throw new RangeError(`taxRateBps must be a non-negative integer, got ${taxRateBps}`);
  }
  const taxInvoiceMinor =
    taxRateBps === 0 ? 0 : Math.round((grossMinor * taxRateBps) / (10000 + taxRateBps));
  return {
    taxableMinor: grossMinor - taxInvoiceMinor,
    taxInvoiceMinor,
    taxAddedMinor: 0,
    totalMinor: grossMinor,
  };
}

/** Compute add-on GST/tax components on top of net taxable minor amount (`TAX_EXCLUSIVE` mode). */
export function computeTaxExclusiveSplit(netMinor: number, taxRateBps: number): TaxSplitMinor {
  if (!Number.isInteger(netMinor) || netMinor < 0) {
    throw new RangeError(`netMinor must be a non-negative integer, got ${netMinor}`);
  }
  if (!Number.isInteger(taxRateBps) || taxRateBps < 0) {
    throw new RangeError(`taxRateBps must be a non-negative integer, got ${taxRateBps}`);
  }
  const taxInvoiceMinor = taxRateBps === 0 ? 0 : Math.round((netMinor * taxRateBps) / 10000);
  return {
    taxableMinor: netMinor,
    taxInvoiceMinor,
    taxAddedMinor: taxInvoiceMinor,
    totalMinor: netMinor + taxInvoiceMinor,
  };
}

