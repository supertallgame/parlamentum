import { adPricingForCountryCount, type AdPricing } from "@/lib/ad-constants";
import { sql } from "@/lib/db";
import {
  isPrivateCountry,
  PRIVATE_AWAY,
  PRIVATE_HOME,
} from "@/lib/private-fixture";
import { isSecretCountry, SECRET_AWAY, SECRET_HOME } from "@/lib/secret-fixture";

function isHiddenCountry(country: string | null | undefined) {
  return isSecretCountry(country) || isPrivateCountry(country);
}

/** Distinct real cup nations (presidents + player countries; no secret/private). */
export async function countEnlistedCountries(): Promise<number> {
  const rows = await sql<{ country: string }>(
    `select distinct country from (
       select country from presidents
       where country is not null and trim(country) <> ''
       union
       select country from players
       where country is not null and trim(country) <> ''
     ) t
     where country not in ($1, $2, $3, $4)`,
    [SECRET_HOME, SECRET_AWAY, PRIVATE_HOME, PRIVATE_AWAY],
  );
  let n = 0;
  for (const r of rows) {
    if (!isHiddenCountry(r.country)) n += 1;
  }
  return n;
}

export async function currentAdPricing(): Promise<AdPricing> {
  const countryCount = await countEnlistedCountries();
  return adPricingForCountryCount(countryCount);
}
