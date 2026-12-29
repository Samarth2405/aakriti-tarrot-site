"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import CelestialBackdrop from "@/components/CelestialBackdrop";
import { SITE } from "@/lib/config";

export default function ChatLookupPage() {
  const router = useRouter();
  const [reference, setReference] = useState("");
  const [instagramHandle, setInstagramHandle] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [recentRef, setRecentRef] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("tba-last-booking");
      if (raw) {
        const parsed = JSON.parse(raw) as { reference?: string };
        if (parsed.reference) setRecentRef(parsed.reference);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/chat/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ reference, instagramHandle }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not verify your booking details.");
        return;
      }
      router.push(data.chatPath);
    } catch {
      setError("Network error while looking up your booking. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <CelestialBackdrop />
      <div className="wrap chat-wrap">
        <div style={{ marginBottom: 24 }}>
          <p className="eyebrow" style={{ marginBottom: 8 }}>
            Tarot by Aakriti · Private Reading Room
          </p>
          <h1 style={{ fontSize: "clamp(32px, 5vw, 46px)", marginBottom: 8 }}>
            Open your reading chat
          </h1>
          <p style={{ color: "var(--muted)", maxWidth: "40em" }}>
            Enter your booking reference and the Instagram ID you booked with — no account or
            password needed.
          </p>
        </div>

        {recentRef && (
          <div className="resume-chat-banner">
            <span style={{ fontSize: 15, color: "var(--parchment)" }}>
              Recent booking on this device: <strong>{recentRef}</strong>
            </span>
            <a className="btn btn-small" href={`/chat/${recentRef}`}>
              Open {recentRef} ✦
            </a>
          </div>
        )}

        <div className="chat-card" style={{ maxWidth: 500 }}>
          <form onSubmit={onSubmit} noValidate>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="field" style={{ marginBottom: 16 }}>
              <label htmlFor="chat-ref">Booking reference</label>
              <input
                id="chat-ref"
                value={reference}
                onChange={(e) => setReference(e.target.value.toUpperCase())}
                placeholder="e.g. TBA-K7QX2"
                autoComplete="off"
                required
              />
            </div>
            <div className="field" style={{ marginBottom: 20 }}>
              <label htmlFor="chat-ig">Instagram ID</label>
              <input
                id="chat-ig"
                value={instagramHandle}
                onChange={(e) => setInstagramHandle(e.target.value)}
                placeholder="@yourusername"
                autoComplete="username"
                required
              />
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <button type="submit" className="btn btn-full-sm" disabled={loading}>
                {loading ? "Opening room…" : "Open private chat"}
              </button>
              <a className="btn btn-ghost btn-full-sm" href="/">
                Back to site
              </a>
            </div>
          </form>
        </div>

        <p style={{ marginTop: 20, color: "var(--muted)", fontSize: 14.5 }}>
          Prefer Instagram?{" "}
          <a href={SITE.instagramDmUrl} target="_blank" rel="noreferrer">
            Message {SITE.instagramHandle} directly
          </a>
          .
        </p>
      </div>
    </>
  );
}
