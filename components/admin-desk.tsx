"use client";

import { useCallback, useEffect, useState } from "react";
import { NATION_COLORS } from "@/lib/colors";
import {
  mergeCountryNames,
  officialCountryColor,
} from "@/lib/countries";
import {
  DEFAULT_STATS,
  normalizeStats,
  STAT_KEYS,
  STAT_LABELS,
  type PlayerStats,
  type StatKey,
} from "@/lib/stats";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { PlayerStatsView } from "@/components/player-stats-view";
import { AdminAdsPanel } from "@/components/admin-ads-panel";
import { AdminStatCalculator } from "@/components/admin-stat-calculator";

type PlayerAccount = {
  id: string;
  username: string;
  invite_code: string;
  country: string | null;
  color: string;
  stats?: PlayerStats;
};

type Dash = {
  players: PlayerAccount[];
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
  byCountry: Record<string, { username: string; color: string }[]>;
  registrations?: {
    id: string;
    username: string;
    country: string | null;
    status: string;
  }[];
  presidents?: {
    id: string;
    username: string;
    country: string;
    access_code: string;
  }[];
};

const emptyForm: {
  username: string;
  code: string;
  country: string;
  color: string;
} = {
  username: "",
  code: "",
  country: "Vermont",
  color: NATION_COLORS[0].hex,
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
  const [form, setForm] = useState(emptyForm);
  const [createStats, setCreateStats] = useState<PlayerStats>(DEFAULT_STATS);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [acceptCodes, setAcceptCodes] = useState<Record<string, string>>({});
  const [acceptCountries, setAcceptCountries] = useState<Record<string, string>>(
    {},
  );
  const [presEdits, setPresEdits] = useState<
    Record<string, { username: string; country: string }>
  >({});
  const [statsCountry, setStatsCountry] = useState("");
  const [statsPlayerId, setStatsPlayerId] = useState("");
  const [statsDraft, setStatsDraft] = useState<PlayerStats>(DEFAULT_STATS);
  const [bonusRequests, setBonusRequests] = useState<
    {
      id: string;
      status: string;
      statKey: string;
      goldAmount: number;
      expiresAt: string;
      target: { id: string; username: string; country: string | null };
      payer: { id: string; username: string };
      chatOpen: boolean;
    }[]
  >([]);
  const [bonusFocusId, setBonusFocusId] = useState<string | null>(null);
  const [bonusChat, setBonusChat] = useState<
    { id: string; senderName: string; senderKind: string; body: string }[]
  >([]);
  const [bonusDraft, setBonusDraft] = useState("");

  const loadBonus = useCallback(async () => {
    const res = await fetch("/api/admin/bonus");
    if (!res.ok) return;
    const data = await res.json();
    setBonusRequests(data.requests || []);
  }, []);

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
    await loadBonus();
  }, [loadBonus]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!authed) return;
    const t = setInterval(() => {
      void load();
    }, 3000);
    return () => clearInterval(t);
  }, [authed, load]);

  useEffect(() => {
    if (!authed || !bonusFocusId) return;
    let stop = false;
    async function pullChat() {
      const res = await fetch(`/api/bonus/${bonusFocusId}/chat`);
      const data = await res.json();
      if (!stop && res.ok) setBonusChat(data.messages || []);
    }
    pullChat();
    const t = setInterval(pullChat, 2000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [authed, bonusFocusId]);

  async function decideBonus(requestId: string, action: "accept" | "decline") {
    const res = await fetch("/api/admin/bonus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId, action }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Failed");
      return;
    }
    setMsg(
      action === "accept"
        ? "Bonus accepted — payment confirmed, +1 applied, chat closed"
        : "Bonus declined — chat closed",
    );
    await loadBonus();
    if (bonusFocusId === requestId) {
      const chat = await fetch(`/api/bonus/${requestId}/chat`);
      if (chat.ok) setBonusChat((await chat.json()).messages || []);
    }
    await load();
  }

  async function sendBonusChat() {
    if (!bonusFocusId || !bonusDraft.trim()) return;
    const res = await fetch(`/api/bonus/${bonusFocusId}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: bonusDraft }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Could not send");
      return;
    }
    setBonusDraft("");
    const chat = await fetch(`/api/bonus/${bonusFocusId}/chat`);
    if (chat.ok) setBonusChat((await chat.json()).messages || []);
  }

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

  function startEdit(player: PlayerAccount) {
    setEditingId(player.id);
    setForm({
      username: player.username,
      code: player.invite_code,
      country: player.country || "Vermont",
      color: player.color || NATION_COLORS[0].hex,
    });
    setCreateStats(normalizeStats(player.stats || DEFAULT_STATS));
    setMsg("");
  }

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
    setCreateStats(DEFAULT_STATS);
  }

  function setCreateStatField(key: StatKey, value: string) {
    const n = Number(value);
    setCreateStats((s) =>
      normalizeStats({
        ...s,
        [key]: Number.isFinite(n) ? n : s[key],
      }),
    );
  }

  async function saveAccount() {
    setMsg("");
    const payload = {
      id: editingId || undefined,
      username: form.username,
      code: form.code,
      country: form.country,
      color: form.color,
      stats: {
        pace: createStats.pace,
        shooting: createStats.shooting,
        passing: createStats.passing,
        dribbling: createStats.dribbling,
        defending: createStats.defending,
        physical: createStats.physical,
      },
    };
    const res = await fetch("/api/admin/players", {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Failed");
      return;
    }
    setMsg(
      editingId
        ? `Updated ${data.player.username} · OVR ${data.player.stats?.overall ?? "—"}`
        : `Created ${data.player.username} · code ${data.player.invite_code} · OVR ${data.player.stats?.overall ?? "—"}`,
    );
    resetForm();
    await load();
  }

  async function deleteAccount(playerId: string) {
    const res = await fetch("/api/admin/players", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: playerId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Failed");
      return;
    }
    if (editingId === playerId) resetForm();
    if (statsPlayerId === playerId) {
      setStatsPlayerId("");
      setStatsDraft(DEFAULT_STATS);
    }
    setMsg("Account deleted — that player is signed out live");
    await load();
  }

  function statsCountries(): string[] {
    const set = new Set<string>();
    for (const p of dash?.players || []) {
      if (p.country) set.add(p.country);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }

  function statsPlayersForCountry(country: string): PlayerAccount[] {
    if (!country) return [];
    return (dash?.players || [])
      .filter((p) => (p.country || "") === country)
      .sort((a, b) => a.username.localeCompare(b.username));
  }

  function selectStatsCountry(country: string) {
    setStatsCountry(country);
    setStatsPlayerId("");
    setStatsDraft(DEFAULT_STATS);
  }

  function selectStatsPlayer(playerId: string, countryHint?: string | null) {
    const p = (dash?.players || []).find((x) => x.id === playerId);
    if (p?.country) setStatsCountry(p.country);
    else if (countryHint) setStatsCountry(countryHint);
    setStatsPlayerId(playerId);
    setStatsDraft(normalizeStats(p?.stats || DEFAULT_STATS));
  }

  function setStatField(key: StatKey, value: string) {
    const n = Number(value);
    setStatsDraft((s) =>
      normalizeStats({
        ...s,
        [key]: Number.isFinite(n) ? n : s[key],
      }),
    );
  }

  async function savePlayerStats() {
    if (!statsPlayerId) {
      setMsg("Select a player to edit stats");
      return;
    }
    const res = await fetch("/api/admin/players", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: statsPlayerId,
        stats: {
          pace: statsDraft.pace,
          shooting: statsDraft.shooting,
          passing: statsDraft.passing,
          dribbling: statsDraft.dribbling,
          defending: statsDraft.defending,
          physical: statsDraft.physical,
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Could not save stats");
      return;
    }
    setStatsDraft(normalizeStats(data.player.stats));
    setMsg(
      `Saved stats for ${data.player.username} — OVR ${data.player.stats.overall}`,
    );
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

  function liveCountries(): Set<string> {
    return new Set(
      (dash?.matches || [])
        .filter((m) => m.status === "live")
        .flatMap((m) => [m.home_country, m.away_country]),
    );
  }

  /** Cup registry + any nations already in use (registrations / presidents). */
  function countrySuggestions(): string[] {
    return mergeCountryNames(
      ...(dash?.presidents || []).map((p) => p.country),
      ...(dash?.players || []).map((p) => p.country),
      ...(dash?.registrations || []).map((r) => r.country),
    );
  }

  function CountryInput(props: {
    value: string;
    disabled?: boolean;
    className?: string;
    onChange: (value: string) => void;
  }) {
    return (
      <Input
        list="cup-country-suggestions"
        value={props.value}
        disabled={props.disabled}
        onChange={(e) => props.onChange(e.target.value)}
        placeholder="Country (any name)"
        className={props.className || "bg-black/20"}
        maxLength={48}
        autoComplete="off"
      />
    );
  }

  function presDraft(p: {
    id: string;
    username: string;
    country: string;
  }) {
    return (
      presEdits[p.id] || { username: p.username, country: p.country }
    );
  }

  async function savePresident(presidentId: string) {
    const p = (dash?.presidents || []).find((x) => x.id === presidentId);
    if (!p) return;
    const draft = presDraft(p);
    const res = await fetch("/api/admin/presidents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update",
        presidentId,
        username: draft.username,
        country: draft.country,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Could not update president");
      return;
    }
    setMsg(`Updated ${data.president.username} → ${data.president.country}`);
    setPresEdits((e) => {
      const next = { ...e };
      delete next[presidentId];
      return next;
    });
    await load();
  }

  async function deletePresident(presidentId: string, label: string) {
    if (!confirm(`Delete president ${label}? Their squad roster is removed.`)) {
      return;
    }
    const res = await fetch("/api/admin/presidents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", presidentId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Could not delete president");
      return;
    }
    setMsg(`Deleted president ${label}`);
    await load();
  }

  function acceptCountryFor(r: {
    id: string;
    country: string | null;
  }): string {
    if (acceptCountries[r.id] !== undefined) return acceptCountries[r.id];
    return r.country || "";
  }

  function assignCountryOptions(requested: string | null): string[] {
    const taken = new Set(
      (dash?.presidents || []).map((p) => p.country.toLowerCase()),
    );
    const set = new Set<string>(countrySuggestions());
    if (requested) set.add(requested);
    return [...set]
      .filter((c) => !taken.has(c.toLowerCase()))
      .sort((a, b) => a.localeCompare(b));
  }

  async function decideRegistration(
    applicationId: string,
    action: "accept" | "reject",
    requestedCountry?: string | null,
  ) {
    const presidentCode = acceptCodes[applicationId]?.trim() || "";
    const country =
      acceptCountries[applicationId]?.trim() ||
      requestedCountry?.trim() ||
      "";
    if (action === "accept" && presidentCode.length < 4) {
      setMsg("Enter a president code (4+ characters) before Accept");
      return;
    }
    if (action === "accept" && country.length < 2) {
      setMsg("Assign a country before Accept");
      return;
    }
    const res = await fetch("/api/admin/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ applicationId, action, presidentCode, country }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Failed");
      return;
    }
    if (action === "accept" && data.presidentCode) {
      setMsg(
        `Accepted ${data.username} → ${data.country} — president code: ${data.presidentCode}`,
      );
      setAcceptCodes((c) => {
        const next = { ...c };
        delete next[applicationId];
        return next;
      });
      setAcceptCountries((c) => {
        const next = { ...c };
        delete next[applicationId];
        return next;
      });
    } else {
      setMsg("Registration rejected");
    }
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
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void login();
          }}
        >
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
            type="submit"
            className="bg-emerald-500 text-black hover:bg-emerald-400"
          >
            Enter
          </Button>
        </form>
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

      <datalist id="cup-country-suggestions">
        {countrySuggestions().map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      <section className="space-y-3">
        <h2 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
          Country registrations
        </h2>
        <p className="text-sm text-white/55">
          From /register — assign the official country, set a president code,
          then Accept. Use that same country name on player accounts so they
          appear on the president&apos;s place list.
        </p>
        {(dash?.registrations?.length ?? 0) === 0 ? (
          <p className="rounded-xl border border-white/10 bg-black/30 px-4 py-5 text-sm text-white/55">
            No pending country registrations.
          </p>
        ) : (
          <ul className="space-y-2">
            {dash!.registrations!.map((r) => (
              <li
                key={r.id}
                className="flex flex-col gap-2 rounded-lg border border-emerald-400/25 bg-black/30 px-3 py-3"
              >
                <div>
                  <p className="text-sm text-white">{r.username}</p>
                  <p className="text-xs text-white/45">
                    Requested: {r.country || "—"}
                  </p>
                </div>
                <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
                  <label className="flex flex-col gap-1 text-xs text-white/55">
                    Assign to country
                    <SelectField
                      className="h-9 w-full text-sm"
                      value={acceptCountryFor(r)}
                      onChange={(e) =>
                        setAcceptCountries((c) => ({
                          ...c,
                          [r.id]: e.target.value,
                        }))
                      }
                    >
                      <option value="">Choose country…</option>
                      {assignCountryOptions(r.country).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </SelectField>
                  </label>
                  <label className="flex flex-col gap-1 text-xs text-white/55">
                    President code
                    <Input
                      value={acceptCodes[r.id] || ""}
                      onChange={(e) =>
                        setAcceptCodes((c) => ({
                          ...c,
                          [r.id]: e.target.value,
                        }))
                      }
                      placeholder="e.g. 9714"
                      className="h-9 bg-black/20 text-sm"
                      maxLength={32}
                      autoComplete="off"
                    />
                  </label>
                  <Button
                    size="sm"
                    className="h-9 bg-emerald-500 text-black hover:bg-emerald-400"
                    onClick={() =>
                      void decideRegistration(r.id, "accept", r.country)
                    }
                  >
                    Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9 border-white/20 bg-transparent text-white"
                    onClick={() => void decideRegistration(r.id, "reject")}
                  >
                    Reject
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
          Presidents &amp; codes
        </h2>
        <p className="text-sm text-white/55">
          Rename, reassign country from the list (moves the whole squad), or
          delete. Country is select-only — existing names stay available.
          Locked while that country has a live match. Codes stay visible for
          every admin.
        </p>
        {(dash?.presidents?.length ?? 0) === 0 ? (
          <p className="rounded-xl border border-white/10 bg-black/30 px-4 py-5 text-sm text-white/55">
            No presidents yet.
          </p>
        ) : (
          <ul className="space-y-3">
            {dash!.presidents!.map((p) => {
              const locked = liveCountries().has(p.country);
              const draft = presDraft(p);
              return (
                <li
                  key={p.id}
                  className="space-y-2 rounded-lg border border-white/10 bg-black/30 px-3 py-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-sm text-emerald-300">
                      code {p.access_code}
                    </span>
                    {locked && (
                      <span className="text-xs text-amber-300">
                        Live match — edits locked
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Input
                      id={`president-username-${p.id}`}
                      name={`president-username-${p.id}`}
                      value={draft.username}
                      disabled={locked}
                      onChange={(e) =>
                        setPresEdits((ed) => ({
                          ...ed,
                          [p.id]: { ...draft, username: e.target.value },
                        }))
                      }
                      placeholder="President name"
                      className="h-9 max-w-[12rem] bg-black/20"
                      maxLength={32}
                      autoComplete="off"
                    />
                    <SelectField
                      id={`president-country-${p.id}`}
                      name={`president-country-${p.id}`}
                      className="h-9 max-w-[16rem] bg-black/20"
                      value={draft.country}
                      disabled={locked}
                      onChange={(e) =>
                        setPresEdits((ed) => ({
                          ...ed,
                          [p.id]: { ...draft, country: e.target.value },
                        }))
                      }
                    >
                      {!countrySuggestions().includes(draft.country) &&
                        draft.country && (
                          <option value={draft.country}>{draft.country}</option>
                        )}
                      {countrySuggestions().map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </SelectField>
                    <Button
                      size="sm"
                      className="bg-emerald-500 text-black hover:bg-emerald-400"
                      disabled={locked}
                      onClick={() => void savePresident(p.id)}
                    >
                      Save
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-red-400/40 bg-transparent text-red-300"
                      disabled={locked}
                      onClick={() =>
                        void deletePresident(p.id, `${p.username} (${p.country})`)
                      }
                    >
                      Delete
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <AdminAdsPanel />

      <section className="space-y-4">
        <h2 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
          Legacy bonus requests (retired)
        </h2>
        <p className="text-sm text-white/55">
          Pay-to-win bonuses are off. New requests are blocked. Only admins edit
          stats. Old threads below are read-only history.
        </p>
        {(bonusRequests.filter((r) => r.status === "pending").length === 0 &&
          bonusRequests.length === 0) && (
          <p className="text-sm text-white/45">No bonus requests yet.</p>
        )}
        <ul className="space-y-2">
          {bonusRequests.map((r) => (
            <li
              key={r.id}
              className={`rounded-lg border px-3 py-3 ${
                r.status === "pending"
                  ? "border-amber-400/30 bg-black/30"
                  : "border-white/10 bg-black/20"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm text-white">
                  <span className="font-medium">{r.payer.username}</span>
                  <span className="text-white/45"> → </span>
                  <span className="font-medium">{r.target.username}</span>
                  <span className="text-white/45">
                    {" "}
                    · +1 {r.statKey} · {r.goldAmount}g · {r.status}
                  </span>
                  {r.status === "pending" && (
                    <span className="block text-xs text-amber-200/80">
                      Pay window ends {new Date(r.expiresAt).toLocaleString()}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-white/20 bg-transparent text-white"
                    onClick={() => setBonusFocusId(r.id)}
                  >
                    Chat
                  </Button>
                  {r.status === "pending" && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-red-400/40 bg-transparent text-red-300"
                      onClick={() => void decideBonus(r.id, "decline")}
                    >
                      Close / decline
                    </Button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
        {bonusFocusId && (
          <div className="space-y-3 rounded-xl border border-white/10 bg-black/30 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm text-white/70">Chat for request</p>
              <Button
                size="sm"
                variant="outline"
                className="border-white/20 bg-transparent text-white"
                onClick={() => {
                  setBonusFocusId(null);
                  setBonusChat([]);
                }}
              >
                Close panel
              </Button>
            </div>
            <div className="flex max-h-56 flex-col gap-2 overflow-y-auto">
              {bonusChat.map((m) => (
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
                  <p>{m.body}</p>
                </div>
              ))}
            </div>
            {bonusRequests.find((r) => r.id === bonusFocusId)?.chatOpen ? (
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendBonusChat();
                }}
              >
                <Input
                  value={bonusDraft}
                  onChange={(e) => setBonusDraft(e.target.value)}
                  placeholder="Message the payer…"
                  className="bg-black/20"
                  maxLength={500}
                />
                <Button
                  type="submit"
                  className="bg-emerald-500 text-black hover:bg-emerald-400"
                >
                  Send
                </Button>
              </form>
            ) : (
              <p className="text-xs text-white/45">Chat closed for this request.</p>
            )}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
          Player stats
        </h2>
        <p className="text-sm text-white/55">
          Only admins can change attributes. Higher stats raise pass / dribble /
          recycle success % in the terminal — never 100%, and a stronger enemy
          XI pulls the % down (floor ~15%). Set custom stats when creating an
          account (or edit them here later).
        </p>
        <div className="space-y-4 rounded-xl border border-white/10 bg-black/30 p-4">
          <div className="grid gap-3 sm:grid-cols-2 sm:max-w-2xl">
            <label className="flex flex-col gap-1 text-xs text-white/55">
              Country
              <SelectField
                className="h-10 w-full"
                value={statsCountry}
                onChange={(e) => selectStatsCountry(e.target.value)}
              >
                <option value="">Select a country…</option>
                {statsCountries().map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </SelectField>
            </label>
            <label className="flex flex-col gap-1 text-xs text-white/55">
              Player
              <SelectField
                className="h-10 w-full"
                value={statsPlayerId}
                disabled={!statsCountry}
                onChange={(e) => selectStatsPlayer(e.target.value)}
              >
                <option value="">
                  {statsCountry ? "Select a player…" : "Choose a country first"}
                </option>
                {statsPlayersForCountry(statsCountry).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.username} · OVR {p.stats?.overall ?? 70}
                  </option>
                ))}
              </SelectField>
            </label>
          </div>
          {statsPlayerId ? (
            <>
              <PlayerStatsView stats={statsDraft} />
              <div className="grid gap-3 sm:grid-cols-3">
                {STAT_KEYS.map((key) => (
                  <label
                    key={key}
                    className="flex flex-col gap-1 text-xs text-white/55"
                  >
                    {STAT_LABELS[key]}
                    <Input
                      type="number"
                      min={1}
                      max={99}
                      value={statsDraft[key]}
                      onChange={(e) => setStatField(key, e.target.value)}
                      className="bg-black/20 font-mono"
                    />
                  </label>
                ))}
              </div>
              <Button
                className="bg-emerald-500 text-black hover:bg-emerald-400"
                onClick={() => void savePlayerStats()}
              >
                Save stats (OVR {statsDraft.overall})
              </Button>
            </>
          ) : (
            <p className="text-sm text-white/45">
              {statsCountry
                ? "Pick a player to configure Pace, Shooting, Passing, Dribbling, Defending, and Physical."
                : "Select a country first, then a player from that nation."}
            </p>
          )}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
          Player accounts
        </h2>
        <p className="text-sm text-white/55">
          Create or edit accounts with username, login code, country, nation
          color, and custom stats (1–99). Use the calculator with real
          Parlamentum Strength / Education / Economy, then create. Country must
          match the president&apos;s country exactly for the player to appear on
          that place list.
        </p>

        <AdminStatCalculator
          onApply={(stats) => {
            setCreateStats(normalizeStats(stats));
            setMsg(
              `Calculator applied · OVR ${stats.overall} — finish username/code and create`,
            );
          }}
        />

        <div className="grid gap-3 rounded-xl border border-white/10 bg-black/30 p-4 sm:grid-cols-2">
          <Input
            value={form.username}
            onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
            placeholder="Username"
            maxLength={32}
          />
          <Input
            value={form.code}
            onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
            placeholder="Player code"
            maxLength={32}
            autoComplete="off"
          />
          <SelectField
            id="player-account-country"
            name="player-account-country"
            className="h-10 bg-black/20"
            value={form.country}
            onChange={(e) => {
              const country = e.target.value;
              const official = officialCountryColor(country);
              setForm((f) => ({
                ...f,
                country,
                color: official || f.color,
              }));
            }}
          >
            {countrySuggestions().map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </SelectField>
          <div className="flex flex-wrap gap-2 self-center">
            {NATION_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                title={c.label}
                aria-label={c.label}
                onClick={() => setForm((f) => ({ ...f, color: c.hex }))}
                className={`size-7 rounded-full border-2 transition ${
                  form.color.toLowerCase() === c.hex.toLowerCase()
                    ? "border-white scale-110"
                    : "border-transparent opacity-80 hover:opacity-100"
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
          <div className="space-y-2 sm:col-span-2">
            <p className="text-xs uppercase tracking-wider text-white/45">
              {editingId ? "Stats for this account" : "Starting stats"} · OVR{" "}
              {createStats.overall}
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {STAT_KEYS.map((key) => (
                <label
                  key={key}
                  className="flex flex-col gap-1 text-xs text-white/55"
                >
                  {STAT_LABELS[key]}
                  <Input
                    type="number"
                    min={1}
                    max={99}
                    value={createStats[key]}
                    onChange={(e) => setCreateStatField(key, e.target.value)}
                    className="bg-black/20 font-mono"
                  />
                </label>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button
              className="bg-emerald-500 text-black hover:bg-emerald-400"
              onClick={() => void saveAccount()}
              disabled={form.username.trim().length < 2 || form.code.trim().length < 4}
            >
              {editingId ? "Save changes" : "Create account"}
            </Button>
            {editingId && (
              <Button
                variant="outline"
                className="border-white/20 bg-transparent text-white"
                onClick={resetForm}
              >
                Cancel edit
              </Button>
            )}
          </div>
        </div>

        <div className="space-y-2">
          {(dash?.players || []).map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/30 px-3 py-2"
            >
              <div className="flex flex-wrap items-center gap-2 text-sm text-white">
                <span
                  className="rounded-full px-2 py-0.5 text-xs font-medium text-black"
                  style={{ backgroundColor: p.color }}
                >
                  {p.country || "—"}
                </span>
                <span className="font-medium">{p.username}</span>
                <span className="font-mono text-emerald-300">
                  OVR {p.stats?.overall ?? 70}
                </span>
                <span className="font-mono text-white/45">code {p.invite_code}</span>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="border-white/20 bg-transparent text-white"
                  onClick={() => selectStatsPlayer(p.id)}
                >
                  Stats
                </Button>
                <Button size="sm" variant="outline" className="border-white/20 bg-transparent text-white" onClick={() => startEdit(p)}>
                  Edit
                </Button>
                <Button size="sm" variant="destructive" onClick={() => void deleteAccount(p.id)}>
                  Delete
                </Button>
              </div>
            </div>
          ))}
          {!dash?.players?.length && (
            <p className="text-sm text-white/50">No player accounts yet.</p>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
          Teams by country
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {Object.entries(dash?.byCountry || {}).map(([country, people]) => (
            <div
              key={country}
              className="rounded-lg border border-white/10 bg-black/30 p-3"
            >
              <p className="text-sm font-medium text-emerald-300">{country}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {people.map((person) => (
                  <span
                    key={`${country}-${person.username}`}
                    className="rounded-full px-2 py-0.5 text-xs font-medium text-black"
                    style={{ backgroundColor: person.color }}
                  >
                    {person.username}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
          Matches
        </h2>
        <div className="flex flex-wrap gap-2">
          <CountryInput value={home} onChange={setHome} />
          <CountryInput value={away} onChange={setAway} />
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
