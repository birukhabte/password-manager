"use client";

import React, { useEffect } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createInterviewQuestionSchema } from "@/lib/validation/interview-schemas";
import type { z } from "zod";

export interface InterviewCategoryItem {
  id: string;
  name: string;
  color: string;
  isDefault: boolean;
}

export interface SubQuestionItem {
  question: string;
  answer: string;
}

export interface InterviewQuestionItem {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  question: string;
  answer: string;
  subQuestions: SubQuestionItem[];
  createdAt: string;
  updatedAt: string;
}

type FormValues = z.input<typeof createInterviewQuestionSchema>;

interface QuestionFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: InterviewCategoryItem[];
  editingQuestion: InterviewQuestionItem | null;
  onSaved: (message: string) => void;
  onError: (message: string) => void;
}

export function QuestionFormDialog({
  open,
  onOpenChange,
  categories,
  editingQuestion,
  onSaved,
  onError,
}: QuestionFormDialogProps) {
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(createInterviewQuestionSchema),
    defaultValues: {
      categoryId: categories[0]?.id ?? "",
      question: "",
      answer: "",
      subQuestions: [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "subQuestions",
  });

  useEffect(() => {
    if (!open) return;
    if (editingQuestion) {
      reset({
        categoryId: editingQuestion.categoryId,
        question: editingQuestion.question,
        answer: editingQuestion.answer,
        subQuestions: editingQuestion.subQuestions ?? [],
      });
    } else {
      reset({
        categoryId: categories[0]?.id ?? "",
        question: "",
        answer: "",
        subQuestions: [],
      });
    }
  }, [open, editingQuestion, categories, reset]);

  const onSubmit = async (values: FormValues) => {
    try {
      const url = editingQuestion
        ? `/api/interview/questions/${editingQuestion.id}`
        : "/api/interview/questions";
      const method = editingQuestion ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to save question.");
      }

      onSaved(
        editingQuestion
          ? "Question updated successfully."
          : "Question added to your bank."
      );
      onOpenChange(false);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to save question.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader onClose={() => onOpenChange(false)}>
        <h2 className="text-lg font-semibold text-[#F8FAFC]">
          {editingQuestion ? "Edit Interview Question" : "Add Interview Question"}
        </h2>
        <p className="text-xs text-[#94A3B8]">
          Store a main technical question, its answer, and optional follow-up sub-questions.
        </p>
      </DialogHeader>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-4 max-h-[76dvh] overflow-y-auto pr-1"
      >
        <div className="space-y-1.5">
          <Label htmlFor="q-category">Category *</Label>
          <select
            id="q-category"
            {...register("categoryId")}
            className="flex h-10 w-full rounded-lg border border-[#263449] bg-[#0B1120] px-3 py-2 text-sm text-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
          {errors.categoryId && (
            <p className="text-xs text-[#EF4444]">{errors.categoryId.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="q-question">Main Interview Question *</Label>
          <Input
            id="q-question"
            placeholder="e.g., How does React reconciliation work under the hood?"
            {...register("question")}
          />
          {errors.question && (
            <p className="text-xs text-[#EF4444]">{errors.question.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="q-answer">Detailed Answer (Optional)</Label>
          <textarea
            id="q-answer"
            rows={4}
            placeholder="Optional overview or detailed answer (you can also answer via sub-questions below)..."
            {...register("answer")}
            className="flex w-full rounded-lg border border-[#263449] bg-[#0B1120] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] leading-relaxed"
          />
          {errors.answer && (
            <p className="text-xs text-[#EF4444]">{errors.answer.message}</p>
          )}
        </div>

        {/* Sub-questions Section */}
        <div className="space-y-3 pt-2 border-t border-[#263449]">
          <div className="flex items-center justify-between">
            <Label>Follow-up / Sub-Questions ({fields.length})</Label>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => append({ question: "", answer: "" })}
            >
              <Plus className="h-3.5 w-3.5 text-[#06B6D4]" />
              Add Sub-Question
            </Button>
          </div>

          {fields.map((field, index) => (
            <div
              key={field.id}
              className="rounded-lg border border-[#263449] bg-[#0B1120] p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#06B6D4]">
                  Sub-Question #{index + 1}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-[#94A3B8] hover:text-[#EF4444]"
                  onClick={() => remove(index)}
                  title="Remove sub-question"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>

              <div className="space-y-1">
                <Input
                  placeholder="Follow-up question..."
                  {...register(`subQuestions.${index}.question`)}
                />
                {errors.subQuestions?.[index]?.question && (
                  <p className="text-xs text-[#EF4444]">
                    {errors.subQuestions[index]?.question?.message}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <textarea
                  rows={3}
                  placeholder="Follow-up answer..."
                  {...register(`subQuestions.${index}.answer`)}
                  className="flex w-full rounded-lg border border-[#263449] bg-[#111827] px-3 py-2 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
                />
                {errors.subQuestions?.[index]?.answer && (
                  <p className="text-xs text-[#EF4444]">
                    {errors.subQuestions[index]?.answer?.message}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
          <Button
            type="button"
            variant="ghost"
            className="w-full sm:w-auto"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto"
          >
            {isSubmitting
              ? "Saving..."
              : editingQuestion
              ? "Save Changes"
              : "Save Question"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
