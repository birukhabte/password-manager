"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Shield, KeyRound, ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DEFAULT_KDF_PARAMS,
  deriveMasterKey,
  deriveRecoveryKeys,
  deriveSubkeys,
  generateSaltBase64,
  unwrapDek,
  verifyVaultVerifier,
  wrapDek,
  type EncryptedEnvelope,
} from "@/lib/crypto/vault-crypto";
import { apiFetch } from "@/lib/auth/client-api";

export default function RecoverPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [recoveryKey, setRecoveryKey] = useState("");
  const [newMasterPassword, setNewMasterPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newMasterPassword.length < 12) {
      setError("New master password must be at least 12 characters.");
      return;
    }
    if (newMasterPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const init = await apiFetch<{
        userId: string;
        encryptedDekByRecovery: EncryptedEnvelope;
        vaultVerifier: EncryptedEnvelope;
      }>("/api/auth/recover", {
        method: "PUT",
        body: JSON.stringify({ email: normalizedEmail }),
      });

      const { recoveryWrappingKey, recoveryAuthKey } =
        await deriveRecoveryKeys(recoveryKey.trim());

      const dek = await unwrapDek(
        init.encryptedDekByRecovery,
        recoveryWrappingKey,
        true
      );
      const verified = await verifyVaultVerifier(
        dek,
        init.vaultVerifier,
        normalizedEmail
      );
      if (!verified) {
        throw new Error("Recovery key verification failed.");
      }

      const newKdfSalt = generateSaltBase64(16);
      const newKdfParams = DEFAULT_KDF_PARAMS;
      const newMasterKey = await deriveMasterKey(
        newMasterPassword,
        newKdfSalt,
        newKdfParams
      );
      const { authKey: newAuthKey, vaultKey: newVaultKey } =
        await deriveSubkeys(newMasterKey);
      newMasterKey.fill(0);

      const newEncryptedDekByMaster = await wrapDek(
        dek,
        newVaultKey,
        `dek-master:${normalizedEmail}:v1`
      );

      await apiFetch("/api/auth/recover", {
        method: "POST",
        body: JSON.stringify({
          email: normalizedEmail,
          recoveryAuthKey,
          newAuthKey,
          newKdfSalt,
          newKdfParams,
          newEncryptedDekByMaster,
        }),
      });

      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Recovery failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1120] flex items-center justify-center p-6">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex items-center gap-2 text-[#F8FAFC]">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#3B82F6]/15 border border-[#3B82F6]/30 text-[#3B82F6]">
              <Shield className="h-5 w-5" />
            </div>
            <span className="text-xl font-semibold tracking-tight">
              SecureVault
            </span>
          </Link>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Recover Vault Access</CardTitle>
            <CardDescription>
              Use your Emergency Recovery Key to reset your Master Password
              without losing encrypted data.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {success ? (
              <div className="space-y-4 text-center py-4">
                <CheckCircle2 className="h-10 w-10 text-[#22C55E] mx-auto" />
                <p className="text-sm text-[#F8FAFC]">
                  Master Password updated successfully!
                </p>
                <Button className="w-full" onClick={() => router.push("/login")}>
                  Sign In with New Master Password
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <form onSubmit={handleRecover} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="recover-email">Account Email</Label>
                  <Input
                    id="recover-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@example.com"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="recovery-key">Emergency Recovery Key</Label>
                  <Input
                    id="recovery-key"
                    value={recoveryKey}
                    onChange={(e) => setRecoveryKey(e.target.value)}
                    placeholder="SVRK-XXXXXXXX-..."
                    className="font-mono text-xs"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="new-master">New Master Password</Label>
                  <Input
                    id="new-master"
                    type="password"
                    value={newMasterPassword}
                    onChange={(e) => setNewMasterPassword(e.target.value)}
                    placeholder="Minimum 12 characters"
                    className="font-mono"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="confirm-master">Confirm New Master Password</Label>
                  <Input
                    id="confirm-master"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="font-mono"
                    required
                  />
                </div>

                {error && (
                  <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-sm text-[#F87171]">
                    {error}
                  </div>
                )}

                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  <KeyRound className="h-4 w-4" />
                  {isSubmitting ? "Recovering Vault..." : "Reset Master Password"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

