import { NextResponse } from "next/server";
import { Vault } from "@/lib/db/models";
import { getAuthenticatedSession } from "@/lib/auth/server-auth";

export async function GET() {
  try {
    const auth = await getAuthenticatedSession();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const vault = await Vault.findOne({ userId: auth.user._id });
    if (!vault) {
      return NextResponse.json({ error: "Vault not found" }, { status: 404 });
    }

    return NextResponse.json({
      user: {
        id: auth.user._id.toString(),
        name: auth.user.name,
        email: auth.user.email,
        totpEnabled: auth.user.totpEnabled,
        autoLockMinutes: auth.user.autoLockMinutes,
        clipboardClearSeconds: auth.user.clipboardClearSeconds,
      },
      kdfSalt: auth.user.kdfSalt,
      kdfParams: auth.user.kdfParams,
      vault: {
        encryptedDekByMaster: vault.encryptedDekByMaster,
        encryptedDekByRecovery: vault.encryptedDekByRecovery,
        vaultVerifier: vault.vaultVerifier,
        version: vault.version,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to load session." },
      { status: 500 }
    );
  }
}

