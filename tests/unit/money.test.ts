import { describe, it, expect } from "vitest";
import {
  computeInvoiceFinancials,
  computeLineTotalMinor,
  computeTreatmentPlanTotals,
  formatMoneyMinor,
  parseMajorToMinor,
} from "@/lib/money";

describe("money minor-unit arithmetic", () => {
  it("computes line totals without floating point errors", () => {
    expect(computeLineTotalMinor(1, 9000, 0)).toBe(9000);
    expect(computeLineTotalMinor(3, 1255, 500)).toBe(3265);
    expect(computeLineTotalMinor(1, 5000, 99999)).toBe(0);
  });

  it("parses major string values to exact integer minor units", () => {
    expect(parseMajorToMinor("120.50")).toBe(12050);
    expect(parseMajorToMinor("19.99")).toBe(1999);
    expect(parseMajorToMinor("45,25")).toBe(4525);
    expect(parseMajorToMinor(0.1 + 0.2)).toBe(30);
  });

  it("computes treatment plan totals excluding cancelled and declined items", () => {
    const totals = computeTreatmentPlanTotals([
      { totalMinor: 10000, status: "COMPLETED" },
      { totalMinor: 25000, status: "ACCEPTED" },
      { totalMinor: 15000, status: "PROPOSED" },
      { totalMinor: 9000, status: "CANCELLED" },
      { totalMinor: 8000, status: "DECLINED" },
    ]);
    expect(totals.estimatedTotalMinor).toBe(50000);
    expect(totals.completedValueMinor).toBe(10000);
    expect(totals.remainingValueMinor).toBe(40000);
  });

  it("computes invoice status transitions for partial, paid, refund, and void", () => {
    const unpaid = computeInvoiceFinancials({ items: [{ totalMinor: 10000 }], paidMinor: 0 });
    expect(unpaid.status).toBe("ISSUED");
    expect(unpaid.balanceMinor).toBe(10000);

    const partial = computeInvoiceFinancials({ items: [{ totalMinor: 10000 }], paidMinor: 4000 });
    expect(partial.status).toBe("PARTIALLY_PAID");
    expect(partial.balanceMinor).toBe(6000);

    const paid = computeInvoiceFinancials({ items: [{ totalMinor: 10000 }], paidMinor: 10000 });
    expect(paid.status).toBe("PAID");
    expect(paid.balanceMinor).toBe(0);

    const refunded = computeInvoiceFinancials({
      items: [{ totalMinor: 10000 }],
      paidMinor: 10000,
      refundMinor: 3000,
    });
    expect(refunded.status).toBe("PARTIALLY_PAID");
    expect(refunded.paidMinor).toBe(7000);
    expect(refunded.balanceMinor).toBe(3000);

    const voided = computeInvoiceFinancials({
      items: [{ totalMinor: 10000 }],
      paidMinor: 0,
      isVoid: true,
    });
    expect(voided.status).toBe("VOID");
    expect(voided.balanceMinor).toBe(0);
  });

  it("formats BAM currency string in English and Bosnian", () => {
    const enFormatted = formatMoneyMinor(12500, "BAM", "en");
    expect(enFormatted).toContain("125.00");
    expect(enFormatted).toContain("BAM");

    const bsFormatted = formatMoneyMinor(656000, "BAM", "bs");
    expect(bsFormatted).toBe("6.560,00 BAM");
  });
});
