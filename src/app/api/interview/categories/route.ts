import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import {
  InterviewCategory,
  DEFAULT_INTERVIEW_CATEGORIES,
} from "@/lib/db/models/InterviewCategory";
import { interviewCategorySchema } from "@/lib/validation/interview-schemas";

async function ensureDefaultCategories() {
  const count = await InterviewCategory.countDocuments();
  if (count === 0) {
    await InterviewCategory.insertMany(
      DEFAULT_INTERVIEW_CATEGORIES.map((c) => ({
        name: c.name,
        color: c.color,
        isDefault: true,
      }))
    );
  }
}

export async function GET() {
  try {
    await connectDB();
    await ensureDefaultCategories();

    const categories = await InterviewCategory.find()
      .sort({ isDefault: -1, name: 1 })
      .lean();

    return NextResponse.json({
      categories: categories.map((c) => ({
        id: c._id.toString(),
        name: c.name,
        color: c.color,
        isDefault: c.isDefault,
      })),
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to load categories." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = interviewCategorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid category data." },
        { status: 400 }
      );
    }

    await connectDB();
    await ensureDefaultCategories();

    const existing = await InterviewCategory.findOne({
      name: { $regex: new RegExp(`^${parsed.data.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") },
    });
    if (existing) {
      return NextResponse.json(
        { error: "A category with this name already exists." },
        { status: 409 }
      );
    }

    const created = await InterviewCategory.create({
      name: parsed.data.name,
      color: parsed.data.color,
      isDefault: false,
    });

    return NextResponse.json(
      {
        category: {
          id: created._id.toString(),
          name: created.name,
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

