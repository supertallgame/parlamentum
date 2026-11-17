/** Curated nation colors for admin account setup. */
export const NATION_COLORS = [
  { id: "emerald", hex: "#10b981", label: "Emerald" },
  { id: "lime", hex: "#84cc16", label: "Lime" },
  { id: "amber", hex: "#f59e0b", label: "Amber" },
  { id: "orange", hex: "#f97316", label: "Orange" },
  { id: "rose", hex: "#f43f5e", label: "Rose" },
  { id: "red", hex: "#ef4444", label: "Red" },
  { id: "violet", hex: "#8b5cf6", label: "Violet" },
  { id: "indigo", hex: "#6366f1", label: "Indigo" },
  { id: "sky", hex: "#0ea5e9", label: "Sky" },
  { id: "cyan", hex: "#06b6d4", label: "Cyan" },
  { id: "teal", hex: "#14b8a6", label: "Teal" },
  { id: "white", hex: "#e2e8f0", label: "Frost" },
  { id: "gold", hex: "#eab308", label: "Gold" },
  { id: "crimson", hex: "#dc2626", label: "Crimson" },
  { id: "navy", hex: "#1e3a8a", label: "Navy" },
  { id: "forest", hex: "#166534", label: "Forest" },
] as const;

const HEX_SET = new Set(
  NATION_COLORS.map((c) => c.hex.toLowerCase()),
);

export function isNationColor(value: string): boolean {
  return HEX_SET.has(value.trim().toLowerCase());
}

export function normalizeNationColor(value: string): string {
  const found = NATION_COLORS.find(
    (c) => c.hex.toLowerCase() === value.trim().toLowerCase(),
  );
  return found?.hex ?? NATION_COLORS[0].hex;
}
