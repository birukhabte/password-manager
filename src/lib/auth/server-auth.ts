import crypto from "crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import {
  Session,
  User,
  SecurityEvent,
  type IUser,
  type ISession,
  type SecurityEventType,
} from "@/lib/db/models";
import type { Types } from "mongoose";

export const SESSION_COOKIE_NAME = "sv_session";
export const CSRF_COOKIE_NAME = "sv_csrf";
const SESSION_DURATION_MS = 1000 * 60 * 60 * 24; // 24 hours

function getSessionSecret(): Buffer {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET must be set and at least 32 characters in production.");
    }
    // Development fallback only when env is not yet loaded
    return crypto
      .createHash("sha256")
      .update("securevault-dev-fallback-secret")
      .digest();
  }
  return crypto.createHash("sha256").update(secret).digest();
}

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function hashIp(ip: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(ip)
    .digest("hex")
    .slice(0, 16);
}

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return req.headers.get("x-real-ip") ?? "127.0.0.1";
}

/**
 * Hashes the client-derived authKey on the server using scrypt + per-user random salt.
 */
export function hashAuthKeyServer(
  authKey: string,
  saltHex?: string
): { hash: string; salt: string } {
  const salt = saltHex ?? crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(authKey, salt, 64, {
    N: 16384,
    r: 8,
    p: 1,
  });
  return { hash: derived.toString("hex"), salt };
}

export function verifyAuthKeyServer(
  authKey: string,
  storedHash: string,
  storedSalt: string
): boolean {
  const { hash } = hashAuthKeyServer(authKey, storedSalt);
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(storedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function encryptServerSecret(plaintext: string): {
  ciphertext: string;
  iv: string;
  authTag: string;
} {
  const key = getSessionSecret();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return {
    ciphertext: encrypted.toString("base64"),
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
  };
}

export function decryptServerSecret(secret: {
  ciphertext: string;
  iv: string;
  authTag: string;
}): string {
  const key = getSessionSecret();
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(secret.iv, "base64")
  );
  decipher.setAuthTag(Buffer.from(secret.authTag, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(secret.ciphertext, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export async function createSession(
  userId: Types.ObjectId,
  req: NextRequest
): Promise<{ rawToken: string; rawCsrf: string; expiresAt: Date }> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const rawCsrf = crypto.randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  await Session.create({
    userId,
    tokenHash: sha256Hex(rawToken),
    csrfTokenHash: sha256Hex(rawCsrf),
    expiresAt,
    userAgent: (req.headers.get("user-agent") ?? "unknown").slice(0, 300),
    ipHash: hashIp(getClientIp(req)),
    lastActiveAt: new Date(),
  });

  return { rawToken, rawCsrf, expiresAt };
}

export async function setSessionCookies(
  rawToken: string,
  rawCsrf: string,
  expiresAt: Date
): Promise<void> {
  const cookieStore = await cookies();
  const isProd = process.env.NODE_ENV === "production";

  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    expires: expiresAt,
  });

  cookieStore.set(CSRF_COOKIE_NAME, rawCsrf, {
    httpOnly: false, // Readable by client JS to send in x-csrf-token header (Double Submit Cookie)
    sameSite: "lax",
    secure: isProd,
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookies(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  cookieStore.delete(CSRF_COOKIE_NAME);
}

export async function getAuthenticatedSession(): Promise<{
  user: IUser;
  session: ISession;
} | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  await connectDB();
  const tokenHash = sha256Hex(rawToken);
  const session = await Session.findOne({
    tokenHash,
    expiresAt: { $gt: new Date() },
  });

  if (!session) return null;

  const user = await User.findById(session.userId);
  if (!user) return null;

  // Refresh lastActiveAt asynchronously without blocking
  Session.updateOne(
    { _id: session._id },
    { $set: { lastActiveAt: new Date() } }
  ).catch(() => {});

  return { user, session };
}

export function verifyCsrfToken(req: NextRequest, session: ISession): boolean {
  const headerToken = req.headers.get("x-csrf-token");
  if (!headerToken) return false;
  const headerHash = Buffer.from(sha256Hex(headerToken), "hex");
  const sessionHash = Buffer.from(session.csrfTokenHash, "hex");
  if (headerHash.length !== sessionHash.length) return false;
  return crypto.timingSafeEqual(headerHash, sessionHash);
}

export async function logSecurityEvent(params: {
  userId: Types.ObjectId | null;
  eventType: SecurityEventType;
  req: NextRequest;
  metadata?: Record<string, string | number | boolean>;
}): Promise<void> {
  try {
    await SecurityEvent.create({
      userId: params.userId,
      eventType: params.eventType,
      ipHash: hashIp(getClientIp(params.req)),
      userAgent: (params.req.headers.get("user-agent") ?? "unknown").slice(0, 300),
      metadata: params.metadata,
      createdAt: new Date(),
    });
  } catch {
    // Do not fail primary operations if audit log write fails
  }
}

