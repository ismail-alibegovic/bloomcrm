/**
 * Exact integer minor-unit monetary arithmetic (feninga / cents).
 * Never uses floating-point arithmetic for stored or billed totals.
 */

export function computeLineTotalMinor(
  quantity: number,
  unitPriceMinor: number,
  discountMinor = 0,
): number {
  const safeQty = Math.max(1, Math.trunc(quantity));
  const safeUnit = Math.max(0, Math.trunc(unitPriceMinor));
  const gross = safeQty * safeUnit;
  const safeDiscount = Math.min(gross, Math.max(0, Math.trunc(discountMinor)));
  return gross - safeDiscount;
}

export function parseMajorToMinor(value: string | number): number {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return 0;
    return Math.round(value * 100);
  }
  const normalized = value.replace(",", ".").replace(/[^\d.-]/g, "");
  const num = Number(normalized);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

export function formatMoneyMinor(
  amountMinor: number,
  currency = "BAM",
  locale: "bs" | "en" = "bs",
): string {
  const safeMinor = Math.trunc(amountMinor);
  const major = safeMinor / 100;
  // Use de-DE for deterministic dot-thousands / comma-decimal formatting in Bosnian (e.g. 6.560,00 BAM)
  const intlLocale = locale === "bs" ? "de-DE" : "en-US";
  const formattedNumber = new Intl.NumberFormat(intlLocale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(major);

  return `${formattedNumber} ${currency}`;
}

export interface PlanItemAmountInput {
  totalMinor: number;
  status: string;
}

export function computeTreatmentPlanTotals(items: PlanItemAmountInput[]): {
  estimatedTotalMinor: number;
  completedValueMinor: number;
  remainingValueMinor: number;
} {
  let estimatedTotalMinor = 0;
  let completedValueMinor = 0;

  for (const item of items) {
    if (item.status === "CANCELLED" || item.status === "DECLINED") {
      continue;
    }
    const line = Math.max(0, Math.trunc(item.totalMinor));
    estimatedTotalMinor += line;
    if (item.status === "COMPLETED") {
      completedValueMinor += line;
    }
  }

  return {
    estimatedTotalMinor,
    completedValueMinor,
    remainingValueMinor: Math.max(0, estimatedTotalMinor - completedValueMinor),
  };
}

export function computeInvoiceFinancials(params: {
  items: Array<{ totalMinor: number }>;
  invoiceDiscountMinor?: number;
  paidMinor?: number;
  refundMinor?: number;
  isVoid?: boolean;
}): {
  subtotalMinor: number;
  discountMinor: number;
  totalMinor: number;
  paidMinor: number;
  balanceMinor: number;
  status: "ISSUED" | "PARTIALLY_PAID" | "PAID" | "VOID";
} {
  const subtotalMinor = params.items.reduce(
    (sum, item) => sum + Math.max(0, Math.trunc(item.totalMinor)),
    0,
  );
  const discountMinor = Math.min(
    subtotalMinor,
    Math.max(0, Math.trunc(params.invoiceDiscountMinor ?? 0)),
  );
  const totalMinor = Math.max(0, subtotalMinor - discountMinor);
  const netPaid = Math.max(
    0,
    Math.trunc(params.paidMinor ?? 0) - Math.trunc(params.refundMinor ?? 0),
  );

  if (params.isVoid) {
    return {
      subtotalMinor,
      discountMinor,
      totalMinor,
      paidMinor: netPaid,
      balanceMinor: 0,
      status: "VOID",
    };
  }

  const balanceMinor = Math.max(0, totalMinor - netPaid);
  let status: "ISSUED" | "PARTIALLY_PAID" | "PAID" = "ISSUED";
  if (totalMinor > 0 && balanceMinor === 0) {
    status = "PAID";
  } else if (netPaid > 0 && balanceMinor > 0) {
    status = "PARTIALLY_PAID";
  } else if (totalMinor === 0 && netPaid === 0) {
    status = "ISSUED";
  }

  return {
    subtotalMinor,
    discountMinor,
    totalMinor,
    paidMinor: netPaid,
    balanceMinor,
    status,
  };
}
