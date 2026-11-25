/**
 * Match advertising gold — priced against idle match length.
 *
 * Idle clock: 2 real seconds = 1 game minute → 90' = 180 real seconds.
 *
 * Early cup: 180g / full match → 1g per real second (20s = 20g).
 * At 10+ enlisted nations: 270g / match → 1.5g per second (20s = 30g).
 */
export const AD_MATCH_REAL_SECONDS = 180;

/** Full-match banner while the cup is still small (< 10 nations). */
export const AD_GOLD_BASE_PER_MATCH = 180;

/** Full-match banner once 10+ different countries are enlisted. */
export const AD_GOLD_SCALED_PER_MATCH = 270;

/** Distinct enlisted nations that flip pricing to the scaled tier. */
export const AD_COUNTRY_SCALE_THRESHOLD = 10;

/** Floor charge — early tier. */
export const AD_GOLD_MINIMUM_BASE = 20;

/** Floor charge — scaled tier (10+ countries). */
export const AD_GOLD_MINIMUM_SCALED = 30;

/** @deprecated use adPricingForCountryCount — kept as early-tier default. */
export const AD_GOLD_SUGGESTED_PER_MATCH = AD_GOLD_BASE_PER_MATCH;

/** @deprecated early-tier seconds/gold. Prefer adPricingForCountryCount. */
export const AD_SECONDS_PER_GOLD =
  AD_MATCH_REAL_SECONDS / AD_GOLD_BASE_PER_MATCH; // 1

/** @deprecated early-tier minimum. Prefer adPricingForCountryCount. */
export const AD_GOLD_MINIMUM = AD_GOLD_MINIMUM_BASE;

export const AD_PAY_CONTACT = {
  username: "Supertallgamer",
  region: "Goiás",
  country: "Brazil",
} as const;

export const AD_COOKIE = "pwc_ad";

export type AdPricing = {
  suggestedGold: number;
  matchSeconds: number;
  secondsPerGold: number;
  goldPerSecond: number;
  minimumGold: number;
  example20sGold: number;
  countryCount: number;
  countryThreshold: number;
  scaled: boolean;
  contact: typeof AD_PAY_CONTACT;
};

/** Gold for `seconds` at a given full-match rate + minimum. */
export function adGoldForSecondsAtRate(
  seconds: number,
  perMatch: number,
  minimum: number,
): number {
  const s = Math.max(0, Number(seconds) || 0);
  if (s <= 0) return minimum;
  const raw = (perMatch * s) / AD_MATCH_REAL_SECONDS;
  return Math.max(minimum, Math.ceil(raw));
}

/** Early-tier helper (no country count). */
export function adGoldForSeconds(seconds: number): number {
  return adGoldForSecondsAtRate(
    seconds,
    AD_GOLD_BASE_PER_MATCH,
    AD_GOLD_MINIMUM_BASE,
  );
}

/** Live rate sheet from how many distinct countries are in the cup. */
export function adPricingForCountryCount(countryCount: number): AdPricing {
  const n = Math.max(0, Math.floor(Number(countryCount) || 0));
  const scaled = n >= AD_COUNTRY_SCALE_THRESHOLD;
  const suggestedGold = scaled
    ? AD_GOLD_SCALED_PER_MATCH
    : AD_GOLD_BASE_PER_MATCH;
  const minimumGold = scaled
    ? AD_GOLD_MINIMUM_SCALED
    : AD_GOLD_MINIMUM_BASE;
  const goldPerSecond = suggestedGold / AD_MATCH_REAL_SECONDS;
  return {
    suggestedGold,
    matchSeconds: AD_MATCH_REAL_SECONDS,
    secondsPerGold: AD_MATCH_REAL_SECONDS / suggestedGold,
    goldPerSecond,
    minimumGold,
    example20sGold: adGoldForSecondsAtRate(
      20,
      suggestedGold,
      minimumGold,
    ),
    countryCount: n,
    countryThreshold: AD_COUNTRY_SCALE_THRESHOLD,
    scaled,
    contact: AD_PAY_CONTACT,
  };
}
