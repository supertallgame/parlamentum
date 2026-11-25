/** Countries / labels used only for invite-only mechanic tests — never on the public board. */
export const SECRET_HOME = "Secret Home";
export const SECRET_AWAY = "Secret Away";

export function isSecretCountry(country: string | null | undefined): boolean {
  if (!country) return false;
  const c = country.trim().toLowerCase();
  return c === SECRET_HOME.toLowerCase() || c === SECRET_AWAY.toLowerCase();
}
