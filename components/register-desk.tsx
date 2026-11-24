"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function RegisterDesk() {
  const [username, setUsername] = useState("");
  const [country, setCountry] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ username: string; country: string } | null>(
    null,
  );

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, country }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not register");
        return;
      }
      setDone({ username: data.username, country: data.country });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col justify-center gap-8 px-4 py-12">
      <div className="space-y-3">
        <p className="text-xs uppercase tracking-[0.25em] text-emerald-300/80">
          Parlamentum Cup
        </p>
        <h1 className="font-[family-name:var(--font-fraunces)] text-4xl text-white">
          Register your country
        </h1>
        <p className="text-sm text-emerald-300/90">Presidents only</p>
        <p className="text-sm text-white/65">
          Claim the nation you want to play for. After you submit, message{" "}
          <strong className="text-emerald-300">Supertallgamer</strong> on
          Parlamentum so he can add you — search him up in{" "}
          <strong className="text-white/90">Goiás, Brazil</strong>.
        </p>
      </div>

      {done ? (
        <div className="space-y-4 rounded-xl border border-emerald-400/30 bg-emerald-950/40 p-5">
          <p className="text-xs uppercase tracking-wider text-emerald-400">
            Registration saved
          </p>
          <h2 className="font-[family-name:var(--font-fraunces)] text-2xl text-white">
            {done.username} · {done.country}
          </h2>
          <p className="text-sm leading-relaxed text-white/80">
            Next step: open Parlamentum and message{" "}
            <span className="font-medium text-emerald-300">Supertallgamer</span>.
            You can find him in <span className="text-white">Goiás, Brazil</span>.
            Tell him your username and country so he can hand you a president
            code for /president.
          </p>
          <div className="flex flex-wrap gap-4">
            <Link
              href="/president"
              className="inline-flex text-sm text-emerald-300 underline-offset-4 hover:underline"
            >
              Open president desk
            </Link>
            <Link
              href="/"
              className="inline-flex text-sm text-emerald-300 underline-offset-4 hover:underline"
            >
              Back to home
            </Link>
          </div>
        </div>
      ) : (
        <form
          className="space-y-4 rounded-xl border border-white/10 bg-black/30 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wider text-white/50">
              Parlamentum username
            </label>
            <Input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Your in-game name"
              autoComplete="off"
              maxLength={32}
              className="bg-black/20"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wider text-white/50">
              Country you want to play for
            </label>
            <Input
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="e.g. Brazil, Kanata, Goiás…"
              autoComplete="off"
              maxLength={48}
              className="bg-black/20"
            />
          </div>
          <Button
            type="submit"
            className="w-full bg-emerald-500 text-black hover:bg-emerald-400"
            disabled={
              busy || username.trim().length < 2 || country.trim().length < 2
            }
          >
            {busy ? "Saving…" : "Register country"}
          </Button>
          {error && <p className="text-sm text-red-300">{error}</p>}
          <p className="text-xs text-white/45">
            Already have a code?{" "}
            <Link href="/" className="text-emerald-300 hover:underline">
              Sign in on the home page
            </Link>
            .
          </p>
        </form>
      )}
    </main>
  );
}
