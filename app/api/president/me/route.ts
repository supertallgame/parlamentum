import { json } from "@/lib/api";
import {
  clearCookie,
  getPresidentSession,
  presidentHasPlayerRole,
  publicPresident,
} from "@/lib/auth";
import { PRESIDENT_COOKIE } from "@/lib/constants";
import { countryHasLiveMatch, listRoster } from "@/lib/roster";

export async function GET() {
  const president = await getPresidentSession();
  if (!president) {
    await clearCookie(PRESIDENT_COOKIE);
    return json({
      president: null,
      roster: [],
      matchLocked: false,
      alsoPlayer: false,
    });
  }
  const roster = await listRoster(president.country);
  const matchLocked = await countryHasLiveMatch(president.country);
  const alsoPlayer = await presidentHasPlayerRole(president.username);
  return json({
    president: publicPresident(president),
    roster,
    matchLocked,
    alsoPlayer,
  });
}
