import { NextRequest } from "next/server";
import { clearAdminSessionCookie, noStoreJson } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const res = noStoreJson({ ok: true });
  clearAdminSessionCookie(req, res);
  return res;
}
