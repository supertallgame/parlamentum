import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy · Parlamentum Cup Bot",
  robots: { index: false, follow: false },
};

export default function BotPrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 text-emerald-50/90">
      <p className="text-xs uppercase tracking-[0.2em] text-emerald-400/70">
        Parlamentum Cup Bot
      </p>
      <h1 className="mt-3 font-[family-name:var(--font-fraunces)] text-3xl text-white">
        Privacy Policy
      </h1>
      <p className="mt-2 text-sm text-emerald-100/55">
        Last updated: 29 November 2026
      </p>

      <div className="mt-10 space-y-6 text-sm leading-relaxed text-emerald-50/80">
        <section>
          <h2 className="text-base font-semibold text-white">1. Overview</h2>
          <p className="mt-2">
            This policy explains what the Parlamentum Cup Discord Bot (“the
            Bot”) processes while helping run the Official Parlamentum Worldcup
            Discord server and Cup staff tools.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-white">2. Data we process</h2>
          <p className="mt-2">
            When you use Bot features (for example opening a friendly-match
            ticket), the Bot may process Discord identifiers and related
            context needed for that feature, such as:
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5">
            <li>Discord user ID, username, and nickname</li>
            <li>Role membership used for permission checks</li>
            <li>Channel / ticket metadata you create through the Bot</li>
            <li>Message content you send in Bot-managed ticket channels</li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-semibold text-white">3. Why we process it</h2>
          <p className="mt-2">
            Only to operate Cup Discord features: tickets, staff support tools,
            moderation helpers, and related Cup administration. We do not sell
            this data.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-white">4. Storage</h2>
          <p className="mt-2">
            Ticket channels and messages live in Discord according to Discord’s
            retention. Cup staff tools may temporarily read Discord data to
            answer support requests. We do not use Bot interaction data for
            advertising.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-white">5. Sharing</h2>
          <p className="mt-2">
            Data stays within Discord and Cup staff systems needed to run the
            Bot. We do not share it with unrelated third parties except where
            Discord’s platform itself requires it to deliver the feature.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-white">6. Your choices</h2>
          <p className="mt-2">
            You can avoid Bot features by not clicking Bot buttons or opening
            tickets. To request deletion of a ticket channel you opened, ask
            Cup staff (Owner / Founder / Admin) to close it.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-white">7. Contact</h2>
          <p className="mt-2">
            Privacy questions: message Supertallgamer on Parlamentum or in the
            Official Parlamentum Worldcup Discord.
          </p>
        </section>
      </div>
    </main>
  );
}
