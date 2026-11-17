import { err } from "@/lib/api";

/** Legacy apply endpoint — accounts are created by admins now. */
export async function POST() {
  return err(
    "Player applications are closed. Ask an admin for a player code, then sign in on the home page.",
    410,
  );
}
