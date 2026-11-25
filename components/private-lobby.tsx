"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  MatchTerminal,
  type TerminalPublic,
} from "@/components/match-terminal";

type Lobby = {
  matchId: string;
  status: string;
  code: string;
  homeReady: boolean;
  awayReady: boolean;
  hasAway: boolean;
  role: "home" | "away" | "spectator" | null;
  youReady: boolean;
};

type MatchView = {
  id: string;
  home: string;
  away: string;
  status: string;
  homeScore: number;
  awayScore: number;
  minute: number;
  terminal: TerminalPublic | null;
};

export function PrivateLobby() {
  const [codeInput, setCodeInput] = useState("");
  const [code, setCode] = useState("");
  const [lobby, setLobby] = useState<Lobby | null>(null);
  const [match, setMatch] = useState<MatchView | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [choiceBusy, setChoiceBusy] = useState(false);
  const [createdCode, setCreatedCode] = useState("");

  const [adminUser, setAdminUser] = useState("");
  const [adminDoor, setAdminDoor] = useState("");
  const [playerCode, setPlayerCode] = useState("");
  const [session, setSession] = useState<{
    admin: { id: string; username: string } | null;
    player: { id: string; username: string } | null;
  }>({ admin: null, player: null });

  const pull = useCallback(
    async (c: string, advance = false) => {
      const res = advance
        ? await fetch(`/api/private/${c}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "tick" }),
          })
        : await fetch(`/api/private/${c}`);
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Lobby not found");
        return null;
      }
      setError("");
      setLobby(data.lobby);
      setMatch(data.match);
      if (data.sessions) setSession(data.sessions);
      return data;
    },
    [],
  );

  useEffect(() => {
    if (!code) return;
    let stop = false;
    async function loop() {
      if (stop) return;
      await pull(code, lobby?.status === "live");
    }
    loop();
    const t = setInterval(loop, 1500);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [code, pull, lobby?.status]);

  async function enterLobby() {
    const c = codeInput.trim();
    if (c.length < 4) {
      setError("Enter the private match code");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const data = await pull(c, false);
      if (!data) return;
      setCode(c);
      // Auto-join with current session
      await fetch(`/api/private/${c}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "join" }),
      });
      await pull(c, false);
    } finally {
      setBusy(false);
    }
  }

  async function createPrivate() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/matches/private", { method: "POST" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Could not create — sign in as admin first");
        return;
      }
      setCreatedCode(data.privateCode);
      setCodeInput(data.privateCode);
      setCode(data.privateCode);
      await fetch(`/api/private/${data.privateCode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "join" }),
      });
      await pull(data.privateCode, false);
    } finally {
      setBusy(false);
    }
  }

  async function loginAdmin() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: adminUser, code: adminDoor }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Admin login failed");
        return;
      }
      setAdminDoor("");
      if (code) {
        await fetch(`/api/private/${code}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "join" }),
        });
        await pull(code, false);
      } else {
        await createPrivate();
      }
    } finally {
      setBusy(false);
    }
  }

  async function loginPlayer() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/player/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: playerCode }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Player login failed");
        return;
      }
      setPlayerCode("");
      if (code) {
        await fetch(`/api/private/${code}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "join" }),
        });
        await pull(code, false);
      }
    } finally {
      setBusy(false);
    }
  }

  async function toggleReady() {
    if (!code || !lobby) return;
    setBusy(true);
    try {
      await fetch(`/api/private/${code}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: lobby.youReady ? "unready" : "ready",
        }),
      });
      await pull(code, false);
    } finally {
      setBusy(false);
    }
  }

  async function startSolo() {
    if (!code) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/private/${code}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "solo" }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Could not start solo");
        return;
      }
      setLobby(data.lobby);
      setMatch(data.match);
    } finally {
      setBusy(false);
    }
  }

  async function sendChoice(matchId: string, choice: string) {
    setChoiceBusy(true);
    try {
      await fetch(`/api/matches/${matchId}/choice`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choice }),
      });
      if (code) await pull(code, true);
    } finally {
      setChoiceBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 px-4 py-10 sm:px-8">
      <header>
        <p className="text-xs uppercase tracking-[0.25em] text-amber-300/80">
          Private 1v1
        </p>
        <h1 className="font-[family-name:var(--font-fraunces)] text-3xl text-white">
          Admin vs player
        </h1>
        <p className="mt-2 text-sm text-white/55">
          Not listed on the public board. Admin controls Home (tester1…11),
          player controls Away — all at 70 OVR. Both must Ready to kick off.
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 rounded-xl border border-white/10 bg-black/30 p-4">
          <p className="text-xs uppercase tracking-wider text-white/45">
            Admin (Home)
          </p>
          {session.admin ? (
            <p className="text-sm text-emerald-300">
              Signed in as {session.admin.username}
            </p>
          ) : (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                void loginAdmin();
              }}
            >
              <Input
                value={adminUser}
                onChange={(e) => setAdminUser(e.target.value)}
                placeholder="Admin username"
                className="bg-black/20"
              />
              <Input
                value={adminDoor}
                onChange={(e) => setAdminDoor(e.target.value)}
                placeholder="Door code"
                type="password"
                className="bg-black/20"
              />
              <Button
                type="submit"
                disabled={busy}
                className="w-full bg-emerald-500 text-black hover:bg-emerald-400"
              >
                Admin sign in
              </Button>
            </form>
          )}
          {session.admin && (
            <Button
              disabled={busy}
              onClick={() => void createPrivate()}
              variant="outline"
              className="w-full border-white/20 text-white"
            >
              Create private match
            </Button>
          )}
        </div>

        <div className="space-y-2 rounded-xl border border-white/10 bg-black/30 p-4">
          <p className="text-xs uppercase tracking-wider text-white/45">
            Player (Away)
          </p>
          {session.player ? (
            <p className="text-sm text-emerald-300">
              Signed in as {session.player.username}
            </p>
          ) : (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                void loginPlayer();
              }}
            >
              <Input
                value={playerCode}
                onChange={(e) => setPlayerCode(e.target.value)}
                placeholder="Player code"
                className="bg-black/20"
              />
              <Button
                type="submit"
                disabled={busy || playerCode.trim().length < 4}
                className="w-full bg-emerald-500 text-black hover:bg-emerald-400"
              >
                Player sign in
              </Button>
            </form>
          )}
        </div>
      </section>

      <section className="space-y-3 rounded-xl border border-white/10 bg-black/30 p-4">
        <p className="text-xs uppercase tracking-wider text-white/45">
          Match code
        </p>
        {createdCode && (
          <p className="font-mono text-lg text-amber-200">
            Share this code: {createdCode}
          </p>
        )}
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void enterLobby();
          }}
        >
          <Input
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            placeholder="Private code"
            className="max-w-xs bg-black/20 font-mono"
          />
          <Button
            type="submit"
            disabled={busy || codeInput.trim().length < 4}
            className="bg-emerald-500 text-black hover:bg-emerald-400"
          >
            Enter lobby
          </Button>
        </form>
      </section>

      {error && <p className="text-sm text-red-300">{error}</p>}

      {lobby && lobby.status === "scheduled" && (
        <section className="space-y-3 rounded-xl border border-amber-400/30 bg-amber-950/20 p-5">
          <p className="text-sm text-amber-100/90">
            Role:{" "}
            <span className="font-medium text-amber-200">
              {lobby.role === "home"
                ? "Home (admin)"
                : lobby.role === "away"
                  ? "Away (player)"
                  : "Spectator"}
            </span>
          </p>
          <p className="text-sm text-white/70">
            Home ready: {lobby.homeReady ? "yes" : "no"} · Away ready:{" "}
            {lobby.awayReady ? "yes" : "no"}
            {!lobby.hasAway ? " · waiting for challenger" : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            {(lobby.role === "home" || lobby.role === "away") && (
              <Button
                disabled={busy}
                onClick={() => void toggleReady()}
                className="bg-emerald-500 text-black hover:bg-emerald-400"
              >
                {lobby.youReady ? "Unready" : "Ready"}
              </Button>
            )}
            {session.admin && lobby.role === "home" && (
              <Button
                disabled={busy}
                onClick={() => void startSolo()}
                className="bg-amber-400 text-black hover:bg-amber-300"
              >
                Solo — control both sides in this tab
              </Button>
            )}
          </div>
        </section>
      )}

      {match?.terminal && (
        <MatchTerminal
          matchId={match.id}
          home={match.home}
          away={match.away}
          terminal={match.terminal}
          onChoose={sendChoice}
          busy={choiceBusy || match.status !== "live"}
        />
      )}
    </main>
  );
}
