"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import CelestialBackdrop from "@/components/CelestialBackdrop";
import { SITE, formatDateLabel, formatSlot } from "@/lib/config";

interface ChatBookingInfo {
  reference: string;
  readingName: string;
  priceInr: number;
  date: string;
  slotTime: string;
  name: string;
  instagramHandle: string;
  question: string;
}

interface ChatMessage {
  id: string;
  bookingId: string;
  sender: "client" | "aakriti";
  body: string;
  createdAt: string;
}

function formatMessageTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: SITE.timezone,
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export default function PrivateReadingChatPage() {
  const params = useParams<{ reference: string }>();
  const reference = String(params?.reference ?? "").toUpperCase();

  const [booking, setBooking] = useState<ChatBookingInfo | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [needsVerify, setNeedsVerify] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState("");

  const [verifyHandle, setVerifyHandle] = useState("");
  const [verifying, setVerifying] = useState(false);

  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  const threadEndRef = useRef<HTMLDivElement | null>(null);

  const fetchChat = useCallback(
    async (silent = false) => {
      if (!reference) return;
      if (!silent) setLoading(true);
      try {
        const res = await fetch(`/api/chat/${encodeURIComponent(reference)}`, {
          credentials: "same-origin",
        });
        if (res.status === 401) {
          setNeedsVerify(true);
          setNotFound(false);
          return;
        }
        if (res.status === 404) {
          setNotFound(true);
          setNeedsVerify(false);
          return;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Could not load chat.");
        setBooking(data.booking);
        setMessages(data.messages);
        setNeedsVerify(false);
        setNotFound(false);
        setError("");
      } catch (err) {
        if (!silent) {
          setError(err instanceof Error ? err.message : "Could not load your reading room.");
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [reference]
  );

  useEffect(() => {
    fetchChat(false);
  }, [fetchChat]);

  useEffect(() => {
    if (!booking) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchChat(true);
      }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [booking, fetchChat]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setVerifying(true);
    try {
      const res = await fetch("/api/chat/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ reference, instagramHandle: verifyHandle }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Verification failed.");
        return;
      }
      setVerifyHandle("");
      await fetchChat(false);
    } catch {
      setError("Network error while verifying. Please try again.");
    } finally {
      setVerifying(false);
    }
  }

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setError("");
    try {
      const res = await fetch(`/api/chat/${encodeURIComponent(reference)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ body: text }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Message couldn't be sent.");
        return;
      }
      setDraft("");
      setMessages((prev) => [...prev, data.message]);
    } catch {
      setError("Network error while sending message. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <CelestialBackdrop />
      <div className="wrap chat-wrap">
        <div className="admin-header-bar" style={{ marginBottom: 20 }}>
          <div>
            <p className="eyebrow" style={{ marginBottom: 6 }}>
              Tarot by Aakriti · Private Reading Chat
            </p>
            <h1 style={{ fontSize: "clamp(28px, 5vw, 40px)" }}>
              {booking ? `${booking.readingName}` : `Booking ${reference}`}
            </h1>
          </div>
          <div className="admin-actions">
            <a className="btn btn-ghost btn-small" href={SITE.instagramDmUrl} target="_blank" rel="noreferrer">
              DM on Instagram
            </a>
            <a className="btn btn-ghost btn-small" href="/">
              Back to site
            </a>
          </div>
        </div>

        {loading ? (
          <div className="chat-card">
            <p style={{ color: "var(--muted)" }}>Opening your reading room…</p>
          </div>
        ) : notFound ? (
          <div className="chat-card">
            <h2 style={{ fontSize: 28, marginBottom: 8 }}>Booking not found</h2>
            <p style={{ color: "var(--muted)", marginBottom: 18 }}>
              We couldn&apos;t find an active booking with reference <strong>{reference}</strong>.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <a className="btn btn-small" href="/chat">
                Try lookup again
              </a>
              <a className="btn btn-ghost btn-small" href="/">
                Back to site
              </a>
            </div>
          </div>
        ) : needsVerify ? (
          <div className="chat-card" style={{ maxWidth: 480 }}>
            <h2 style={{ fontSize: 28, marginBottom: 8 }}>Verify it&apos;s you</h2>
            <p style={{ color: "var(--muted)", marginBottom: 18 }}>
              Enter the Instagram ID you booked <strong>{reference}</strong> with to unlock your
              private chat.
            </p>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <form onSubmit={handleVerify} noValidate>
              <div className="field" style={{ marginBottom: 16 }}>
                <label htmlFor="verify-ig">Instagram ID</label>
                <input
                  id="verify-ig"
                  value={verifyHandle}
                  onChange={(e) => setVerifyHandle(e.target.value)}
                  placeholder="@yourusername"
                  autoComplete="username"
                  required
                />
              </div>
              <button type="submit" className="btn btn-full-sm" disabled={verifying}>
                {verifying ? "Checking…" : "Unlock reading chat"}
              </button>
            </form>
          </div>
        ) : booking ? (
          <div className="chat-card">
            <div className="chat-header">
              <div>
                <div style={{ fontSize: 16, fontWeight: 600, color: "var(--cream)" }}>
                  {formatDateLabel(booking.date)} · {formatSlot(booking.slotTime)}{" "}
                  {SITE.timezoneLabel}
                </div>
                <div style={{ fontSize: 14, color: "var(--muted)", marginTop: 2 }}>
                  Booked as {booking.name} ({booking.instagramHandle}) · ₹{booking.priceInr}
                </div>
              </div>
              <span className="admin-ref-badge">{booking.reference}</span>
            </div>

            {booking.question && (
              <div className="admin-question-box" style={{ marginBottom: 14 }}>
                <span className="admin-meta-label" style={{ marginBottom: 4 }}>
                  Your saved question / focus
                </span>
                {booking.question}
              </div>
            )}

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            <div className="chat-thread" aria-live="polite">
              {messages.length === 0 ? (
                <div className="chat-empty">
                  Your private room is open, {booking.name.split(" ")[0]}. Say hello or drop any
                  extra context for Aakriti here — she&apos;ll reply right here at your slot time
                  (or message you on Instagram).
                </div>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className={`chat-bubble ${m.sender}`}>
                    <span className="chat-bubble-meta">
                      {m.sender === "aakriti" ? "Aakriti" : booking.name.split(" ")[0]} ·{" "}
                      {formatMessageTime(m.createdAt)} {SITE.timezoneLabel}
                    </span>
                    {m.body}
                  </div>
                ))
              )}
              <div ref={threadEndRef} />
            </div>

            <form className="chat-composer" onSubmit={sendMessage}>
              <textarea
                aria-label="Message to Aakriti"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Write a message to Aakriti…"
                rows={2}
                maxLength={2000}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage(e);
                  }
                }}
              />
              <button type="submit" className="btn" disabled={sending || !draft.trim()}>
                {sending ? "Sending…" : "Send"}
              </button>
            </form>
          </div>
        ) : null}
      </div>
    </>
  );
}
