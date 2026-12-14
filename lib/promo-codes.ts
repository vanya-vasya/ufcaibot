const PROMO_CODE_PATTERN = /^[A-Z0-9_-]{1,32}$/;

export const normalizePromoCode = (code: string): string =>
  code.trim().toUpperCase();

const MIN_PERCENT = 1;
const MAX_PERCENT = 100;

/** Built-in codes PROMO1 ... PROMO100 giving 1% ... 100% off. */
export const DEFAULT_PROMO_CODES: Record<string, number> = Object.fromEntries(
  Array.from({ length: MAX_PERCENT - MIN_PERCENT + 1 }, (_, index) => {
    const percent = MIN_PERCENT + index;
    return [`PROMO${percent}`, percent];
  }),
);

/** Parses "SAVE10:10,VIP20:20" (code:percent) into a code -> percent map. */
export const parsePromoCodes = (raw: string | undefined): Record<string, number> =>
  (raw ?? "").split(",").reduce<Record<string, number>>((codes, entry) => {
    const [rawCode = "", rawPercent = ""] = entry.split(":");
    const code = normalizePromoCode(rawCode);
    const percent = Number(rawPercent);
    if (!PROMO_CODE_PATTERN.test(code)) return codes;
    if (!Number.isFinite(percent) || percent < MIN_PERCENT || percent > MAX_PERCENT) return codes;
    return { ...codes, [code]: percent };
  }, {});

/** Discount percent for a valid promo code, or null. The PROMO_CODES env var adds to / overrides the built-in codes. */
export const findPromoDiscount = (
  code: string,
  raw: string | undefined = process.env.PROMO_CODES,
): number | null => {
  const percent = { ...DEFAULT_PROMO_CODES, ...parsePromoCodes(raw) }[
    normalizePromoCode(code)
  ];
  return percent ?? null;
};
