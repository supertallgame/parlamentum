/** Labels for admin↔player private fixtures — never on the public board. */
export const PRIVATE_HOME = "Private Home";
export const PRIVATE_AWAY = "Private Away";

export function isPrivateCountry(country: string | null | undefined): boolean {
  if (!country) return false;
  const c = country.trim().toLowerCase();
  return (
    c === PRIVATE_HOME.toLowerCase() || c === PRIVATE_AWAY.toLowerCase()
  );
}
