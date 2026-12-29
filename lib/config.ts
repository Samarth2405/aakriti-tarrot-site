/**
 * ─────────────────────────────────────────────────────────────
 *  EDIT ME — everything Aakriti might want to change lives here:
 *  services, prices, time slots, booking window, links.
 *  After editing, redeploy (or just push — Vercel rebuilds).
 * ─────────────────────────────────────────────────────────────
 */

export const SITE = {
  name: "Tarot by Aakriti",
  reader: "Aakriti",
  instagramHandle: "@tarotby_aakriti",
  instagramUrl: "https://www.instagram.com/tarotby_aakriti",
  instagramDmUrl: "https://ig.me/m/tarotby_aakriti",
  timezone: "Asia/Kolkata",
  timezoneLabel: "IST",
};

/** How many days ahead clients can book (including today). */
export const BOOKING_WINDOW_DAYS = 14;

/** Minimum lead time (in minutes) required to book a slot today in IST. */
export const SLOT_LEAD_MINUTES = 30;

/** Daily chat reading slots, 24h "HH:MM" in IST. */
export const TIME_SLOTS: string[] = [
  "11:00",
  "12:30",
  "15:00",
  "16:30",
  "18:00",
  "19:30",
  "21:00",
];

export const PLATFORMS = ["WhatsApp", "Google Meet", "Zoom"] as const;
export type Platform = (typeof PLATFORMS)[number];

export interface Reading {
  id: string;
  name: string;
  priceInr: number;
  /** Short line shown in the menu. */
  blurb: string;
  /** What the reading covers. */
  includes: string[];
  /** What Aakriti needs from the client beforehand. */
  needs: string;
  /** Numerology needs a date of birth to work at all. */
  requiresDob?: boolean;
  tag?: string;
}

export const READINGS: Reading[] = [
  {
    id: "yes-no",
    name: "Yes / No Guidance",
    priceInr: 21,
    blurb: "One question, one clear answer — for the decision sitting on your chest.",
    includes: ["Love", "Career", "Education", "Relationships", "General guidance"],
    needs: "Your name, date of birth, and your question.",
    tag: "Start here",
  },
  {
    id: "bundle-2",
    name: "Two Questions",
    priceInr: 99,
    blurb: "Two questions, looked at properly — bring the ones you keep circling back to.",
    includes: ["Any two questions", "Follow-up clarity on both"],
    needs: "Your name and your two questions.",
  },
  {
    id: "bundle-3",
    name: "Three Questions",
    priceInr: 149,
    blurb: "Room to untangle a situation instead of just peeking at it.",
    includes: ["Any three questions", "How the answers connect"],
    needs: "Your name and your three questions.",
  },
  {
    id: "bundle-5",
    name: "Five Questions",
    priceInr: 299,
    blurb: "A full sitting. Love, work, money, timing — ask it all in one chat session.",
    includes: ["Any five questions", "The full picture, not fragments"],
    needs: "Your name and your five questions.",
  },
  {
    id: "love",
    name: "Love Tarot Reading",
    priceInr: 149,
    blurb: "For when your heart wants honesty more than it wants comfort.",
    includes: [
      "What they are really feeling",
      "Where this connection can go",
      "Guidance for your next step",
      "One bonus question, free",
    ],
    needs: "Your name, their name if you wish, and what is on your mind.",
    tag: "Most loved",
  },
  {
    id: "new-year-love",
    name: "New Year Love & Relationship Reading",
    priceInr: 199,
    blurb: "Close one chapter, open a better one — what the new year holds for your heart.",
    includes: [
      "Your current love energy",
      "Relationship direction",
      "New romantic possibilities",
      "Guidance for your heart",
    ],
    needs: "Your name and where your love life stands right now.",
    tag: "Seasonal",
  },
  {
    id: "numerology-basic",
    name: "Basic Numerology Reading",
    priceInr: 99,
    blurb: "The numbers you were born with, translated into plain language.",
    includes: [
      "Life Path number analysis",
      "Personality traits",
      "Strengths & challenges",
      "Natural talents",
      "One personalised guidance message",
    ],
    needs: "Your full name and date of birth (DD/MM/YYYY).",
    requiresDob: true,
  },
  {
    id: "numerology-detailed",
    name: "Detailed Numerology Reading",
    priceInr: 299,
    blurb: "The deep version — destiny, soul urge, and the year you are walking into.",
    includes: [
      "Destiny & Soul Urge numbers",
      "Career & financial guidance",
      "Love & relationship insights",
      "Lucky numbers, colours & dates",
      "Personal Year energy",
      "Personalised guidance & remedies",
    ],
    needs: "Your full name and date of birth (DD/MM/YYYY).",
    requiresDob: true,
  },
];

export function getReading(id: string): Reading | undefined {
  return READINGS.find((r) => r.id === id);
}

