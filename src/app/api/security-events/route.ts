import { NextResponse } from "next/server";
import { SecurityEvent } from "@/lib/db/models";
import { getAuthenticatedSession } from "@/lib/auth/server-auth";

export async function GET() {
  try {
    const auth = await getAuthenticatedSession();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const events = await SecurityEvent.find({ userId: auth.user._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return NextResponse.json({
      events: events.map((ev) => ({
        id: ev._id.toString(),
        eventType: ev.eventType,
        userAgent: ev.userAgent,
        metadata: ev.metadata ?? null,
        createdAt: ev.createdAt.toISOString(),
      })),
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch security events." },
      { status: 500 }
    );
  }
}

