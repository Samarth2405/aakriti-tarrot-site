import crypto from "node:crypto";
import { Pool } from "pg";
import { normalizeInstagramHandle } from "./config";

/**
 * Booking & private chat storage.
 *
 * Production (Vercel): set DATABASE_URL to any Postgres (Neon, Supabase,
 * Vercel Marketplace Postgres…). Tables and additive columns are created
 * automatically with no manual migrations required.
 *
 * No DATABASE_URL → in-memory demo store. Local/demo use only.
 */

export interface Booking {
  id: string;
  reference: string;
  readingId: string;
  readingName: string;
  priceInr: number;
  date: string; // YYYY-MM-DD (IST)
  slotTime: string; // HH:MM (IST)
  name: string;
  contact: string;
  instagramHandle: string | null;
  dob: string | null;
  question: string;
  platform: string;
  status: "active" | "cancelled";
  createdAt: string;
}

export interface AdminBookingSummary extends Booking {
  messageCount: number;
  hasUnread: boolean;
}

export interface ChatMessage {
  id: string;
  bookingId: string;
  sender: "client" | "aakriti";
  body: string;
  createdAt: string;
}

interface StoredBooking extends Booking {
  chatToken: string;
  lastAakritiReadAt: string | null;
  lastNotifiedAt: string | null;
}

export interface NewBooking {
  readingId: string;
  readingName: string;
  priceInr: number;
  date: string;
  slotTime: string;
  name: string;
  contact: string;
  instagramHandle: string | null;
  dob: string | null;
  question: string;
  platform?: string;
}

export class SlotTakenError extends Error {
  constructor() {
    super("That slot was just booked by someone else. Please pick another time.");
    this.name = "SlotTakenError";
  }
}

export const isDemoMode = !process.env.DATABASE_URL;

if (isDemoMode) {
  console.warn(
    "[tarot-by-aakriti] DATABASE_URL is not set — running in DEMO mode with in-memory bookings. Set DATABASE_URL before taking real bookings."
  );
}

function makeReference(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 5; i++) code += chars[crypto.randomInt(chars.length)];
  return `TBA-${code}`;
}

function makeId(): string {
  return crypto.randomUUID();
}

export function makeChatToken(): string {
  return crypto.randomBytes(16).toString("hex");
}

function toPublicBooking(b: StoredBooking): Booking {
  return {
    id: b.id,
    reference: b.reference,
    readingId: b.readingId,
    readingName: b.readingName,
    priceInr: b.priceInr,
    date: b.date,
    slotTime: b.slotTime,
    name: b.name,
    contact: b.contact,
    instagramHandle: b.instagramHandle,
    dob: b.dob,
    question: b.question,
    platform: b.platform,
    status: b.status,
    createdAt: b.createdAt,
  };
}

/* ── Postgres ─────────────────────────────────────────────────────── */

let pool: Pool | null = null;
let tableReady: Promise<void> | null = null;

function getPool(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_URL?.includes("localhost")
        ? undefined
        : { rejectUnauthorized: false },
      max: 5,
    });
  }
  return pool;
}

function ensureTable(): Promise<void> {
  if (!tableReady) {
    tableReady = (async () => {
      await getPool().query(`
        CREATE TABLE IF NOT EXISTS bookings (
          id TEXT PRIMARY KEY,
          reference TEXT UNIQUE NOT NULL,
          reading_id TEXT NOT NULL,
          reading_name TEXT NOT NULL,
          price_inr INTEGER NOT NULL,
          date DATE NOT NULL,
          slot_time TEXT NOT NULL,
          name TEXT NOT NULL,
          contact TEXT NOT NULL,
          instagram_handle TEXT,
          dob DATE,
          question TEXT NOT NULL,
          platform TEXT NOT NULL,
          chat_token TEXT,
          last_aakriti_read_at TIMESTAMPTZ,
          last_notified_at TIMESTAMPTZ,
          status TEXT NOT NULL DEFAULT 'active',
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        ALTER TABLE bookings ADD COLUMN IF NOT EXISTS instagram_handle TEXT;
        ALTER TABLE bookings ADD COLUMN IF NOT EXISTS chat_token TEXT;
        ALTER TABLE bookings ADD COLUMN IF NOT EXISTS last_aakriti_read_at TIMESTAMPTZ;
        ALTER TABLE bookings ADD COLUMN IF NOT EXISTS last_notified_at TIMESTAMPTZ;
        CREATE UNIQUE INDEX IF NOT EXISTS bookings_one_active_per_slot
          ON bookings (date, slot_time) WHERE status = 'active';
        CREATE TABLE IF NOT EXISTS chat_messages (
          id TEXT PRIMARY KEY,
          booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
          sender TEXT NOT NULL CHECK (sender IN ('client', 'aakriti')),
          body TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE INDEX IF NOT EXISTS chat_messages_booking_created
          ON chat_messages (booking_id, created_at);
      `);
    })();
  }
  return tableReady;
}

