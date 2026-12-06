"use client";

import { useState } from "react";
import { Download, Upload, AlertTriangle, CheckCircle2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/auth/client-api";
import { backupFileSchema } from "@/lib/validation/schemas";
import { useVault } from "@/context/vault-context";
import { verifyVaultVerifier } from "@/lib/crypto/vault-crypto";

export default function BackupPage() {
  const { user, getDekOrThrow, refreshVaultItems } = useVault();
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [duplicateMode, setDuplicateMode] = useState<"skip" | "replace">("skip");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleExport = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setIsExporting(true);
    try {
      const { backup } = await apiFetch<{ backup: unknown }>("/api/backup");
      const json = JSON.stringify(backup, null, 2);
      const blob = new Blob([json], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `securevault-encrypted-backup-${new Date()
        .toISOString()
        .slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg(
        "Encrypted backup exported successfully. No plaintext passwords were included."
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to export encrypted backup."
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setIsImporting(true);

    try {
      const text = await file.text();
      const rawJson = JSON.parse(text);
      const parsed = backupFileSchema.safeParse(rawJson);
      if (!parsed.success) {
        throw new Error("Invalid backup file structure or unsupported version.");
      }

      // Verify cryptographic integrity against current unlocked vault DEK
      if (user) {
        const dek = getDekOrThrow();
        const integrityOk = await verifyVaultVerifier(
          dek,
          parsed.data.vaultVerifier,
          user.email
        );
        if (!integrityOk) {
          throw new Error(
            "Integrity check failed: this backup does not match your current vault encryption key."
          );
        }
      }

      const res = await apiFetch<{
        summary: {
          importedCreds: number;
          skippedCreds: number;
          importedNotes: number;
          skippedNotes: number;
        };
      }>("/api/backup", {
        method: "POST",
        body: JSON.stringify({
          backup: parsed.data,
          duplicateMode,
        }),
      });

      await refreshVaultItems();
      setStatusMsg(
        `Restore complete: ${res.summary.importedCreds} credential(s) imported (${res.summary.skippedCreds} skipped), ${res.summary.importedNotes} note(s) imported (${res.summary.skippedNotes} skipped).`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to import encrypted backup."
      );
    } finally {
      setIsImporting(false);
      e.target.value = "";
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
          Backup &amp; Restore
        </h1>
        <p className="text-sm text-[#94A3B8]">
          Export and restore your vault using zero-knowledge encrypted JSON backups.
        </p>
      </div>

      <div className="rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-4 flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-[#F59E0B] shrink-0 mt-0.5" />
        <div className="text-xs text-[#FDE68A] space-y-1 leading-relaxed">
          <p className="font-semibold text-sm text-[#FBBF24]">
            Important Security Notice
          </p>
          <p>
            Backups are exported strictly in encrypted ciphertext form (AES-256-GCM)
            and never contain plaintext passwords. You will need your Master Password
            (or Emergency Recovery Key) to decrypt restored records.
          </p>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/10 p-4 flex items-center gap-3 text-sm text-[#4ADE80]">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-sm text-[#F87171]">
          {errorMsg}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Download className="h-4 w-4 text-[#3B82F6]" />
              Export Encrypted Vault
            </CardTitle>
            <CardDescription>
              Download a full encrypted snapshot of your categories, credentials,
              and secure notes.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
              <ShieldCheck className="h-4 w-4 text-[#22C55E]" />
              <span>Format: securevault-encrypted-backup v1</span>
            </div>
            <Button onClick={handleExport} disabled={isExporting} className="w-full">
              <Download className="h-4 w-4" />
              {isExporting ? "Preparing Encrypted Export..." : "Download Encrypted Backup"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Upload className="h-4 w-4 text-[#06B6D4]" />
              Restore from Backup
            </CardTitle>
            <CardDescription>
              Validate structure and cryptographic integrity before restoring.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="dup-mode">Duplicate Handling</Label>
              <select
                id="dup-mode"
                value={duplicateMode}
                onChange={(e) =>
                  setDuplicateMode(e.target.value as "skip" | "replace")
                }
                className="flex h-10 w-full rounded-lg border border-[#263449] bg-[#0B1120] px-3 py-2 text-sm text-[#F8FAFC]"
              >
                <option value="skip">Skip duplicate records (Recommended)</option>
                <option value="replace">Replace existing vault records</option>
              </select>
            </div>

            <label className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-[#263449] bg-[#0B1120] p-6 text-center hover:border-[#3B82F6]/60 transition-colors cursor-pointer">
              <Upload className="h-6 w-6 text-[#06B6D4] mb-2" />
              <span className="text-sm font-medium text-[#F8FAFC]">
                {isImporting ? "Validating & Restoring..." : "Select Backup .json File"}
              </span>
              <span className="text-xs text-[#64748B] mt-1">
                Encrypted SecureVault JSON only
              </span>
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                disabled={isImporting}
                onChange={handleImportFile}
              />
            </label>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

