const PROMO_CODE_PATTERN = /^[A-Z0-9_-]{1,32}$/;

export const normalizePromoCode = (code: string): string =>
  code.trim().toUpperCase();

/** Parses "SAVE10:10,VIP20:20" (code:percent) into a code -> percent map. */
export const parsePromoCodes = (raw: string | undefined): Record<string, number> =>
  (raw ?? "").split(",").reduce<Record<string, number>>((codes, entry) => {
    const [rawCode = "", rawPercent = ""] = entry.split(":");
    const code = normalizePromoCode(rawCode);
    const percent = Number(rawPercent);
    if (!PROMO_CODE_PATTERN.test(code)) return codes;
    if (!Number.isFinite(percent) || percent <= 0 || percent >= 100) return codes;
    return { ...codes, [code]: percent };
  }, {});

/** Discount percent for a valid promo code, or null. Codes come from the PROMO_CODES env var. */
export const findPromoDiscount = (
  code: string,
  raw: string | undefined = process.env.PROMO_CODES,
): number | null => {
  const percent = parsePromoCodes(raw)[normalizePromoCode(code)];
  return percent ?? null;
};
