"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Msg = {
  id: string;
  senderRole: string;
  body: string;
  mediaId: string | null;
  mimeType: string | null;
  filename: string | null;
  createdAt?: string;
};

export function HiddenChatRoom() {
  const [authed, setAuthed] = useState(false);
  const [role, setRole] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [booting, setBooting] = useState(true);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const pull = useCallback(async () => {
    const res = await fetch("/api/03475/chat");
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      setAuthed(false);
      setRole(null);
      setMessages([]);
      return;
    }
    setAuthed(true);
    setRole(data.role);
    setMessages(data.messages || []);
  }, []);

  useEffect(() => {
    let stop = false;
    (async () => {
      const me = await fetch("/api/03475/login");
      const data = await me.json().catch(() => null);
      if (stop) return;
      if (me.ok && data?.authed) {
        setAuthed(true);
        setRole(data.role);
        await pull();
      }
      setBooting(false);
    })();
    return () => {
      stop = true;
    };
  }, [pull]);

  useEffect(() => {
    if (!authed) return;
    const t = setInterval(() => void pull(), 2500);
    return () => clearInterval(t);
  }, [authed, pull]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function login() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/03475/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Wrong code");
        return;
      }
      setAuthed(true);
      setRole(data.role);
      setCode("");
      await pull();
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    try {
      await fetch("/api/03475/login", { method: "DELETE" });
      setAuthed(false);
      setRole(null);
      setMessages([]);
    } finally {
      setBusy(false);
    }
  }

  async function send() {
    const text = draft.trim();
    if (!text && !file) return;
    setBusy(true);
    setError("");
    try {
      let res: Response;
      if (file) {
        const form = new FormData();
        if (text) form.set("body", text);
        form.set("file", file);
        res = await fetch("/api/03475/chat", { method: "POST", body: form });
      } else {
        res = await fetch("/api/03475/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: text }),
        });
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Send failed");
        return;
      }
      setDraft("");
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      await pull();
    } finally {
      setBusy(false);
    }
  }

  if (booting) {
    return (
      <main className="mx-auto flex min-h-screen max-w-2xl items-center justify-center px-4">
        <p className="text-sm text-white/50">Loading…</p>
      </main>
    );
  }

  if (!authed) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 px-4">
        <h1 className="font-[family-name:var(--font-fraunces)] text-3xl text-white">
          Private channel
        </h1>
        <p className="text-sm text-white/55">
          Enter your access code. This page is link-only.
        </p>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void login();
          }}
        >
          <Input
            id="hidden-chat-access-code"
            type="password"
            name="access_code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Access code"
            className="bg-black/30"
            autoComplete="current-password"
          />
          <Button
            type="submit"
            disabled={busy || code.trim().length < 1}
            className="bg-emerald-500 text-black hover:bg-emerald-400"
          >
            Enter
          </Button>
        </form>
        {error && <p className="text-sm text-red-300">{error}</p>}
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-4 px-4 py-8">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-fraunces)] text-2xl text-white">
            Private channel
          </h1>
          <p className="text-xs uppercase tracking-wider text-white/45">
            Signed in as {role}
          </p>
        </div>
        <Button
          variant="outline"
          className="border-white/20 bg-transparent text-white"
          disabled={busy}
          onClick={() => void logout()}
        >
          Leave
        </Button>
      </header>

      <div className="flex min-h-[28rem] flex-1 flex-col rounded-xl border border-white/10 bg-black/35">
        <ul className="flex-1 space-y-3 overflow-y-auto px-3 py-3">
          {messages.length === 0 && (
            <li className="text-sm text-white/40">No messages yet.</li>
          )}
          {messages.map((m) => {
            const mine = m.senderRole === role;
            const isVideo = (m.mimeType || "").startsWith("video/");
            const isImage = (m.mimeType || "").startsWith("image/");
            return (
              <li
                key={m.id}
                className={`max-w-[92%] rounded-lg px-3 py-2 text-sm ${
                  mine
                    ? "ml-auto bg-emerald-950/60 text-emerald-50"
                    : "bg-white/5 text-white/85"
                }`}
              >
                <p className="text-[10px] uppercase tracking-wider text-white/40">
                  {m.senderRole}
                </p>
                {m.body && <p className="mt-0.5 whitespace-pre-wrap">{m.body}</p>}
                {m.mediaId && isImage && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/api/03475/media/${m.mediaId}`}
                    alt={m.filename || "image"}
                    className="mt-2 max-h-80 w-full rounded-md object-contain"
                  />
                )}
                {m.mediaId && isVideo && (
                  <video
                    src={`/api/03475/media/${m.mediaId}`}
                    controls
                    className="mt-2 max-h-80 w-full rounded-md bg-black"
                  />
                )}
              </li>
            );
          })}
          <div ref={endRef} />
        </ul>

        <div className="space-y-2 border-t border-white/10 p-3">
          {file && (
            <p className="truncate text-xs text-amber-200/80">
              Attached: {file.name} ({Math.round(file.size / 1024)} KB)
              <button
                type="button"
                className="ml-2 underline"
                onClick={() => {
                  setFile(null);
                  if (fileRef.current) fileRef.current.value = "";
                }}
              >
                remove
              </button>
            </p>
          )}
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <Input
              id="hidden-chat-message"
              name="message"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Message…"
              className="bg-black/30"
              maxLength={2000}
              autoComplete="off"
            />
            <input
              ref={fileRef}
              id="hidden-chat-media"
              name="media"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="border-white/20 bg-transparent text-white"
                onClick={() => fileRef.current?.click()}
              >
                Media
              </Button>
              <Button
                type="submit"
                disabled={busy || (!draft.trim() && !file)}
                className="bg-emerald-500 text-black hover:bg-emerald-400"
              >
                Send
              </Button>
            </div>
          </form>
          <p className="text-[11px] text-white/35">
            Images up to 5 MB · videos up to 25 MB (mp4 / webm / mov)
          </p>
          {error && <p className="text-sm text-red-300">{error}</p>}
        </div>
      </div>
    </main>
  );
}
