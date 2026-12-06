import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { User, Vault } from "@/lib/db/models";
import { loginSchema } from "@/lib/validation/schemas";
import {
  verifyAuthKeyServer,
  decryptServerSecret,
  createSession,
  setSessionCookies,
  logSecurityEvent,
  getClientIp,
} from "@/lib/auth/server-auth";
import { checkRateLimit } from "@/lib/auth/rate-limit";
import { verifySync } from "otplib";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`login:${ip}`, 20, 10 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid credentials format." },
        { status: 400 }
      );
    }

    const { email, authKey, totpCode } = parsed.data;
    await connectDB();

    const user = await User.findOne({ email }).select(
      "+authHash +authSalt +totpSecretEncrypted"
    );

    if (!user) {
      await logSecurityEvent({
        userId: null,
        eventType: "LOGIN_FAILED",
        req,
        metadata: { reason: "unknown_account" },
      });
      return NextResponse.json(
        { error: "Invalid email or master password." },
        { status: 401 }
      );
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const retryAfter = Math.ceil(
        (user.lockedUntil.getTime() - Date.now()) / 1000
      );
      return NextResponse.json(
        {
          error: `Account temporarily locked due to failed attempts. Try again in ${Math.ceil(
            retryAfter / 60
          )} minute(s).`,
        },
        { status: 423 }
      );
    }

    const isValid = verifyAuthKeyServer(authKey, user.authHash, user.authSalt);
    if (!isValid) {
      const nextAttempts = user.failedLoginAttempts + 1;
      const update: { failedLoginAttempts: number; lockedUntil?: Date | null } = {
        failedLoginAttempts: nextAttempts,
      };
      if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
        update.lockedUntil = new Date(Date.now() + LOCKOUT_DURATION_MS);
      }
      await User.updateOne({ _id: user._id }, { $set: update });

      await logSecurityEvent({
        userId: user._id,
        eventType: "LOGIN_FAILED",
        req,
        metadata: { attempts: nextAttempts },
      });

      return NextResponse.json(
        { error: "Invalid email or master password." },
        { status: 401 }
      );
    }

    if (user.totpEnabled && user.totpSecretEncrypted) {
      if (!totpCode) {
        return NextResponse.json(
          { error: "Two-factor authentication code is required.", totpRequired: true },
          { status: 401 }
        );
      }
      const secret = decryptServerSecret(user.totpSecretEncrypted);
      const totpResult = verifySync({ token: totpCode, secret });
      if (!totpResult.valid) {
        await logSecurityEvent({
          userId: user._id,
          eventType: "LOGIN_FAILED",
          req,
          metadata: { reason: "invalid_totp" },
        });
        return NextResponse.json(
          { error: "Invalid two-factor authentication code." },
          { status: 401 }
        );
      }
    }

    await User.updateOne(
      { _id: user._id },
      { $set: { failedLoginAttempts: 0, lockedUntil: null } }
    );

    const vault = await Vault.findOne({ userId: user._id });
    if (!vault) {
      return NextResponse.json(
        { error: "Vault record not found." },
        { status: 500 }
      );
    }

    const { rawToken, rawCsrf, expiresAt } = await createSession(user._id, req);
    await setSessionCookies(rawToken, rawCsrf, expiresAt);

    await logSecurityEvent({
      userId: user._id,
      eventType: "LOGIN_SUCCESS",
      req,
    });

    return NextResponse.json({
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        totpEnabled: user.totpEnabled,
        autoLockMinutes: user.autoLockMinutes,
        clipboardClearSeconds: user.clipboardClearSeconds,
      },
      kdfSalt: user.kdfSalt,
      kdfParams: user.kdfParams,
      vault: {
        encryptedDekByMaster: vault.encryptedDekByMaster,
        vaultVerifier: vault.vaultVerifier,
        version: vault.version,
      },
    });
  } catch (error) {
    console.error("Login error:", error instanceof Error ? error.message : "Unknown");
    return NextResponse.json({ error: "Login failed." }, { status: 500 });
  }
}

