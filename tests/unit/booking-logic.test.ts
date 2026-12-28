import test from "node:test";
import assert from "node:assert/strict";
import {
  BOOKING_WINDOW_DAYS,
  SLOT_LEAD_MINUTES,
  addDays,
  bookableDates,
  currentIstParts,
  formatSlot,
  isBookableDate,
  isSlotInPastIst,
  isValidCalendarDate,
  todayInIst,
} from "../../lib/config";
import {
  SlotTakenError,
  bookedSlotsForDate,
  cancelBooking,
  createBooking,
  isDemoMode,
  listUpcomingBookings,
} from "../../lib/bookings";
import { sendBookingNotificationEmail } from "../../lib/email";

test("formatSlot converts 24h strings into 12h AM/PM labels", () => {
  assert.equal(formatSlot("11:00"), "11:00 AM");
  assert.equal(formatSlot("12:30"), "12:30 PM");
  assert.equal(formatSlot("15:00"), "3:00 PM");
  assert.equal(formatSlot("00:15"), "12:15 AM");
});

test("addDays and isValidCalendarDate handle leap years and invalid dates", () => {
  assert.equal(addDays("2024-02-28", 1), "2024-02-29");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");

  assert.equal(isValidCalendarDate("2024-02-29"), true);
  assert.equal(isValidCalendarDate("2026-02-29"), false);
  assert.equal(isValidCalendarDate("2026-02-30"), false);
  assert.equal(isValidCalendarDate("2026-13-01"), false);
  assert.equal(isValidCalendarDate("invalid"), false);
});

test("currentIstParts and todayInIst convert UTC timestamps to Asia/Kolkata", () => {
  // 2026-12-28T18:45:00Z = 2026-12-29 00:15 IST
  const justAfterIstMidnight = new Date("2026-12-28T18:45:00.000Z");
  const ist = currentIstParts(justAfterIstMidnight);
  assert.equal(ist.date, "2026-12-29");
  assert.equal(ist.minutes, 15);
  assert.equal(todayInIst(justAfterIstMidnight), "2026-12-29");
});

test("isSlotInPastIst enforces lead-time cutoff for today in IST", () => {
  // 2026-12-29 10:30 IST = 2026-12-29T05:00:00Z
  const tenThirtyIst = new Date("2026-12-29T05:00:00.000Z");
  assert.equal(SLOT_LEAD_MINUTES, 30);

  // 11:00 is exactly 30 minutes away -> cut off
  assert.equal(isSlotInPastIst("2026-12-29", "11:00", tenThirtyIst), true);
  // 12:30 is 2 hours away -> open
  assert.equal(isSlotInPastIst("2026-12-29", "12:30", tenThirtyIst), false);
  // Future day -> open
  assert.equal(isSlotInPastIst("2026-12-30", "11:00", tenThirtyIst), false);
  // Past day -> past
  assert.equal(isSlotInPastIst("2026-12-28", "21:00", tenThirtyIst), true);
});

test("bookableDates spans BOOKING_WINDOW_DAYS starting today IST", () => {
  const ref = new Date("2026-12-29T05:00:00.000Z");
  const dates = bookableDates(ref);
  assert.equal(dates.length, BOOKING_WINDOW_DAYS);
  assert.equal(dates[0], "2026-12-29");
  assert.equal(dates[dates.length - 1], "2027-01-11");

  assert.equal(isBookableDate("2026-12-29", ref), true);
  assert.equal(isBookableDate("2026-12-28", ref), false);
  assert.equal(isBookableDate("2027-01-12", ref), false);
});

