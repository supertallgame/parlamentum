/** Link-only private chat at /03475 — not linked from any nav. */

export const HIDDEN_CHAT_PATH = "/03475";
export const HIDDEN_CHAT_ROOM = "03475";
export const HIDDEN_CHAT_COOKIE = "pwc_03475";

export const HIDDEN_CHAT_PLAYER_CODE = "4865";
export const HIDDEN_CHAT_ADMIN_CODE = "9714";

export type HiddenChatRole = "player" | "admin";

export const HIDDEN_CHAT_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export const HIDDEN_CHAT_VIDEO_TYPES = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
] as const;

export const HIDDEN_CHAT_MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const HIDDEN_CHAT_MAX_VIDEO_BYTES = 25 * 1024 * 1024; // 25 MB

export function roleForHiddenChatCode(code: string): HiddenChatRole | null {
  const c = code.trim();
  if (c === HIDDEN_CHAT_PLAYER_CODE) return "player";
  if (c === HIDDEN_CHAT_ADMIN_CODE) return "admin";
  return null;
}

export function isAllowedHiddenMedia(mime: string): "image" | "video" | null {
  if ((HIDDEN_CHAT_IMAGE_TYPES as readonly string[]).includes(mime)) {
    return "image";
  }
  if ((HIDDEN_CHAT_VIDEO_TYPES as readonly string[]).includes(mime)) {
    return "video";
  }
  return null;
}

export function maxBytesForHiddenMedia(mime: string): number {
  const kind = isAllowedHiddenMedia(mime);
  if (kind === "image") return HIDDEN_CHAT_MAX_IMAGE_BYTES;
  if (kind === "video") return HIDDEN_CHAT_MAX_VIDEO_BYTES;
  return 0;
}
