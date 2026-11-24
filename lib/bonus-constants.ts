export const BONUS_GOLD_PER_UPGRADE = 25;
export const BONUS_GOLD_CAP_PER_PLAYER = 100;
export const BONUS_PAYMENT_HOURS = 24;

/** In-game Parlamentum contact for bonus gold payments. */
export const BONUS_PAY_CONTACT = {
  username: "Supertallgamer",
  region: "Goiás",
  country: "Brazil",
  /** Shown on the bonus screen so players can find the DM target. */
  findHint:
    "Open Parlamentum → search players / map for Goiás, Brazil → message Supertallgamer and send the gold.",
} as const;

export function bonusPayInstructions(goldAmount: number, hours: number): string {
  return (
    `Pay ${goldAmount} gold in Parlamentum: message ${BONUS_PAY_CONTACT.username} ` +
    `in ${BONUS_PAY_CONTACT.region}, ${BONUS_PAY_CONTACT.country}. ` +
    `You have ${hours} hours or the request auto-declines.`
  );
}
