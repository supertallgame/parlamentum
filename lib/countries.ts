export const CUP_COUNTRIES = [
  "Vermont",
  "Illinois",
  "Wisconsin",
  "Indonesia",
  "Türkiye",
  "Kanata",
  "Germany",
  "Italy",
  "Mexico",
  "Malaya",
  "Texas",
  "California",
] as const;

export type CupCountry = (typeof CUP_COUNTRIES)[number];

export function isCupCountry(value: string): value is CupCountry {
  return (CUP_COUNTRIES as readonly string[]).includes(value);
}
