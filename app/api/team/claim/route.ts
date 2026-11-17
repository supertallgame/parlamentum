import { err } from "@/lib/api";

/** Legacy claim endpoint — use home player code login instead. */
export async function POST() {
  return err(
    "Country claim moved. Enter your player code on the home page to open /player.",
    410,
  );
}
