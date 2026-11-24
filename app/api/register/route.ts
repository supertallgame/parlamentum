import { err, json } from "@/lib/api";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { id } from "@/lib/ids";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
  } catch {
    return err("Cross-site request blocked", 403);
  }

  const body = (await req.json().catch(() => null)) as {
    username?: string;
    country?: string;
  } | null;

  const username = (body?.username || "").trim();
  const country = (body?.country || "").trim();

  if (username.length < 2 || username.length > 32) {
    return err("Parlamentum username must be 2–32 characters");
  }
  if (!/^[a-zA-Z0-9_\-. ]+$/.test(username)) {
    return err("Username can only use letters, numbers, spaces, _ - .");
  }
  if (country.length < 2 || country.length > 48) {
    return err("Country must be 2–48 characters");
  }

  const taken = await sql<{ id: string }>(
    `select id from applications where lower(username) = lower($1)`,
    [username],
  );
  if (taken[0]) {
    return err("That username is already registered — message Supertallgamer on Parlamentum.", 409);
  }

  const playerTaken = await sql<{ id: string }>(
    `select id from players where lower(username) = lower($1)`,
    [username],
  );
  if (playerTaken[0]) {
    return err("You already have a player account — use your code on the home page.", 409);
  }

  await sql(
    `insert into applications (id, username, country, status) values ($1, $2, $3, 'pending')`,
    [id("app"), username, country],
  );

  return json({
    ok: true,
    username,
    country,
    nextStep:
      "Message Supertallgamer on Parlamentum to join. Search him up in Goiás, Brazil.",
  });
}
