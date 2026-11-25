/**
 * Match advertising gold — priced against idle match length.
 *
 * Idle clock: 2 real seconds = 1 game minute → 90' = 180 real seconds.
 * Full-match banner: 100g → 1.8 real seconds per 1 gold.
 */
export const AD_MATCH_REAL_SECONDS = 180;
export const AD_GOLD_SUGGESTED_PER_MATCH = 100;

/** Real seconds of banner time covered by 1 Parlamentum gold. */
export const AD_SECONDS_PER_GOLD =
  AD_MATCH_REAL_SECONDS / AD_GOLD_SUGGESTED_PER_MATCH; // 1.8

/** Floor charge for any booked slot (even very short). */
export const AD_GOLD_MINIMUM = 10;

export const AD_PAY_CONTACT = {
  username: "Supertallgamer",
  region: "Goiás",
  country: "Brazil",
} as const;

export const AD_COOKIE = "pwc_ad";

/** Gold for a banner lasting `seconds` of real match time. */
export function adGoldForSeconds(seconds: number): number {
  const s = Math.max(0, Number(seconds) || 0);
  if (s <= 0) return AD_GOLD_MINIMUM;
  const raw =
    (AD_GOLD_SUGGESTED_PER_MATCH * s) / AD_MATCH_REAL_SECONDS;
  return Math.max(AD_GOLD_MINIMUM, Math.ceil(raw));
}
