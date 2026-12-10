"use client";

import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import type { InterviewCategoryItem } from "./question-form-dialog";

interface CategoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: InterviewCategoryItem[];
  onUpdated: (message: string) => void;
  onError: (message: string) => void;
}

export function CategoryDialog({
  open,
  onOpenChange,
  categories,
  onUpdated,
  onError,
}: CategoryDialogProps) {
  const [name, setName] = useState("");
  const [color, setColor] = useState("#3B82F6");
  const [isSaving, setIsSaving] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSaving(true);
    try {
      const res = await fetch("/api/interview/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), color }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to create category.");
      }
      setName("");
      onUpdated(`Category "${data.category.name}" created.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to create category.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (cat: InterviewCategoryItem) => {
    try {
      const res = await fetch(`/api/interview/categories/${cat.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete category.");
      }
      onUpdated(`Category "${cat.name}" deleted.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to delete category.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader onClose={() => onOpenChange(false)}>
        <h2 className="text-lg font-semibold text-[#F8FAFC]">
          Manage Categories
        </h2>
        <p className="text-xs text-[#94A3B8]">
          Add custom technical topics or remove unused custom categories.
        </p>
      </DialogHeader>

      <div className="space-y-5">
        <form
          onSubmit={handleCreate}
          className="flex flex-col sm:flex-row sm:items-end gap-2.5"
        >
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="new-cat-name">New Category Name</Label>
            <Input
              id="new-cat-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., GraphQL, Kubernetes, DSA"
              required
            />
          </div>
          <div className="flex items-end gap-2.5">
            <div className="space-y-1.5">
              <Label htmlFor="new-cat-color">Color</Label>
              <input
                id="new-cat-color"
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-10 w-12 rounded-lg border border-[#263449] bg-[#0B1120] p-1 cursor-pointer"
              />
            </div>
            <Button
              type="submit"
              disabled={isSaving}
              className="flex-1 sm:flex-initial"
            >
              <Plus className="h-4 w-4" />
              {isSaving ? "Adding..." : "Add"}
            </Button>
          </div>
        </form>

        <div className="max-h-64 overflow-y-auto divide-y divide-[#263449] rounded-lg border border-[#263449] bg-[#0B1120]">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="flex items-center justify-between px-3.5 py-2.5"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: cat.color }}
                />
                <span className="text-sm text-[#F8FAFC]">{cat.name}</span>
              </div>
              {cat.isDefault ? (
                <Badge variant="secondary">Default</Badge>
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDelete(cat)}
                  title="Delete custom category"
                  className="h-8 w-8 text-[#94A3B8] hover:text-[#EF4444]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          ))}
        </div>
      </div>
    </Dialog>
  );
}

