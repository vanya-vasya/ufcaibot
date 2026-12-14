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
