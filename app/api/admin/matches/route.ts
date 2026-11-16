import { err, json } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { isCupCountry } from "@/lib/countries";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { id } from "@/lib/ids";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    await requireAdmin();
  } catch (e) {
    if (e instanceof Error && e.message.includes("Cross-site")) {
      return err("Cross-site request blocked", 403);
    }
    return err("Not signed in", 401);
  }

  const body = (await req.json().catch(() => null)) as {
    homeCountry?: string;
    awayCountry?: string;
  } | null;

  const home = (body?.homeCountry || "").trim();
  const away = (body?.awayCountry || "").trim();
  if (!isCupCountry(home) || !isCupCountry(away)) return err("Invalid countries");
  if (home === away) return err("Countries must differ");

  const matchId = id("mtc");
  await sql(
    `insert into matches (id, home_country, away_country, status)
     values ($1, $2, $3, 'scheduled')`,
    [matchId, home, away],
  );
  return json({ ok: true, id: matchId });
}
