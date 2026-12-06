import { NextRequest, NextResponse } from "next/server";
import { User } from "@/lib/db/models";
import { updateSettingsSchema } from "@/lib/validation/schemas";
import {
  getAuthenticatedSession,
  verifyCsrfToken,
} from "@/lib/auth/server-auth";

export async function PATCH(req: NextRequest) {
  try {
    const auth = await getAuthenticatedSession();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!verifyCsrfToken(req, auth.session)) {
      return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = updateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid settings data." },
        { status: 400 }
      );
    }

    const updated = await User.findByIdAndUpdate(
      auth.user._id,
      { $set: parsed.data },
      { new: true }
    );

    if (!updated) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    return NextResponse.json({
      user: {
        id: updated._id.toString(),
        name: updated.name,
        email: updated.email,
        totpEnabled: updated.totpEnabled,
        autoLockMinutes: updated.autoLockMinutes,
        clipboardClearSeconds: updated.clipboardClearSeconds,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to update settings." },
      { status: 500 }
    );
  }
}

