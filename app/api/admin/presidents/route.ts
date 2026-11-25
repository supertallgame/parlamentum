import { err, json } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { officialCountryColor } from "@/lib/countries";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { countryHasLiveMatch } from "@/lib/roster";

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
    action?: "update" | "delete";
    presidentId?: string;
    username?: string;
    country?: string;
  } | null;

  const presidentId = body?.presidentId?.trim();
  const action = body?.action;
  if (!presidentId || (action !== "update" && action !== "delete")) {
    return err("presidentId and action (update|delete) required");
  }

  const rows = await sql<{
    id: string;
    username: string;
    country: string;
    access_code: string;
  }>(`select id, username, country, access_code from presidents where id = $1`, [
    presidentId,
  ]);
  const president = rows[0];
  if (!president) return err("President not found", 404);

  if (await countryHasLiveMatch(president.country)) {
    return err(
      `Cannot change ${president.country} while they have a live match`,
      409,
    );
  }

  if (action === "delete") {
    await sql(`delete from team_members where country = $1`, [president.country]);
    await sql(`delete from presidents where id = $1`, [presidentId]);
    return json({ ok: true, deleted: true, country: president.country });
  }

  const username = (body?.username ?? president.username).trim();
  const country = (body?.country ?? president.country).trim();
  if (username.length < 2 || username.length > 32) {
    return err("Username must be 2–32 characters");
  }
  if (country.length < 2 || country.length > 48) {
    return err("Country must be 2–48 characters");
  }

  if (await countryHasLiveMatch(country)) {
    return err(`Cannot assign to ${country} while that country has a live match`, 409);
  }

  const nameTaken = await sql<{ id: string }>(
    `select id from presidents where lower(username) = lower($1) and id <> $2`,
    [username, presidentId],
  );
  if (nameTaken[0]) return err("Another president already uses that username");

  const countryTaken = await sql<{ id: string }>(
    `select id from presidents where lower(country) = lower($1) and id <> $2`,
    [country, presidentId],
  );
  if (countryTaken[0]) {
    return err("That country already has a president");
  }

  const oldCountry = president.country;
  await sql(
    `update presidents set username = $1, country = $2 where id = $3`,
    [username, country, presidentId],
  );

  // Move the whole squad with the president when country changes
  if (oldCountry !== country) {
    await sql(`update team_members set country = $1 where country = $2`, [
      country,
      oldCountry,
    ]);
    await sql(`update players set country = $1 where country = $2`, [
      country,
      oldCountry,
    ]);
    const color = officialCountryColor(country);
    if (color) {
      await sql(`update players set color = $1 where lower(country) = lower($2)`, [
        color,
        country,
      ]);
    }
  }

  return json({
    ok: true,
    president: {
      id: presidentId,
      username,
      country,
      access_code: president.access_code,
    },
  });
}
