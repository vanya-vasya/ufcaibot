import {
  formatPromoDescription,
  getPromoBreakdown,
  splitPromoDescription,
} from "@/lib/promo";
import { DEFAULT_PROMO_CODES, findPromoDiscount, parsePromoCodes } from "@/lib/promo-codes";

describe("promo breakdown", () => {
  it("applies the percent discount", () => {
    expect(getPromoBreakdown(10, 10)).toEqual({ discountAmount: 1, paidAmount: 9 });
  });

  it("clamps the discount to 0..100", () => {
    expect(getPromoBreakdown(10, -5).paidAmount).toBe(10);
    expect(getPromoBreakdown(10, 150).paidAmount).toBe(0);
  });
});

describe("promo description round trip", () => {
  it("formats and splits the promo suffix", () => {
    const promo = { code: "SAVE10", discountPercent: 10, discountAmount: 1 };
    const description = `ufcaibot Tokens Purchase (50 Tokens)${formatPromoDescription(promo, "GBP")}`;

    expect(description).toBe(
      "ufcaibot Tokens Purchase (50 Tokens) | Promo SAVE10 (-10%, -1.00 GBP)",
    );
    expect(splitPromoDescription(description)).toEqual({
      description: "ufcaibot Tokens Purchase (50 Tokens)",
      promo,
    });
  });

  it("leaves descriptions without a promo untouched", () => {
    expect(splitPromoDescription("ufcaibot Tokens Purchase (50 Tokens)")).toEqual({
      description: "ufcaibot Tokens Purchase (50 Tokens)",
      promo: null,
    });
  });
});

describe("promo codes config", () => {
  it("parses valid entries and skips invalid ones", () => {
    expect(parsePromoCodes("save10:10, VIP20:20,bad,ZERO:0,FULL:100,TOO:101,x y:5")).toEqual({
      SAVE10: 10,
      VIP20: 20,
      FULL: 100,
    });
  });

  it("finds codes case-insensitively and returns null for unknown ones", () => {
    expect(findPromoDiscount(" save10 ", "SAVE10:10")).toBe(10);
    expect(findPromoDiscount("NOPE", "SAVE10:10")).toBeNull();
    expect(findPromoDiscount("SAVE10", undefined)).toBeNull();
  });

  it("has built-in PROMO1 ... PROMO100 codes", () => {
    expect(Object.keys(DEFAULT_PROMO_CODES)).toHaveLength(100);
    expect(findPromoDiscount("PROMO1", undefined)).toBe(1);
    expect(findPromoDiscount("promo3", undefined)).toBe(3);
    expect(findPromoDiscount("PROMO5", undefined)).toBe(5);
    expect(findPromoDiscount("PROMO50", undefined)).toBe(50);
    expect(findPromoDiscount("PROMO100", undefined)).toBe(100);
    expect(findPromoDiscount("PROMO0", undefined)).toBeNull();
    expect(findPromoDiscount("PROMO101", undefined)).toBeNull();
  });

  it("lets PROMO_CODES override a built-in code", () => {
    expect(findPromoDiscount("PROMO5", "PROMO5:50")).toBe(50);
  });
});
