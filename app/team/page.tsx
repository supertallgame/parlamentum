import { redirect } from "next/navigation";

/** Legacy claim URL — players now use the home code gate + /player. */
export default function TeamPage() {
  redirect("/player");
}
