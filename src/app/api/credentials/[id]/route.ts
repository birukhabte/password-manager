import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { CredentialMetadata, Category } from "@/lib/db/models";
import { updateCredentialSchema } from "@/lib/validation/schemas";
import {
  getAuthenticatedSession,
  verifyCsrfToken,
  logSecurityEvent,
} from "@/lib/auth/server-auth";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthenticatedSession();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!verifyCsrfToken(req, auth.session)) {
      return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 });
    }

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid credential ID." }, { status: 400 });
    }

    const body = await req.json();
    const parsed = updateCredentialSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
    }

    const updateFields: Record<string, unknown> = {};
    if (parsed.data.isFavorite !== undefined) {
      updateFields.isFavorite = parsed.data.isFavorite;
    }
    if (parsed.data.encryptedPayload !== undefined) {
      updateFields.encryptedPayload = parsed.data.encryptedPayload;
    }
    if (parsed.data.categoryId !== undefined) {
      if (parsed.data.categoryId === null) {
        updateFields.categoryId = null;
      } else {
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
        updateFields.categoryId = cat._id;
      }
    }

    const updated = await CredentialMetadata.findOneAndUpdate(
      { _id: id, userId: auth.user._id },
      { $set: updateFields },
      { new: true }
    );

    if (!updated) {
      return NextResponse.json({ error: "Credential not found." }, { status: 404 });
    }

    await logSecurityEvent({
      userId: auth.user._id,
      eventType: "CREDENTIAL_UPDATED",
      req,
    });

    return NextResponse.json({
      credential: {
        id: updated._id.toString(),
        categoryId: updated.categoryId ? updated.categoryId.toString() : null,
        isFavorite: updated.isFavorite,
        encryptedPayload: updated.encryptedPayload,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to update credential." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthenticatedSession();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!verifyCsrfToken(req, auth.session)) {
      return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 });
    }

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid credential ID." }, { status: 400 });
    }

    const deleted = await CredentialMetadata.findOneAndDelete({
      _id: id,
      userId: auth.user._id,
    });
    if (!deleted) {
      return NextResponse.json({ error: "Credential not found." }, { status: 404 });
    }

    await logSecurityEvent({
      userId: auth.user._id,
      eventType: "CREDENTIAL_DELETED",
      req,
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to delete credential." },
      { status: 500 }
    );
  }
}

