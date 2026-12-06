import { NextRequest, NextResponse } from "next/server";
import { Vault } from "@/lib/db/models";
import {
  getAuthenticatedSession,
  verifyCsrfToken,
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

    await Vault.updateOne(
      { userId: auth.user._id },
      { $set: { lastUnlockedAt: new Date() } }
    );

    await logSecurityEvent({
      userId: auth.user._id,
      eventType: "VAULT_UNLOCKED",
      req,
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to log unlock." }, { status: 500 });
  }
}

