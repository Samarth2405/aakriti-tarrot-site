"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  READINGS,
  SITE,
  bookableDates,
  formatDateLabel,
  formatDateParts,
  formatSlot,
  getReading,
} from "@/lib/config";

interface Slot {
  time: string;
  label: string;
  available: boolean;
  reason?: "booked" | "past" | null;
}

interface Confirmation {
  reference: string;
  readingName: string;
  priceInr: number;
  date: string;
  slotTime: string;
  name: string;
  instagramHandle: string;
  chatPath: string;
}

function copyTextSynchronously(text: string): boolean {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  area.style.left = "-9999px";
  document.body.appendChild(area);
  area.focus();
  area.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  document.body.removeChild(area);
  return ok;
}

export default function BookingForm({
  selectedReadingId,
  onSelectReading,
}: {
  selectedReadingId: string;
  onSelectReading: (id: string) => void;
}) {
  const dates = bookableDates();
  const [date, setDate] = useState(dates[0]);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slotTime, setSlotTime] = useState("");
  const [demoMode, setDemoMode] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [name, setName] = useState("");
  const [instagramHandle, setInstagramHandle] = useState("");
  const [dob, setDob] = useState("");
  const [question, setQuestion] = useState("");

  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [copied, setCopied] = useState(false);
  const [lastBooking, setLastBooking] = useState<{ reference: string; readingName: string } | null>(
    null
  );

  const confirmationRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const reading = getReading(selectedReadingId);

  const loadSlots = useCallback(async (forDate: string, signal?: AbortSignal) => {
    setLoadingSlots(true);
    try {
      const res = await fetch(`/api/availability?date=${forDate}`, { signal });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not load slots.");
      setSlots(data.slots);
      setDemoMode(Boolean(data.demoMode));
      setError("");
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setSlots([]);
      setError("Slots couldn't be loaded just now — please refresh, or DM Aakriti on Instagram.");
    } finally {
      if (!signal?.aborted) {
        setLoadingSlots(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setSlotTime("");
    loadSlots(date, controller.signal);
    return () => controller.abort();
  }, [date, loadSlots]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("tba-last-booking");
      if (raw) {
        const parsed = JSON.parse(raw) as { reference?: string; readingName?: string };
        if (parsed.reference && parsed.readingName) {
          setLastBooking({ reference: parsed.reference, readingName: parsed.readingName });
        }
      }
    } catch {
      // Ignore storage access failures
    }
  }, []);

  useEffect(() => {
    if (confirmation) {
      confirmationRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [confirmation]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  function buildDmMessage(c: Confirmation): string {
    return [
      "Hi Aakriti! I just booked a reading on Tarot by Aakriti ✨",
      `Reference: ${c.reference}`,
      `Reading: ${c.readingName} (₹${c.priceInr})`,
      `Slot: ${formatDateLabel(c.date)} at ${formatSlot(c.slotTime)} ${SITE.timezoneLabel}`,
      `My Instagram: ${c.instagramHandle}`,
    ].join("\n");
  }

  function triggerCopyFeedback() {
    setCopied(true);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 4500);
  }

  function handleOneTapDmCopy() {
    if (!confirmation) return;
    const dmMessage = buildDmMessage(confirmation);
    const syncCopied = copyTextSynchronously(dmMessage);
    if (syncCopied) triggerCopyFeedback();
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(dmMessage)
        .then(() => triggerCopyFeedback())
        .catch(() => {
          /* fallback already handled */
        });
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!slotTime) {
      setError("Please choose a time slot for your chat reading.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          readingId: selectedReadingId,
          date,
          slotTime,
          name,
          instagramHandle,
          dob,
          question,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Your booking couldn't be saved. Please try again.");
        if (res.status === 409) loadSlots(date);
        return;
      }
      setCopied(false);
      const nextConfirmation: Confirmation = {
        reference: data.booking.reference,
        readingName: data.booking.readingName,
        priceInr: data.booking.priceInr,
        date: data.booking.date,
        slotTime: data.booking.slotTime,
        name: data.booking.name,
        instagramHandle: data.booking.instagramHandle ?? instagramHandle,
        chatPath: data.chatPath ?? `/chat/${data.booking.reference}`,
      };
      setConfirmation(nextConfirmation);
      setLastBooking({
        reference: nextConfirmation.reference,
        readingName: nextConfirmation.readingName,
      });
      try {
        localStorage.setItem(
          "tba-last-booking",
          JSON.stringify({
            reference: nextConfirmation.reference,
            readingName: nextConfirmation.readingName,
          })
        );
      } catch {
        // Non-fatal
      }
      loadSlots(date);
    } catch {
      setError("Something went wrong. Please try again, or DM Aakriti on Instagram.");
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmation) {
    return (
      <div ref={confirmationRef} className="confirmation" role="status">
        <div className="moon" aria-hidden="true">
          ☾
        </div>
        <h3>Your slot is held, {confirmation.name.split(" ")[0]}.</h3>
        <p>
          <strong>{confirmation.readingName}</strong> · {formatDateLabel(confirmation.date)} at{" "}
          {formatSlot(confirmation.slotTime)} {SITE.timezoneLabel} · ₹{confirmation.priceInr} ·
          Live chat
        </p>
        <div className="ref">{confirmation.reference}</div>
        <p>
          Chat right here in your private reading room, or tap below to copy your booking summary
          and open Aakriti&apos;s Instagram DM to confirm payment.
        </p>

        <div className="confirm-actions">
          <a className="btn" href={confirmation.chatPath}>
            Open private reading chat ✦
          </a>
          <a
            className="btn btn-ghost"
            href={SITE.instagramDmUrl}
            target="_blank"
            rel="noreferrer"
            onClick={handleOneTapDmCopy}
          >
            {copied ? "Copied! Opening Instagram DM ✓" : "Copy message & DM on Instagram"}
          </a>
        </div>

        {copied && (
          <p className="copy-toast" role="status">
            Copied! Paste &amp; send in Aakriti&apos;s Instagram chat (Instagram doesn&apos;t let
            websites pre-fill messages automatically).
          </p>
        )}

        <p style={{ marginTop: 14, display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={handleOneTapDmCopy}
          >
            Copy message again
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => {
              setCopied(false);
              setConfirmation(null);
            }}
          >
            Book another reading
          </button>
        </p>
      </div>
    );
  }

  const allSlotsUnavailable = Boolean(!loadingSlots && slots && slots.every((s) => !s.available));
  const allPastToday = Boolean(!loadingSlots && slots && slots.every((s) => s.reason === "past"));
  const somePastToday = Boolean(!loadingSlots && slots && slots.some((s) => s.reason === "past"));

  return (
    <form onSubmit={submit} noValidate>
      {lastBooking && (
        <div className="resume-chat-banner">
          <span style={{ fontSize: 14.5, color: "var(--parchment)" }}>
            Already booked <strong>{lastBooking.readingName}</strong> ({lastBooking.reference})?
          </span>
          <a className="btn btn-ghost btn-small" href={`/chat/${lastBooking.reference}`}>
            Open reading chat ✦
          </a>
        </div>
      )}

      {demoMode && (
        <p className="demo-note">
          Demo mode: no database is connected yet, so bookings are kept in memory only. Set{" "}
          <code>DATABASE_URL</code> before taking real bookings.
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <div className="booking-step">
        <h3>
          <span className="step-label">Step one</span>Choose your reading
        </h3>
        <div className="chip-row" role="group" aria-label="Reading">
          {READINGS.map((r) => (
            <button
              key={r.id}
              type="button"
              className="chip"
              aria-pressed={selectedReadingId === r.id}
              onClick={() => {
                setError("");
                onSelectReading(r.id);
              }}
            >
              {r.name} <span className="chip-price">₹{r.priceInr}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="booking-step">
        <h3>
          <span className="step-label">Step two</span>Pick a day &amp; time ({SITE.timezoneLabel})
        </h3>
        <div className="date-rail" role="group" aria-label="Date">
          {dates.map((d, idx) => {
            const parts = formatDateParts(d);
            return (
              <button
                key={d}
                type="button"
                className="date-chip"
                aria-pressed={date === d}
                aria-label={formatDateLabel(d)}
                onClick={() => {
                  setError("");
                  setDate(d);
                }}
              >
                <span className="date-chip-wk">{idx === 0 ? "Today" : parts.weekday}</span>
                <span className="date-chip-day">{parts.day}</span>
                <span className="date-chip-mo">{parts.month}</span>
              </button>
            );
          })}
        </div>

        <div className="chip-row" role="group" aria-label="Time slot">
          {loadingSlots && <span style={{ color: "var(--muted)" }}>Reading the stars…</span>}
          {!loadingSlots &&
            slots?.map((s) => {
              const title =
                s.reason === "past"
                  ? "This time has already passed today"
                  : s.reason === "booked"
                    ? "Already booked"
                    : undefined;
              return (
                <button
                  key={s.time}
                  type="button"
                  className="chip"
                  disabled={!s.available}
                  aria-pressed={slotTime === s.time}
                  aria-label={
                    s.available
                      ? s.label
                      : `${s.label} — ${s.reason === "past" ? "passed" : "already booked"}`
                  }
                  onClick={() => {
                    setError("");
                    setSlotTime(s.time);
                  }}
                  title={title}
                >
                  {s.label}
                </button>
              );
            })}
        </div>

        {allPastToday && (
          <p className="slot-status-note">
            All of today&apos;s {SITE.timezoneLabel} slots have passed — pick tomorrow or another day
            above.
          </p>
        )}
        {!allPastToday && allSlotsUnavailable && (
          <p className="slot-status-note">
            {somePastToday
              ? "No remaining open slots today — try another day above, or DM Aakriti."
              : "Every slot that day is taken — try another day above, or DM Aakriti."}
          </p>
        )}
      </div>

      <div className="booking-step">
        <h3>
          <span className="step-label">Step three</span>Tell Aakriti about you
        </h3>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="bk-name">Your name</label>
            <input
              id="bk-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              placeholder="e.g. Ananya"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="bk-instagram">
              Instagram ID <span className="hint">(no phone or email needed)</span>
            </label>
            <input
              id="bk-instagram"
              value={instagramHandle}
              onChange={(e) => setInstagramHandle(e.target.value)}
              autoComplete="username"
              placeholder="@yourusername"
              required
            />
          </div>
          <div className="field full">
            <label htmlFor="bk-dob">
              Date of birth{" "}
              <span className="hint">
                {reading?.requiresDob
                  ? "(required for numerology)"
                  : "(optional, helps the reading)"}
              </span>
            </label>
            <input
              id="bk-dob"
              type="date"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              required={Boolean(reading?.requiresDob)}
            />
          </div>
          <div className="field full">
            <label htmlFor="bk-question">
              Your question, or what you&apos;d like guidance on{" "}
              <span className="hint">(optional — or share in chat)</span>
            </label>
            <textarea
              id="bk-question"
              rows={4}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Share what's on your mind, or leave blank to share once your chat opens."
            />
          </div>
        </div>
      </div>

      <button type="submit" className="btn btn-full-sm" disabled={submitting}>
        {submitting
          ? "Holding your slot…"
          : reading
            ? `Book ${reading.name} · ₹${reading.priceInr}`
            : "Book my reading"}
      </button>
      <p style={{ marginTop: 14, color: "var(--muted)", fontSize: 14.5 }}>
        No payment here — after booking you can open your private reading chat here or confirm with
        Aakriti on Instagram DM.
      </p>
    </form>
  );
}
