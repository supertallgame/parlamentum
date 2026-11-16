import { randomBytes } from "node:crypto";

export function id(prefix: string): string {
  return `${prefix}_${randomBytes(8).toString("hex")}`;
}

export function inviteCode(): string {
  return randomBytes(3).toString("hex").toUpperCase();
}

export function sessionToken(): string {
  return randomBytes(24).toString("hex");
}
