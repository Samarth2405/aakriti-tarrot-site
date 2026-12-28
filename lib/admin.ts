import { NextRequest, NextResponse } from "next/server";

/**
 * Admin guard: the /admin page sends the password as an
 * `x-admin-password` header; it must match ADMIN_PASSWORD.
 * Simple by design for a one-person business — use a long password.
 */
export function requireAdmin(req: NextRequest): NextResponse | null {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) {
    return NextResponse.json(
      { error: "ADMIN_PASSWORD is not set on the server. Add it in your environment variables." },
      { status: 503 }
    );
  }
  const given = req.headers.get("x-admin-password") ?? "";
  if (given !== expected) {
    return NextResponse.json({ error: "That password isn't right." }, { status: 401 });
  }
  return null;
}
