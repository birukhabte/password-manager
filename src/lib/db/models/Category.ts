import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface ICategory extends Document {
  userId: Types.ObjectId;
  name: string;
  icon: string;
  color: string;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CategorySchema = new Schema<ICategory>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },
    icon: {
      type: String,
      default: "Folder",
      maxlength: 40,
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

CategorySchema.index({ userId: 1, name: 1 }, { unique: true });

export const Category: Model<ICategory> =
  mongoose.models.Category ||
  mongoose.model<ICategory>("Category", CategorySchema);

export const DEFAULT_CATEGORIES: ReadonlyArray<{
  name: string;
  icon: string;
  color: string;
}> = [
  { name: "Personal", icon: "User", color: "#3B82F6" },
  { name: "Work", icon: "Briefcase", color: "#06B6D4" },
  { name: "Banking", icon: "Landmark", color: "#22C55E" },
  { name: "Social Media", icon: "Share2", color: "#8B5CF6" },
  { name: "Development", icon: "Code2", color: "#F59E0B" },
  { name: "Hosting & Servers", icon: "Server", color: "#EC4899" },
  { name: "Email", icon: "Mail", color: "#14B8A6" },
  { name: "Shopping", icon: "ShoppingBag", color: "#F97316" },
  { name: "Other", icon: "Folder", color: "#94A3B8" },
];

