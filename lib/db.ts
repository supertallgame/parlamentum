import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import { INIT_SQL, MIGRATIONS } from "@/lib/schema";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
let pool: pg.Pool | undefined;
let local: Promise<PGlite> | undefined;
let pgReady: Promise<void> | undefined;

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    const isLocal =
      databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");
    const isRailwayInternal = databaseUrl.includes(".railway.internal");
    pool ??= new pg.Pool({
      connectionString: databaseUrl,
      max: 5,
      // Railway private Postgres is plain TCP; public proxy uses a self-signed chain.
      ssl: isLocal || isRailwayInternal ? undefined : { rejectUnauthorized: false },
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
  for (const migration of MIGRATIONS) {
    const done = await pool.query<{ name: string }>(
      `select name from schema_migrations where name = $1`,
      [migration.name],
    );
    if (done.rows[0]) continue;
    await pool.query(migration.sql);
    await pool.query(`insert into schema_migrations (name) values ($1)`, [
      migration.name,
    ]);
  }
}

async function startLocal(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(INIT_SQL);
  for (const migration of MIGRATIONS.slice(1)) {
    await db.exec(migration.sql);
  }
  const files = (await readdir("migrations").catch(() => []))
    .filter((f) => f.endsWith(".sql") && f !== "001_init.sql")
    .sort();
  for (const file of files) {
    await db.exec(await readFile(`migrations/${file}`, "utf8"));
  }
  return db;
}
