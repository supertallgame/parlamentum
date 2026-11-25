"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AD_COUNTRY_SCALE_THRESHOLD,
  AD_MATCH_REAL_SECONDS,
  AD_PAY_CONTACT,
  adPricingForCountryCount,
  type AdPricing,
} from "@/lib/ad-constants";

type Ad = {
  id: string;
  headline: string;
  body: string;
  sponsor_name: string;
};

type Msg = {
  id: string;
  sender_kind: string;
  body: string;
};

type Props = {
  matchId: string;
  matchLive: boolean;
};

const FALLBACK = adPricingForCountryCount(0);

export function MatchAdsRail({ matchId, matchLive }: Props) {
  const [ads, setAds] = useState<Ad[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [sponsorName, setSponsorName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pricing, setPricing] = useState<AdPricing>(FALLBACK);
  const endRef = useRef<HTMLDivElement>(null);

  const pullAds = useCallback(async () => {
    const res = await fetch(`/api/matches/${matchId}/ads`);
    const data = await res.json().catch(() => null);
    if (res.ok) setAds(data.ads || []);
  }, [matchId]);

  const pullInquiry = useCallback(async () => {
    const res = await fetch("/api/ads/inquiry");
    const data = await res.json().catch(() => null);
    if (!res.ok) return;
    if (data.pricing) setPricing(data.pricing as AdPricing);
    if (data.inquiry) {
      setMessages(data.messages || []);
      setChatOpen(true);
    }
  }, []);

  useEffect(() => {
    void pullAds();
    void pullInquiry();
    const t = setInterval(() => {
      void pullAds();
      if (chatOpen) void pullInquiry();
    }, 2500);
    return () => clearInterval(t);
  }, [pullAds, pullInquiry, chatOpen]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function openChat() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/ads/inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sponsorName: sponsorName.trim() || "Sponsor",
          matchId,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Could not open chat");
        return;
      }
      if (data.pricing) setPricing(data.pricing as AdPricing);
      setChatOpen(true);
      await pullInquiry();
    } finally {
      setBusy(false);
    }
  }

  async function send() {
    const text = draft.trim();
    if (!text) return;
    setBusy(true);
    try {
      const res = await fetch("/api/ads/inquiry/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Send failed");
        return;
      }
      setDraft("");
      await pullInquiry();
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside className="flex min-h-[28rem] flex-col gap-4">
      <div className="rounded-xl border border-amber-400/25 bg-amber-950/20 p-4">
        <p className="text-xs uppercase tracking-wider text-amber-200/80">
          Sideline ads
        </p>
        <p className="mt-1 text-sm text-white/65">
          <span className="font-mono text-amber-200">
            {pricing.suggestedGold}g
          </span>{" "}
          / full {AD_MATCH_REAL_SECONDS}s (
          <span className="font-mono text-amber-200/90">
            {pricing.goldPerSecond}g/s
          </span>
          ). Min{" "}
          <span className="font-mono text-amber-200">
            {pricing.minimumGold}g
          </span>
          ; 20s ={" "}
          <span className="font-mono text-amber-200">
            {pricing.example20sGold}g
          </span>
          .{" "}
          {pricing.scaled
            ? `Scaled tier (${pricing.countryCount}+ nations).`
            : `Early tier · ${pricing.countryCount}/${AD_COUNTRY_SCALE_THRESHOLD} nations.`}{" "}
          Chat is saved separately — your player login stays signed in.
        </p>
        {!chatOpen ? (
          <div className="mt-3 space-y-2">
            <Input
              value={sponsorName}
              onChange={(e) => setSponsorName(e.target.value)}
              placeholder="Your name / brand"
              className="bg-black/30"
              maxLength={64}
            />
            <Button
              disabled={busy || !matchLive}
              onClick={() => void openChat()}
              className="w-full bg-amber-400 text-black hover:bg-amber-300"
            >
              {matchLive ? "Advertise on this match" : "Ads only while live"}
            </Button>
          </div>
        ) : (
          <p className="mt-2 text-xs text-white/45">
            Pay contact: {AD_PAY_CONTACT.username} · {AD_PAY_CONTACT.region},{" "}
            {AD_PAY_CONTACT.country}
          </p>
        )}
        {error && <p className="mt-2 text-xs text-red-300">{error}</p>}
      </div>

      {matchLive && ads.length > 0 && (
        <ul className="space-y-3">
          {ads.map((ad) => (
            <li
              key={ad.id}
              className="rounded-xl border border-white/10 bg-black/40 p-3"
            >
              <p className="text-[10px] uppercase tracking-wider text-white/40">
                Sponsored · {ad.sponsor_name}
              </p>
              <p className="mt-1 font-[family-name:var(--font-fraunces)] text-base text-white">
                {ad.headline}
              </p>
              {ad.body && (
                <p className="mt-1 text-sm text-white/65">{ad.body}</p>
              )}
            </li>
          ))}
        </ul>
      )}

      {chatOpen && (
        <div className="flex min-h-[16rem] flex-1 flex-col rounded-xl border border-white/10 bg-black/35">
          <div className="border-b border-white/10 px-3 py-2">
            <p className="text-sm text-white">Ad sales chat</p>
            <p className="text-[11px] text-white/40">
              Admin replies here with payment details
            </p>
          </div>
          <ul className="flex-1 space-y-2 overflow-y-auto px-3 py-2 text-sm">
            {messages.map((m) => (
              <li key={m.id} className="rounded-lg bg-white/5 px-2 py-1.5">
                <p className="text-[10px] uppercase tracking-wide text-white/40">
                  {m.sender_kind === "admin" ? "Admin" : "You"}
                </p>
                <p className="text-white/85">{m.body}</p>
              </li>
            ))}
            <div ref={endRef} />
          </ul>
          <form
            className="flex gap-2 border-t border-white/10 p-2"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Message admin…"
              className="bg-black/30"
              maxLength={500}
            />
            <Button
              type="submit"
              disabled={busy || draft.trim().length < 1}
              className="bg-emerald-500 text-black hover:bg-emerald-400"
            >
              Send
            </Button>
          </form>
        </div>
      )}
    </aside>
  );
}
