import { json } from "@/lib/api";
import {
  clearCookie,
  getPresidentSession,
  publicPresident,
} from "@/lib/auth";
import { PRESIDENT_COOKIE } from "@/lib/constants";
import { countryHasLiveMatch, listRoster } from "@/lib/roster";

export async function GET() {
  const president = await getPresidentSession();
  if (!president) {
    await clearCookie(PRESIDENT_COOKIE);
    return json({ president: null, roster: [], matchLocked: false });
  }
  const roster = await listRoster(president.country);
  const matchLocked = await countryHasLiveMatch(president.country);
  return json({
    president: publicPresident(president),
    roster,
    matchLocked,
  });
}
