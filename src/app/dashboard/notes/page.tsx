"use client";

import { useMemo, useState } from "react";
import { FileText, Plus, Search, Star, Trash2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { useVault, type DecryptedNote } from "@/context/vault-context";
import { apiFetch } from "@/lib/auth/client-api";

export default function SecureNotesPage() {
  const { notes, categories, encryptNotePayload, refreshVaultItems } = useVault();
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<DecryptedNote | null>(null);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [isFavorite, setIsFavorite] = useState(false);
  const [tagsText, setTagsText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [notes, search]);

  const openCreate = () => {
    setEditingNote(null);
    setTitle("");
    setContent("");
    setCategoryId("");
    setIsFavorite(false);
    setTagsText("");
    setError(null);
    setDialogOpen(true);
  };

  const openEdit = (note: DecryptedNote) => {
    setEditingNote(note);
    setTitle(note.title);
    setContent(note.content);
    setCategoryId(note.categoryId ?? "");
    setIsFavorite(note.isFavorite);
    setTagsText(note.tags.join(", "));
    setError(null);
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim() || !content.trim()) {
      setError("Title and content are required.");
      return;
    }
    setIsSaving(true);
    try {
      const tags = tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const encryptedPayload = await encryptNotePayload({
        title: title.trim(),
        content,
        tags,
      });

      if (editingNote) {
        await apiFetch(`/api/notes/${editingNote.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            categoryId: categoryId || null,
            isFavorite,
            encryptedPayload,
          }),
        });
      } else {
        await apiFetch("/api/notes", {
          method: "POST",
          body: JSON.stringify({
            categoryId: categoryId || null,
            isFavorite,
            encryptedPayload,
          }),
        });
      }
      await refreshVaultItems();
      setDialogOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save note.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/notes/${id}`, { method: "DELETE" });
    await refreshVaultItems();
  };

  const handleToggleFavorite = async (note: DecryptedNote) => {
    await apiFetch(`/api/notes/${note.id}`, {
      method: "PATCH",
      body: JSON.stringify({ isFavorite: !note.isFavorite }),
    });
    await refreshVaultItems();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
            Secure Notes
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Store recovery phrases, SSH keys, and private notes with AES-256-GCM.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          New Secure Note
        </Button>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B]" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search encrypted notes..."
          className="pl-9 bg-[#111827]"
        />
      </div>

      {filtered.length === 0 ? (
        <Card className="p-12 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1E293B] text-[#06B6D4]">
            <FileText className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-[#F8FAFC]">
              {search ? "No matching secure notes" : "No secure notes yet"}
            </h3>
            <p className="text-sm text-[#94A3B8] max-w-md mx-auto">
              Encrypt sensitive text like Wi-Fi passwords, license keys, or
              recovery codes.
            </p>
          </div>
          {!search && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Create Secure Note
            </Button>
          )}
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((note) => {
            const cat = note.categoryId ? categoryMap.get(note.categoryId) : null;
            return (
              <Card key={note.id} className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-[#F8FAFC] truncate">
                      {note.title}
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(note)}
                      className="text-[#64748B] hover:text-[#F59E0B] cursor-pointer"
                    >
                      <Star
                        className={`h-4 w-4 ${
                          note.isFavorite ? "text-[#F59E0B] fill-current" : ""
                        }`}
                      />
                    </button>
                  </div>
                  {cat && <Badge variant="secondary">{cat.name}</Badge>}
                  <p className="text-xs text-[#94A3B8] line-clamp-4 whitespace-pre-wrap font-mono bg-[#0B1120] p-3 rounded-lg border border-[#263449]">
                    {note.content}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#263449]">
                  <span className="text-[11px] text-[#64748B]">
                    {new Date(note.updatedAt).toLocaleDateString()}
                  </span>
                  <div className="flex gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => openEdit(note)}
                      title="Edit note"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(note.id)}
                      title="Delete note"
                      className="hover:text-[#EF4444]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogHeader onClose={() => setDialogOpen(false)}>
          <h2 className="text-lg font-semibold text-[#F8FAFC]">
            {editingNote ? "Edit Secure Note" : "New Secure Note"}
          </h2>
        </DialogHeader>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="note-title">Title *</Label>
            <Input
              id="note-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="AWS Root Recovery Codes"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="note-cat">Category</Label>
            <select
              id="note-cat"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="flex h-10 w-full rounded-lg border border-[#263449] bg-[#0B1120] px-3 py-2 text-sm text-[#F8FAFC]"
            >
              <option value="">Uncategorized</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="note-content">Encrypted Content *</Label>
            <textarea
              id="note-content"
              rows={6}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write your sensitive note here..."
              required
              className="flex w-full rounded-lg border border-[#263449] bg-[#0B1120] px-3.5 py-2 text-sm font-mono text-[#F8FAFC] placeholder:text-[#64748B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="note-tags">Tags (comma separated)</Label>
            <Input
              id="note-tags"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="backup, recovery"
            />
          </div>
          {error && (
            <p className="text-sm text-[#F87171]">{error}</p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Encrypting..." : "Save Note"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

