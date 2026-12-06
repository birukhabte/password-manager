import { NextRequest, NextResponse } from "next/server";
import { Category } from "@/lib/db/models";
import { categorySchema } from "@/lib/validation/schemas";
import {
  getAuthenticatedSession,
  verifyCsrfToken,
} from "@/lib/auth/server-auth";

export async function GET() {
  try {
    const auth = await getAuthenticatedSession();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const categories = await Category.find({ userId: auth.user._id })
      .sort({ isDefault: -1, name: 1 })
      .lean();

    return NextResponse.json({
      categories: categories.map((cat) => ({
        id: cat._id.toString(),
        name: cat.name,
        icon: cat.icon,
        color: cat.color,
        isDefault: cat.isDefault,
      })),
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch categories." },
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
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid category data." },
        { status: 400 }
      );
    }

    const existing = await Category.findOne({
      userId: auth.user._id,
      name: parsed.data.name,
    });
    if (existing) {
      return NextResponse.json(
        { error: "A category with this name already exists." },
        { status: 409 }
      );
    }

    const created = await Category.create({
      userId: auth.user._id,
      name: parsed.data.name,
      icon: parsed.data.icon,
      color: parsed.data.color,
      isDefault: false,
    });

    return NextResponse.json(
      {
        category: {
          id: created._id.toString(),
          name: created.name,
          icon: created.icon,
          color: created.color,
          isDefault: created.isDefault,
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to create category." },
      { status: 500 }
    );
  }
}

