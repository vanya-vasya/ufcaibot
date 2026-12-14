export const clampDiscountPercent = (value: number): number => {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(value, 0), 100);
};

export interface PromoBreakdown {
  discountAmount: number;
  paidAmount: number;
}

export const getPromoBreakdown = (
  amount: number,
  discountPercent: number,
): PromoBreakdown => {
  const discountAmount =
    Math.round(amount * clampDiscountPercent(discountPercent)) / 100;
  return { discountAmount, paidAmount: amount - discountAmount };
};

export interface AppliedPromo {
  code: string;
  discountPercent: number;
  discountAmount: number;
}

const PROMO_DESCRIPTION_PATTERN =
  / \| Promo (\S+) \(-([\d.]+)%, -([\d.]+) [A-Z]+\)$/;

/** Appended to the payment description so the webhook/receipt can show the promo. */
export const formatPromoDescription = (
  promo: AppliedPromo,
  currency: string,
): string =>
  ` | Promo ${promo.code} (-${promo.discountPercent}%, -${promo.discountAmount.toFixed(2)} ${currency})`;

export const splitPromoDescription = (
  description: string,
): { description: string; promo: AppliedPromo | null } => {
  const match = description.match(PROMO_DESCRIPTION_PATTERN);
  if (!match) return { description, promo: null };
  return {
    description: description.slice(0, match.index),
    promo: {
      code: match[1],
      discountPercent: Number(match[2]),
      discountAmount: Number(match[3]),
    },
  };
};
