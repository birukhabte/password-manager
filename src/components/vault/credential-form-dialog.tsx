"use client";

import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Wand2, Star } from "lucide-react";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  credentialPayloadSchema,
} from "@/lib/validation/schemas";
import {
  generateSecurePassword,
  evaluatePasswordStrength,
} from "@/lib/crypto/password-generator";
import {
  useVault,
  type DecryptedCredential,
} from "@/context/vault-context";
import { apiFetch } from "@/lib/auth/client-api";
import { z } from "zod";

const formSchema = credentialPayloadSchema.extend({
  tagsText: z.string().optional().default(""),
  categoryId: z.string().nullable().optional().default(null),
  isFavorite: z.boolean().optional().default(false),
});

type FormValues = z.input<typeof formSchema>;

interface CredentialFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingCredential?: DecryptedCredential | null;
}

export function CredentialFormDialog({
  open,
  onOpenChange,
  editingCredential,
}: CredentialFormDialogProps) {
  const { categories, encryptCredentialPayload, refreshVaultItems } = useVault();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      url: "",
      username: "",
      email: "",
      password: "",
      notes: "",
      tagsText: "",
      categoryId: null,
      isFavorite: false,
    },
  });

  useEffect(() => {
    if (open) {
      setError(null);
      setShowPassword(false);
      if (editingCredential) {
        reset({
          title: editingCredential.title,
          url: editingCredential.url,
          username: editingCredential.username,
          email: editingCredential.email,
          password: editingCredential.password,
          notes: editingCredential.notes,
          tagsText: editingCredential.tags.join(", "),
          categoryId: editingCredential.categoryId,
          isFavorite: editingCredential.isFavorite,
        });
      } else {
        reset({
          title: "",
          url: "",
          username: "",
          email: "",
          password: "",
          notes: "",
          tagsText: "",
          categoryId: null,
          isFavorite: false,
        });
      }
    }
  }, [open, editingCredential, reset]);

  const currentPassword = watch("password") ?? "";
  const isFavorite = watch("isFavorite") ?? false;
  const strength = evaluatePasswordStrength(currentPassword);

  const handleGenerate = () => {
    const pwd = generateSecurePassword({
      length: 20,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
      excludeAmbiguous: true,
    });
    setValue("password", pwd, { shouldValidate: true });
    setShowPassword(true);
  };

  const onSubmit = async (values: FormValues) => {
    setError(null);
    try {
      const tags = (values.tagsText ?? "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 20);

      const encryptedPayload = await encryptCredentialPayload({
        title: values.title,
        url: values.url ?? "",
        username: values.username ?? "",
        email: values.email ?? "",
        password: values.password,
        notes: values.notes ?? "",
        tags,
      });

      if (editingCredential) {
        await apiFetch(`/api/credentials/${editingCredential.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            categoryId: values.categoryId || null,
            isFavorite: Boolean(values.isFavorite),
            encryptedPayload,
          }),
        });
      } else {
        await apiFetch("/api/credentials", {
          method: "POST",
          body: JSON.stringify({
            categoryId: values.categoryId || null,
            isFavorite: Boolean(values.isFavorite),
            encryptedPayload,
          }),
        });
      }

      await refreshVaultItems();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save credential.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader onClose={() => onOpenChange(false)}>
        <h2 className="text-lg font-semibold text-[#F8FAFC]">
          {editingCredential ? "Edit Credential" : "Add New Credential"}
        </h2>
        <p className="text-xs text-[#94A3B8]">
          All sensitive fields are encrypted client-side with AES-256-GCM before saving.
        </p>
      </DialogHeader>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
        <div className="flex items-center justify-between gap-3">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="cred-title">Website / App Name *</Label>
            <Input
              id="cred-title"
              placeholder="GitHub, AWS Console..."
              {...register("title")}
            />
            {errors.title && (
              <p className="text-xs text-[#EF4444]">{errors.title.message}</p>
            )}
          </div>
          <div className="pt-5">
            <button
              type="button"
              onClick={() => setValue("isFavorite", !isFavorite)}
              title="Toggle Favorite"
              className={`h-10 w-10 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                isFavorite
                  ? "border-[#F59E0B]/50 bg-[#F59E0B]/15 text-[#F59E0B]"
                  : "border-[#263449] bg-[#0B1120] text-[#64748B] hover:text-[#F8FAFC]"
              }`}
            >
              <Star className={`h-4 w-4 ${isFavorite ? "fill-current" : ""}`} />
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="cred-url">Website URL</Label>
            <Input
              id="cred-url"
              placeholder="https://github.com"
              {...register("url")}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cred-category">Category</Label>
            <select
              id="cred-category"
              {...register("categoryId")}
              className="flex h-10 w-full rounded-lg border border-[#263449] bg-[#0B1120] px-3 py-2 text-sm text-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
            >
              <option value="">Uncategorized</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="cred-username">Username</Label>
            <Input
              id="cred-username"
              placeholder="alexmercer"
              {...register("username")}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cred-email">Email</Label>
            <Input
              id="cred-email"
              type="email"
              placeholder="alex@example.com"
              {...register("email")}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="cred-password">Password *</Label>
            <button
              type="button"
              onClick={handleGenerate}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#06B6D4] hover:text-[#22D3EE] cursor-pointer"
            >
              <Wand2 className="h-3 w-3" />
              Generate Strong
            </button>
          </div>
          <div className="relative">
            <Input
              id="cred-password"
              type={showPassword ? "text" : "password"}
              className="pr-10 font-mono"
              placeholder="Enter or generate password"
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          {errors.password && (
            <p className="text-xs text-[#EF4444]">{errors.password.message}</p>
          )}
          {currentPassword.length > 0 && (
            <div className="space-y-1 pt-0.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#94A3B8]">Password Strength</span>
                <span style={{ color: strength.color }}>
                  {strength.label} ({strength.entropyBits} bits)
                </span>
              </div>
              <div className="h-1 w-full rounded-full bg-[#1E293B] overflow-hidden">
                <div
                  className="h-full transition-all duration-200"
                  style={{
                    width: `${((strength.score + 1) / 5) * 100}%`,
                    backgroundColor: strength.color,
                  }}
                />
              </div>
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cred-tags">Tags (comma separated)</Label>
          <Input
            id="cred-tags"
            placeholder="ssh, production, 2fa"
            {...register("tagsText")}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cred-notes">Encrypted Notes</Label>
          <textarea
            id="cred-notes"
            rows={3}
            placeholder="Recovery codes, security questions, or instructions..."
            {...register("notes")}
            className="flex w-full rounded-lg border border-[#263449] bg-[#0B1120] px-3.5 py-2 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
          />
        </div>

        {error && (
          <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-sm text-[#F87171]">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting
              ? "Encrypting & Saving..."
              : editingCredential
              ? "Save Changes"
              : "Save Credential"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

