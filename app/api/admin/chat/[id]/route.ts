import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { addChatMessage, getBookingById, listChatMessages, markAdminRead } from "@/lib/bookings";
import { noStoreJson } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { id } = await context.params;
  const booking = await getBookingById(id);
  if (!booking) {
    return noStoreJson({ error: "Booking not found." }, { status: 404 });
  }
  await markAdminRead(booking.id);
  const messages = await listChatMessages(booking.id);
  return noStoreJson({ booking, messages });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { id } = await context.params;
  const booking = await getBookingById(id);
  if (!booking) {
    return noStoreJson({ error: "Booking not found." }, { status: 404 });
  }

  let body = "";
  try {
    const parsed = (await req.json()) as { body?: unknown };
    body = String(parsed.body ?? "").trim();
  } catch {
    return noStoreJson({ error: "Could not read your message." }, { status: 400 });
  }

  if (body.length < 1 || body.length > 2000) {
    return noStoreJson(
      { error: body.length < 1 ? "Please type a message first." : "Keep messages under 2000 characters." },
      { status: 400 }
    );
  }

  const message = await addChatMessage(booking.id, "aakriti", body);
  return noStoreJson({ message }, { status: 201 });
}
