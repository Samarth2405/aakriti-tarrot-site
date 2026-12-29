import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest, NextResponse } from "next/server";
import {
  BOOKING_WINDOW_DAYS,
  SLOT_LEAD_MINUTES,
  TESTIMONIALS,
  addDays,
  bookableDates,
  currentIstParts,
  formatSlot,
  isBookableDate,
  isSlotInPastIst,
  isValidCalendarDate,
  isValidInstagramHandle,
  normalizeInstagramHandle,
  todayInIst,
} from "../../lib/config";
import {
  SlotTakenError,
  addChatMessage,
  bookedSlotsForDate,
  cancelBooking,
  createBooking,
  isDemoMode,
  listChatMessages,
  listUpcomingBookings,
  lookupBookingForChat,
  markAdminRead,
  shouldSendChatEmailAndStamp,
} from "../../lib/bookings";
import { sendBookingNotificationEmail, sendChatNotificationEmail } from "../../lib/email";
import { verifyAdminPassword } from "../../lib/admin";
import {
  ADMIN_COOKIE,
  CHAT_COOKIE,
  addBookingToChatCookie,
  hasValidAdminSession,
  hasValidChatSession,
  setAdminSessionCookie,
} from "../../lib/session";
import {
  checkRateLimit,
  clearRateLimitFailures,
  recordRateLimitFailure,
} from "../../lib/rate-limit";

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

test("normalizeInstagramHandle and isValidInstagramHandle sanitize URLs and usernames", () => {
  assert.equal(normalizeInstagramHandle("@Ananya.Tarot"), "@ananya.tarot");
  assert.equal(normalizeInstagramHandle("  tarot_fan99  "), "@tarot_fan99");
  assert.equal(
    normalizeInstagramHandle("https://www.instagram.com/Ananya_Reads/?igsh=xyz123"),
    "@ananya_reads"
  );
  assert.equal(isValidInstagramHandle("@ananya_reads"), true);
  assert.equal(isValidInstagramHandle("@bad handle"), false);
  assert.equal(isValidInstagramHandle(""), false);
  assert.equal(TESTIMONIALS.length, 4);
});

test("currentIstParts and todayInIst convert UTC timestamps to Asia/Kolkata", () => {
  const justAfterIstMidnight = new Date("2026-12-28T18:45:00.000Z");
  const ist = currentIstParts(justAfterIstMidnight);
  assert.equal(ist.date, "2026-12-29");
  assert.equal(ist.minutes, 15);
  assert.equal(todayInIst(justAfterIstMidnight), "2026-12-29");
});

test("isSlotInPastIst enforces lead-time cutoff for today in IST", () => {
  const tenThirtyIst = new Date("2026-12-29T05:00:00.000Z");
  assert.equal(SLOT_LEAD_MINUTES, 30);
  assert.equal(isSlotInPastIst("2026-12-29", "11:00", tenThirtyIst), true);
  assert.equal(isSlotInPastIst("2026-12-29", "12:30", tenThirtyIst), false);
  assert.equal(isSlotInPastIst("2026-12-30", "11:00", tenThirtyIst), false);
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

test("demo-mode booking, conflict guard, chat messages, unread state, cooldown, and cancellation", async () => {
  assert.equal(isDemoMode, true, "Unit tests should run without DATABASE_URL (demo mode)");

  const testDate = addDays(todayInIst(), 3);
  const slot = "16:30";

  const { booking: created, chatToken } = await createBooking({
    readingId: "love",
    readingName: "Love Tarot Reading",
    priceInr: 149,
    date: testDate,
    slotTime: slot,
    name: "Diya Sharma",
    contact: "@diya.sharma",
    instagramHandle: "@diya.sharma",
    dob: "1999-04-12",
    question: "What should I understand about this connection?",
    platform: "Live chat",
  });

  assert.match(created.reference, /^TBA-[A-Z0-9]{5}$/);
  assert.equal(chatToken.length, 32);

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
        contact: "@other",
        instagramHandle: "@other",
        dob: null,
        question: "Will I get the offer?",
      }),
    SlotTakenError
  );

  // Lookup by reference + handle (case-insensitive)
  const found = await lookupBookingForChat(created.reference.toLowerCase(), "DIYA.SHARMA");
  assert.equal(found?.reference, created.reference);
  assert.equal(found?.chatToken, chatToken);
  assert.equal(await lookupBookingForChat(created.reference, "@wrong"), null);

  // Client message triggers unread flag + 2-minute email cooldown
  await addChatMessage(created.id, "client", "Hello Aakriti!");
  assert.equal(await shouldSendChatEmailAndStamp(created.id, 120000), true);
  assert.equal(await shouldSendChatEmailAndStamp(created.id, 120000), false);

  let upcoming = await listUpcomingBookings(todayInIst());
  let row = upcoming.find((b) => b.id === created.id);
  assert.equal(row?.hasUnread, true);
  assert.equal(row?.messageCount, 1);

  await markAdminRead(created.id);
  upcoming = await listUpcomingBookings(todayInIst());
  row = upcoming.find((b) => b.id === created.id);
  assert.equal(row?.hasUnread, false);

  await addChatMessage(created.id, "aakriti", "Hi Diya, pulling your cards now.");
  const thread = await listChatMessages(created.id);
  assert.equal(thread.length, 2);
  assert.equal(thread[1].sender, "aakriti");

  const cancelled = await cancelBooking(created.id);
  assert.equal(cancelled, true);
  assert.equal(await cancelBooking(created.id), false);

  const afterCancel = await bookedSlotsForDate(testDate);
  assert.equal(afterCancel.includes(slot), false);
});