/** "15:00" → "3:00 PM" */
export function formatSlot(slot: string): string {
  const [h, m] = slot.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** Current date ("YYYY-MM-DD") and minutes since midnight in IST. */
export function currentIstParts(now: Date = new Date()): { date: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: SITE.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";

  const year = pick("year");
  const month = pick("month");
  const day = pick("day");
  const hour = Number(pick("hour")) % 24;
  const minute = Number(pick("minute"));

  return {
    date: `${year}-${month}-${day}`,
    minutes: hour * 60 + minute,
  };
}

/** Today's date in IST as "YYYY-MM-DD". */
export function todayInIst(now: Date = new Date()): string {
  return currentIstParts(now).date;
}

/** Validate a real Gregorian "YYYY-MM-DD" calendar date (rejects e.g. 2026-02-30). */
export function isValidCalendarDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/** Convert "HH:MM" to minutes since midnight. */
export function parseSlotMinutes(slotTime: string): number {
  const [h, m] = slotTime.split(":").map(Number);
  return h * 60 + m;
}

/** True when a slot on dateStr has already passed (or is within leadMinutes of now in IST). */
export function isSlotInPastIst(
  dateStr: string,
  slotTime: string,
  now: Date = new Date(),
  leadMinutes: number = SLOT_LEAD_MINUTES
): boolean {
  const ist = currentIstParts(now);
  if (dateStr < ist.date) return true;
  if (dateStr > ist.date) return false;
  return parseSlotMinutes(slotTime) <= ist.minutes + leadMinutes;
}

/** Add days to a "YYYY-MM-DD" date string, returning "YYYY-MM-DD". */
export function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** "2026-12-29" → "Mon, 29 Dec" */
export function formatDateLabel(dateStr: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(`${dateStr}T00:00:00Z`));
}

/** "2026-12-29" → { weekday: "Mon", day: "29", month: "Dec" } for compact date chips. */
export function formatDateParts(dateStr: string): { weekday: string; day: string; month: string } {
  const parts = new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).formatToParts(new Date(`${dateStr}T00:00:00Z`));

  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";

  return {
    weekday: pick("weekday"),
    day: pick("day"),
    month: pick("month"),
  };
}

/** The bookable dates: today (IST) through the booking window. */
export function bookableDates(now: Date = new Date()): string[] {
  const today = todayInIst(now);
  return Array.from({ length: BOOKING_WINDOW_DAYS }, (_, i) => addDays(today, i));
}

export function isBookableDate(dateStr: string, now: Date = new Date()): boolean {
  return bookableDates(now).includes(dateStr);
}

/** Normalize "@handle", "handle", or "https://instagram.com/handle/" into lowercase "@handle". */
export function normalizeInstagramHandle(raw: string): string {
  let s = raw.trim();
  s = s.replace(/^https?:\/\/(www\.)?instagram\.com\//i, "");
  s = s.split(/[?#]/)[0] ?? "";
  s = s.replace(/\/+$/g, "");
  s = s.replace(/^@+/g, "");
  if (!s) return "";
  return `@${s.toLowerCase()}`;
}

/** Instagram usernames: 1-30 chars of letters, numbers, periods, or underscores. */
export function isValidInstagramHandle(handle: string): boolean {
  return /^@[a-zA-Z0-9._]{1,30}$/.test(handle);
}

export function instagramProfileUrl(handle: string): string {
  const clean = handle.replace(/^@/, "");
  return `https://www.instagram.com/${clean}/`;
}

export interface Testimonial {
  id: string;
  quote: string;
  tag: string;
}

export const TESTIMONIALS: Testimonial[] = [
  {
    id: "t1",
    quote:
      "Your honesty is truly commendable. ❤️ Though the truth may have been bitter and difficult to accept, uh did a great job sharing things so openly n sincerely. It takes courage to speak the truth, especially when it isn't easy. I really appreciate uh honesty and the way yiuuuuu expressed everything with such transparency. Keep being genuine and courageous 🌷",
    tag: "Instagram DM · Honest reading",
  },
  {
    id: "t2",
    quote:
      "…guidance. I'm genuinely surprised by how apt your answers have been. Everything you said actually relates with what's going on in my life — whether it's about my mental and physical well-being or my relationships with my close ones. Even the timing of when my driving licence would be made turned out to be accurate.\nThank you so much, truly. I'm really grateful for your guidance. ❤️",
    tag: "Instagram DM · Life & timing guidance",
  },
  {
    id: "t3",
    quote:
      "Thank you so much for the reading. I truly appreciate the time, energy, and clarity you shared with me. Your insights helped me understand my situation from a different perspective and gave me a sense of direction and peace. I'm grateful for your guidance and kindness. Thank you again, and I wish you continued success and blessings. ❤️",
    tag: "Instagram DM · Clarity & direction",
  },
  {
    id: "t4",
    quote:
      "Thankyou so much aakriti for the session ❤️\nI received much clarity regarding various aspects of my life, I've been so relieved since the day I attended your session and now I'm able to clearly make much of my life decisions.\nAgain thankyou very much ❤️",
    tag: "Instagram DM · Clarity & decisions",
  },
];
