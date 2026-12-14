import { currencies, type Currency } from "@/constants/index";
import { findPromoDiscount, normalizePromoCode } from "@/lib/promo-codes";
import { getPromoBreakdown, type AppliedPromo } from "@/lib/promo";
import { normalizeTokens, tokensToAmount } from "@/lib/token-pricing";

export interface PromoOrder {
  tokens: number;
  currency: Currency;
  promo: AppliedPromo;
  paidAmount: number;
}

export type PromoOrderResult =
  | { ok: true; order: PromoOrder }
  | { ok: false; error: string };

/** Server-side pricing of a token order with a promo code. */
export const priceOrderWithPromo = (
  rawCode: string,
  rawTokens: unknown,
  currency: string,
): PromoOrderResult => {
  const code = normalizePromoCode(rawCode);
  const discountPercent = findPromoDiscount(code);
  if (discountPercent === null) return { ok: false, error: "Invalid promo code" };

  const tokens = normalizeTokens(Number(rawTokens));
  if (tokens <= 0 || !currencies.includes(currency as Currency)) {
    return { ok: false, error: "Tokens and a supported currency are required" };
  }

  const { discountAmount, paidAmount } = getPromoBreakdown(
    tokensToAmount(tokens, currency as Currency),
    discountPercent,
  );

  return {
    ok: true,
    order: {
      tokens,
      currency: currency as Currency,
      promo: { code, discountPercent, discountAmount },
      paidAmount: Math.round(paidAmount * 100) / 100,
    },
  };
};
