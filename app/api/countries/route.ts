import { json } from "@/lib/api";
import { listNationSummaries } from "@/lib/country-public";

/** Public directory of enlisted Cup nations. */
export async function GET() {
  const nations = await listNationSummaries();
  return json({ nations, count: nations.length });
}