type Row = {
  id: string;
  reference: string;
  reading_id: string;
  reading_name: string;
  price_inr: number;
  date: string | Date;
  slot_time: string;
  name: string;
  contact: string;
  instagram_handle: string | null;
  dob: string | Date | null;
  question: string;
  platform: string;
  chat_token: string | null;
  last_aakriti_read_at: string | Date | null;
  last_notified_at: string | Date | null;
  status: "active" | "cancelled";
  created_at: string | Date;
  message_count?: number;
  has_unread?: boolean;
};

type MessageRow = {
  id: string;
  booking_id: string;
  sender: "client" | "aakriti";
  body: string;
  created_at: string | Date;
};

function dateOnly(v: string | Date): string {
  return v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10);
}

function isoString(v: string | Date): string {
  return v instanceof Date ? v.toISOString() : String(v);
}

function rowToStored(r: Row): StoredBooking {
  return {
    id: r.id,
    reference: r.reference,
    readingId: r.reading_id,
    readingName: r.reading_name,
    priceInr: r.price_inr,
    date: dateOnly(r.date),
    slotTime: r.slot_time,
    name: r.name,
    contact: r.contact,
    instagramHandle: r.instagram_handle,
    dob: r.dob ? dateOnly(r.dob) : null,
    question: r.question,
    platform: r.platform,
    chatToken: r.chat_token ?? "",
    lastAakritiReadAt: r.last_aakriti_read_at ? isoString(r.last_aakriti_read_at) : null,
    lastNotifiedAt: r.last_notified_at ? isoString(r.last_notified_at) : null,
    status: r.status,
    createdAt: isoString(r.created_at),
  };
}

function rowToMessage(r: MessageRow): ChatMessage {
  return {
    id: r.id,
    bookingId: r.booking_id,
    sender: r.sender,
    body: r.body,
    createdAt: isoString(r.created_at),
  };
}

/* ── In-memory demo store ─────────────────────────────────────────── */

const globalStore = globalThis as unknown as {
  __tbaBookings?: StoredBooking[];
  __tbaMessages?: ChatMessage[];
};
const memory: StoredBooking[] = (globalStore.__tbaBookings ??= []);
const memoryMessages: ChatMessage[] = (globalStore.__tbaMessages ??= []);

/* ── Public Booking API ───────────────────────────────────────────── */

export async function bookedSlotsForDate(date: string): Promise<string[]> {
  if (isDemoMode) {
    return memory.filter((b) => b.date === date && b.status === "active").map((b) => b.slotTime);
  }
  await ensureTable();
  const { rows } = await getPool().query<{ slot_time: string }>(
    "SELECT slot_time FROM bookings WHERE date = $1 AND status = 'active'",
    [date]
  );
  return rows.map((r) => r.slot_time);
}

export async function createBooking(
  input: NewBooking
): Promise<{ booking: Booking; chatToken: string }> {
  const chatToken = makeChatToken();
  const stored: StoredBooking = {
    id: makeId(),
    reference: makeReference(),
    ...input,
    platform: input.platform?.trim() || "Live chat",
    chatToken,
    lastAakritiReadAt: null,
    lastNotifiedAt: null,
    status: "active",
    createdAt: new Date().toISOString(),
  };

  if (isDemoMode) {
    const clash = memory.some(
      (b) => b.date === stored.date && b.slotTime === stored.slotTime && b.status === "active"
    );
    if (clash) throw new SlotTakenError();
    memory.push(stored);
    return { booking: toPublicBooking(stored), chatToken };
  }

  await ensureTable();
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await getPool().query(
        `INSERT INTO bookings
           (id, reference, reading_id, reading_name, price_inr, date, slot_time,
            name, contact, instagram_handle, dob, question, platform, chat_token, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'active')`,
        [
          stored.id,
          stored.reference,
          stored.readingId,
          stored.readingName,
          stored.priceInr,
          stored.date,
          stored.slotTime,
          stored.name,
          stored.contact,
          stored.instagramHandle,
          stored.dob,
          stored.question,
          stored.platform,
          stored.chatToken,
        ]
      );
      return { booking: toPublicBooking(stored), chatToken };
    } catch (err) {
      const pgErr = err as { code?: string; constraint?: string };
      if (pgErr.code === "23505") {
        if (pgErr.constraint?.includes("reference") && attempt < 2) {
          stored.reference = makeReference();
          continue;
        }
        throw new SlotTakenError();
      }
      throw err;
    }
  }
  return { booking: toPublicBooking(stored), chatToken };
}

