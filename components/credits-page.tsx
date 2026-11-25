"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

const CREDITS: {
  name: string;
  roles: string[];
  note: string;
}[] = [
  {
    name: "Supertallgamer",
    roles: ["Developer", "Owner", "Founder", "Designer"],
    note: "Built Parlamentum Cup end to end — product, code, and look.",
  },
  {
    name: "Controlly",
    roles: ["Marketing system idea"],
    note: "Came up with the match advertising / sideline sponsor system.",
  },
  {
    name: "Pronaldo_GOAT",
    roles: ["Stats system idea"],
    note: "Came up with mapping Parlamentum Strength / Education / Economy into Cup attributes.",
  },
];

export function CreditsPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-10 px-4 py-10 sm:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.25em] text-emerald-300/80">
            Parlamentum Cup
          </p>
          <h1 className="font-[family-name:var(--font-fraunces)] text-4xl text-white">
            Credits
          </h1>
          <p className="max-w-xl text-sm text-white/65">
            The people behind the Cup site, ideas, and systems.
          </p>
        </div>
        <Button
          asChild
          variant="outline"
          className="border-white/20 bg-transparent text-white"
        >
          <Link href="/">Home</Link>
        </Button>
      </header>

      <ul className="space-y-8">
        {CREDITS.map((person) => (
          <li
            key={person.name}
            className="border-l border-emerald-500/40 pl-5"
          >
            <h2 className="font-[family-name:var(--font-fraunces)] text-2xl text-white">
              {person.name}
            </h2>
            <p className="mt-1 text-sm text-emerald-200/90">
              {person.roles.join(" · ")}
            </p>
            <p className="mt-2 text-sm text-white/60">{person.note}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
