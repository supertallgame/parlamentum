import { json } from "@/lib/api";

/** Diagnostic: token presence + a few Parlamentum endpoints (no secrets returned). */
export async function GET() {
  const token = process.env.PARLAMENTUM_TOKEN?.trim() || "";
  const base = (process.env.PARLAMENTUM_API_BASE || "https://parlamentum.org").replace(
    /\/$/,
    "",
  );
  const headers: HeadersInit = {
    Accept: "application/json",
    "User-Agent": "ParlamentumCup/1.0",
  };
  if (token) (headers as Record<string, string>).Authorization = `Bearer ${token}`;

  const probes: Record<string, { status: number; head: string }> = {};
  for (const path of [
    "/api/wars",
    "/api/regions/us-delaware",
    "/api/regions/br-santa-catarina",
    "/api/regions/ca-baffin-island",
    "/api/states/largest",
  ]) {
    try {
      const res = await fetch(`${base}${path}`, { headers, cache: "no-store" });
      const text = await res.text();
      probes[path] = { status: res.status, head: text.slice(0, 180) };
    } catch (e) {
      probes[path] = {
        status: 0,
        head: e instanceof Error ? e.message : "fetch failed",
      };
    }
  }

  return json({
    tokenPresent: token.length > 0,
    tokenLen: token.length,
    base,
    probes,
  });
}
