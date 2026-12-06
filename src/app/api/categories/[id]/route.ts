import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { Category, CredentialMetadata, SecureNote } from "@/lib/db/models";
import {
  getAuthenticatedSession,
  verifyCsrfToken,
} from "@/lib/auth/server-auth";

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
      return NextResponse.json({ error: "Invalid category ID." }, { status: 400 });
    }

    const category = await Category.findOne({ _id: id, userId: auth.user._id });
    if (!category) {
      return NextResponse.json({ error: "Category not found." }, { status: 404 });
    }
    if (category.isDefault) {
      return NextResponse.json(
        { error: "Default categories cannot be deleted." },
        { status: 400 }
      );
    }

    await CredentialMetadata.updateMany(
      { userId: auth.user._id, categoryId: category._id },
      { $set: { categoryId: null } }
    );
    await SecureNote.updateMany(
      { userId: auth.user._id, categoryId: category._id },
      { $set: { categoryId: null } }
    );
    await Category.deleteOne({ _id: category._id, userId: auth.user._id });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to delete category." },
      { status: 500 }
    );
  }
}

