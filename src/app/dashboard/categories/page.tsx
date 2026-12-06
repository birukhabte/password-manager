"use client";

import { useState } from "react";
import Link from "next/link";
import { FolderKanban, Plus, Trash2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useVault } from "@/context/vault-context";
import { apiFetch } from "@/lib/auth/client-api";

export default function CategoriesPage() {
  const { categories, credentials, notes, refreshVaultItems } = useVault();
  const [name, setName] = useState("");
  const [color, setColor] = useState("#3B82F6");
  const [error, setError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return;
    setIsCreating(true);
    try {
      await apiFetch("/api/categories", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), icon: "Folder", color }),
      });
      setName("");
      await refreshVaultItems();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create category.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/api/categories/${id}`, { method: "DELETE" });
      await refreshVaultItems();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete category.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
          Categories
        </h1>
        <p className="text-sm text-[#94A3B8]">
          Organize credentials and secure notes with default and custom categories.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Create Custom Category</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="flex flex-col sm:flex-row gap-3 items-end">
            <div className="flex-1 space-y-1.5 w-full">
              <Label htmlFor="cat-name">Category Name</Label>
              <Input
                id="cat-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Crypto Wallets, Home Lab"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cat-color">Accent</Label>
              <input
                id="cat-color"
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-10 w-16 rounded-lg border border-[#263449] bg-[#0B1120] p-1 cursor-pointer"
              />
            </div>
            <Button type="submit" disabled={isCreating}>
              <Plus className="h-4 w-4" />
              {isCreating ? "Adding..." : "Add Category"}
            </Button>
          </form>
          {error && (
            <p className="mt-3 text-sm text-[#F87171]">{error}</p>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat) => {
          const credCount = credentials.filter((c) => c.categoryId === cat.id).length;
          const noteCount = notes.filter((n) => n.categoryId === cat.id).length;

          return (
            <Card key={cat.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#263449]"
                    style={{
                      backgroundColor: `${cat.color}20`,
                      color: cat.color,
                    }}
                  >
                    <FolderKanban className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-[#F8FAFC]">{cat.name}</h3>
                    <p className="text-xs text-[#94A3B8]">
                      {credCount} password{credCount === 1 ? "" : "s"} • {noteCount} note
                      {noteCount === 1 ? "" : "s"}
                    </p>
                  </div>
                </div>
                {cat.isDefault ? (
                  <Badge variant="secondary">Default</Badge>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(cat.id)}
                    title="Delete custom category"
                    className="text-[#94A3B8] hover:text-[#EF4444]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>

              <Link
                href={`/dashboard/vault?category=${cat.id}`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3B82F6] hover:underline"
              >
                View credentials
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

