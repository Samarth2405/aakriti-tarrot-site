import { NextRequest, NextResponse } from "next/server";
import { cancelBooking } from "@/lib/bookings";
import { requireAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  let id = "";
  try {
    id = String((await req.json()).id ?? "");
  } catch {
    /* handled below */
  }
  if (!id) return NextResponse.json({ error: "Missing booking id." }, { status: 400 });
  const cancelled = await cancelBooking(id);
  if (!cancelled) {
    return NextResponse.json({ error: "That booking is already cancelled or doesn't exist." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
