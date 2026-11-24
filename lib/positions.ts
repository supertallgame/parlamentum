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
