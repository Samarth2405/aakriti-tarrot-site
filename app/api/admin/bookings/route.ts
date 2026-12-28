import { NextRequest, NextResponse } from "next/server";
import { todayInIst } from "@/lib/config";
import { isDemoMode, listUpcomingBookings } from "@/lib/bookings";
import { requireAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const bookings = await listUpcomingBookings(todayInIst());
  return NextResponse.json({ bookings, demoMode: isDemoMode });
}
