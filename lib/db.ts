import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import { INIT_SQL } from "@/lib/schema";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
let pool: pg.Pool | undefined;
let local: Promise<PGlite> | undefined;
let pgReady: Promise<void> | undefined;

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    pool ??= new pg.Pool({
      connectionString: databaseUrl,
      max: 5,
      ssl:
        databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1")
          ? undefined
          : { rejectUnauthorized: false },
    });
    pgReady ??= ensurePostgres().catch((error: unknown) => {
      pgReady = undefined;
      throw error;
    });
    await pgReady;
    return (await pool.query(text, params)).rows as T[];
  }
  local ??= startLocal().catch((error: unknown) => {
    local = undefined;
    throw error;
  });
  return (await (await local).query<T>(text, params)).rows;
}

async function ensurePostgres(): Promise<void> {
  if (!pool) return;
  await pool.query(`
    create table if not exists schema_migrations (
      name text primary key,
      applied_at timestamptz not null default now()
    )
  `);
  const done = await pool.query<{ name: string }>(
    `select name from schema_migrations where name = $1`,
    ["001_init.sql"],
  );
  if (!done.rows[0]) {
    await pool.query(INIT_SQL);
    await pool.query(`insert into schema_migrations (name) values ($1)`, [
      "001_init.sql",
    ]);
  }
}

async function startLocal(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(INIT_SQL);
  // Also apply any extra filesystem migrations beyond the inlined init.
  const files = (await readdir("migrations").catch(() => []))
    .filter((f) => f.endsWith(".sql") && f !== "001_init.sql")
    .sort();
  for (const file of files) {
    await db.exec(await readFile(`migrations/${file}`, "utf8"));
  }
  return db;
}
