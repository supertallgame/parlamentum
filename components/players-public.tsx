"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { PlayerStatsView } from "@/components/player-stats-view";
import {
  BONUS_GOLD_CAP_PER_PLAYER,
  BONUS_GOLD_PER_UPGRADE,
  BONUS_PAYMENT_HOURS,
  BONUS_PAY_CONTACT,
} from "@/lib/bonus-constants";
import { STAT_KEYS, STAT_LABELS, type PlayerStats, type StatKey } from "@/lib/stats";
import { SelectField } from "@/components/ui/select-field";
import { Input } from "@/components/ui/input";

type SortMode = "name-asc" | "name-desc" | "ovr-desc" | "ovr-asc";

type PublicPlayer = {
  id: string;
  username: string;
  country: string | null;
  color: string;
  stats: PlayerStats;
  bonus: {
    acceptedGold: number;
    pendingGold: number;
    remainingGold: number;
    capped: boolean;
  };
};

type Me = { id: string; username: string } | null;

type Step = "list" | "info" | "chat";

export function PlayersPublic() {
  const [players, setPlayers] = useState<PublicPlayer[]>([]);
  const [nations, setNations] = useState<string[]>([]);
  const [me, setMe] = useState<Me>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<Step>("list");
  const [target, setTarget] = useState<PublicPlayer | null>(null);
  const [statKey, setStatKey] = useState<StatKey>("passing");
  const [requestId, setRequestId] = useState<string | null>(null);
  const [chat, setChat] = useState<
    { id: string; senderName: string; senderKind: string; body: string }[]
  >([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [loginCode, setLoginCode] = useState("");
  const [countryFilter, setCountryFilter] = useState("");
  const [nameQuery, setNameQuery] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("name-asc");
  const [ovrMin, setOvrMin] = useState("");

  const countries = useMemo(() => {
    const set = new Set<string>(nations);
    for (const p of players) {
      if (p.country) set.add(p.country);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [players, nations]);

  const filteredPlayers = useMemo(() => {
    const q = nameQuery.trim().toLowerCase();
    const minOvr = ovrMin.trim() === "" ? null : Number(ovrMin);
    let list = players.filter((p) => {
      if (countryFilter && (p.country || "") !== countryFilter) return false;
      if (q && !p.username.toLowerCase().includes(q)) return false;
      if (
        minOvr != null &&
        Number.isFinite(minOvr) &&
        (p.stats?.overall ?? 0) < minOvr
      ) {
        return false;
      }
      return true;
    });
    list = [...list].sort((a, b) => {
      if (sortMode === "name-asc") {
        return a.username.localeCompare(b.username);
      }
      if (sortMode === "name-desc") {
        return b.username.localeCompare(a.username);
      }
      if (sortMode === "ovr-asc") {
        return (a.stats?.overall ?? 0) - (b.stats?.overall ?? 0);
      }
      return (b.stats?.overall ?? 0) - (a.stats?.overall ?? 0);
    });
    return list;
  }, [players, countryFilter, nameQuery, sortMode, ovrMin]);

  const loadPlayers = useCallback(async () => {
    const res = await fetch("/api/players");
    const data = await res.json();
    if (res.ok) {
      setPlayers(data.players || []);
      setNations(data.countries || []);
    }
  }, []);

  const loadMe = useCallback(async () => {
    const res = await fetch("/api/player/me");
    const data = await res.json().catch(() => null);
    setMe(data?.player ? { id: data.player.id, username: data.player.username } : null);
  }, []);

  useEffect(() => {
    void loadPlayers();
    void loadMe();
  }, [loadPlayers, loadMe]);

  useEffect(() => {
    if (step !== "chat" || !requestId) return;
    let stop = false;
    async function pull() {
      const res = await fetch(`/api/bonus/${requestId}/chat`);
      const data = await res.json();
      if (stop || !res.ok) return;
      setChat(data.messages || []);
      setChatOpen(!!data.request?.chatOpen);
      if (data.request && data.request.status !== "pending") {
        setMsg(
          data.request.status === "accepted"
            ? "Bonus accepted — payment confirmed, chat closed."
            : `Request ${data.request.status}. Chat closed.`,
        );
      }
    }
    pull();
    const t = setInterval(pull, 2000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [step, requestId]);

  function startBonus(p: PublicPlayer) {
    setTarget(p);
    setStatKey("passing");
    setMsg("");
    setStep("info");
  }

  async function loginThenContinue() {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/player/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: loginCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error || "Wrong code");
        return;
      }
      setLoginCode("");
      await loadMe();
      await submitBonus();
    } finally {
      setBusy(false);
    }
  }

  async function submitBonus() {
    if (!target) return;
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/bonus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetPlayerId: target.id,
          statKey,
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        setMsg("Sign in with your player code below, then continue.");
        return;
      }
      if (!res.ok) {
        setMsg(data.error || "Could not open bonus request");
        return;
      }
      setRequestId(data.request.id);
      setChatOpen(true);
      setStep("chat");
      await loadPlayers();
    } finally {
      setBusy(false);
    }
  }

  async function sendChat() {
    if (!requestId || !draft.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/bonus/${requestId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: draft }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error || "Could not send");
        return;
      }
      setDraft("");
      const pull = await fetch(`/api/bonus/${requestId}/chat`);
      const next = await pull.json();
      if (pull.ok) {
        setChat(next.messages || []);
        setChatOpen(!!next.request?.chatOpen);
      }
    } finally {
      setBusy(false);
    }
  }

  if (step === "info" && target) {
    const selfBoost = me?.id === target.id;
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-6 px-4 py-10 sm:px-8">
        <Button
          variant="outline"
          className="w-fit border-white/20 bg-transparent text-white"
          onClick={() => setStep("list")}
        >
          ← Back to players
        </Button>
        <h1 className="font-[family-name:var(--font-fraunces)] text-3xl text-white">
          Bonus upgrade
        </h1>
        <p className="text-sm text-white/65">
          {selfBoost
            ? `You are boosting yourself (${target.username}).`
            : `You are boosting ${target.username}${target.country ? ` (${target.country})` : ""}.`}
        </p>

        <div className="space-y-3 rounded-xl border border-emerald-400/25 bg-black/30 p-5 text-sm text-white/80">
          <p>
            One upgrade costs{" "}
            <span className="font-medium text-emerald-300">
              {BONUS_GOLD_PER_UPGRADE} gold
            </span>{" "}
            on Parlamentum and adds <span className="text-white">+1</span> to one
            attribute.
          </p>
          <p>
            Each player can receive at most{" "}
            <span className="font-medium text-emerald-300">
              {BONUS_GOLD_CAP_PER_PLAYER} gold
            </span>{" "}
            in bonuses total. After that, nobody can send another{" "}
            {BONUS_GOLD_PER_UPGRADE}g — not even themselves.
          </p>
          <p>
            {target.username} has{" "}
            <span className="text-emerald-300">
              {target.bonus.remainingGold}g
            </span>{" "}
            of bonus room left ({target.bonus.acceptedGold}g accepted ·{" "}
            {target.bonus.pendingGold}g pending).
          </p>
          <div className="rounded-lg border border-amber-400/30 bg-amber-950/30 px-3 py-3 text-amber-100">
            <p className="text-xs uppercase tracking-wider text-amber-200/70">
              Where to pay (in-game)
            </p>
            <p className="mt-2">
              Message{" "}
              <strong>{BONUS_PAY_CONTACT.username}</strong> on Parlamentum and
              send{" "}
              <strong>
                {BONUS_GOLD_PER_UPGRADE} gold
              </strong>
              .
            </p>
            <p className="mt-2">
              Find them in{" "}
              <strong>
                {BONUS_PAY_CONTACT.region}, {BONUS_PAY_CONTACT.country}
              </strong>
              . {BONUS_PAY_CONTACT.findHint}
            </p>
            <p className="mt-2 text-amber-100/80">
              After you pay, an admin accepts this request. You have{" "}
              {BONUS_PAYMENT_HOURS} hours — unpaid requests auto-decline. Chat
              with admins here while it is pending.
            </p>
          </div>
        </div>

        <label className="flex flex-col gap-1 text-xs text-white/55">
          Stat to upgrade
          <SelectField
            className="h-10"
            value={statKey}
            onChange={(e) => setStatKey(e.target.value as StatKey)}
          >
            {STAT_KEYS.map((k) => (
              <option key={k} value={k}>
                {STAT_LABELS[k]}
              </option>
            ))}
          </SelectField>
        </label>

        {!me && (
          <div className="space-y-2 rounded-xl border border-white/10 bg-black/30 p-4">
            <p className="text-sm text-white/60">
              Sign in with your player code to open the bonus request (you can
              boost anyone, including yourself).
            </p>
            <Input
              value={loginCode}
              onChange={(e) => setLoginCode(e.target.value)}
              placeholder="Player code"
              type="password"
              autoComplete="off"
              maxLength={32}
            />
          </div>
        )}

        {msg && <p className="text-sm text-red-300">{msg}</p>}

        <div className="flex flex-wrap gap-2">
          {me ? (
            <Button
              className="bg-emerald-500 text-black hover:bg-emerald-400"
              disabled={busy || target.bonus.capped}
              onClick={() => void submitBonus()}
            >
              Continue
            </Button>
          ) : (
            <Button
              className="bg-emerald-500 text-black hover:bg-emerald-400"
              disabled={busy || loginCode.trim().length < 4 || target.bonus.capped}
              onClick={() => void loginThenContinue()}
            >
              Sign in &amp; continue
            </Button>
          )}
          <Button
            variant="outline"
            className="border-white/20 bg-transparent text-white"
            onClick={() => setStep("list")}
          >
            Cancel
          </Button>
        </div>
      </main>
    );
  }

  if (step === "chat" && target && requestId) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-6 px-4 py-10 sm:px-8">
        <Button
          variant="outline"
          className="w-fit border-white/20 bg-transparent text-white"
          onClick={() => {
            setStep("list");
            setRequestId(null);
            void loadPlayers();
          }}
        >
          ← Back to players
        </Button>
        <h1 className="font-[family-name:var(--font-fraunces)] text-3xl text-white">
          Bonus chat
        </h1>
        <p className="text-sm text-white/65">
          Request for +1 {STAT_LABELS[statKey]} on {target.username} ·{" "}
          {BONUS_GOLD_PER_UPGRADE}g. Pay by messaging{" "}
          {BONUS_PAY_CONTACT.username} in{" "}
          {BONUS_PAY_CONTACT.region}, {BONUS_PAY_CONTACT.country}, then wait for
          an admin accept.
        </p>
        {msg && <p className="text-sm text-emerald-300">{msg}</p>}
        <div className="flex max-h-80 flex-col gap-2 overflow-y-auto rounded-xl border border-white/10 bg-black/30 p-4">
          {chat.map((m) => (
            <div
              key={m.id}
              className={`rounded-lg px-3 py-2 text-sm ${
                m.senderKind === "admin"
                  ? "bg-emerald-950/50 text-emerald-100"
                  : "bg-white/5 text-white/85"
              }`}
            >
              <p className="text-[10px] uppercase tracking-wider text-white/40">
                {m.senderName}
              </p>
              <p className="mt-0.5">{m.body}</p>
            </div>
          ))}
          {chat.length === 0 && (
            <p className="text-sm text-white/45">No messages yet.</p>
          )}
        </div>
        {chatOpen ? (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void sendChat();
            }}
          >
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Message admins…"
              maxLength={500}
              className="bg-black/20"
            />
            <Button
              type="submit"
              disabled={busy || !draft.trim()}
              className="bg-emerald-500 text-black hover:bg-emerald-400"
            >
              Send
            </Button>
          </form>
        ) : (
          <p className="text-sm text-white/50">Chat closed.</p>
        )}
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-8 px-4 py-10 sm:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.25em] text-emerald-300/80">
            Parlamentum Cup
          </p>
          <h1 className="font-[family-name:var(--font-fraunces)] text-4xl text-white">
            Players
          </h1>
          <p className="max-w-2xl text-sm text-white/65">
            Browse every footballer. Boost anyone — including yourself — with a{" "}
            {BONUS_GOLD_PER_UPGRADE}g Parlamentum payment (max{" "}
            {BONUS_GOLD_CAP_PER_PLAYER}g per player). Pay in-game: message{" "}
            {BONUS_PAY_CONTACT.username} in {BONUS_PAY_CONTACT.region},{" "}
            {BONUS_PAY_CONTACT.country}.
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
            <Link href="/help">How does it work</Link>
          </Button>
          <Button asChild className="bg-emerald-500 text-black hover:bg-emerald-400">
            <Link href="/player">Player desk</Link>
          </Button>
        </div>
      </header>

      {me && (
        <p className="text-sm text-white/55">
          Signed in as <span className="text-emerald-300">{me.username}</span> —
          you can boost yourself or teammates.
        </p>
      )}

      <div className="grid gap-3 rounded-xl border border-white/10 bg-black/30 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-1 text-xs text-white/55">
          Country
          <SelectField
            className="h-10 w-full"
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value)}
          >
            <option value="">All countries</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </SelectField>
        </label>
        <label className="flex flex-col gap-1 text-xs text-white/55">
          Name
          <Input
            value={nameQuery}
            onChange={(e) => setNameQuery(e.target.value)}
            placeholder="Search A–Z…"
            className="h-10 bg-black/20"
            maxLength={32}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-white/55">
          Min overall
          <Input
            type="number"
            min={1}
            max={99}
            value={ovrMin}
            onChange={(e) => setOvrMin(e.target.value)}
            placeholder="e.g. 70"
            className="h-10 bg-black/20 font-mono"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-white/55">
          Sort
          <SelectField
            className="h-10 w-full"
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
          >
            <option value="name-asc">Name A → Z</option>
            <option value="name-desc">Name Z → A</option>
            <option value="ovr-desc">Overall high → low</option>
            <option value="ovr-asc">Overall low → high</option>
          </SelectField>
        </label>
      </div>

      <p className="text-xs text-white/40">
        Showing {filteredPlayers.length} of {players.length} players
      </p>

      <ul className="grid gap-4 sm:grid-cols-2">
        {filteredPlayers.map((p) => (
          <li
            key={p.id}
            className="flex flex-col gap-3 rounded-xl border border-white/10 bg-black/30 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="rounded-full px-2 py-0.5 text-xs font-medium text-black"
                  style={{ backgroundColor: p.color }}
                >
                  {p.country || "—"}
                </span>
                <span className="font-medium text-white">{p.username}</span>
                <span className="font-mono text-xs text-emerald-300">
                  OVR {p.stats?.overall ?? 70}
                </span>
                {me?.id === p.id && (
                  <span className="text-[10px] uppercase tracking-wider text-emerald-400/80">
                    you
                  </span>
                )}
              </div>
              <Button
                size="sm"
                className="bg-emerald-500 text-black hover:bg-emerald-400"
                disabled={p.bonus.capped}
                onClick={() => startBonus(p)}
              >
                {p.bonus.capped ? "Cap reached" : "Bonus"}
              </Button>
            </div>
            <PlayerStatsView stats={p.stats} />
            <p className="text-xs text-white/40">
              Bonus room: {p.bonus.remainingGold}g / {BONUS_GOLD_CAP_PER_PLAYER}g
            </p>
          </li>
        ))}
      </ul>
      {players.length === 0 && (
        <p className="text-sm text-white/50">No players yet.</p>
      )}
      {players.length > 0 && filteredPlayers.length === 0 && (
        <p className="text-sm text-white/50">
          No players match these filters.
        </p>
      )}
    </main>
  );
}
