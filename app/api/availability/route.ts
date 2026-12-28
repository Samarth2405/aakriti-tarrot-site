import { NextRequest, NextResponse } from "next/server";
import {
  TIME_SLOTS,
  formatSlot,
  isBookableDate,
  isSlotInPastIst,
  isValidCalendarDate,
  SITE,
} from "@/lib/config";
import { bookedSlotsForDate, isDemoMode } from "@/lib/bookings";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const date = req.nextUrl.searchParams.get("date") ?? "";
  if (!isValidCalendarDate(date) || !isBookableDate(date)) {
    return NextResponse.json({ error: "Please pick a date within the booking window." }, { status: 400 });
  }
  const booked = new Set(await bookedSlotsForDate(date));
  return NextResponse.json({
    date,
    timezoneLabel: SITE.timezoneLabel,
    demoMode: isDemoMode,
    slots: TIME_SLOTS.map((time) => {
      const isBooked = booked.has(time);
      const isPast = isSlotInPastIst(date, time);
      return {
        time,
        label: formatSlot(time),
        available: !isBooked && !isPast,
        reason: isBooked ? "booked" : isPast ? "past" : null,
      };
    }),
  });
}
