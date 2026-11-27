import { json } from "@/lib/api";
import { listNationSummaries } from "@/lib/country-public";
import { syncOfficialPlayerColors } from "@/lib/country-color";

/** Public directory of enlisted Cup nations. */
export async function GET() {
  await syncOfficialPlayerColors();
  const nations = await listNationSummaries();
  return json({ nations, count: nations.length });
}
