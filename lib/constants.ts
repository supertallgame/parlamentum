/** Bootstrap admin username (not a secret). Door code comes from ADMIN_DOOR_CODE. */
export const BOOTSTRAP_ADMIN_USERNAME = "Supertallgamer";

export function adminDoorCode(): string {
  return process.env.ADMIN_DOOR_CODE?.trim() ?? "";
}

export const PLAYER_COOKIE = "pwc_player";
export const ADMIN_COOKIE = "pwc_admin";
export const PRESIDENT_COOKIE = "pwc_president";

export const COOKIE_MAX_AGE = 60 * 60 * 24 * 400; // ~400 days
export const BENCH_MAX = 3;
