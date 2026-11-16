"use client";

import { useCallback, useEffect, useState } from "react";
import { CUP_COUNTRIES } from "@/lib/countries";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type Dash = {
  applications: {
    id: string;
    username: string;
    status: string;
    invite_code: string | null;
  }[];
  players: {
    id: string;
    username: string;
    invite_code: string;
    country: string | null;
  }[];
  admins: { id: string; username: string }[];
  matches: {
    id: string;
    home_country: string;
    away_country: string;
    status: string;
    home_score: number;
    away_score: number;
    minute: number;
  }[];
  byCountry: Record<string, string[]>;
};

export function AdminDesk() {
  const [authed, setAuthed] = useState(false);
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [me, setMe] = useState("");
  const [dash, setDash] = useState<Dash | null>(null);
  const [msg, setMsg] = useState("");
  const [newAdmin, setNewAdmin] = useState("");
  const [home, setHome] = useState("Vermont");
  const [away, setAway] = useState("Illinois");
  const [lastCodes, setLastCodes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const meRes = await fetch("/api/admin/me");
    if (!meRes.ok) {
      setAuthed(false);
      return;
    }
    const meData = await meRes.json();
    setMe(meData.username);
    setAuthed(true);
    const d = await fetch("/api/admin/dashboard");
    if (d.ok) setDash(await d.json());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function login() {
    setMsg("");
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, code }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Login failed");
      return;
    }
    await load();
  }

  async function decide(applicationId: string, action: "accept" | "reject") {
    const res = await fetch("/api/admin/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ applicationId, action }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Failed");
      return;
    }
    if (data.inviteCode && data.username) {
      setLastCodes((prev) => ({ ...prev, [data.username]: data.inviteCode }));
      setMsg(`Accepted ${data.username}. Code: ${data.inviteCode}`);
    }
    await load();
  }

  async function addAdmin() {
    const res = await fetch("/api/admin/admins", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: newAdmin }),
    });
    const data = await res.json();
    setMsg(data.error || data.note || "Added");
    setNewAdmin("");
    await load();
  }

  async function deleteAdmin(adminId: string) {
    const res = await fetch("/api/admin/admins", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adminId }),
    });
    const data = await res.json();
    if (!res.ok) setMsg(data.error || "Failed");
    await load();
  }

  async function createMatch() {
    const res = await fetch("/api/admin/matches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ homeCountry: home, awayCountry: away }),
    });
    const data = await res.json();
    if (!res.ok) setMsg(data.error || "Failed");
    await load();
  }

  async function matchAction(matchId: string, action: "start" | "stop" | "tick") {
    const res = await fetch(`/api/admin/matches/${matchId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) setMsg(data.error || "Failed");
    await load();
  }

  if (!authed) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-4 px-4">
        <h1 className="font-[family-name:var(--font-fraunces)] text-3xl text-white">
          Admin
        </h1>
        <p className="text-sm text-white/60">
          Not linked from the public menu. Username + door code.
        </p>
        <Input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Username"
          autoComplete="off"
          name="cup-admin-user"
        />
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Admin code"
          type="password"
          autoComplete="off"
          name="cup-admin-code"
        />
        <Button
          className="bg-emerald-500 text-black hover:bg-emerald-400"
          onClick={login}
        >
          Enter
        </Button>
        {msg && <p className="text-sm text-red-300">{msg}</p>}
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-8 px-4 py-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-emerald-300/80">
            Admin
          </p>
          <h1 className="font-[family-name:var(--font-fraunces)] text-3xl text-white">
            Cup control
          </h1>
          <p className="text-sm text-white/60">Signed in as {me}</p>
        </div>
        <Button
          variant="outline"
          className="border-white/20 bg-transparent text-white"
          onClick={async () => {
            await fetch("/api/admin/logout", { method: "POST" });
            setAuthed(false);
            setDash(null);
          }}
        >
          Sign out
        </Button>
      </header>

      {msg && (
        <p className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white/80">
          {msg}
        </p>
      )}

      <section className="space-y-3">
        <h2 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
          Player applications
        </h2>
        <div className="space-y-2">
          {(dash?.applications || []).map((a) => (
            <div
              key={a.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/30 px-3 py-2"
            >
              <div className="text-sm text-white">
                <span className="font-medium">{a.username}</span>{" "}
                <span className="text-white/50">{a.status}</span>
                {(a.invite_code || lastCodes[a.username]) && (
                  <span className="ml-2 font-mono text-emerald-300">
                    code {a.invite_code || lastCodes[a.username]}
                  </span>
                )}
              </div>
              {a.status === "pending" && (
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => decide(a.id, "accept")}>
                    Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-white/20 bg-transparent text-white"
                    onClick={() => decide(a.id, "reject")}
                  >
                    Reject
                  </Button>
                </div>
              )}
            </div>
          ))}
          {!dash?.applications?.length && (
            <p className="text-sm text-white/50">No applications yet.</p>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
          Teams by country
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {Object.entries(dash?.byCountry || {}).map(([country, names]) => (
            <div
              key={country}
              className="rounded-lg border border-white/10 bg-black/30 p-3"
            >
              <p className="text-sm font-medium text-emerald-300">{country}</p>
              <p className="mt-1 text-sm text-white/75">{names.join(", ")}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
          Matches
        </h2>
        <div className="flex flex-wrap gap-2">
          <select
            className="h-10 rounded-md border border-white/15 bg-black/30 px-2 text-sm text-white"
            value={home}
            onChange={(e) => setHome(e.target.value)}
          >
            {CUP_COUNTRIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            className="h-10 rounded-md border border-white/15 bg-black/30 px-2 text-sm text-white"
            value={away}
            onChange={(e) => setAway(e.target.value)}
          >
            {CUP_COUNTRIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <Button onClick={createMatch}>Create match</Button>
        </div>
        <div className="space-y-2">
          {(dash?.matches || []).map((m) => (
            <div
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-white"
            >
              <span>
                {m.home_country} {m.home_score}–{m.away_score} {m.away_country}{" "}
                <span className="text-white/45">
                  {m.status}
                  {m.status === "live" ? ` ${m.minute}'` : ""}
                </span>
              </span>
              <div className="flex gap-2">
                {m.status !== "live" && (
                  <Button size="sm" onClick={() => matchAction(m.id, "start")}>
                    Start
                  </Button>
                )}
                {m.status === "live" && (
                  <>
                    <Button size="sm" onClick={() => matchAction(m.id, "tick")}>
                      Advance
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-white/20 bg-transparent text-white"
                      onClick={() => matchAction(m.id, "stop")}
                    >
                      Stop
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
          Admins
        </h2>
        <div className="space-y-2">
          {(dash?.admins || []).map((a) => (
            <div
              key={a.id}
              className="flex items-center justify-between rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-white"
            >
              <span>{a.username}</span>
              {a.username !== me && (
                <Button size="sm" variant="destructive" onClick={() => deleteAdmin(a.id)}>
                  Delete
                </Button>
              )}
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <Input
            value={newAdmin}
            onChange={(e) => setNewAdmin(e.target.value)}
            placeholder="New admin username"
          />
          <Button onClick={addAdmin}>Add</Button>
        </div>
        <p className="text-xs text-white/45">
          New admins sign in at /admin with their username and the shared door code.
        </p>
      </section>
    </main>
  );
}
