import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { hasValidAdminSession, noStoreJson } from "./session";

export function verifyAdminPassword(
  given: string
): { ok: true } | { ok: false; status: 503 | 401; error: string } {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) {
    return {
      ok: false,
      status: 503,
      error: "ADMIN_PASSWORD is not set on the server. Add it in your environment variables.",
    };
  }
  const givenDigest = crypto.createHash("sha256").update(given).digest();
  const expectedDigest = crypto.createHash("sha256").update(expected).digest();
  if (!crypto.timingSafeEqual(givenDigest, expectedDigest)) {
    return { ok: false, status: 401, error: "That password isn't right." };
  }
  return { ok: true };
}

/**
 * Admin guard: checks the HttpOnly signed session cookie.
 * Never exposes or compares passwords in repeated client headers.
 */
export function requireAdmin(req: NextRequest): NextResponse | null {
  if (!process.env.ADMIN_PASSWORD) {
    return noStoreJson(
      { error: "ADMIN_PASSWORD is not set on the server. Add it in your environment variables." },
      { status: 503 }
    );
  }
  if (!hasValidAdminSession(req)) {
    return noStoreJson({ error: "Please sign in to view bookings." }, { status: 401 });
  }
  return null;
}
