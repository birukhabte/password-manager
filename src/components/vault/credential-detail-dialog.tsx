"use client";

import React, { useState } from "react";
import {
  Eye,
  EyeOff,
  Copy,
  Check,
  ExternalLink,
  Pencil,
  Trash2,
  Star,
} from "lucide-react";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useVault, type DecryptedCredential } from "@/context/vault-context";
import { evaluatePasswordStrength } from "@/lib/crypto/password-generator";
import { apiFetch } from "@/lib/auth/client-api";

interface CredentialDetailDialogProps {
  credential: DecryptedCredential | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (cred: DecryptedCredential) => void;
}

export function CredentialDetailDialog({
  credential,
  open,
  onOpenChange,
  onEdit,
}: CredentialDetailDialogProps) {
  const { categories, copySensitive, refreshVaultItems } = useVault();
  const [showPassword, setShowPassword] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  if (!credential) return null;

  const category = categories.find((c) => c.id === credential.categoryId);
  const strength = evaluatePasswordStrength(credential.password);

  const handleCopy = async (field: string, value: string) => {
    await copySensitive(value);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await apiFetch(`/api/credentials/${credential.id}`, {
        method: "DELETE",
      });
      await refreshVaultItems();
      setConfirmDelete(false);
      onOpenChange(false);
    } finally {
      setIsDeleting(false);
    }
  };

  const safeHref =
    credential.url && /^https?:\/\//i.test(credential.url)
      ? credential.url
      : credential.url
      ? `https://${credential.url}`
      : null;

  return (
    <Dialog
      open={open}
      onOpenChange={(val) => {
        setShowPassword(false);
        setConfirmDelete(false);
        onOpenChange(val);
      }}
    >
      <DialogHeader onClose={() => onOpenChange(false)}>
        <div className="flex items-center gap-2.5">
          <h2 className="text-lg font-semibold text-[#F8FAFC]">
            {credential.title}
          </h2>
          {credential.isFavorite && (
            <Star className="h-4 w-4 text-[#F59E0B] fill-current" />
          )}
        </div>
        <div className="flex items-center gap-2 pt-1">
          {category && <Badge variant="default">{category.name}</Badge>}
          <Badge
            variant={
              strength.score >= 3
                ? "success"
                : strength.score === 2
                ? "warning"
                : "danger"
            }
          >
            {strength.label}
          </Badge>
        </div>
      </DialogHeader>

      <div className="space-y-4">
        {credential.url && (
          <div className="rounded-lg border border-[#263449] bg-[#0B1120] p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
                Website
              </p>
              <p className="text-sm text-[#60A5FA] truncate">{credential.url}</p>
            </div>
            {safeHref && (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg p-2 text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#F8FAFC]"
                title="Open website"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            )}
          </div>
        )}

        {credential.username && (
          <div className="rounded-lg border border-[#263449] bg-[#0B1120] p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
                Username
              </p>
              <p className="text-sm text-[#F8FAFC] truncate font-mono">
                {credential.username}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => handleCopy("username", credential.username)}
              title="Copy username"
            >
              {copiedField === "username" ? (
                <Check className="h-4 w-4 text-[#22C55E]" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </Button>
          </div>
        )}

        {credential.email && (
          <div className="rounded-lg border border-[#263449] bg-[#0B1120] p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
                Email
              </p>
              <p className="text-sm text-[#F8FAFC] truncate">{credential.email}</p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => handleCopy("email", credential.email)}
              title="Copy email"
            >
              {copiedField === "email" ? (
                <Check className="h-4 w-4 text-[#22C55E]" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </Button>
          </div>
        )}

        <div className="rounded-lg border border-[#263449] bg-[#0B1120] p-3 flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
              Password
            </p>
            <p className="text-sm font-mono text-[#22D3EE] break-all">
              {showPassword ? credential.password : "••••••••••••••••"}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowPassword(!showPassword)}
              title={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => handleCopy("password", credential.password)}
              title="Copy password"
            >
              {copiedField === "password" ? (
                <Check className="h-4 w-4 text-[#22C55E]" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>

        {credential.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {credential.tags.map((tag) => (
              <Badge key={tag} variant="secondary">
                #{tag}
              </Badge>
            ))}
          </div>
        )}

        {credential.notes && (
          <div className="rounded-lg border border-[#263449] bg-[#0B1120] p-3">
            <p className="text-[11px] uppercase tracking-wider text-[#94A3B8] mb-1">
              Notes
            </p>
            <p className="text-sm text-[#CBD5E1] whitespace-pre-wrap">
              {credential.notes}
            </p>
          </div>
        )}

        <div className="flex items-center justify-between text-[11px] text-[#64748B] pt-1">
          <span>
            Created: {new Date(credential.createdAt).toLocaleDateString()}
          </span>
          <span>
            Updated: {new Date(credential.updatedAt).toLocaleDateString()}
          </span>
        </div>

        {confirmDelete ? (
          <div className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 flex items-center justify-between gap-3">
            <span className="text-xs text-[#F87171]">
              Permanently delete this credential?
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setConfirmDelete(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={isDeleting}
                onClick={handleDelete}
              >
                {isDeleting ? "Deleting..." : "Confirm Delete"}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between pt-2 border-t border-[#263449]">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                onOpenChange(false);
                onEdit(credential);
              }}
            >
              <Pencil className="h-4 w-4" />
              Edit Credential
            </Button>
          </div>
        )}
      </div>
    </Dialog>
  );
}

