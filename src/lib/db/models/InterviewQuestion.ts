import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface ISubQuestion {
  question: string;
  answer: string;
}

export interface IInterviewQuestion extends Document {
  categoryId: Types.ObjectId;
  question: string;
  answer: string;
  subQuestions: ISubQuestion[];
  createdAt: Date;
  updatedAt: Date;
}

const SubQuestionSchema = new Schema<ISubQuestion>(
  {
    question: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    answer: {
      type: String,
      required: false,
      default: "",
      trim: true,
      maxlength: 25000,
    },
  },
  { _id: false }
);

const InterviewQuestionSchema = new Schema<IInterviewQuestion>(
  {
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "InterviewCategory",
      required: true,
      index: true,
    },
    question: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    answer: {
      type: String,
      required: false,
      default: "",
      trim: true,
      maxlength: 25000,
    },
    subQuestions: {
      type: [SubQuestionSchema],
      default: [],
    },
  },
  { timestamps: true }
);

InterviewQuestionSchema.index({ updatedAt: -1 });

// In Next.js dev mode, clear stale cached model if schema was updated
const existingModel = mongoose.models.InterviewQuestion;
if (
  existingModel &&
  (!existingModel.schema.path("subQuestions") ||
    existingModel.schema.path("answer")?.isRequired)
) {
  delete mongoose.models.InterviewQuestion;
}

export const InterviewQuestion: Model<IInterviewQuestion> =
  mongoose.models.InterviewQuestion ||
  mongoose.model<IInterviewQuestion>(
    "InterviewQuestion",
    InterviewQuestionSchema
  );
