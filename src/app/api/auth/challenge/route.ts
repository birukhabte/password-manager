import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { User } from "@/lib/db/models";
import { loginChallengeSchema } from "@/lib/validation/schemas";
import { checkRateLimit } from "@/lib/auth/rate-limit";
import { getClientIp } from "@/lib/auth/server-auth";

const DEFAULT_KDF_PARAMS = {
  memorySize: 65536,
  iterations: 3,
  parallelism: 1,
  hashLength: 32,
};

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`challenge:${ip}`, 30, 5 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please slow down." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = loginChallengeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid email" }, { status: 400 });
    }

    await connectDB();
    const user = await User.findOne({ email: parsed.data.email }).select(
      "kdfSalt kdfParams totpEnabled"
    );

    if (!user) {
      // Return deterministic dummy salt to prevent email enumeration
      const dummySalt = crypto
        .createHmac("sha256", process.env.SESSION_SECRET || "securevault-dummy")
        .update(parsed.data.email)
        .digest()
        .subarray(0, 16)
        .toString("base64");

      return NextResponse.json({
        kdfSalt: dummySalt,
        kdfParams: DEFAULT_KDF_PARAMS,
        totpRequired: false,
      });
    }

    return NextResponse.json({
      kdfSalt: user.kdfSalt,
      kdfParams: user.kdfParams,
      totpRequired: user.totpEnabled,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to generate login challenge." },
      { status: 500 }
    );
  }
}