test("HttpOnly cookie signing, tamper rejection, timing-safe admin auth, and rate limiter", () => {
  const prevAdminPw = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_PASSWORD = "super-secret-unit-password";

  try {
    assert.equal(verifyAdminPassword("super-secret-unit-password").ok, true);
    const bad = verifyAdminPassword("wrong");
    assert.equal(bad.ok, false);

    const loginReq = new NextRequest("https://example.com/api/admin/login");
    const loginRes = NextResponse.json({ ok: true });
    setAdminSessionCookie(loginReq, loginRes);

    const adminCookie = loginRes.cookies.get(ADMIN_COOKIE);
    assert.ok(adminCookie?.value);
    assert.equal(adminCookie?.httpOnly, true);
    assert.equal(adminCookie?.secure, true);

    const authedReq = new NextRequest("https://example.com/api/admin/bookings", {
      headers: { cookie: `${ADMIN_COOKIE}=${adminCookie.value}` },
    });
    assert.equal(hasValidAdminSession(authedReq), true);

    const tamperedReq = new NextRequest("https://example.com/api/admin/bookings", {
      headers: { cookie: `${ADMIN_COOKIE}=${adminCookie.value}tamper` },
    });
    assert.equal(hasValidAdminSession(tamperedReq), false);

    // Chat cookie verification
    const chatRes = NextResponse.json({ ok: true });
    addBookingToChatCookie(loginReq, chatRes, "TBA-ABC99", "deadbeef12345678");
    const chatCookie = chatRes.cookies.get(CHAT_COOKIE);
    assert.ok(chatCookie?.value);
    assert.equal(chatCookie?.httpOnly, true);
    assert.equal(chatCookie?.value.includes("deadbeef12345678"), false, "Raw token must not appear in cookie");

    const chatReq = new NextRequest("https://example.com/api/chat/TBA-ABC99", {
      headers: { cookie: `${CHAT_COOKIE}=${chatCookie.value}` },
    });
    assert.equal(hasValidChatSession(chatReq, "TBA-ABC99", "deadbeef12345678"), true);
    assert.equal(hasValidChatSession(chatReq, "TBA-ABC99", "wrong-token"), false);
    assert.equal(hasValidChatSession(chatReq, "TBA-OTHER", "deadbeef12345678"), false);
  } finally {
    if (prevAdminPw === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = prevAdminPw;
  }

  // Rate limiter check
  const key = `test-ip-${Date.now()}`;
  for (let i = 0; i < 3; i++) recordRateLimitFailure("unit", key, 60000);
  assert.equal(checkRateLimit("unit", key, 3, 60000).allowed, false);
  clearRateLimitFailures("unit", key);
  assert.equal(checkRateLimit("unit", key, 3, 60000).allowed, true);
});

test("Resend booking & chat emails escape HTML, skip safely, and handle failures", async () => {
  const sampleBooking = {
    id: "2",
    reference: "TBA-XYZ99",
    readingId: "love",
    readingName: "Love Tarot Reading",
    priceInr: 149,
    date: "2026-12-29",
    slotTime: "18:00",
    name: "Aanya <script>",
    contact: "@aanya.tarot",
    instagramHandle: "@aanya.tarot",
    dob: "1998-07-11",
    question: "What's ahead & next?",
    platform: "Live chat",
    status: "active" as const,
    createdAt: "2026-12-28T18:00:00.000Z",
  };

  assert.deepEqual(
    await sendBookingNotificationEmail(sampleBooking, { apiKey: "", toEmail: "" }),
    { sent: false, skipped: true }
  );

  let capturedPayload = "";
  const mockFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    capturedPayload = String(init?.body);
    return new Response(JSON.stringify({ id: "email_123" }), { status: 200 });
  }) as typeof fetch;

  const ok = await sendBookingNotificationEmail(sampleBooking, {
    fetchFn: mockFetch,
    apiKey: "re_test_key",
    toEmail: "aakriti@example.com",
  });
  assert.deepEqual(ok, { sent: true });
  const parsed = JSON.parse(capturedPayload);
  assert.match(parsed.html, /https:\/\/www\.instagram\.com\/aanya\.tarot\//);
  assert.match(parsed.html, /Aanya &lt;script&gt;/);

  const chatRes = await sendChatNotificationEmail(
    sampleBooking,
    {
      id: "m1",
      bookingId: "2",
      sender: "client",
      body: "Hi <Aakriti> & team!",
      createdAt: "2026-12-28T18:05:00.000Z",
    },
    {
      fetchFn: mockFetch,
      apiKey: "re_test_key",
      toEmail: "aakriti@example.com",
    }
  );
  assert.deepEqual(chatRes, { sent: true });
  const chatParsed = JSON.parse(capturedPayload);
  assert.match(chatParsed.subject, /@aanya\.tarot/);
  assert.match(chatParsed.html, /Hi &lt;Aakriti&gt; &amp; team!/);
});
