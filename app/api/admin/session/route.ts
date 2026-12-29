import { NextRequest } from "next/server";
import { hasValidAdminSession, noStoreJson } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return noStoreJson({
    authenticated: Boolean(process.env.ADMIN_PASSWORD) && hasValidAdminSession(req),
  });
}
