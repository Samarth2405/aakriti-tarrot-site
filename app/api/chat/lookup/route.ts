import { NextRequest } from "next/server";
import { isValidInstagramHandle, normalizeInstagramHandle } from "@/lib/config";
import { lookupBookingForChat } from "@/lib/bookings";
import {
  checkRateLimit,
  clearRateLimitFailures,
  getClientIp,
  recordRateLimitFailure,
} from "@/lib/rate-limit";
import { addBookingToChatCookie, noStoreJson } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = checkRateLimit("chat-lookup", ip, 12, 15 * 60 * 1000);
  if (!limit.allowed) {
    return noStoreJson(
      { error: `Too many lookup attempts. Try again in ${limit.retryAfterSec} seconds.` },
      { status: 429 }
    );
  }

  let reference = "";
  let rawHandle = "";
  try {
    const body = (await req.json()) as { reference?: unknown; instagramHandle?: unknown };
    reference = String(body.reference ?? "").trim().toUpperCase();
    rawHandle = String(body.instagramHandle ?? "").trim();
  } catch {
    return noStoreJson({ error: "Please enter your booking reference and Instagram ID." }, { status: 400 });
  }

  const instagramHandle = normalizeInstagramHandle(rawHandle);
  if (!/^TBA-[A-Z0-9]{4,8}$/.test(reference) || !isValidInstagramHandle(instagramHandle)) {
    recordRateLimitFailure("chat-lookup", ip, 15 * 60 * 1000);
    return noStoreJson(
      { error: "Please check your booking reference (like TBA-K7QX2) and Instagram ID." },
      { status: 400 }
    );
  }

  const match = await lookupBookingForChat(reference, instagramHandle);
  if (!match) {
    recordRateLimitFailure("chat-lookup", ip, 15 * 60 * 1000);
    return noStoreJson(
      { error: "No active booking matched that reference and Instagram ID." },
      { status: 404 }
    );
  }

  clearRateLimitFailures("chat-lookup", ip);
  const res = noStoreJson({ chatPath: `/chat/${match.reference}` });
  addBookingToChatCookie(req, res, match.reference, match.chatToken);
  return res;
}
