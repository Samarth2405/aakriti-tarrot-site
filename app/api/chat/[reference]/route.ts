import { NextRequest } from "next/server";
import {
  addChatMessage,
  getBookingWithTokenByReference,
  listChatMessages,
  shouldSendChatEmailAndStamp,
} from "@/lib/bookings";
import { sendChatNotificationEmail } from "@/lib/email";
import { hasValidAdminSession, hasValidChatSession, noStoreJson } from "@/lib/session";

export const dynamic = "force-dynamic";

async function authorize(req: NextRequest, reference: string) {
  const found = await getBookingWithTokenByReference(reference);
  if (!found) {
    return { ok: false as const, res: noStoreJson({ error: "Booking not found." }, { status: 404 }) };
  }

  const allowed =
    hasValidChatSession(req, found.booking.reference, found.chatToken) ||
    hasValidAdminSession(req);
  if (!allowed) {
    return {
      ok: false as const,
      res: noStoreJson(
        { error: "Please verify your booking reference and Instagram ID to open this chat." },
        { status: 401 }
      ),
    };
  }

  return { ok: true as const, booking: found.booking };
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ reference: string }> }
) {
  const { reference } = await context.params;
  const auth = await authorize(req, reference);
  if (!auth.ok) return auth.res;

  const { booking } = auth;
  const messages = await listChatMessages(booking.id);
  return noStoreJson({
    booking: {
      reference: booking.reference,
      readingName: booking.readingName,
      priceInr: booking.priceInr,
      date: booking.date,
      slotTime: booking.slotTime,
      name: booking.name,
      instagramHandle: booking.instagramHandle ?? booking.contact,
      question: booking.question,
    },
    messages,
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ reference: string }> }
) {
  const { reference } = await context.params;
  const auth = await authorize(req, reference);
  if (!auth.ok) return auth.res;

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

  const message = await addChatMessage(auth.booking.id, "client", body);

  if (await shouldSendChatEmailAndStamp(auth.booking.id)) {
    const mail = await sendChatNotificationEmail(auth.booking, message);
    if (!mail.sent && !mail.skipped) {
      console.error("Chat notification email failed:", mail.error);
    }
  }

  return noStoreJson({ message }, { status: 201 });
}
