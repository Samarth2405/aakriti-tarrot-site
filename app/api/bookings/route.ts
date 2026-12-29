import { NextRequest } from "next/server";
import {
  TIME_SLOTS,
  getReading,
  isBookableDate,
  isSlotInPastIst,
  isValidCalendarDate,
  isValidInstagramHandle,
  normalizeInstagramHandle,
  todayInIst,
} from "@/lib/config";
import { SlotTakenError, createBooking } from "@/lib/bookings";
import { sendBookingNotificationEmail } from "@/lib/email";
import { addBookingToChatCookie, noStoreJson } from "@/lib/session";

export const dynamic = "force-dynamic";

function bad(message: string) {
  return noStoreJson({ error: message }, { status: 400 });
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return bad("Something went wrong reading your booking. Please try again.");
  }

  const readingId = String(body.readingId ?? "");
  const date = String(body.date ?? "");
  const slotTime = String(body.slotTime ?? "");
  const name = String(body.name ?? "").trim();
  const rawHandle = String(body.instagramHandle ?? body.contact ?? "").trim();
  const instagramHandle = normalizeInstagramHandle(rawHandle);
  const dobRaw = String(body.dob ?? "").trim();
  const question = String(body.question ?? "").trim();

  const reading = getReading(readingId);
  if (!reading) return bad("Please choose a reading.");
  if (!isValidCalendarDate(date) || !isBookableDate(date)) {
    return bad("Please pick a date within the booking window.");
  }
  if (!TIME_SLOTS.includes(slotTime)) return bad("Please pick one of the available time slots.");
  if (isSlotInPastIst(date, slotTime)) {
    return bad("That time slot has already passed for today. Please choose an upcoming time.");
  }
  if (name.length < 2 || name.length > 100) {
    return bad(
      name.length < 2 ? "Please tell Aakriti your name." : "Please keep your name under 100 characters."
    );
  }
  if (!instagramHandle || !isValidInstagramHandle(instagramHandle)) {
    return bad("Please enter a valid Instagram username (for example @ananya).");
  }
  if (question.length > 1500) {
    return bad("Please keep your question under 1500 characters.");
  }

  let dob: string | null = null;
  if (dobRaw) {
    if (!isValidCalendarDate(dobRaw) || dobRaw < "1900-01-01" || dobRaw > todayInIst()) {
      return bad("That date of birth doesn't look right.");
    }
    dob = dobRaw;
  }
  if (reading.requiresDob && !dob) {
    return bad("Numerology needs your date of birth — please add it.");
  }

  try {
    const { booking, chatToken } = await createBooking({
      readingId: reading.id,
      readingName: reading.name,
      priceInr: reading.priceInr,
      date,
      slotTime,
      name,
      contact: instagramHandle,
      instagramHandle,
      dob,
      question,
      platform: "Live chat",
    });

    const emailResult = await sendBookingNotificationEmail(booking);
    if (!emailResult.sent && !emailResult.skipped) {
      console.error("Booking notification email failed:", emailResult.error);
    }

    const res = noStoreJson(
      {
        booking,
        chatPath: `/chat/${booking.reference}`,
      },
      { status: 201 }
    );
    addBookingToChatCookie(req, res, booking.reference, chatToken);
    return res;
  } catch (err) {
    if (err instanceof SlotTakenError) {
      return noStoreJson({ error: err.message }, { status: 409 });
    }
    console.error("Booking creation error:", err instanceof Error ? err.message : "unknown");
    return noStoreJson(
      { error: "Your booking couldn't be saved just now. Please try again, or DM Aakriti on Instagram." },
      { status: 500 }
    );
  }
}
