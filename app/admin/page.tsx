"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SITE, formatDateLabel, formatSlot, instagramProfileUrl } from "@/lib/config";
import CelestialBackdrop from "@/components/CelestialBackdrop";

interface Booking {
  id: string;
  reference: string;
  readingName: string;
  priceInr: number;
  date: string;
  slotTime: string;
  name: string;
  contact: string;
  instagramHandle: string | null;
  dob: string | null;
  question: string;
  messageCount: number;
  hasUnread: boolean;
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

export default function AdminPage() {
  const [password, setPassword] = useState("");
  const [checkingSession, setCheckingSession] = useState(true);
  const [authed, setAuthed] = useState(false);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [demoMode, setDemoMode] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const [activeChatBooking, setActiveChatBooking] = useState<Booking | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatDraft, setChatDraft] = useState("");
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState("");
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/bookings", { credentials: "same-origin" });
      if (res.status === 401) {
        setAuthed(false);
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not load bookings.");
      setBookings(data.bookings);
      setDemoMode(Boolean(data.demoMode));
      setAuthed(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load bookings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await fetch("/api/admin/session", { credentials: "same-origin" });
        const data = await res.json();
        if (mounted && data.authenticated) {
          await loadBookings();
        }
      } catch {
        // Ignore initial probe errors
      } finally {
        if (mounted) setCheckingSession(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [loadBookings]);

  const loadAdminChat = useCallback(async (bookingId: string, silent = false) => {
    if (!silent) setChatLoading(true);
    try {
      const res = await fetch(`/api/admin/chat/${encodeURIComponent(bookingId)}`, {
        credentials: "same-origin",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not load messages.");
      setChatMessages(data.messages);
      setChatError("");
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId ? { ...b, hasUnread: false, messageCount: data.messages.length } : b
        )
      );
    } catch (err) {
      if (!silent) {
        setChatError(err instanceof Error ? err.message : "Could not load chat.");
      }
    } finally {
      if (!silent) setChatLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!activeChatBooking) return;
    loadAdminChat(activeChatBooking.id, false);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadAdminChat(activeChatBooking.id, true);
      }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [activeChatBooking, loadAdminChat]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [chatMessages.length]);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Sign-in failed.");
        return;
      }
      // Clear password from React component memory immediately on success
      setPassword("");
      await loadBookings();
    } catch {
      setError("Could not sign in right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function confirmCancel(id: string) {
    setCancellingId(id);
    setError("");
    try {
      const res = await fetch("/api/admin/bookings/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        setBookings((prev) => prev.filter((b) => b.id !== id));
        setConfirmCancelId(null);
        if (activeChatBooking?.id === id) setActiveChatBooking(null);
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Cancellation failed. Please refresh and try again.");
      }
    } catch {
      setError("Network error while cancelling. Please try again.");
    } finally {
      setCancellingId(null);
    }
  }

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!activeChatBooking) return;
    const text = chatDraft.trim();
    if (!text || chatSending) return;
    setChatSending(true);
    setChatError("");
    try {
      const res = await fetch(`/api/admin/chat/${encodeURIComponent(activeChatBooking.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ body: text }),
      });
      const data = await res.json();
      if (!res.ok) {
        setChatError(data.error ?? "Could not send reply.");
        return;
      }
      setChatDraft("");
      setChatMessages((prev) => [...prev, data.message]);
      setBookings((prev) =>
        prev.map((b) =>
          b.id === activeChatBooking.id
            ? { ...b, hasUnread: false, messageCount: b.messageCount + 1 }
            : b
        )
      );
    } catch {
      setChatError("Network error while sending reply.");
    } finally {
      setChatSending(false);
    }
  }

  async function signOut() {
    await fetch("/api/admin/logout", { method: "POST", credentials: "same-origin" }).catch(
      () => {}
    );
    setPassword("");
    setAuthed(false);
    setBookings([]);
    setConfirmCancelId(null);
    setActiveChatBooking(null);
    setChatMessages([]);
    setError("");
  }

  function renderHandle(b: Booking) {
    const handle = b.instagramHandle ?? b.contact;
    if (handle.startsWith("@")) {
      return (
        <a
          className="ig-handle-link"
          href={instagramProfileUrl(handle)}
          target="_blank"
          rel="noreferrer"
        >
          {handle}
        </a>
      );
    }
    return <span>{handle}</span>;
  }

  function renderRowActions(b: Booking) {
    const isConfirming = confirmCancelId === b.id;
    const isBusy = cancellingId === b.id;

    if (isConfirming) {
      return (
        <div className="cancel-confirm-row">
          <button
            type="button"
            className="btn btn-danger-ghost btn-small"
            disabled={isBusy}
            onClick={() => confirmCancel(b.id)}
          >
            {isBusy ? "Cancelling…" : "Confirm cancel"}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            disabled={isBusy}
            onClick={() => setConfirmCancelId(null)}
          >
            Keep
          </button>
        </div>
      );
    }

    return (
      <div className="admin-row-actions">
        <button
          type="button"
          className="btn btn-small"
          onClick={() => {
            setChatMessages([]);
            setChatError("");
            setActiveChatBooking(b);
          }}
        >
          {b.hasUnread ? "Chat (New)" : b.messageCount > 0 ? `Chat (${b.messageCount})` : "Open chat"}
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-small"
          onClick={() => setConfirmCancelId(b.id)}
        >
          Cancel booking
        </button>
      </div>
    );
  }

  return (
    <>
      <CelestialBackdrop />
      <div className="wrap admin-wrap">
        <div className="admin-header-bar">
          <div>
            <p className="eyebrow" style={{ marginBottom: 8 }}>
              Tarot by Aakriti
            </p>
            <h1 style={{ fontSize: "clamp(32px, 5vw, 46px)", marginBottom: 8 }}>
              Upcoming bookings
            </h1>
            <p style={{ color: "var(--muted)", maxWidth: "40em" }}>
              For Aakriti only. Times are {SITE.timezoneLabel}. Open any booking&apos;s chat to
              message the client directly, or cancel to free the slot.
            </p>
          </div>
          {authed && (
            <div className="admin-actions">
              <button
                type="button"
                className="btn btn-ghost btn-small"
                disabled={loading}
                onClick={() => loadBookings()}
              >
                {loading ? "Refreshing…" : "Refresh"}
              </button>
              <button type="button" className="btn btn-ghost btn-small" onClick={signOut}>
                Lock
              </button>
              <a className="btn btn-small" href="/">
                Back to site
              </a>
            </div>
          )}
        </div>

        {checkingSession ? (
          <div className="admin-card-panel" style={{ maxWidth: 440 }}>
            <p style={{ color: "var(--muted)" }}>Checking session…</p>
          </div>
        ) : !authed ? (
          <div className="admin-card-panel" style={{ maxWidth: 440 }}>
            <form onSubmit={login}>
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              <div className="field" style={{ marginBottom: 18 }}>
                <label htmlFor="admin-password">Admin password</label>
                <input
                  id="admin-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                <button type="submit" className="btn btn-full-sm" disabled={loading}>
                  {loading ? "Checking…" : "See bookings"}
                </button>
                <a className="btn btn-ghost btn-full-sm" href="/">
                  Back to site
                </a>
              </div>
            </form>
          </div>
        ) : (
          <>
            {demoMode && (
              <p className="demo-note">
                Demo mode: no database connected, so these bookings live in memory only.
              </p>
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {bookings.length === 0 ? (
              <div className="admin-card-panel">
                <p style={{ color: "var(--parchment)", fontSize: 18 }}>
                  No upcoming bookings yet. Share the site link in the Instagram bio and they will
                  come. ☾
                </p>
              </div>
            ) : (
              <>
                <div className="admin-card-panel admin-desktop-table">
                  <div className="admin-scroll">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>When ({SITE.timezoneLabel})</th>
                          <th>Client</th>
                          <th>Reading</th>
                          <th>Instagram</th>
                          <th>Question / focus</th>
                          <th>Ref</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {bookings.map((b) => (
                          <tr key={b.id}>
                            <td>
                              {formatDateLabel(b.date)}
                              <br />
                              {formatSlot(b.slotTime)}
                            </td>
                            <td>
                              {b.name}
                              {b.dob && (
                                <>
                                  <br />
                                  <span style={{ color: "var(--muted)" }}>DOB {b.dob}</span>
                                </>
                              )}
                            </td>
                            <td>
                              {b.readingName}
                              <br />
                              <span style={{ color: "var(--gold-bright)" }}>₹{b.priceInr}</span>
                            </td>
                            <td>{renderHandle(b)}</td>
                            <td style={{ maxWidth: 260 }}>
                              {b.question || (
                                <span style={{ color: "var(--muted)", fontStyle: "italic" }}>
                                  Not provided
                                </span>
                              )}
                            </td>
                            <td>
                              <span className="admin-ref-badge">{b.reference}</span>
                              {b.hasUnread && (
                                <div style={{ marginTop: 6 }}>
                                  <span className="unread-badge">Unread</span>
                                </div>
                              )}
                            </td>
                            <td>{renderRowActions(b)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="admin-mobile-cards">
                  {bookings.map((b) => (
                    <article className="admin-booking-card" key={b.id}>
                      <div className="admin-booking-top">
                        <div>
                          <strong style={{ fontSize: 17, color: "var(--cream)" }}>
                            {formatDateLabel(b.date)} · {formatSlot(b.slotTime)}
                          </strong>
                          <div style={{ fontSize: 14, color: "var(--gold-bright)" }}>
                            {b.readingName} · ₹{b.priceInr}
                          </div>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
                          <span className="admin-ref-badge">{b.reference}</span>
                          {b.hasUnread && <span className="unread-badge">Unread</span>}
                        </div>
                      </div>

                      <div className="admin-meta-grid">
                        <div>
                          <span className="admin-meta-label">Client</span>
                          <span>{b.name}</span>
                          {b.dob && (
                            <div style={{ fontSize: 13, color: "var(--muted)" }}>DOB {b.dob}</div>
                          )}
                        </div>
                        <div>
                          <span className="admin-meta-label">Instagram</span>
                          {renderHandle(b)}
                        </div>
                      </div>

                      <div>
                        <span className="admin-meta-label" style={{ marginBottom: 4 }}>
                          Question / focus
                        </span>
                        <div className="admin-question-box">
                          {b.question || (
                            <span style={{ color: "var(--muted)", fontStyle: "italic" }}>
                              Not provided
                            </span>
                          )}
                        </div>
                      </div>

                      <div>{renderRowActions(b)}</div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>

      {activeChatBooking && (
        <div
          className="admin-chat-overlay"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveChatBooking(null);
          }}
        >
          <section className="admin-chat-drawer" aria-label={`Chat with ${activeChatBooking.name}`}>
            <div className="chat-header" style={{ marginBottom: 12 }}>
              <div>
                <p className="eyebrow" style={{ marginBottom: 4 }}>
                  {activeChatBooking.reference} · {activeChatBooking.readingName}
                </p>
                <h2 style={{ fontSize: 26 }}>
                  {activeChatBooking.name} ({renderHandle(activeChatBooking)})
                </h2>
              </div>
              <button
                type="button"
                className="menu-toggle"
                aria-label="Close chat drawer"
                onClick={() => setActiveChatBooking(null)}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M6 6l12 12M18 6L6 18"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>

            {chatError && (
              <p className="form-error" role="alert">
                {chatError}
              </p>
            )}

            <div className="chat-thread" aria-live="polite">
              {chatLoading ? (
                <p style={{ color: "var(--muted)" }}>Loading messages…</p>
              ) : chatMessages.length === 0 ? (
                <div className="chat-empty">
                  No chat messages yet. Send the first message to start this reading!
                </div>
              ) : (
                chatMessages.map((m) => (
                  <div key={m.id} className={`chat-bubble ${m.sender === "aakriti" ? "client" : "aakriti"}`}>
                    <span className="chat-bubble-meta">
                      {m.sender === "aakriti" ? "You (Aakriti)" : activeChatBooking.name} ·{" "}
                      {formatMessageTime(m.createdAt)} {SITE.timezoneLabel}
                    </span>
                    {m.body}
                  </div>
                ))
              )}
              <div ref={chatEndRef} />
            </div>

            <form className="chat-composer" onSubmit={sendReply}>
              <textarea
                aria-label="Reply to client"
                value={chatDraft}
                onChange={(e) => setChatDraft(e.target.value)}
                placeholder={`Message ${activeChatBooking.name}…`}
                rows={2}
                maxLength={2000}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendReply(e);
                  }
                }}
              />
              <button type="submit" className="btn" disabled={chatSending || !chatDraft.trim()}>
                {chatSending ? "Sending…" : "Send"}
              </button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
