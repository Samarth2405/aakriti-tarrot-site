import { NextRequest } from "next/server";
import { verifyAdminPassword } from "@/lib/admin";
import {
  checkRateLimit,
  clearRateLimitFailures,
  getClientIp,
  recordRateLimitFailure,
} from "@/lib/rate-limit";
import { noStoreJson, setAdminSessionCookie } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = checkRateLimit("admin-login", ip, 10, 15 * 60 * 1000);
  if (!limit.allowed) {
    return noStoreJson(
      { error: `Too many sign-in attempts. Try again in ${limit.retryAfterSec} seconds.` },
      { status: 429 }
    );
  }

  let password = "";
  try {
    const body = (await req.json()) as { password?: unknown };
    password = String(body.password ?? "");
  } catch {
    return noStoreJson({ error: "Please enter your password." }, { status: 400 });
  }

  const check = verifyAdminPassword(password);
  if (!check.ok) {
    if (check.status === 401) {
      recordRateLimitFailure("admin-login", ip, 15 * 60 * 1000);
    }
    return noStoreJson({ error: check.error }, { status: check.status });
  }

  clearRateLimitFailures("admin-login", ip);
  const res = noStoreJson({ ok: true });
  setAdminSessionCookie(req, res);
  return res;
}
