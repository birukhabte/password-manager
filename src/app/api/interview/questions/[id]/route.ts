import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db/mongoose";
import { InterviewCategory } from "@/lib/db/models/InterviewCategory";
import { InterviewQuestion } from "@/lib/db/models/InterviewQuestion";
import { updateInterviewQuestionSchema } from "@/lib/validation/interview-schemas";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid question ID." }, { status: 400 });
    }

    const body = await req.json();
    const parsed = updateInterviewQuestionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update payload." },
        { status: 400 }
      );
    }

    await connectDB();

    const updateFields: Record<string, unknown> = {};
    if (parsed.data.question !== undefined) {
      updateFields.question = parsed.data.question;
    }
    if (parsed.data.answer !== undefined) {
      updateFields.answer = parsed.data.answer;
    }
    if (parsed.data.subQuestions !== undefined) {
      updateFields.subQuestions = parsed.data.subQuestions;
    }
    if (parsed.data.categoryId !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(parsed.data.categoryId)) {
        return NextResponse.json({ error: "Invalid category ID." }, { status: 400 });
      }
      const cat = await InterviewCategory.findById(parsed.data.categoryId);
      if (!cat) {
        return NextResponse.json({ error: "Category not found." }, { status: 404 });
      }
      updateFields.categoryId = cat._id;
    }

    const updated = await InterviewQuestion.findByIdAndUpdate(
      id,
      { $set: updateFields },
      { new: true }
    )
      .populate("categoryId", "name color")
      .lean();

    if (!updated) {
      return NextResponse.json({ error: "Question not found." }, { status: 404 });
    }

    const populated = updated.categoryId as unknown as {
      _id: mongoose.Types.ObjectId;
      name: string;
      color: string;
    };

    return NextResponse.json({
      question: {
        id: updated._id.toString(),
        categoryId: populated._id.toString(),
        categoryName: populated.name,
        categoryColor: populated.color,
        question: updated.question,
        answer: updated.answer,
        subQuestions: updated.subQuestions ?? [],
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to update interview question." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid question ID." }, { status: 400 });
    }

    await connectDB();
    const deleted = await InterviewQuestion.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ error: "Question not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to delete interview question." },
      { status: 500 }
    );
  }
}

