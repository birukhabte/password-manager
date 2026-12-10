import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db/mongoose";
import { InterviewCategory } from "@/lib/db/models/InterviewCategory";
import { InterviewQuestion } from "@/lib/db/models/InterviewQuestion";
import { createInterviewQuestionSchema } from "@/lib/validation/interview-schemas";

function serializeQuestion(doc: {
  _id: mongoose.Types.ObjectId;
  categoryId:
    | { _id: mongoose.Types.ObjectId; name: string; color: string }
    | mongoose.Types.ObjectId;
  question: string;
  answer: string;
  subQuestions?: Array<{ question: string; answer: string }>;
  createdAt: Date;
  updatedAt: Date;
}) {
  const populated =
    typeof doc.categoryId === "object" && "name" in doc.categoryId
      ? doc.categoryId
      : null;

  return {
    id: doc._id.toString(),
    categoryId: populated
      ? populated._id.toString()
      : doc.categoryId.toString(),
    categoryName: populated ? populated.name : "Other",
    categoryColor: populated ? populated.color : "#64748B",
    question: doc.question,
    answer: doc.answer ?? "",
    subQuestions: doc.subQuestions ?? [],
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export async function GET(req: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim() ?? "";
    const categoryId = searchParams.get("categoryId")?.trim() ?? "";

    const filter: Record<string, unknown> = {};
    if (categoryId) {
      if (!mongoose.Types.ObjectId.isValid(categoryId)) {
        return NextResponse.json(
          { error: "Invalid category filter." },
          { status: 400 }
        );
      }
      filter.categoryId = new mongoose.Types.ObjectId(categoryId);
    }

    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      filter.$or = [
        { question: regex },
        { answer: regex },
        { "subQuestions.question": regex },
        { "subQuestions.answer": regex },
      ];
    }

    const items = await InterviewQuestion.find(filter)
      .populate("categoryId", "name color")
      .sort({ updatedAt: -1 })
      .lean();

    return NextResponse.json({
      questions: items.map((item) =>
        serializeQuestion(
          item as unknown as Parameters<typeof serializeQuestion>[0]
        )
      ),
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to load interview questions." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createInterviewQuestionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid question payload." },
        { status: 400 }
      );
    }

    if (!mongoose.Types.ObjectId.isValid(parsed.data.categoryId)) {
      return NextResponse.json({ error: "Invalid category ID." }, { status: 400 });
    }

    await connectDB();
    const category = await InterviewCategory.findById(parsed.data.categoryId);
    if (!category) {
      return NextResponse.json({ error: "Category not found." }, { status: 404 });
    }

    const created = await InterviewQuestion.create({
      categoryId: category._id,
      question: parsed.data.question,
      answer: parsed.data.answer,
      subQuestions: parsed.data.subQuestions ?? [],
    });

    return NextResponse.json(
      {
        question: {
          id: created._id.toString(),
          categoryId: category._id.toString(),
          categoryName: category.name,
          categoryColor: category.color,
          question: created.question,
          answer: created.answer,
          subQuestions: created.subQuestions ?? [],
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to create interview question." },
      { status: 500 }
    );
  }
}

