import { NextRequest, NextResponse } from "next/server";
import { Session } from "@/lib/db/models";
import {
  getAuthenticatedSession,
  clearSessionCookies,
  logSecurityEvent,
  verifyCsrfToken,
} from "@/lib/auth/server-auth";

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedSession();
    if (auth) {
      if (!verifyCsrfToken(req, auth.session)) {
        return NextResponse.json({ error: "Invalid CSRF token." }, { status: 403 });
      }
      await Session.deleteOne({ _id: auth.session._id });
      await logSecurityEvent({
        userId: auth.user._id,
        eventType: "LOGOUT",
        req,
      });
    }
    await clearSessionCookies();
    return NextResponse.json({ success: true });
  } catch {
    await clearSessionCookies();
    return NextResponse.json({ success: true });
  }
}

