import { Pool } from "pg";

/**
 * Booking storage.
 *
 * Production (Vercel): set DATABASE_URL to any Postgres (Neon, Supabase,
 * Vercel Marketplace Postgres…). The table is created automatically.
 * A unique partial index guarantees one active booking per slot, even if
 * two people submit at the same instant.
 *
 * No DATABASE_URL → in-memory demo store. Bookings vanish on restart and
 * are NOT shared between serverless instances. Local/demo use only.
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
  dob: string | null;
  question: string;
  platform: string;
  status: "active" | "cancelled";
  createdAt: string;
}

export interface NewBooking {
  readingId: string;
  readingName: string;
  priceInr: number;
  date: string;
  slotTime: string;
  name: string;
  contact: string;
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
  for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return `TBA-${code}`;
}

function makeId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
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
          dob DATE,
          question TEXT NOT NULL,
          platform TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'active',
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE UNIQUE INDEX IF NOT EXISTS bookings_one_active_per_slot
          ON bookings (date, slot_time) WHERE status = 'active';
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
  dob: string | Date | null;
  question: string;
  platform: string;
  status: "active" | "cancelled";
  created_at: string | Date;
};

function dateOnly(v: string | Date): string {
  return v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10);
}

function rowToBooking(r: Row): Booking {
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
    dob: r.dob ? dateOnly(r.dob) : null,
    question: r.question,
    platform: r.platform,
    status: r.status,
    createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
  };
}

/* ── In-memory demo store ─────────────────────────────────────────── */

const globalStore = globalThis as unknown as { __tbaBookings?: Booking[] };
const memory: Booking[] = (globalStore.__tbaBookings ??= []);

/* ── Public API ───────────────────────────────────────────────────── */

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

export async function createBooking(input: NewBooking): Promise<Booking> {
  const booking: Booking = {
    id: makeId(),
    reference: makeReference(),
    ...input,
    platform: input.platform?.trim() || "Video call",
    status: "active",
    createdAt: new Date().toISOString(),
  };

  if (isDemoMode) {
    const clash = memory.some(
      (b) => b.date === booking.date && b.slotTime === booking.slotTime && b.status === "active"
    );
    if (clash) throw new SlotTakenError();
    memory.push(booking);
    return booking;
  }

  await ensureTable();
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await getPool().query(
        `INSERT INTO bookings
           (id, reference, reading_id, reading_name, price_inr, date, slot_time,
            name, contact, dob, question, platform, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'active')`,
        [
          booking.id,
          booking.reference,
          booking.readingId,
          booking.readingName,
          booking.priceInr,
          booking.date,
          booking.slotTime,
          booking.name,
          booking.contact,
          booking.dob,
          booking.question,
          booking.platform,
        ]
      );
      return booking;
    } catch (err) {
      const pgErr = err as { code?: string; constraint?: string };
      // 23505 = unique_violation → check whether reference collided or the slot is taken.
      if (pgErr.code === "23505") {
        if (pgErr.constraint?.includes("reference") && attempt < 2) {
          booking.reference = makeReference();
          continue;
        }
        throw new SlotTakenError();
      }
      throw err;
    }
  }
  return booking;
}

export async function listUpcomingBookings(fromDate: string): Promise<Booking[]> {
  if (isDemoMode) {
    return memory
      .filter((b) => b.date >= fromDate && b.status === "active")
      .sort((a, b) => `${a.date}${a.slotTime}`.localeCompare(`${b.date}${b.slotTime}`));
  }
  await ensureTable();
  const { rows } = await getPool().query<Row>(
    "SELECT * FROM bookings WHERE date >= $1 AND status = 'active' ORDER BY date, slot_time",
    [fromDate]
  );
  return rows.map(rowToBooking);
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
