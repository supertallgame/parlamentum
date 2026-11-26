import { err, json } from "@/lib/api";
import { getNationDetail } from "@/lib/country-public";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ slug: string }> },
) {
  const { slug } = await ctx.params;
  const nation = await getNationDetail(slug);
  if (!nation) return err("Country not found", 404);
  return json({ nation });
}
