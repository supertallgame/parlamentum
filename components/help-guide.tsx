"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  AD_COUNTRY_SCALE_THRESHOLD,
  AD_GOLD_BASE_PER_MATCH,
  AD_GOLD_MINIMUM_BASE,
  AD_GOLD_MINIMUM_SCALED,
  AD_GOLD_SCALED_PER_MATCH,
  AD_MATCH_REAL_SECONDS,
  AD_PAY_CONTACT,
  adPricingForCountryCount,
} from "@/lib/ad-constants";
import {
  DUAL_SOFT_FORMULA,
  PARLAMENTUM_FORMULAS,
} from "@/lib/parlamentum-stats";

const SECTIONS: { id: string; title: string; body: string[] }[] = [
  {
    id: "home",
    title: "Home",
    body: [
      "Watch live terminal matches and the match board.",
      "Enter a player code from an admin to open your player desk.",
      "Use Nations for every enlisted country, Players for the public roster, and Credits for who built the Cup.",
      "Presidents register a country; presidents and players use separate desks (some people are both).",
    ],
  },
  {
    id: "nations",
    title: "Nations page",
    body: [
      "Open /countries to see every enlisted nation — color, short story, squad size, XI filled, average OVR, and W–D–L.",
      "Open a nation for the full about text, starting XI, player cards, and recent matches.",
      "Anyone can browse Nations; you do not need a player or president code.",
    ],
  },
  {
    id: "register",
    title: "Register a country",
    body: [
      "Presidents only: open /register and submit a username + country.",
      "Then message Supertallgamer on Parlamentum so an admin can accept you.",
      "When accepted, you get a president code for /president.",
    ],
  },
  {
    id: "player",
    title: "Player desk",
    body: [
      "Sign in with your player code on the home page.",
      "See your nation tag, stats card, cup chat, and live match terminals.",
      "When your field spot is chosen, pick A/B/C/D in the terminal.",
      "If the same username is also a president, use Switch to president to open the president desk without re-entering codes.",
    ],
  },
  {
    id: "president",
    title: "President desk",
    body: [
      "Sign in with the president code (stays signed in).",
      "Place your nation’s players on field spots before kickoff.",
      "You can move people before/after matches — never while your country is live.",
      "OVR badges show each player’s overall.",
      "If the same username is also a player, use Switch to player to hop to the player desk.",
    ],
  },
  {
    id: "matches",
    title: "Terminal matches",
    body: [
      "Idle clock: 2 real seconds = 1 game minute. The minute freezes while someone must choose.",
      "You get 10 seconds to act. Pick early and the clock stays frozen until both sides of a chance (shot + keeper) are done.",
      "Miss the window: field players take no action; keepers default to middle.",
      "Build-up: short pass, long ball, dribble, or safe recycle — success % depends on your stats vs the enemy XI.",
      "Shots: pick left / middle / right; the keeper dives. Miss the lane = goal.",
      "Each nation has a color. Player and country names appear in that color on the board, match room, pitch, and chat — with a color key so you know who is who.",
    ],
  },
  {
    id: "stats",
    title: "Player stats",
    body: [
      "Attributes: Pace, Shooting, Passing, Dribbling, Defending, Physical + Overall (average of the six).",
      "Cup stats come from real Parlamentum Strength / Education / Economy. Admins use the calculator on /admin when creating an account.",
      `Dual soft curve: ${DUAL_SOFT_FORMULA}.`,
      ...PARLAMENTUM_FORMULAS.map((f) => `${f.label} = ${f.formula}`),
      "Higher stats improve pass/dribble/recycle odds; a stronger enemy team pulls % down.",
    ],
  },
  {
    id: "players",
    title: "Players page",
    body: [
      "Open /players to browse everyone. Filter by country, name, min overall, and sort A–Z or by OVR.",
      "Stats are admin-only — there is no pay-to-win upgrade shop.",
    ],
  },
  {
    id: "ads",
    title: "Match advertising",
    body: [
      "On a live match room, use Advertise to open a saved chat with an admin (separate from your player login).",
      `Early cup (<${AD_COUNTRY_SCALE_THRESHOLD} nations): ${AD_GOLD_BASE_PER_MATCH}g / ${AD_MATCH_REAL_SECONDS}s match (1g/s). Min ${AD_GOLD_MINIMUM_BASE}g. 20s = ${adPricingForCountryCount(0).example20sGold}g.`,
      `At ${AD_COUNTRY_SCALE_THRESHOLD}+ enlisted nations: ${AD_GOLD_SCALED_PER_MATCH}g / match (1.5g/s). Min ${AD_GOLD_MINIMUM_SCALED}g. 20s = ${adPricingForCountryCount(AD_COUNTRY_SCALE_THRESHOLD).example20sGold}g.`,
      `Payment contact: ${AD_PAY_CONTACT.username} in ${AD_PAY_CONTACT.region}, ${AD_PAY_CONTACT.country}. Final amount is confirmed in chat.`,
      "Approved ads appear on the left side of the match while it is live.",
    ],
  },
];

export function HelpGuide() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-8 px-4 py-10 sm:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.25em] text-emerald-300/80">
            Parlamentum Cup
          </p>
          <h1 className="font-[family-name:var(--font-fraunces)] text-4xl text-white">
            How does it work?
          </h1>
          <p className="max-w-2xl text-sm text-white/65">
            A short guide to every part of the Cup site — nations, desks,
            matches, stats, and advertising.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            asChild
            variant="outline"
            className="border-white/20 bg-transparent text-white"
          >
            <Link href="/">Home</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="border-white/20 bg-transparent text-white"
          >
            <Link href="/countries">Nations</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="border-white/20 bg-transparent text-white"
          >
            <Link href="/credits">Credits</Link>
          </Button>
        </div>
      </header>

      <nav className="flex flex-wrap gap-2">
        {SECTIONS.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="rounded-md border border-white/15 bg-black/30 px-2.5 py-1 text-xs text-emerald-200/90 hover:border-emerald-400/40"
          >
            {s.title}
          </a>
        ))}
      </nav>

      <div className="space-y-6">
        {SECTIONS.map((s) => (
          <section
            key={s.id}
            id={s.id}
            className="scroll-mt-8 space-y-3 rounded-xl border border-white/10 bg-black/30 p-5"
          >
            <h2 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
              {s.title}
            </h2>
            <ul className="space-y-2 text-sm text-white/70">
              {s.body.map((line) => (
                <li key={line} className="border-l border-emerald-500/30 pl-3">
                  {line}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <p className="text-sm text-white/45">
        Need a country or player account? Message{" "}
        {AD_PAY_CONTACT.username} in {AD_PAY_CONTACT.region},{" "}
        {AD_PAY_CONTACT.country} on Parlamentum. See who built the Cup on{" "}
        <Link
          href="/credits"
          className="text-emerald-300 underline-offset-4 hover:underline"
        >
          Credits
        </Link>
        .
      </p>
    </main>
  );
}
