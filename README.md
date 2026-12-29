# Tarot by Aakriti — website, slot booking & live reading chat

A whimsical, mobile-first website for Aakriti ([@tarotby_aakriti](https://www.instagram.com/tarotby_aakriti)):
her readings menu with prices, real IST slot booking, private on-site live chat rooms per booking,
and one-tap Instagram DM handoff. Clients pick a reading, a day, and an IST time slot; booked slots
block out for everyone else, and double-booking is prevented in Postgres. No phone numbers or emails
are collected from clients, and there is no online checkout on the site.

**Stack:** Next.js (App Router, TypeScript) + Postgres (via `pg`) + Resend (email alerts). Built to
deploy on Vercel.

---

## Run it locally

```bash
npm install
cp .env.example .env.local   # then edit the values
npm run dev                  # http://localhost:3000
```

Without `DATABASE_URL` the site runs in **demo mode**: bookings and chat messages are kept in
memory, vanish on restart, and a warning banner shows.

## Deploy on Vercel

1. **Connect or push to Git**, or deploy directly via Vercel CLI (`vercel --prod`).
2. **Add a Postgres database** (e.g., Neon in Vercel **Storage**). `DATABASE_URL` is populated
   automatically and tables/columns are created on first use — no manual SQL migrations needed.
3. **Set environment variables** (Vercel project → Settings → Environment Variables):
   - `DATABASE_URL` — Postgres connection string
   - `ADMIN_PASSWORD` — a long, private password for `/admin`
   - `RESEND_API_KEY` — Resend API key for booking & chat email alerts (optional)
   - `AAKRITI_EMAIL` — destination email for Aakriti's alerts (optional)
   - `SESSION_SECRET` — optional custom HMAC secret for `HttpOnly` session cookies
   - `RESEND_FROM_EMAIL` — optional verified sender address (defaults to `Tarot by Aakriti <onboarding@resend.dev>`)
4. **Deploy / redeploy** after updating environment variables.

## Editing services, prices & testimonials

Everything Aakriti might change lives in **`lib/config.ts`**:

- `READINGS` — names, prices (₹), blurbs, what each reading includes, `requiresDob`.
- `TESTIMONIALS` — client quotes shown on the landing page.
- `TIME_SLOTS` — daily slots in IST (`"11:00"`, `"12:30"`, …).
- `BOOKING_WINDOW_DAYS` — how far ahead clients can book (default 14).
- `SITE` — name, Instagram handle, DM link (`ig.me`), timezone label.

## How Aakriti uses it day to day

- Clients book with their name and Instagram ID (`@handle`) and receive a reference like `TBA-K7QX2`.
- After booking, they can **open their private reading chat room** right on the site (`/chat/TBA-K7QX2`)
  or tap **Copy message & DM on Instagram** (`ig.me/m/tarotby_aakriti`) to confirm payment.
- Returning clients can reopen their room anytime at **`/chat`** using their Booking Reference +
  Instagram ID (secured via `HttpOnly` signed session cookies, with zero password registration).
- **`/admin`** uses an `HttpOnly` cookie session (`ADMIN_PASSWORD`) and shows upcoming IST bookings,
  clickable client Instagram links, unread chat badges, a live reply drawer, and two-tap cancellation.

## Project layout

```
app/
  page.tsx                        Landing page (hero, menu, steps, booking, about, testimonials, FAQ)
  chat/page.tsx                   Booking reference + Instagram ID lookup to reopen chat
  chat/[reference]/page.tsx       Private client reading chat room
  admin/page.tsx                  Bookings & live chat drawer for Aakriti (HttpOnly session auth)
  opengraph-image.png             Social preview card for WhatsApp & Instagram shares
  api/
    availability/route.ts         GET slots for a date (booked + IST cutoff)
    bookings/route.ts             POST booking (validated + sets HttpOnly chat cookie)
    chat/lookup/route.ts          POST Reference + @handle verification (rate-limited)
    chat/[reference]/route.ts     GET/POST client chat messages (cookie auth + throttled email)
    admin/login|logout|session/   Cookie-based admin authentication (rate-limited, timing-safe)
    admin/bookings/               List + cancel bookings
    admin/chat/[id]/              Admin chat read/reply endpoint
components/                       Interactive UI components
lib/
  config.ts                       Services, prices, slots, testimonials, Instagram helpers
  bookings.ts                     Postgres + demo-mode booking & chat storage
  session.ts                      HMAC-SHA256 HttpOnly cookie helpers
  rate-limit.ts                   Per-IP sliding-window rate limiting
  admin.ts                        Constant-time password check & cookie guard
  email.ts                        Resend notifications for bookings & throttled chat alerts
```
