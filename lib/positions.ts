export const FIELD_POSITIONS = [
  "GK",
  "LB",
  "CB1",
  "CB2",
  "RB",
  "CM1",
  "CM2",
  "CM3",
  "LW",
  "ST",
  "RW",
] as const;

export type FieldPosition = (typeof FIELD_POSITIONS)[number];

/** CM1/CM2/CM3 → CM, CB1/CB2 → CB, else the slot code. */
export function positionRole(pos: string): string {
  if (pos.startsWith("CM")) return "CM";
  if (pos.startsWith("CB")) return "CB";
  return pos;
}

/** Display like "CM tester3" — role + player name, never the raw CM3 code alone. */
export function seatDisplayName(pos: string, username: string): string {
  return `${positionRole(pos)} ${username}`;
}
