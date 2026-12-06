import { NextRequest, NextResponse } from "next/server";
import { User } from "@/lib/db/models";
import {
  getAuthenticatedSession,
  verifyCsrfToken,
  encryptServerSecret,
  decryptServerSecret,
  logSecurityEvent,
} from "@/lib/auth/server-auth";
import { generateSecret, generateURI, verifySync } from "otplib";
import { z } from "zod";

const verifyTotpSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/),
});

/**
 * Generate a new pending TOTP secret (not enabled until verified via PUT).
 */
export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedSession();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!verifyCsrfToken(req, auth.session)) {
      return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 });
    }

    const secret = generateSecret();
    const otpauthUrl = generateURI({
      issuer: "SecureVault",
      label: auth.user.email,
      secret,
    });

    const encrypted = encryptServerSecret(secret);
    await User.updateOne(
      { _id: auth.user._id },
      { $set: { totpSecretEncrypted: encrypted, totpEnabled: false } }
    );

    return NextResponse.json({ secret, otpauthUrl });
  } catch {
    return NextResponse.json(
      { error: "Failed to initialize 2FA." },
      { status: 500 }
    );
  }
}

/**
 * Verify code and enable 2FA.
 */
export async function PUT(req: NextRequest) {
  try {
    const auth = await getAuthenticatedSession();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!verifyCsrfToken(req, auth.session)) {
      return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = verifyTotpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid 6-digit code." }, { status: 400 });
    }

    const user = await User.findById(auth.user._id).select("+totpSecretEncrypted");
    if (!user || !user.totpSecretEncrypted) {
      return NextResponse.json({ error: "2FA setup not initialized." }, { status: 400 });
    }

    const secret = decryptServerSecret(user.totpSecretEncrypted);
    const result = verifySync({ token: parsed.data.code, secret });
    if (!result.valid) {
      return NextResponse.json({ error: "Verification code is incorrect." }, { status: 400 });
    }

    await User.updateOne({ _id: user._id }, { $set: { totpEnabled: true } });
    await logSecurityEvent({
      userId: user._id,
      eventType: "TOTP_ENABLED",
      req,
    });

    return NextResponse.json({ success: true, totpEnabled: true });
  } catch {
    return NextResponse.json({ error: "Failed to enable 2FA." }, { status: 500 });
  }
}

/**
 * Disable 2FA.
 */
export async function DELETE(req: NextRequest) {
  try {
    const auth = await getAuthenticatedSession();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!verifyCsrfToken(req, auth.session)) {
      return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 });
    }

    await User.updateOne(
      { _id: auth.user._id },
      { $set: { totpEnabled: false, totpSecretEncrypted: null } }
    );

    await logSecurityEvent({
      userId: auth.user._id,
      eventType: "TOTP_DISABLED",
      req,
    });

    return NextResponse.json({ success: true, totpEnabled: false });
  } catch {
    return NextResponse.json({ error: "Failed to disable 2FA." }, { status: 500 });
  }
}

