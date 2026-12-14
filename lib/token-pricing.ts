import { GENERATIONS_PRICE } from "@/constants";
import { currenciesRate, type Currency } from "@/constants/index";

/** Guards against float noise such as 0.6 / 0.2 = 2.9999999999999996. */
const EPSILON = 1e-9;

export const normalizeTokens = (tokens: number): number =>
  Number.isFinite(tokens) && tokens > 0 ? Math.floor(tokens) : 0;

/** Price of one token in the given currency (GENERATIONS_PRICE is quoted in GBP). */
export const getUnitPrice = (currency: Currency): number => {
  if (currency === "GBP") return GENERATIONS_PRICE;
  return (GENERATIONS_PRICE / currenciesRate.GBP) * currenciesRate[currency];
};

/** Fixed EUR prices (in cents) for the standard token packs. */
export const EUR_FIXED_PRICES_CENTS: Readonly<Record<number, number>> = {
  25: 593,
  30: 713,
  35: 830,
  50: 1190,
  55: 1307,
  65: 1552,
  75: 1789,
  110: 2621,
  190: 4519,
};

export const tokensToAmount = (tokens: number, currency: Currency): number => {
  const count = normalizeTokens(tokens);
  const fixedCents = currency === "EUR" ? EUR_FIXED_PRICES_CENTS[count] : undefined;
  if (fixedCents !== undefined) return fixedCents / 100;
  return count * getUnitPrice(currency);
};

/** Whole tokens that fit into the amount; a partial token is never charged or granted. */
export const amountToTokens = (amount: number, currency: Currency): number => {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  let tokens = Math.floor(amount / getUnitPrice(currency) + EPSILON);
  // Fixed pack prices deviate slightly from the linear rate, so settle on the
  // largest token count whose price still fits into the amount.
  while (tokensToAmount(tokens + 1, currency) <= amount + EPSILON) tokens += 1;
  while (tokens > 0 && tokensToAmount(tokens, currency) > amount + EPSILON) tokens -= 1;
  return tokens;
};

/** Keeps digits and a single dot (a comma counts as the dot), at most two decimals: "5,678" -> "5.67". */
export const sanitizeAmountInput = (raw: string): string => {
  const cleaned = raw.replace(",", ".").replace(/[^\d.]/g, "");
  const [whole, ...fraction] = cleaned.split(".");
  if (fraction.length === 0) return whole;
  return `${whole}.${fraction.join("").slice(0, 2)}`;
};
