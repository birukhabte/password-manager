import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db/mongoose";
import { InterviewCategory } from "@/lib/db/models/InterviewCategory";
import { InterviewQuestion } from "@/lib/db/models/InterviewQuestion";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid category ID." }, { status: 400 });
    }

    await connectDB();
    const category = await InterviewCategory.findById(id);
    if (!category) {
      return NextResponse.json({ error: "Category not found." }, { status: 404 });
    }
    if (category.isDefault) {
      return NextResponse.json(
        { error: "Default categories cannot be deleted." },
        { status: 400 }
      );
    }

    const linkedCount = await InterviewQuestion.countDocuments({
      categoryId: category._id,
    });
    if (linkedCount > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete category with ${linkedCount} saved question(s). Move or delete them first.`,
        },
        { status: 409 }
      );
    }

    await InterviewCategory.deleteOne({ _id: category._id });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to delete category." },
      { status: 500 }
    );
  }
}

