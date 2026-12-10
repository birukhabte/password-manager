import { describe, it, expect, beforeAll, afterAll } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import {
  InterviewCategory,
  DEFAULT_INTERVIEW_CATEGORIES,
} from "@/lib/db/models/InterviewCategory";
import { InterviewQuestion } from "@/lib/db/models/InterviewQuestion";
import {
  interviewCategorySchema,
  createInterviewQuestionSchema,
} from "@/lib/validation/interview-schemas";

let mongoServer: MongoMemoryServer | null = null;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe("Developer Interview Question Bank", () => {
  it("validates category and question schemas with Zod", () => {
    expect(
      interviewCategorySchema.safeParse({ name: "GraphQL", color: "#EC4899" }).success
    ).toBe(true);
    expect(
      interviewCategorySchema.safeParse({ name: "", color: "invalid" }).success
    ).toBe(false);

    expect(
      createInterviewQuestionSchema.safeParse({
        categoryId: "507f1f77bcf86cd799439011",
        question: "What is the event loop in Node.js?",
        answer: "The event loop handles asynchronous callbacks across phases...",
      }).success
    ).toBe(true);
    expect(
      createInterviewQuestionSchema.safeParse({
        categoryId: "507f1f77bcf86cd799439011",
        question: "Explain React Hooks.",
        answer: "",
        subQuestions: [
          { question: "What is useState?", answer: "Manages local state." },
        ],
      }).success
    ).toBe(true);
    expect(
      createInterviewQuestionSchema.safeParse({
        categoryId: "",
        question: "Hi",
        answer: "",
      }).success
    ).toBe(false);
  });

  it("seeds default categories and supports question CRUD, search, and filtering", async () => {
    await InterviewCategory.insertMany(
      DEFAULT_INTERVIEW_CATEGORIES.map((c) => ({ ...c, isDefault: true }))
    );

    const reactCat = await InterviewCategory.findOne({ name: "React.js" });
    const pgCat = await InterviewCategory.findOne({ name: "PostgreSQL" });
    expect(reactCat).not.toBeNull();
    expect(pgCat).not.toBeNull();

    const q1 = await InterviewQuestion.create({
      categoryId: reactCat!._id,
      question: "How does React Fiber improve rendering?",
      answer: "React Fiber breaks rendering work into incremental units...",
      subQuestions: [
        {
          question: "What is time slicing in React Fiber?",
          answer: "Splitting rendering work across multiple frames.",
        },
      ],
    });
    expect(q1.subQuestions.length).toBe(1);
    await InterviewQuestion.create({
      categoryId: pgCat!._id,
      question: "What is MVCC in PostgreSQL?",
      answer: "Multi-Version Concurrency Control allows readers and writers...",
    });

    const filteredByReact = await InterviewQuestion.find({
      categoryId: reactCat!._id,
    }).populate("categoryId", "name");
    expect(filteredByReact.length).toBe(1);

    const searchByKeyword = await InterviewQuestion.find({
      $or: [{ question: /MVCC/i }, { answer: /MVCC/i }],
    });
    expect(searchByKeyword.length).toBe(1);
    expect(searchByKeyword[0].question).toContain("PostgreSQL");

    await InterviewQuestion.findByIdAndUpdate(q1._id, {
      $set: { answer: "Updated detailed Fiber explanation." },
    });
    const updated = await InterviewQuestion.findById(q1._id);
    expect(updated?.answer).toBe("Updated detailed Fiber explanation.");

    await InterviewQuestion.findByIdAndDelete(q1._id);
    expect(await InterviewQuestion.countDocuments()).toBe(1);
  });
});

