"use client";

import { useEffect, useState } from "react";
import { CUP_COUNTRIES } from "@/lib/countries";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function TeamDesk() {
  const [username, setUsername] = useState("");
  useEffect(() => {
    setUsername(localStorage.getItem("pwc_username") || "");
  }, []);
  const [code, setCode] = useState("");
  const [country, setCountry] = useState("");
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState<{ username: string; country: string } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);

  async function claim() {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/team/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, code, country }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error || "Failed");
        return;
      }
      localStorage.setItem("pwc_username", data.username);
      setOk({ username: data.username, country: data.country });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col justify-center gap-6 px-4 py-12">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-emerald-300/80">
          Team desk
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-fraunces)] text-3xl text-white">
          Claim your country
        </h1>
        <p className="mt-2 text-sm text-white/65">
          Enter the invite code from an admin, then pick your country. This page
          is not linked from the home menu.
        </p>
      </div>

      {ok ? (
        <div className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-4 text-emerald-50">
          <p>
            Welcome <strong>{ok.username}</strong>. You are locked to{" "}
            <strong>{ok.country}</strong>.
          </p>
          <p className="mt-2 text-sm text-emerald-50/80">
            Your session is saved in the cloud cookie. You should stay signed in
            on this browser.
          </p>
        </div>
      ) : (
        <div className="space-y-3 rounded-xl border border-white/10 bg-white/5 p-5">
          <Input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Username"
          />
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Invite code"
          />
          <select
            className="flex h-10 w-full rounded-md border border-white/15 bg-black/30 px-3 text-sm text-white"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
          >
            <option value="">Select country</option>
            {CUP_COUNTRIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <Button
            className="w-full bg-emerald-500 text-black hover:bg-emerald-400"
            disabled={busy}
            onClick={claim}
          >
            {busy ? "Saving…" : "Join team"}
          </Button>
          {msg && <p className="text-sm text-red-300">{msg}</p>}
        </div>
      )}
    </main>
  );
}
