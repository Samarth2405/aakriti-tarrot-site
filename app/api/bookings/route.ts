import { NextRequest, NextResponse } from "next/server";
import {
  PLATFORMS,
  TIME_SLOTS,
  getReading,
  isBookableDate,
  isSlotInPastIst,
  isValidCalendarDate,
  todayInIst,
} from "@/lib/config";
import { SlotTakenError, createBooking } from "@/lib/bookings";
import { sendBookingNotificationEmail } from "@/lib/email";

export const dynamic = "force-dynamic";

function bad(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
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
  const contact = String(body.contact ?? "").trim();
  const dobRaw = String(body.dob ?? "").trim();
  const question = String(body.question ?? "").trim();
  const platform = String(body.platform ?? "");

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
    return bad(name.length < 2 ? "Please tell Aakriti your name." : "Please keep your name under 100 characters.");
  }
  if (contact.length < 5 || contact.length > 120) {
    return bad(
      contact.length < 5
        ? "Please add a phone/WhatsApp number or email so Aakriti can reach you."
        : "Please keep your contact details under 120 characters."
    );
  }
  if (question.length < 3 || question.length > 1500) {
    return bad(
      question.length < 3
        ? "Please write your question or what you'd like guidance on."
        : "Please keep your question under 1500 characters."
    );
  }
  if (!(PLATFORMS as readonly string[]).includes(platform)) {
    return bad("Please choose how you'd like to meet: WhatsApp, Google Meet, or Zoom.");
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
    const booking = await createBooking({
      readingId: reading.id,
      readingName: reading.name,
      priceInr: reading.priceInr,
      date,
      slotTime,
      name,
      contact,
      dob,
      question,
      platform,
    });
    const emailResult = await sendBookingNotificationEmail(booking);
    if (!emailResult.sent && !emailResult.skipped) {
      console.error("Booking notification email failed:", emailResult.error);
    }
    return NextResponse.json({ booking }, { status: 201 });
  } catch (err) {
    if (err instanceof SlotTakenError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    console.error("Booking failed:", err);
    return NextResponse.json(
      { error: "Your booking couldn't be saved just now. Please try again, or DM Aakriti on Instagram." },
      { status: 500 }
    );
  }
}
