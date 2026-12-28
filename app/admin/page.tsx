"use client";

import { useCallback, useEffect, useState } from "react";
import { SITE, formatDateLabel, formatSlot } from "@/lib/config";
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
  dob: string | null;
  question: string;
}

export default function AdminPage() {
  const [password, setPassword] = useState("");
  const [authed, setAuthed] = useState(false);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [demoMode, setDemoMode] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const load = useCallback(async (pw: string) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/bookings", {
        headers: { "x-admin-password": pw },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not load bookings.");
      setBookings(data.bookings);
      setDemoMode(Boolean(data.demoMode));
      setAuthed(true);
      sessionStorage.setItem("tba-admin-password", pw);
    } catch (err) {
      setAuthed(false);
      setError(err instanceof Error ? err.message : "Could not load bookings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const saved = sessionStorage.getItem("tba-admin-password");
    if (saved) {
      setPassword(saved);
      load(saved);
    }
  }, [load]);

  async function confirmCancel(id: string) {
    setCancellingId(id);
    setError("");
    try {
      const res = await fetch("/api/admin/bookings/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-password": password },
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        setBookings((prev) => prev.filter((b) => b.id !== id));
        setConfirmCancelId(null);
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

  function signOut() {
    sessionStorage.removeItem("tba-admin-password");
    setPassword("");
    setAuthed(false);
    setBookings([]);
    setConfirmCancelId(null);
    setError("");
  }

  function renderCancelAction(b: Booking) {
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
      <button
        type="button"
        className="btn btn-ghost btn-small"
        onClick={() => setConfirmCancelId(b.id)}
      >
        Cancel booking
      </button>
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
              For Aakriti only. Times are {SITE.timezoneLabel}. Cancelling a booking frees the slot
              for someone else.
            </p>
          </div>
          {authed && (
            <div className="admin-actions">
              <button
                type="button"
                className="btn btn-ghost btn-small"
                disabled={loading}
                onClick={() => load(password)}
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

        {!authed ? (
          <div className="admin-card-panel" style={{ maxWidth: 440 }}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                load(password);
              }}
            >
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
                          <th>Contact</th>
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
                            <td>{b.contact}</td>
                            <td style={{ maxWidth: 280 }}>
                              {b.question || (
                                <span style={{ color: "var(--muted)", fontStyle: "italic" }}>
                                  Not provided
                                </span>
                              )}
                            </td>
                            <td>
                              <span className="admin-ref-badge">{b.reference}</span>
                            </td>
                            <td>{renderCancelAction(b)}</td>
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
                        <span className="admin-ref-badge">{b.reference}</span>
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
                          <span className="admin-meta-label">Contact</span>
                          <span style={{ wordBreak: "break-word" }}>{b.contact}</span>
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

                      <div>{renderCancelAction(b)}</div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </>
  );
}
