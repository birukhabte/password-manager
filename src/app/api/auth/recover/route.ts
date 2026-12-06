import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { User, Vault, Session } from "@/lib/db/models";
import {
  loginChallengeSchema,
  recoverMasterPasswordSchema,
} from "@/lib/validation/schemas";
import {
  verifyAuthKeyServer,
  hashAuthKeyServer,
  logSecurityEvent,
  getClientIp,
} from "@/lib/auth/server-auth";
import { checkRateLimit } from "@/lib/auth/rate-limit";

/**
 * Step 1 of recovery: fetch encryptedDekByRecovery & vaultVerifier for the email.
 */
export async function PUT(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`recover-init:${ip}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json({ error: "Too many requests." }, { status: 429 });
    }

    const body = await req.json();
    const parsed = loginChallengeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid email." }, { status: 400 });
    }

    await connectDB();
    const user = await User.findOne({ email: parsed.data.email });
    if (!user) {
      return NextResponse.json(
        { error: "Account not found." },
        { status: 404 }
      );
    }

    const vault = await Vault.findOne({ userId: user._id });
    if (!vault) {
      return NextResponse.json({ error: "Vault not found." }, { status: 404 });
    }

    return NextResponse.json({
      userId: user._id.toString(),
      encryptedDekByRecovery: vault.encryptedDekByRecovery,
      vaultVerifier: vault.vaultVerifier,
    });
  } catch {
    return NextResponse.json(
      { error: "Recovery initialization failed." },
      { status: 500 }
    );
  }
}

/**
 * Step 2 of recovery: verify recoveryAuthKey and rotate master authHash + encryptedDekByMaster.
 */
export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`recover:${ip}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json({ error: "Too many recovery attempts." }, { status: 429 });
    }

    const body = await req.json();
    const parsed = recoverMasterPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid recovery payload." },
        { status: 400 }
      );
    }

    const {
      email,
      recoveryAuthKey,
      newAuthKey,
      newKdfSalt,
      newKdfParams,
      newEncryptedDekByMaster,
    } = parsed.data;

    await connectDB();
    const user = await User.findOne({ email }).select(
      "+recoveryAuthHash +recoveryAuthSalt"
    );
    if (!user) {
      return NextResponse.json({ error: "Invalid recovery key." }, { status: 401 });
    }

    const validRecovery = verifyAuthKeyServer(
      recoveryAuthKey,
      user.recoveryAuthHash,
      user.recoveryAuthSalt
    );
    if (!validRecovery) {
      await logSecurityEvent({
        userId: user._id,
        eventType: "LOGIN_FAILED",
        req,
        metadata: { reason: "invalid_recovery_key" },
      });
      return NextResponse.json({ error: "Invalid recovery key." }, { status: 401 });
    }

    const { hash: authHash, salt: authSalt } = hashAuthKeyServer(newAuthKey);

    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          authHash,
          authSalt,
          kdfSalt: newKdfSalt,
          kdfParams: newKdfParams,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      }
    );

    await Vault.updateOne(
      { userId: user._id },
      { $set: { encryptedDekByMaster: newEncryptedDekByMaster } }
    );

    // Invalidate all existing sessions
    await Session.deleteMany({ userId: user._id });

    await logSecurityEvent({
      userId: user._id,
      eventType: "RECOVERY_KEY_USED",
      req,
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Account recovery failed." },
      { status: 500 }
    );
  }
}

