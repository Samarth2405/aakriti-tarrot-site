import { NextRequest } from "next/server";
import { cancelBooking } from "@/lib/bookings";
import { requireAdmin } from "@/lib/admin";
import { noStoreJson } from "@/lib/session";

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
  if (!id) return noStoreJson({ error: "Missing booking id." }, { status: 400 });
  const cancelled = await cancelBooking(id);
  if (!cancelled) {
    return noStoreJson(
      { error: "That booking is already cancelled or doesn't exist." },
      { status: 404 }
    );
  }
  return noStoreJson({ ok: true });
}