export async function listUpcomingBookings(fromDate: string): Promise<AdminBookingSummary[]> {
  if (isDemoMode) {
    return memory
      .filter((b) => b.date >= fromDate && b.status === "active")
      .sort((a, b) => `${a.date}${a.slotTime}`.localeCompare(`${b.date}${b.slotTime}`))
      .map((b) => {
        const msgs = memoryMessages.filter((m) => m.bookingId === b.id);
        const latestClient = msgs
          .filter((m) => m.sender === "client")
          .map((m) => m.createdAt)
          .sort()
          .at(-1);
        const hasUnread = Boolean(
          latestClient && (!b.lastAakritiReadAt || latestClient > b.lastAakritiReadAt)
        );
        return {
          ...toPublicBooking(b),
          messageCount: msgs.length,
          hasUnread,
        };
      });
  }
  await ensureTable();
  const { rows } = await getPool().query<Row>(
    `SELECT b.*,
       COALESCE(m.msg_count, 0)::int AS message_count,
       COALESCE(
         m.latest_client_at IS NOT NULL
         AND (b.last_aakriti_read_at IS NULL OR m.latest_client_at > b.last_aakriti_read_at),
         false
       ) AS has_unread
     FROM bookings b
     LEFT JOIN (
       SELECT booking_id,
         COUNT(*) AS msg_count,
         MAX(created_at) FILTER (WHERE sender = 'client') AS latest_client_at
       FROM chat_messages
       GROUP BY booking_id
     ) m ON m.booking_id = b.id
     WHERE b.date >= $1 AND b.status = 'active'
     ORDER BY b.date, b.slot_time`,
    [fromDate]
  );
  return rows.map((r) => ({
    ...toPublicBooking(rowToStored(r)),
    messageCount: Number(r.message_count ?? 0),
    hasUnread: Boolean(r.has_unread),
  }));
}

export async function cancelBooking(id: string): Promise<boolean> {
  if (isDemoMode) {
    const b = memory.find((x) => x.id === id && x.status === "active");
    if (!b) return false;
    b.status = "cancelled";
    return true;
  }
  await ensureTable();
  const { rowCount } = await getPool().query(
    "UPDATE bookings SET status = 'cancelled' WHERE id = $1 AND status = 'active'",
    [id]
  );
  return (rowCount ?? 0) > 0;
}

/* ── Chat & Lookup API ────────────────────────────────────────────── */

export async function getBookingById(id: string): Promise<Booking | null> {
  if (isDemoMode) {
    const b = memory.find((x) => x.id === id && x.status === "active");
    return b ? toPublicBooking(b) : null;
  }
  await ensureTable();
  const { rows } = await getPool().query<Row>(
    "SELECT * FROM bookings WHERE id = $1 AND status = 'active' LIMIT 1",
    [id]
  );
  return rows[0] ? toPublicBooking(rowToStored(rows[0])) : null;
}

export async function getBookingWithTokenByReference(
  reference: string
): Promise<{ booking: Booking; chatToken: string } | null> {
  const normRef = reference.trim().toUpperCase();
  if (isDemoMode) {
    const b = memory.find((x) => x.reference.toUpperCase() === normRef && x.status === "active");
    if (!b) return null;
    if (!b.chatToken) b.chatToken = makeChatToken();
    return { booking: toPublicBooking(b), chatToken: b.chatToken };
  }
  await ensureTable();
  const { rows } = await getPool().query<Row>(
    "SELECT * FROM bookings WHERE UPPER(reference) = $1 AND status = 'active' LIMIT 1",
    [normRef]
  );
  if (!rows[0]) return null;
  const stored = rowToStored(rows[0]);
  if (!stored.chatToken) {
    const fresh = makeChatToken();
    await getPool().query("UPDATE bookings SET chat_token = $1 WHERE id = $2", [fresh, stored.id]);
    stored.chatToken = fresh;
  }
  return { booking: toPublicBooking(stored), chatToken: stored.chatToken };
}

