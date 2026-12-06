import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { CredentialMetadata, Category } from "@/lib/db/models";
import { createCredentialSchema } from "@/lib/validation/schemas";
import {
  getAuthenticatedSession,
  verifyCsrfToken,
  logSecurityEvent,
} from "@/lib/auth/server-auth";

export async function GET() {
  try {
    const auth = await getAuthenticatedSession();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const items = await CredentialMetadata.find({ userId: auth.user._id })
      .sort({ updatedAt: -1 })
      .lean();

    return NextResponse.json({
      credentials: items.map((item) => ({
        id: item._id.toString(),
        categoryId: item.categoryId ? item.categoryId.toString() : null,
        isFavorite: item.isFavorite,
        encryptedPayload: item.encryptedPayload,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      })),
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch credentials." },
      { status: 500 }
    );
  }
}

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
    const parsed = createCredentialSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid credential payload." },
        { status: 400 }
      );
    }

    let categoryObjectId: mongoose.Types.ObjectId | null = null;
    if (parsed.data.categoryId) {
      if (!mongoose.Types.ObjectId.isValid(parsed.data.categoryId)) {
        return NextResponse.json({ error: "Invalid category ID." }, { status: 400 });
      }
      const cat = await Category.findOne({
        _id: parsed.data.categoryId,
        userId: auth.user._id,
      });
      if (!cat) {
        return NextResponse.json({ error: "Category not found." }, { status: 404 });
      }
      categoryObjectId = cat._id;
    }

    const created = await CredentialMetadata.create({
      userId: auth.user._id,
      categoryId: categoryObjectId,
      isFavorite: parsed.data.isFavorite ?? false,
      encryptedPayload: parsed.data.encryptedPayload,
    });

    await logSecurityEvent({
      userId: auth.user._id,
      eventType: "CREDENTIAL_CREATED",
      req,
    });

    return NextResponse.json(
      {
        credential: {
          id: created._id.toString(),
          categoryId: created.categoryId ? created.categoryId.toString() : null,
          isFavorite: created.isFavorite,
          encryptedPayload: created.encryptedPayload,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to create credential." },
      { status: 500 }
    );
  }
}

