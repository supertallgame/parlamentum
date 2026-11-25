import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col items-center justify-center gap-6 px-4 text-center">
      <p className="text-xs uppercase tracking-[0.3em] text-emerald-300/90">
        Parlamentum Cup
      </p>
      <h1 className="font-[family-name:var(--font-fraunces)] text-7xl font-medium text-white sm:text-8xl">
        404
      </h1>
      <p className="max-w-sm text-base text-white/80">
        This page could not be found. It may have moved, or the link is wrong.
      </p>
      <Button
        asChild
        className="bg-emerald-500 text-black hover:bg-emerald-400"
      >
        <Link href="/">Back to home</Link>
      </Button>
    </main>
  );
}
