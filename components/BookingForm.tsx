"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  PLATFORMS,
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
  platform: string;
  name: string;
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
  const [contact, setContact] = useState("");
  const [dob, setDob] = useState("");
  const [question, setQuestion] = useState("");
  const [platform, setPlatform] = useState<string>(PLATFORMS[0]);

  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [copied, setCopied] = useState(false);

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
    if (confirmation) {
      confirmationRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [confirmation]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  async function copyReferenceAndDm() {
    if (!confirmation) return;
    const dmMessage = [
      "Hi Aakriti! I just booked a reading on Tarot by Aakriti ✨",
      `Reference: ${confirmation.reference}`,
      `Reading: ${confirmation.readingName} (₹${confirmation.priceInr})`,
      `Slot: ${formatDateLabel(confirmation.date)} at ${formatSlot(confirmation.slotTime)} ${SITE.timezoneLabel}`,
      `Video call: ${confirmation.platform}`,
    ].join("\n");

    let didCopy = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(dmMessage);
        didCopy = true;
      }
    } catch {
      didCopy = false;
    }

    if (!didCopy) {
      const area = document.createElement("textarea");
      area.value = dmMessage;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try {
        didCopy = document.execCommand("copy");
      } catch {
        didCopy = false;
      }
      document.body.removeChild(area);
    }

    if (didCopy) {
      setCopied(true);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 3200);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!slotTime) {
      setError("Please choose a time slot for your video call.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          readingId: selectedReadingId,
          date,
          slotTime,
          name,
          contact,
          dob,
          question,
          platform,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Your booking couldn't be saved. Please try again.");
        if (res.status === 409) loadSlots(date);
        return;
      }
      setCopied(false);
      setConfirmation(data.booking);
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
          {formatSlot(confirmation.slotTime)} {SITE.timezoneLabel} · ₹{confirmation.priceInr} ·{" "}
          {confirmation.platform} video call
        </p>
        <div className="ref">{confirmation.reference}</div>
        <p>
          One last step: send Aakriti this reference on Instagram DM to confirm and arrange
          payment. She&apos;ll share the video-call link there.
        </p>

        <div className="confirm-actions">
          <button type="button" className="btn btn-ghost" onClick={copyReferenceAndDm}>
            {copied ? "Copied! Ready to paste in DM ✓" : "Copy reference & DM message"}
          </button>
          <a className="btn" href={SITE.instagramUrl} target="_blank" rel="noreferrer">
            Confirm on Instagram DM
          </a>
        </div>

        {copied && (
          <p className="copy-toast" role="status">
            Copied your booking summary — paste it into Aakriti&apos;s Instagram DM.
          </p>
        )}

        <p style={{ marginTop: 18 }}>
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
        {reading && <p className="reading-needs">Aakriti will need: {reading.needs}</p>}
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
            <label htmlFor="bk-contact">
              Phone / WhatsApp or email <span className="hint">(so she can reach you)</span>
            </label>
            <input
              id="bk-contact"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              autoComplete="tel"
              placeholder="+91 98... or you@example.com"
              required
            />
          </div>
          <div className="field">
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
          <div className="field">
            <label htmlFor="bk-platform">Video call on</label>
            <select id="bk-platform" value={platform} onChange={(e) => setPlatform(e.target.value)}>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div className="field full">
            <label htmlFor="bk-question">Your question, or what you&apos;d like guidance on</label>
            <textarea
              id="bk-question"
              rows={4}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Be as honest as you can — the cards meet you where you are."
              required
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
        No payment here — you&apos;ll confirm with Aakriti on Instagram DM after booking. Slots are
        limited each day, first come, first served.
      </p>
    </form>
  );
}
