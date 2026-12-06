import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import {
  User,
  Vault,
  Category,
  DEFAULT_CATEGORIES,
} from "@/lib/db/models";
import { registerSchema } from "@/lib/validation/schemas";
import {
  hashAuthKeyServer,
  createSession,
  setSessionCookies,
  logSecurityEvent,
  getClientIp,
} from "@/lib/auth/server-auth";
import { checkRateLimit } from "@/lib/auth/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`register:${ip}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const {
      name,
      email,
      authKey,
      recoveryAuthKey,
      kdfSalt,
      kdfParams,
      encryptedDekByMaster,
      encryptedDekByRecovery,
      vaultVerifier,
    } = parsed.data;

    await connectDB();

    const existing = await User.findOne({ email });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const { hash: authHash, salt: authSalt } = hashAuthKeyServer(authKey);
    const { hash: recoveryAuthHash, salt: recoveryAuthSalt } =
      hashAuthKeyServer(recoveryAuthKey);

    const user = await User.create({
      name,
      email,
      authHash,
      authSalt,
      recoveryAuthHash,
      recoveryAuthSalt,
      kdfSalt,
      kdfParams,
    });

    await Vault.create({
      userId: user._id,
      encryptedDekByMaster,
      encryptedDekByRecovery,
      vaultVerifier,
      version: 1,
    });

    await Category.insertMany(
      DEFAULT_CATEGORIES.map((cat) => ({
        userId: user._id,
        name: cat.name,
        icon: cat.icon,
        color: cat.color,
        isDefault: true,
      }))
    );

    const { rawToken, rawCsrf, expiresAt } = await createSession(user._id, req);
    await setSessionCookies(rawToken, rawCsrf, expiresAt);

    await logSecurityEvent({
      userId: user._id,
      eventType: "ACCOUNT_CREATED",
      req,
    });
    await logSecurityEvent({
      userId: user._id,
      eventType: "VAULT_CREATED",
      req,
    });

    return NextResponse.json(
      {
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
          encryptedDekByMaster,
          vaultVerifier,
          version: 1,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Registration error:", error instanceof Error ? error.message : "Unknown");
    return NextResponse.json(
      { error: "Failed to create account." },
      { status: 500 }
    );
  }
}

