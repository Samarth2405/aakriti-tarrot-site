import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export const ADMIN_COOKIE = "tba_admin_session";
export const CHAT_COOKIE = "tba_chat_session";

const ADMIN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const CHAT_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

const globalSecretStore = globalThis as unknown as { __tbaProcessSecret?: string };

function getProcessFallbackSecret(): string {
  if (!globalSecretStore.__tbaProcessSecret) {
    globalSecretStore.__tbaProcessSecret = crypto.randomBytes(32).toString("hex");
  }
  return globalSecretStore.__tbaProcessSecret;
}

function getAdminSigningKey(): Buffer | null {
  const base = process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD;
  if (!base) return null;
  return crypto.createHash("sha256").update(`tba-admin-v1:${base}`).digest();
}

function getChatSigningKey(): Buffer {
  const base =
    process.env.SESSION_SECRET ||
    process.env.ADMIN_PASSWORD ||
    process.env.DATABASE_URL ||
    getProcessFallbackSecret();
  return crypto.createHash("sha256").update(`tba-chat-v1:${base}`).digest();
}

function isSecureRequest(req: NextRequest): boolean {
  const proto = req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol;
  return proto.startsWith("https");
}

function signPayload(payload: object, key: Buffer): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", key).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function verifyPayload<T extends { exp?: number }>(token: string | undefined, key: Buffer | null): T | null {
  if (!token || !key) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!body || !sig) return null;

  const expected = crypto.createHmac("sha256", key).update(body).digest("base64url");
  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T;
    if (!parsed || typeof parsed.exp !== "number" || parsed.exp <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function tokenDigest(chatToken: string): string {
  return crypto.createHash("sha256").update(chatToken).digest("hex").slice(0, 20);
}

export function noStoreJson(body: unknown, init?: ResponseInit): NextResponse {
  const res = NextResponse.json(body, init);
  res.headers.set("Cache-Control", "no-store, private, max-age=0");
  res.headers.set("Pragma", "no-cache");
  return res;
}

/* ── Admin HttpOnly session cookie ─────────────────────────────────── */

interface AdminTokenPayload {
  role: "admin";
  exp: number;
}

export function setAdminSessionCookie(req: NextRequest, res: NextResponse): void {
  const key = getAdminSigningKey();
  if (!key) return;
  const value = signPayload({ role: "admin", exp: Date.now() + ADMIN_TTL_MS }, key);
  res.cookies.set(ADMIN_COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(req),
    path: "/",
    maxAge: Math.floor(ADMIN_TTL_MS / 1000),
  });
}

export function clearAdminSessionCookie(req: NextRequest, res: NextResponse): void {
  res.cookies.set(ADMIN_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(req),
    path: "/",
    maxAge: 0,
  });
}

export function hasValidAdminSession(req: NextRequest): boolean {
  const raw = req.cookies.get(ADMIN_COOKIE)?.value;
  const parsed = verifyPayload<AdminTokenPayload>(raw, getAdminSigningKey());
  return parsed?.role === "admin";
}

/* ── Client chat HttpOnly session cookie ───────────────────────────── */

interface ChatCookiePayload {
  rooms: Array<{ ref: string; h: string }>;
  exp: number;
}

export function addBookingToChatCookie(
  req: NextRequest,
  res: NextResponse,
  reference: string,
  chatToken: string
): void {
  const key = getChatSigningKey();
  const existing = verifyPayload<ChatCookiePayload>(req.cookies.get(CHAT_COOKIE)?.value, key);
  const normRef = reference.toUpperCase();
  const digest = tokenDigest(chatToken);

  const filtered = (existing?.rooms ?? []).filter((r) => r.ref !== normRef);
  const rooms = [...filtered, { ref: normRef, h: digest }].slice(-8);

  const value = signPayload({ rooms, exp: Date.now() + CHAT_TTL_MS }, key);
  res.cookies.set(CHAT_COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(req),
    path: "/",
    maxAge: Math.floor(CHAT_TTL_MS / 1000),
  });
}

export function hasValidChatSession(
  req: NextRequest,
  reference: string,
  chatToken: string
): boolean {
  const raw = req.cookies.get(CHAT_COOKIE)?.value;
  const parsed = verifyPayload<ChatCookiePayload>(raw, getChatSigningKey());
  if (!parsed || !Array.isArray(parsed.rooms)) return false;

  const normRef = reference.toUpperCase();
  const match = parsed.rooms.find((r) => r.ref === normRef);
  if (!match || typeof match.h !== "string") return false;

  const actual = Buffer.from(match.h, "utf8");
  const expected = Buffer.from(tokenDigest(chatToken), "utf8");
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}
