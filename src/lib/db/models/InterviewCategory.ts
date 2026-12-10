import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IInterviewCategory extends Document {
  name: string;
  color: string;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const InterviewCategorySchema = new Schema<IInterviewCategory>(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 60,
    },
    color: {
      type: String,
      default: "#3B82F6",
      maxlength: 20,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

export const InterviewCategory: Model<IInterviewCategory> =
  mongoose.models.InterviewCategory ||
  mongoose.model<IInterviewCategory>(
    "InterviewCategory",
    InterviewCategorySchema
  );

export const DEFAULT_INTERVIEW_CATEGORIES: ReadonlyArray<{
  name: string;
  color: string;
}> = [
  { name: "React.js", color: "#06B6D4" },
  { name: "Node.js", color: "#22C55E" },
  { name: "NestJS", color: "#EF4444" },
  { name: "Express.js", color: "#94A3B8" },
  { name: "PostgreSQL", color: "#3B82F6" },
  { name: "Redis", color: "#F97316" },
  { name: "System Design", color: "#8B5CF6" },
  { name: "Microservices", color: "#EC4899" },
  { name: "Security", color: "#F59E0B" },
  { name: "DevOps", color: "#14B8A6" },
  { name: "TypeScript", color: "#60A5FA" },
  { name: "Other", color: "#64748B" },
];