export async function lookupBookingForChat(
  reference: string,
  rawInstagramHandle: string
): Promise<{ reference: string; chatToken: string } | null> {
  const normRef = reference.trim().toUpperCase();
  const normHandle = normalizeInstagramHandle(rawInstagramHandle);
  if (!normRef || !normHandle) return null;

  if (isDemoMode) {
    const b = memory.find((x) => {
      if (x.status !== "active" || x.reference.toUpperCase() !== normRef) return false;
      const storedHandle = normalizeInstagramHandle(x.instagramHandle ?? x.contact);
      return storedHandle === normHandle;
    });
    if (!b) return null;
    if (!b.chatToken) b.chatToken = makeChatToken();
    return { reference: b.reference, chatToken: b.chatToken };
  }

  await ensureTable();
  const { rows } = await getPool().query<Row>(
    "SELECT * FROM bookings WHERE UPPER(reference) = $1 AND status = 'active' LIMIT 1",
    [normRef]
  );
  if (!rows[0]) return null;
  const stored = rowToStored(rows[0]);
  const storedHandle = normalizeInstagramHandle(stored.instagramHandle ?? stored.contact);
  if (storedHandle !== normHandle) return null;

  if (!stored.chatToken) {
    const fresh = makeChatToken();
    await getPool().query("UPDATE bookings SET chat_token = $1 WHERE id = $2", [fresh, stored.id]);
    stored.chatToken = fresh;
  }
  return { reference: stored.reference, chatToken: stored.chatToken };
}

export async function listChatMessages(bookingId: string): Promise<ChatMessage[]> {
  if (isDemoMode) {
    return memoryMessages
      .filter((m) => m.bookingId === bookingId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  await ensureTable();
  const { rows } = await getPool().query<MessageRow>(
    "SELECT * FROM chat_messages WHERE booking_id = $1 ORDER BY created_at ASC, id ASC",
    [bookingId]
  );
  return rows.map(rowToMessage);
}

export async function addChatMessage(
  bookingId: string,
  sender: "client" | "aakriti",
  body: string
): Promise<ChatMessage> {
  const msg: ChatMessage = {
    id: makeId(),
    bookingId,
    sender,
    body,
    createdAt: new Date().toISOString(),
  };

  if (isDemoMode) {
    memoryMessages.push(msg);
    if (sender === "aakriti") {
      const b = memory.find((x) => x.id === bookingId);
      if (b) b.lastAakritiReadAt = msg.createdAt;
    }
    return msg;
  }

  await ensureTable();
  await getPool().query(
    `INSERT INTO chat_messages (id, booking_id, sender, body, created_at)
     VALUES ($1, $2, $3, $4, $5)`,
    [msg.id, msg.bookingId, msg.sender, msg.body, msg.createdAt]
  );
  if (sender === "aakriti") {
    await getPool().query("UPDATE bookings SET last_aakriti_read_at = now() WHERE id = $1", [
      bookingId,
    ]);
  }
  return msg;
}

export async function markAdminRead(bookingId: string): Promise<void> {
  if (isDemoMode) {
    const b = memory.find((x) => x.id === bookingId);
    if (b) b.lastAakritiReadAt = new Date().toISOString();
    return;
  }
  await ensureTable();
  await getPool().query("UPDATE bookings SET last_aakriti_read_at = now() WHERE id = $1", [
    bookingId,
  ]);
}

export async function shouldSendChatEmailAndStamp(
  bookingId: string,
  cooldownMs = 2 * 60 * 1000
): Promise<boolean> {
  if (isDemoMode) {
    const b = memory.find((x) => x.id === bookingId);
    if (!b) return false;
    const now = Date.now();
    if (b.lastNotifiedAt && now - Date.parse(b.lastNotifiedAt) < cooldownMs) {
      return false;
    }
    b.lastNotifiedAt = new Date(now).toISOString();
    return true;
  }

  await ensureTable();
  const { rowCount } = await getPool().query(
    `UPDATE bookings
     SET last_notified_at = now()
     WHERE id = $1
       AND (last_notified_at IS NULL OR last_notified_at <= now() - ($2 * interval '1 millisecond'))`,
    [bookingId, cooldownMs]
  );
  return (rowCount ?? 0) > 0;
}