test("demo-mode booking creation, conflict guard, listing, and cancellation", async () => {
  assert.equal(isDemoMode, true, "Unit tests should run without DATABASE_URL (demo mode)");

  const testDate = addDays(todayInIst(), 3);
  const slot = "16:30";

  const created = await createBooking({
    readingId: "love",
    readingName: "Love Tarot Reading",
    priceInr: 149,
    date: testDate,
    slotTime: slot,
    name: "Diya Sharma",
    contact: "+91 9999911111",
    dob: "1999-04-12",
    question: "What should I understand about this connection?",
    platform: "WhatsApp",
  });

  assert.match(created.reference, /^TBA-[A-Z0-9]{5}$/);
  assert.equal(created.status, "active");

  const booked = await bookedSlotsForDate(testDate);
  assert.equal(booked.includes(slot), true);

  await assert.rejects(
    () =>
      createBooking({
        readingId: "yes-no",
        readingName: "Yes / No Guidance",
        priceInr: 21,
        date: testDate,
        slotTime: slot,
        name: "Someone Else",
        contact: "other@example.com",
        dob: null,
        question: "Will I get the offer?",
        platform: "Zoom",
      }),
    SlotTakenError
  );

  const upcoming = await listUpcomingBookings(todayInIst());
  assert.equal(upcoming.some((b) => b.id === created.id), true);

  const cancelled = await cancelBooking(created.id);
  assert.equal(cancelled, true);
  assert.equal(await cancelBooking(created.id), false);

  const afterCancel = await bookedSlotsForDate(testDate);
  assert.equal(afterCancel.includes(slot), false);

  // Rebooking the freed slot should succeed
  const rebooked = await createBooking({
    readingId: "yes-no",
    readingName: "Yes / No Guidance",
    priceInr: 21,
    date: testDate,
    slotTime: slot,
    name: "Rohan",
    contact: "+91 8888822222",
    dob: null,
    question: "Should I take the trip?",
    platform: "Google Meet",
  });
  assert.equal(rebooked.status, "active");
  await cancelBooking(rebooked.id);
});

test("sendBookingNotificationEmail skips cleanly when env vars are missing", async () => {
  const res = await sendBookingNotificationEmail(
    {
      id: "1",
      reference: "TBA-ABC12",
      readingId: "yes-no",
      readingName: "Yes / No Guidance",
      priceInr: 21,
      date: "2026-12-29",
      slotTime: "15:00",
      name: "Meera",
      contact: "+91 9876543210",
      dob: null,
      question: "Should I switch roles?",
      platform: "WhatsApp",
      status: "active",
      createdAt: "2026-12-28T18:00:00.000Z",
    },
    { apiKey: "", toEmail: "" }
  );
  assert.deepEqual(res, { sent: false, skipped: true });
});

test("sendBookingNotificationEmail posts escaped HTML + text to Resend and handles errors safely", async () => {
  let capturedUrl = "";
  let capturedInit: RequestInit | undefined;

  const mockFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    capturedUrl = String(url);
    capturedInit = init;
    return new Response(JSON.stringify({ id: "email_123" }), { status: 200 });
  }) as typeof fetch;

  const booking = {
    id: "2",
    reference: "TBA-XYZ99",
    readingId: "love",
    readingName: "Love Tarot Reading",
    priceInr: 149,
    date: "2026-12-29",
    slotTime: "18:00",
    name: "Aanya <script>",
    contact: "aanya@example.com",
    dob: "1998-07-11",
    question: "What's ahead & next?",
    platform: "Google Meet",
    status: "active" as const,
    createdAt: "2026-12-28T18:00:00.000Z",
  };

  const ok = await sendBookingNotificationEmail(booking, {
    fetchFn: mockFetch,
    apiKey: "re_test_key",
    toEmail: "aakriti@example.com",
  });

  assert.deepEqual(ok, { sent: true });
  assert.equal(capturedUrl, "https://api.resend.com/emails");
  const payload = JSON.parse(String(capturedInit?.body));
  assert.deepEqual(payload.to, ["aakriti@example.com"]);
  assert.match(payload.subject, /TBA-XYZ99/);
  assert.match(payload.html, /Aanya &lt;script&gt;/);
  assert.match(payload.html, /What&#39;s ahead &amp; next\?/);
  assert.match(payload.text, /DOB|1998-07-11/);

  const failingFetch = (async () => {
    return new Response("invalid api key", { status: 403 });
  }) as typeof fetch;

  const failRes = await sendBookingNotificationEmail(booking, {
    fetchFn: failingFetch,
    apiKey: "bad_key",
    toEmail: "aakriti@example.com",
  });
  assert.equal(failRes.sent, false);
  assert.match(failRes.error ?? "", /Resend HTTP 403/);

  // Optional blank question renders "Not provided" cleanly
  let blankPayloadText = "";
  const blankFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    blankPayloadText = JSON.parse(String(init?.body)).text;
    return new Response(JSON.stringify({ id: "email_blank" }), { status: 200 });
  }) as typeof fetch;

  const blankRes = await sendBookingNotificationEmail(
    { ...booking, question: "" },
    { fetchFn: blankFetch, apiKey: "re_test_key", toEmail: "aakriti@example.com" }
  );
  assert.deepEqual(blankRes, { sent: true });
  assert.match(blankPayloadText, /Not provided/);
});
