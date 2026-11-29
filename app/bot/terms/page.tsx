import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service · Parlamentum Cup Bot",
  robots: { index: false, follow: false },
};

export default function BotTermsPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 text-emerald-50/90">
      <p className="text-xs uppercase tracking-[0.2em] text-emerald-400/70">
        Parlamentum Cup Bot
      </p>
      <h1 className="mt-3 font-[family-name:var(--font-fraunces)] text-3xl text-white">
        Terms of Service
      </h1>
      <p className="mt-2 text-sm text-emerald-100/55">
        Last updated: 29 November 2026
      </p>

      <div className="mt-10 space-y-6 text-sm leading-relaxed text-emerald-50/80">
        <section>
          <h2 className="text-base font-semibold text-white">1. What this is</h2>
          <p className="mt-2">
            These terms cover the official Parlamentum Cup Discord application
            (“the Bot”), used for Cup staff tools, friendly-match tickets, and
            related Discord helpers for the Parlamentum Cup community.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-white">2. Who may use it</h2>
          <p className="mt-2">
            The Bot is for members of the Official Parlamentum Worldcup Discord
            server and Cup staff. Access to ticket channels and admin actions
            follows Discord roles configured by the server owners.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-white">3. Acceptable use</h2>
          <p className="mt-2">
            Do not abuse tickets, spam commands/buttons, attempt to bypass role
            checks, harass other members, or use the Bot to break Discord’s
            Terms of Service or the Cup’s server rules. Staff may close tickets,
            remove access, or restrict Bot features for misuse.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-white">4. Availability</h2>
          <p className="mt-2">
            The Bot is provided as-is for Cup operations. Features may change,
            pause, or stop without notice. There is no guarantee of uptime or
            that every interaction will succeed.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-white">5. Contact</h2>
          <p className="mt-2">
            Questions about these terms: message Supertallgamer on Parlamentum
            or in the Official Parlamentum Worldcup Discord.
          </p>
        </section>
      </div>
    </main>
  );
}
