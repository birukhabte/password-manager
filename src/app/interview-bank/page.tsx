"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Plus,
  Search,
  FolderKanban,
  ChevronDown,
  ChevronUp,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertCircle,
  X,
  Layers,
  HelpCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import {
  QuestionFormDialog,
  type InterviewCategoryItem,
  type InterviewQuestionItem,
} from "@/components/interview/question-form-dialog";
import { CategoryDialog } from "@/components/interview/category-dialog";

export default function InterviewBankPage() {
  const [categories, setCategories] = useState<InterviewCategoryItem[]>([]);
  const [questions, setQuestions] = useState<InterviewQuestionItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("");
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [expandedSubIds, setExpandedSubIds] = useState<Set<string>>(new Set());

  const [questionDialogOpen, setQuestionDialogOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] =
    useState<InterviewQuestionItem | null>(null);
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] =
    useState<InterviewQuestionItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const showToast = useCallback(
    (type: "success" | "error", message: string) => {
      setToast({ type, message });
      setTimeout(() => {
        setToast((prev) => (prev?.message === message ? null : prev));
      }, 4000);
    },
    []
  );

  const loadData = useCallback(async () => {
    try {
      const [catRes, qRes] = await Promise.all([
        fetch("/api/interview/categories"),
        fetch("/api/interview/questions"),
      ]);
      if (!catRes.ok || !qRes.ok) {
        throw new Error("Failed to load interview bank data.");
      }
      const catData = await catRes.json();
      const qData = await qRes.json();
      setCategories(catData.categories ?? []);
      setQuestions(qData.questions ?? []);
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Failed to load data."
      );
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/interview/categories"),
      fetch("/api/interview/questions"),
    ])
      .then(async ([catRes, qRes]) => {
        if (!catRes.ok || !qRes.ok) {
          throw new Error("Failed to load interview bank data.");
        }
        const [catData, qData] = await Promise.all([catRes.json(), qRes.json()]);
        if (cancelled) return;
        setCategories(catData.categories ?? []);
        setQuestions(qData.questions ?? []);
      })
      .catch((err) => {
        if (cancelled) return;
        showToast(
          "error",
          err instanceof Error ? err.message : "Failed to load data."
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [showToast]);

  const filteredQuestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return questions.filter((item) => {
      if (selectedCategoryId && item.categoryId !== selectedCategoryId) {
        return false;
      }
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.categoryName.toLowerCase().includes(q) ||
        (item.subQuestions ?? []).some(
          (sq) =>
            sq.question.toLowerCase().includes(q) ||
            sq.answer.toLowerCase().includes(q)
        )
      );
    });
  }, [questions, search, selectedCategoryId]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const q of questions) {
      counts.set(q.categoryId, (counts.get(q.categoryId) ?? 0) + 1);
    }
    return counts;
  }, [questions]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSubExpand = (subKey: string) => {
    setExpandedSubIds((prev) => {
      const next = new Set(prev);
      if (next.has(subKey)) next.delete(subKey);
      else next.add(subKey);
      return next;
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/interview/questions/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete question.");
      }
      setDeleteTarget(null);
      await loadData();
      showToast("success", "Question deleted.");
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Failed to delete question."
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1120] text-[#F8FAFC] flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-[#263449] bg-[#0F172A]/95 backdrop-blur-sm">
        <div className="mx-auto flex min-h-14 sm:h-16 w-full max-w-[1600px] items-center justify-between px-3 sm:px-6 lg:px-10 py-2 sm:py-0 gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg bg-[#3B82F6]/15 border border-[#3B82F6]/30 text-[#3B82F6]">
              <BookOpen className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-semibold tracking-tight text-[#F8FAFC] truncate">
                Developer Interview Bank
              </h1>
              <p className="text-xs text-[#94A3B8] hidden sm:block">
                Organize technical questions &amp; answers by stack
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <Link href="/" className="hidden md:inline-block">
              <Button variant="ghost" size="sm">
                SecureVault
              </Button>
            </Link>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setCategoryDialogOpen(true)}
              aria-label="Manage categories"
            >
              <FolderKanban className="h-4 w-4 text-[#06B6D4]" />
              <span className="hidden sm:inline">Categories</span>
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setEditingQuestion(null);
                setQuestionDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              <span className="sm:hidden">Add</span>
              <span className="hidden sm:inline">Add Question</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-[1600px] px-3 sm:px-6 lg:px-10 py-5 sm:py-8 space-y-5 sm:space-y-6">
        {/* Notification Banner */}
        {toast && (
          <div
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
              toast.type === "success"
                ? "border-[#22C55E]/40 bg-[#22C55E]/10 text-[#4ADE80]"
                : "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#F87171]"
            }`}
          >
            <div className="flex items-center gap-2.5">
              {toast.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Simple Dashboard Stats */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
          <Card className="p-3 sm:p-5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] sm:text-xs font-medium uppercase tracking-wider text-[#94A3B8] truncate">
                Questions
              </p>
              <p className="mt-1 sm:mt-2 text-xl sm:text-3xl font-bold text-[#F8FAFC]">
                {questions.length}
              </p>
            </div>
            <div className="hidden sm:flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#3B82F6]/15 text-[#3B82F6]">
              <HelpCircle className="h-5 w-5" />
            </div>
          </Card>

          <Card className="p-3 sm:p-5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] sm:text-xs font-medium uppercase tracking-wider text-[#94A3B8] truncate">
                Categories
              </p>
              <p className="mt-1 sm:mt-2 text-xl sm:text-3xl font-bold text-[#F8FAFC]">
                {categories.length}
              </p>
            </div>
            <div className="hidden sm:flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#06B6D4]/15 text-[#06B6D4]">
              <Layers className="h-5 w-5" />
            </div>
          </Card>

          <Card className="p-3 sm:p-5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] sm:text-xs font-medium uppercase tracking-wider text-[#94A3B8] truncate">
                Showing
              </p>
              <p className="mt-1 sm:mt-2 text-xl sm:text-3xl font-bold text-[#F8FAFC]">
                {filteredQuestions.length}
              </p>
            </div>
            <div className="hidden sm:flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#22C55E]/15 text-[#22C55E]">
              <Search className="h-5 w-5" />
            </div>
          </Card>
        </div>

        {/* Search & Category Filter Bar */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search questions or answers by keyword..."
                className="pl-9 bg-[#111827]"
              />
            </div>
            <select
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              className="h-10 rounded-lg border border-[#263449] bg-[#111827] px-3 text-sm text-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
            >
              <option value="">All Categories ({questions.length})</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} ({categoryCounts.get(cat.id) ?? 0})
                </option>
              ))}
            </select>
          </div>

          {/* Quick Category Pills (horizontally scrollable on mobile, wraps on sm+) */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1.5 sm:pb-0 sm:flex-wrap sm:overflow-visible">
            <button
              type="button"
              onClick={() => setSelectedCategoryId("")}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 sm:py-1 text-xs font-medium border transition-colors cursor-pointer ${
                selectedCategoryId === ""
                  ? "border-[#3B82F6] bg-[#3B82F6]/20 text-[#60A5FA]"
                  : "border-[#263449] bg-[#111827] text-[#94A3B8] hover:text-[#F8FAFC]"
              }`}
            >
              All
            </button>
            {categories.map((cat) => {
              const active = selectedCategoryId === cat.id;
              const count = categoryCounts.get(cat.id) ?? 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() =>
                    setSelectedCategoryId(active ? "" : cat.id)
                  }
                  className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 sm:py-1 text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? "border-[#3B82F6] bg-[#3B82F6]/20 text-[#F8FAFC]"
                      : "border-[#263449] bg-[#111827] text-[#94A3B8] hover:text-[#F8FAFC]"
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span>{cat.name}</span>
                  {count > 0 && (
                    <span className="text-[10px] text-[#64748B]">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Questions List */}
        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : filteredQuestions.length === 0 ? (
          <Card className="p-12 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1E293B] text-[#3B82F6]">
              <BookOpen className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-[#F8FAFC]">
                {search || selectedCategoryId
                  ? "No matching questions found"
                  : "No interview questions saved yet"}
              </h3>
              <p className="text-sm text-[#94A3B8] max-w-md mx-auto">
                {search || selectedCategoryId
                  ? "Try adjusting your search keywords or category filter."
                  : "Start building your personal technical knowledge base by adding your first question and answer."}
              </p>
            </div>
            {!search && !selectedCategoryId && (
              <Button
                onClick={() => {
                  setEditingQuestion(null);
                  setQuestionDialogOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Add Your First Question
              </Button>
            )}
          </Card>
        ) : (
          <div className="space-y-3">
            {filteredQuestions.map((item) => {
              const isExpanded = expandedIds.has(item.id);
              return (
                <Card
                  key={item.id}
                  className="overflow-hidden transition-colors hover:border-[#3B82F6]/40"
                >
                  <div
                    onClick={() => toggleExpand(item.id)}
                    className="p-3.5 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 sm:gap-4 cursor-pointer select-none"
                  >
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
                          <span
                            className="inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium"
                            style={{
                              borderColor: `${item.categoryColor}40`,
                              backgroundColor: `${item.categoryColor}18`,
                              color: item.categoryColor,
                            }}
                          >
                            {item.categoryName}
                          </span>
                          {(item.subQuestions?.length ?? 0) > 0 && (
                            <span className="inline-flex items-center rounded-md border border-[#06B6D4]/30 bg-[#06B6D4]/10 px-2 py-0.5 text-[11px] font-medium text-[#22D3EE]">
                              {item.subQuestions.length} sub-question
                              {item.subQuestions.length === 1 ? "" : "s"}
                            </span>
                          )}
                          <span className="text-[11px] text-[#64748B] hidden sm:inline">
                            Updated {new Date(item.updatedAt).toLocaleDateString()}
                          </span>
                        </div>

                        {/* Mobile action buttons on top row */}
                        <div className="flex sm:hidden items-center gap-0.5 shrink-0">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingQuestion(item);
                              setQuestionDialogOpen(true);
                            }}
                            title="Edit question"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 hover:text-[#EF4444]"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteTarget(item);
                            }}
                            title="Delete question"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                          <div className="p-1.5 text-[#94A3B8]">
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </div>
                        </div>
                      </div>

                      <h3 className="text-sm sm:text-base font-semibold text-[#F8FAFC] leading-snug break-words">
                        {item.question}
                      </h3>
                    </div>

                    {/* Desktop action buttons */}
                    <div className="hidden sm:flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingQuestion(item);
                          setQuestionDialogOpen(true);
                        }}
                        title="Edit question"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget(item);
                        }}
                        title="Delete question"
                        className="hover:text-[#EF4444]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                      <div className="p-2 text-[#94A3B8]">
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </div>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-[#263449] bg-[#0B1120]/70 px-3.5 sm:px-5 py-4 space-y-5">
                      {item.answer.trim().length > 0 && (
                        <div>
                          <p className="text-[11px] uppercase tracking-wider font-medium text-[#06B6D4] mb-2">
                            Answer
                          </p>
                          <div className="text-sm text-[#CBD5E1] whitespace-pre-wrap break-words leading-relaxed">
                            {item.answer}
                          </div>
                        </div>
                      )}

                      {(item.subQuestions?.length ?? 0) > 0 && (
                        <div
                          className={
                            item.answer.trim().length > 0
                              ? "pt-4 border-t border-[#263449]/70 space-y-3"
                              : "space-y-3"
                          }
                        >
                          <p className="text-[11px] uppercase tracking-wider font-medium text-[#3B82F6]">
                            Follow-up Sub-Questions ({item.subQuestions.length})
                          </p>
                          <div className="space-y-2.5 pl-2.5 sm:pl-3 border-l-2 border-[#3B82F6]/40">
                            {item.subQuestions.map((sq, idx) => {
                              const subKey = `${item.id}:${idx}`;
                              const isSubExpanded = expandedSubIds.has(subKey);
                              const hasSubAnswer = sq.answer.trim().length > 0;
                              return (
                                <div
                                  key={subKey}
                                  className="rounded-lg border border-[#263449] bg-[#111827] overflow-hidden"
                                >
                                  <button
                                    type="button"
                                    onClick={() => toggleSubExpand(subKey)}
                                    className="w-full flex items-center justify-between gap-3 p-3 sm:p-3.5 text-left hover:bg-[#1E293B]/50 transition-colors cursor-pointer"
                                  >
                                    <span className="text-sm font-medium text-[#F8FAFC] break-words">
                                      {idx + 1}. {sq.question}
                                    </span>
                                    <span className="text-[#94A3B8] shrink-0">
                                      {isSubExpanded ? (
                                        <ChevronUp className="h-4 w-4" />
                                      ) : (
                                        <ChevronDown className="h-4 w-4" />
                                      )}
                                    </span>
                                  </button>
                                  {isSubExpanded && (
                                    <div className="border-t border-[#263449] bg-[#0B1120]/60 px-3 sm:px-3.5 py-3">
                                      {hasSubAnswer ? (
                                        <p className="text-sm text-[#94A3B8] whitespace-pre-wrap break-words leading-relaxed">
                                          {sq.answer}
                                        </p>
                                      ) : (
                                        <p className="text-xs text-[#64748B] italic">
                                          No answer added for this sub-question.
                                        </p>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {item.answer.trim().length === 0 &&
                        (item.subQuestions?.length ?? 0) === 0 && (
                          <p className="text-sm text-[#64748B] italic">
                            No answer or sub-questions added yet. Click edit to add details.
                          </p>
                        )}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </main>

      {/* Add / Edit Question Dialog */}
      <QuestionFormDialog
        open={questionDialogOpen}
        onOpenChange={setQuestionDialogOpen}
        categories={categories}
        editingQuestion={editingQuestion}
        onSaved={async (msg) => {
          await loadData();
          showToast("success", msg);
        }}
        onError={(msg) => showToast("error", msg)}
      />

      {/* Manage Categories Dialog */}
      <CategoryDialog
        open={categoryDialogOpen}
        onOpenChange={setCategoryDialogOpen}
        categories={categories}
        onUpdated={async (msg) => {
          await loadData();
          showToast("success", msg);
        }}
        onError={(msg) => showToast("error", msg)}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogHeader onClose={() => setDeleteTarget(null)}>
          <h2 className="text-lg font-semibold text-[#F8FAFC]">
            Delete Interview Question
          </h2>
          <p className="text-xs text-[#94A3B8]">
            This action cannot be undone.
          </p>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-[#CBD5E1] rounded-lg border border-[#263449] bg-[#0B1120] p-3">
            {deleteTarget?.question}
          </p>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <Button
              type="button"
              variant="ghost"
              className="w-full sm:w-auto"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="w-full sm:w-auto"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              {isDeleting ? "Deleting..." : "Confirm Delete"}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

