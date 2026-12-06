"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  Plus,
  Star,
  Copy,
  Check,
  ExternalLink,
  KeyRound,
  Shield,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useVault, type DecryptedCredential } from "@/context/vault-context";
import { evaluatePasswordStrength } from "@/lib/crypto/password-generator";
import { apiFetch } from "@/lib/auth/client-api";
import { CredentialFormDialog } from "./credential-form-dialog";
import { CredentialDetailDialog } from "./credential-detail-dialog";

interface CredentialListProps {
  title: string;
  subtitle: string;
  onlyFavorites?: boolean;
  initialSearch?: string;
  initialCategoryId?: string;
}

export function CredentialList({
  title,
  subtitle,
  onlyFavorites = false,
  initialSearch = "",
  initialCategoryId = "",
}: CredentialListProps) {
  const { credentials, categories, copySensitive, refreshVaultItems } = useVault();

  const [search, setSearch] = useState(initialSearch);
  const [categoryFilter, setCategoryFilter] = useState(initialCategoryId);
  const [sortBy, setSortBy] = useState<"updated" | "title" | "created">("updated");
  const [formOpen, setFormOpen] = useState(false);
  const [editingCred, setEditingCred] = useState<DecryptedCredential | null>(null);
  const [viewingCred, setViewingCred] = useState<DecryptedCredential | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return credentials
      .filter((c) => (onlyFavorites ? c.isFavorite : true))
      .filter((c) => (categoryFilter ? c.categoryId === categoryFilter : true))
      .filter((c) => {
        if (!q) return true;
        return (
          c.title.toLowerCase().includes(q) ||
          c.username.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.url.toLowerCase().includes(q) ||
          c.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (sortBy === "title") return a.title.localeCompare(b.title);
        if (sortBy === "created") {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [credentials, onlyFavorites, categoryFilter, search, sortBy]);

  const handleToggleFavorite = async (
    e: React.MouseEvent,
    cred: DecryptedCredential
  ) => {
    e.stopPropagation();
    await apiFetch(`/api/credentials/${cred.id}`, {
      method: "PATCH",
      body: JSON.stringify({ isFavorite: !cred.isFavorite }),
    });
    await refreshVaultItems();
  };

  const handleQuickCopy = async (
    e: React.MouseEvent,
    cred: DecryptedCredential
  ) => {
    e.stopPropagation();
    await copySensitive(cred.password);
    setCopiedId(cred.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
            {title}
          </h1>
          <p className="text-sm text-[#94A3B8]">{subtitle}</p>
        </div>
        <Button
          onClick={() => {
            setEditingCred(null);
            setFormOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Add Credential
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by title, username, email, URL, or tag..."
            className="pl-9 bg-[#111827]"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-10 rounded-lg border border-[#263449] bg-[#111827] px-3 text-sm text-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>
        <select
          value={sortBy}
          onChange={(e) =>
            setSortBy(e.target.value as "updated" | "title" | "created")
          }
          className="h-10 rounded-lg border border-[#263449] bg-[#111827] px-3 text-sm text-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
        >
          <option value="updated">Recently Updated</option>
          <option value="created">Recently Added</option>
          <option value="title">Alphabetical (A–Z)</option>
        </select>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <Card className="p-12 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1E293B] text-[#3B82F6]">
            <Shield className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-[#F8FAFC]">
              {search || categoryFilter
                ? "No matching credentials"
                : onlyFavorites
                ? "No favorite credentials yet"
                : "Your vault is empty"}
            </h3>
            <p className="text-sm text-[#94A3B8] max-w-md mx-auto">
              {search || categoryFilter
                ? "Try clearing your search or category filter."
                : "Add your first encrypted credential to store passwords, usernames, and recovery notes securely."}
            </p>
          </div>
          {!search && !categoryFilter && !onlyFavorites && (
            <Button
              onClick={() => {
                setEditingCred(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Your First Credential
            </Button>
          )}
        </Card>
      ) : (
        <div className="grid gap-3">
          {filtered.map((cred) => {
            const cat = cred.categoryId ? categoryMap.get(cred.categoryId) : null;
            const strength = evaluatePasswordStrength(cred.password);
            const safeHref =
              cred.url && /^https?:\/\//i.test(cred.url)
                ? cred.url
                : cred.url
                ? `https://${cred.url}`
                : null;

            return (
              <Card
                key={cred.id}
                onClick={() => setViewingCred(cred)}
                className="p-4 hover:border-[#3B82F6]/50 hover:bg-[#111827]/95 transition-all cursor-pointer flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#1E293B] border border-[#263449] text-[#3B82F6]">
                    <KeyRound className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-[#F8FAFC] truncate">
                        {cred.title}
                      </h3>
                      {cat && (
                        <Badge variant="secondary" className="hidden sm:inline-flex">
                          {cat.name}
                        </Badge>
                      )}
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: strength.color }}
                        title={`Strength: ${strength.label}`}
                      />
                    </div>
                    <p className="text-xs text-[#94A3B8] truncate">
                      {cred.email || cred.username || cred.url || "No identifier"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={(e) => handleQuickCopy(e, cred)}
                    title="Copy password"
                  >
                    {copiedId === cred.id ? (
                      <Check className="h-4 w-4 text-[#22C55E]" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                  {safeHref && (
                    <a
                      href={safeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#F8FAFC]"
                      title="Open website"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={(e) => handleToggleFavorite(e, cred)}
                    title="Toggle favorite"
                  >
                    <Star
                      className={`h-4 w-4 ${
                        cred.isFavorite
                          ? "text-[#F59E0B] fill-current"
                          : "text-[#64748B]"
                      }`}
                    />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <CredentialFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingCredential={editingCred}
      />

      <CredentialDetailDialog
        credential={viewingCred}
        open={Boolean(viewingCred)}
        onOpenChange={(open) => {
          if (!open) setViewingCred(null);
        }}
        onEdit={(cred) => {
          setEditingCred(cred);
          setFormOpen(true);
        }}
      />
    </div>
  );
}

