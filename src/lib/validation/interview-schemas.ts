import { z } from "zod";

export const interviewCategorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(60),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a valid hex code")
    .default("#3B82F6"),
});

export const subQuestionSchema = z.object({
  question: z
    .string()
    .trim()
    .min(3, "Sub-question must be at least 3 characters")
    .max(1000),
  answer: z.string().trim().max(25000).optional().default(""),
});

export const createInterviewQuestionSchema = z.object({
  categoryId: z.string().min(1, "Category is required"),
  question: z
    .string()
    .trim()
    .min(3, "Question must be at least 3 characters")
    .max(1000),
  answer: z.string().trim().max(25000).optional().default(""),
  subQuestions: z.array(subQuestionSchema).max(30).optional().default([]),
});

export const updateInterviewQuestionSchema = z.object({
  categoryId: z.string().min(1).optional(),
  question: z.string().trim().min(3).max(1000).optional(),
  answer: z.string().trim().max(25000).optional(),
  subQuestions: z.array(subQuestionSchema).max(30).optional(),
});
