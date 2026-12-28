# Tarot by Aakriti — website & slot booking

A whimsical, mobile-first website for Aakriti ([@tarotby_aakriti](https://www.instagram.com/tarotby_aakriti)):
her readings menu with prices, and real slot booking for video-call readings
(WhatsApp / Google Meet / Zoom). Clients pick a reading, a day, and an IST time
slot; booked slots block out for everyone else, and double-booking is prevented
in the database. Payment still happens the way it does today — the client
confirms with Aakriti on Instagram DM using their booking reference. There is
no checkout on the site.

**Stack:** Next.js (App Router, TypeScript) + Postgres (via `pg`). Built to
deploy on Vercel.

---

## Run it locally

```bash
npm install
cp .env.example .env.local   # then edit the values
npm run dev                  # http://localhost:3000
```

Without `DATABASE_URL` the site runs in **demo mode**: bookings are kept in
memory, vanish on restart, and a warning banner shows. Fine for trying it out,
not for real clients.

## Deploy on Vercel (the short version)

1. **Get the code into a Git repo** (GitHub/GitLab/Bitbucket) — or skip Git and
   use the Vercel CLI from this folder:
   ```bash
   npm i -g vercel
   vercel            # first run links/creates the project
   vercel --prod     # deploy to production
   ```
   With Git: go to [vercel.com/new](https://vercel.com/new), import the repo,
   framework preset **Next.js**, root directory = this folder. Defaults are fine.
2. **Add a Postgres database.** In your Vercel project: **Storage → Create
   Database / Marketplace** and pick Neon (or any Postgres — Supabase works too).
   This sets `DATABASE_URL` for you; if you use an external database, copy its
   connection string into the env var yourself. The bookings table is created
   automatically on first use — no migrations to run.
3. **Set environment variables** (Vercel project → Settings → Environment
   Variables), for Production (and Preview if you like):
   - `DATABASE_URL` — Postgres connection string (from step 2)
   - `ADMIN_PASSWORD` — a long, private password for the `/admin` page
   - `RESEND_API_KEY` — Resend API key to email Aakriti on each new booking (optional)
   - `AAKRITI_EMAIL` — destination email for new booking notifications (with Resend's free `onboarding@resend.dev` sender, use the email registered on the Resend account unless you verify a custom domain)
   - `RESEND_FROM_EMAIL` — optional verified sender address (defaults to `Tarot by Aakriti <onboarding@resend.dev>`)
4. **Deploy / redeploy.** Env vars only apply to deployments made after they're
   set, so if you added them after the first deploy, redeploy once.
5. **Check it:** open the site, book a test slot, then open `/admin`, enter the
   password, and cancel the test booking. If the booking form shows a
   "demo mode" banner, `DATABASE_URL` isn't reaching the deployment.
6. **Custom domain (optional):** Vercel project → Settings → Domains → add the
   domain and follow the DNS instructions. Then Aakriti can put that link (or
   the `*.vercel.app` one) in her Instagram bio.

## Editing services, prices & slots

Everything Aakriti might change lives in **`lib/config.ts`**:

- `READINGS` — names, prices (₹), descriptions, what each reading includes,
  what she needs from the client, and `requiresDob` for numerology.
- `TIME_SLOTS` — daily video-call slots in IST (`"11:00"`, `"12:30"`, …).
- `BOOKING_WINDOW_DAYS` — how far ahead clients can book (default 14).
- `SITE` — name, Instagram handle/link, timezone label.

Edit, commit/push (or `vercel --prod`), and Vercel rebuilds. Note: changing
slot times doesn't move existing bookings — check `/admin` first.

## How Aakriti uses it day to day

- Clients book on the site and get a reference like `TBA-K7QX2`.
- They DM her that reference on Instagram; she confirms payment there and
  shares the video-call link.
- **`/admin`** (footer "Bookings" link) shows upcoming bookings — client,
  reading, slot (IST), contact, question, platform — after entering
  `ADMIN_PASSWORD`. **Cancel** frees the slot for someone else. The password
  is remembered for the browser session only.
- If a client needs to reschedule: cancel their booking in `/admin` and ask
  them to book the new slot (or book it for them with their details).

## Honest notes

- **Payment is not on the site.** Booking holds the slot; money and the call
  link are sorted over DM, exactly like today. Add Razorpay/Stripe later if
  volume grows.
- **All times are IST** (Asia/Kolkata), shown as such. Clients outside India
  need to convert — the confirmation spells out "IST".
- **`DATABASE_URL` is required in production.** Without it you're in demo
  mode (in-memory, per-instance, wiped on restart) and slots won't reliably
  block. The site warns about this in the booking form and `/admin`.
- **Admin security is a single shared password** checked server-side. Use a
  long one, don't share it around, and rotate it in Vercel env vars if needed.
  Client details (name, contact, DOB, question) are only visible behind it.
- Prices/services were taken from Aakriti's Instagram posts — worth a quick
  check with her that they're still current before going live.

## Project layout

```
app/
  page.tsx                  Landing page (hero, menu, how it works, FAQ)
  admin/page.tsx            Bookings list for Aakriti (password-protected)
  api/availability/route.ts GET slots for a date
  api/bookings/route.ts     POST a booking (validated server-side)
  api/admin/bookings/…      List + cancel bookings (admin password)
components/BookingForm.tsx  The booking flow UI
lib/config.ts               ← services, prices, slots (edit me)
lib/bookings.ts             Postgres + demo-mode storage, double-booking guard
lib/admin.ts                Admin password check
.env.example                DATABASE_URL, ADMIN_PASSWORD placeholders
```
