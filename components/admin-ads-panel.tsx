"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AD_COUNTRY_SCALE_THRESHOLD,
  AD_GOLD_BASE_PER_MATCH,
  AD_GOLD_MINIMUM_BASE,
  AD_GOLD_MINIMUM_SCALED,
  AD_GOLD_SCALED_PER_MATCH,
  AD_MATCH_REAL_SECONDS,
  adPricingForCountryCount,
} from "@/lib/ad-constants";

type Inquiry = {
  id: string;
  status: string;
  contact_name: string | null;
  sponsor_name: string | null;
  suggested_gold: number;
  preferred_match_id: string | null;
  updated_at: string;
};

type Msg = { id: string; sender_kind: string; body: string };

export function AdminAdsPanel() {
  const [requests, setRequests] = useState<Inquiry[]>([]);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [matchId, setMatchId] = useState("");
  const [headline, setHeadline] = useState("");
  const [adBody, setAdBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/ads");
    if (!res.ok) return;
    const data = await res.json();
    setRequests(data.requests || []);
  }, []);

  const loadChat = useCallback(async (inquiryId: string) => {
    const res = await fetch("/api/admin/ads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "messages", inquiryId }),
    });
    const data = await res.json().catch(() => null);
    if (res.ok) setMessages(data.messages || []);
  }, []);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 4000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    if (!focusId) return;
    void loadChat(focusId);
    const t = setInterval(() => void loadChat(focusId), 2000);
    return () => clearInterval(t);
  }, [focusId, loadChat]);

  async function sendChat() {
    if (!focusId || !draft.trim()) return;
    setBusy(true);
    try {
      await fetch("/api/admin/ads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "chat",
          inquiryId: focusId,
          message: draft,
        }),
      });
      setDraft("");
      await loadChat(focusId);
    } finally {
      setBusy(false);
    }
  }

  async function placeAd() {
    if (!focusId) return;
    setBusy(true);
    setMsg("");
    try {
      const focus = requests.find((r) => r.id === focusId);
      const res = await fetch("/api/admin/ads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "place",
          inquiryId: focusId,
          matchId: matchId || focus?.preferred_match_id,
          headline,
          adBody,
          sponsorName: focus?.sponsor_name || focus?.contact_name || "Sponsor",
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setMsg(data?.error || "Could not place ad");
        return;
      }
      setMsg("Ad placed on match");
      setHeadline("");
      setAdBody("");
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4">
      <h2 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
        Match advertising
      </h2>
      <p className="text-sm text-white/55">
        Early (&lt;{AD_COUNTRY_SCALE_THRESHOLD} nations):{" "}
        {AD_GOLD_BASE_PER_MATCH}g / {AD_MATCH_REAL_SECONDS}s (1g/s), min{" "}
        {AD_GOLD_MINIMUM_BASE}g, 20s ={" "}
        {adPricingForCountryCount(0).example20sGold}g. At{" "}
        {AD_COUNTRY_SCALE_THRESHOLD}+ nations: {AD_GOLD_SCALED_PER_MATCH}g /
        match (1.5g/s), min {AD_GOLD_MINIMUM_SCALED}g, 20s ={" "}
        {adPricingForCountryCount(AD_COUNTRY_SCALE_THRESHOLD).example20sGold}g.
        Chat confirms payment; then place the ad on a match id.
      </p>
      {requests.length === 0 && (
        <p className="text-sm text-white/45">No ad inquiries yet.</p>
      )}
      <ul className="space-y-2">
        {requests.map((r) => (
          <li
            key={r.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/25 px-3 py-2"
          >
            <div className="text-sm text-white">
              <span className="font-medium">
                {r.sponsor_name || r.contact_name || "Sponsor"}
              </span>
              <span className="text-white/45">
                {" "}
                · {r.suggested_gold}g · {r.status}
                {r.preferred_match_id
                  ? ` · match ${r.preferred_match_id.slice(0, 12)}…`
                  : ""}
              </span>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="border-white/20 bg-transparent text-white"
              onClick={() => {
                setFocusId(r.id);
                setMatchId(r.preferred_match_id || "");
              }}
            >
              Open
            </Button>
          </li>
        ))}
      </ul>

      {focusId && (
        <div className="space-y-3 rounded-xl border border-white/10 bg-black/30 p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-white/70">Inquiry chat</p>
            <Button
              size="sm"
              variant="outline"
              className="border-white/20 bg-transparent text-white"
              onClick={() => {
                setFocusId(null);
                setMessages([]);
              }}
            >
              Close
            </Button>
          </div>
          <div className="flex max-h-48 flex-col gap-2 overflow-y-auto">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`rounded-lg px-3 py-2 text-sm ${
                  m.sender_kind === "admin"
                    ? "bg-emerald-950/50 text-emerald-100"
                    : "bg-white/5 text-white/85"
                }`}
              >
                <p className="text-[10px] uppercase tracking-wider text-white/40">
                  {m.sender_kind === "admin" ? "Admin" : "Sponsor"}
                </p>
                <p>{m.body}</p>
              </div>
            ))}
          </div>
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
              placeholder="Tell them where to pay…"
              className="bg-black/20"
              maxLength={500}
            />
            <Button
              type="submit"
              disabled={busy}
              className="bg-emerald-500 text-black hover:bg-emerald-400"
            >
              Send
            </Button>
          </form>
          <div className="space-y-2 border-t border-white/10 pt-3">
            <p className="text-xs uppercase tracking-wider text-white/45">
              Place live ad after payment
            </p>
            <Input
              value={matchId}
              onChange={(e) => setMatchId(e.target.value)}
              placeholder="Match id (mtc_…)"
              className="bg-black/20 font-mono"
            />
            <Input
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Headline"
              className="bg-black/20"
              maxLength={80}
            />
            <Input
              value={adBody}
              onChange={(e) => setAdBody(e.target.value)}
              placeholder="Short body (optional)"
              className="bg-black/20"
              maxLength={280}
            />
            <Button
              disabled={busy || !matchId.trim() || !headline.trim()}
              onClick={() => void placeAd()}
              className="bg-amber-400 text-black hover:bg-amber-300"
            >
              Place ad on match
            </Button>
            {msg && <p className="text-sm text-emerald-300">{msg}</p>}
          </div>
        </div>
      )}
    </section>
  );
}
