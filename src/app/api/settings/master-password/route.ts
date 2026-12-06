import { NextRequest, NextResponse } from "next/server";
import { User, Vault } from "@/lib/db/models";
import { rotateMasterPasswordSchema } from "@/lib/validation/schemas";
import {
  getAuthenticatedSession,
  verifyCsrfToken,
  verifyAuthKeyServer,
  hashAuthKeyServer,
  logSecurityEvent,
} from "@/lib/auth/server-auth";

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedSession();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!verifyCsrfToken(req, auth.session)) {
      return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = rotateMasterPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid master password update payload." },
        { status: 400 }
      );
    }

    const userWithSecrets = await User.findById(auth.user._id).select(
      "+authHash +authSalt"
    );
    if (!userWithSecrets) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const valid = verifyAuthKeyServer(
      parsed.data.currentAuthKey,
      userWithSecrets.authHash,
      userWithSecrets.authSalt
    );
    if (!valid) {
      return NextResponse.json(
        { error: "Current master password is incorrect." },
        { status: 401 }
      );
    }

    const { hash: authHash, salt: authSalt } = hashAuthKeyServer(
      parsed.data.newAuthKey
    );

    await User.updateOne(
      { _id: auth.user._id },
      {
        $set: {
          authHash,
          authSalt,
          kdfSalt: parsed.data.newKdfSalt,
          kdfParams: parsed.data.newKdfParams,
        },
      }
    );

    await Vault.updateOne(
      { userId: auth.user._id },
      { $set: { encryptedDekByMaster: parsed.data.newEncryptedDekByMaster } }
    );

    await logSecurityEvent({
      userId: auth.user._id,
      eventType: "MASTER_PASSWORD_CHANGED",
      req,
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to change master password." },
      { status: 500 }
    );
  }
}

