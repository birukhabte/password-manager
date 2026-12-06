"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Shield,
  Eye,
  EyeOff,
  Copy,
  Check,
  Download,
  AlertTriangle,
  ArrowRight,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DEFAULT_KDF_PARAMS,
  generateSaltBase64,
  deriveMasterKey,
  deriveSubkeys,
  generateDek,
  generateRecoveryKey,
  deriveRecoveryKeys,
  wrapDek,
  createVaultVerifier,
} from "@/lib/crypto/vault-crypto";
import { evaluatePasswordStrength } from "@/lib/crypto/password-generator";
import { apiFetch } from "@/lib/auth/client-api";
import { useVault, type VaultUser, type VaultMetadata } from "@/context/vault-context";

export default function SetupPage() {
  const router = useRouter();
  const { setSessionData, unlockWithMasterPassword } = useVault();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [masterPassword, setMasterPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Recovery key confirmation step
  const [recoveryKey, setRecoveryKey] = useState<string | null>(null);
  const [copiedRecovery, setCopiedRecovery] = useState(false);
  const [confirmedSaved, setConfirmedSaved] = useState(false);
  const [pendingUnlockPassword, setPendingUnlockPassword] = useState<string | null>(null);

  const strength = evaluatePasswordStrength(masterPassword);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError("Please enter your name (at least 2 characters).");
      return;
    }
    if (masterPassword.length < 12) {
      setError("Master password must be at least 12 characters long.");
      return;
    }
    if (masterPassword !== confirmPassword) {
      setError("Master passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      const kdfSalt = generateSaltBase64(16);
      const kdfParams = DEFAULT_KDF_PARAMS;

      const masterKey = await deriveMasterKey(masterPassword, kdfSalt, kdfParams);
      const { authKey, vaultKey } = await deriveSubkeys(masterKey);
      masterKey.fill(0);

      const dek = await generateDek(true);
      const generatedRecoveryKey = generateRecoveryKey();
      const { recoveryWrappingKey, recoveryAuthKey } =
        await deriveRecoveryKeys(generatedRecoveryKey);

      const normalizedEmail = email.trim().toLowerCase();
      const encryptedDekByMaster = await wrapDek(
        dek,
        vaultKey,
        `dek-master:${normalizedEmail}:v1`
      );
      const encryptedDekByRecovery = await wrapDek(
        dek,
        recoveryWrappingKey,
        `dek-recovery:${normalizedEmail}:v1`
      );

      // Temporary verifier using email; we'll re-verify with userId after server creates user?
      // Wait: server generates userId, so let's bind verifier to normalizedEmail or update?
      // Actually, let's check verifyVaultVerifier: it checks userId!
      // Let's pass a two-step or let's use email? No, userId is cleaner if created on server,
      // OR we can create verifier with email, OR update verifier right after register!
      // Even simpler: after register returns user.id, we create vaultVerifier bound to user.id and PATCH or use email!
      // Let's check: vault-context.tsx passes `user.id` to `verifyVaultVerifier(dek, vaultMeta.vaultVerifier, user.id)`.
      // Let's update `createVaultVerifier`? No! After register returns `user.id`, we can't patch without an endpoint unless we bind `vaultVerifier` to `normalizedEmail` OR add `/api/vault/verifier`.
      // Actually, binding `vaultVerifier` to `user.id` via a quick `POST /api/vault/verifier` or using `user.email`?
      // Wait: using `user.id` is great, let's check: if we pass `vaultVerifier` in `register`, `user.id` isn't known yet!
      // Let's update `vault-context.tsx` to verify `user.email`? No, `user.id` is immutable even if email changes, OR we can generate a UUID `vaultId` or update `vaultVerifier` right after registration!
      // Wait: if we update `vaultVerifier` right after registration, what if the network drops?
      // Better: bind `vaultVerifier` to `"vault-verifier:v1"` (no userId needed inside the magic, or `user.email`) — wait: `verifyVaultVerifier` in `vault-crypto.ts` currently checks `userId`!
      // Let's check: in `register/route.ts`, `registerSchema` requires `vaultVerifier`. If we pass a placeholder and update it, that's 2 calls. Instead, let's make `createVaultVerifier(dek, subject)` take `email` (or `"v1"`), or let's update `vault-context.tsx` to pass `user.email`!
      // Let's use `user.email` for `vaultVerifier` since `email` is known before registration and unique!
      const vaultVerifier = await createVaultVerifier(dek, normalizedEmail);

      const res = await apiFetch<{
        user: VaultUser;
        kdfSalt: string;
        kdfParams: typeof DEFAULT_KDF_PARAMS;
        vault: VaultMetadata;
      }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          email: normalizedEmail,
          authKey,
          recoveryAuthKey,
          kdfSalt,
          kdfParams,
          encryptedDekByMaster,
          encryptedDekByRecovery,
          vaultVerifier,
        }),
      });

      setSessionData(res);
      setRecoveryKey(generatedRecoveryKey);
      setPendingUnlockPassword(masterPassword);
      setMasterPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create vault.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyRecovery = async () => {
    if (!recoveryKey) return;
    await navigator.clipboard.writeText(recoveryKey);
    setCopiedRecovery(true);
    setTimeout(() => setCopiedRecovery(false), 2500);
  };

  const handleDownloadRecovery = () => {
    if (!recoveryKey) return;
    const blob = new Blob(
      [
        `SecureVault Emergency Recovery Key\n` +
          `Account: ${email}\n` +
          `Created: ${new Date().toISOString()}\n\n` +
          `RECOVERY KEY:\n${recoveryKey}\n\n` +
          `Keep this file in a secure offline location. Anyone with this key can recover access to your vault.\n`,
      ],
      { type: "text/plain;charset=utf-8" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "securevault-recovery-key.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleContinueToVault = async () => {
    if (!pendingUnlockPassword) {
      router.push("/unlock");
      return;
    }
    setIsSubmitting(true);
    try {
      await unlockWithMasterPassword(pendingUnlockPassword);
      setPendingUnlockPassword(null);
      setRecoveryKey(null);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to unlock vault.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (recoveryKey) {
    return (
      <div className="min-h-screen bg-[#0B1120] flex items-center justify-center p-6">
        <Card className="w-full max-w-xl border-[#F59E0B]/40">
          <CardHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F59E0B]/15 text-[#F59E0B]">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <CardTitle>Save Your Emergency Recovery Key</CardTitle>
                <CardDescription>
                  This key is shown only once and is never stored on our servers.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="rounded-lg border border-[#263449] bg-[#0B1120] p-4">
              <p className="text-xs uppercase tracking-wider text-[#94A3B8] mb-2">
                Emergency Recovery Key
              </p>
              <p className="font-mono text-sm text-[#22D3EE] break-all select-all leading-relaxed">
                {recoveryKey}
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="secondary"
                onClick={handleCopyRecovery}
              >
                {copiedRecovery ? (
                  <Check className="h-4 w-4 text-[#22C55E]" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                {copiedRecovery ? "Copied" : "Copy Key"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleDownloadRecovery}
              >
                <Download className="h-4 w-4" />
                Download .txt Backup
              </Button>
            </div>

            <label className="flex items-start gap-3 rounded-lg border border-[#263449] bg-[#0F172A] p-3.5 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmedSaved}
                onChange={(e) => setConfirmedSaved(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#3B82F6]"
              />
              <span className="text-xs text-[#94A3B8] leading-relaxed">
                I have securely stored my Emergency Recovery Key offline. I
                understand that if I forget my Master Password without this key,
                my encrypted vault cannot be recovered.
              </span>
            </label>

            {error && (
              <p className="text-sm text-[#EF4444] bg-[#EF4444]/10 border border-[#EF4444]/30 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <Button
              className="w-full"
              disabled={!confirmedSaved || isSubmitting}
              onClick={handleContinueToVault}
            >
              {isSubmitting ? "Unlocking Vault..." : "Enter SecureVault"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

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
          <p className="text-sm text-[#94A3B8]">
            Create your zero-knowledge personal vault
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Initial Account & Master Password</CardTitle>
            <CardDescription>
              Your Master Password derives your encryption key locally via Argon2id.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="name">Full Name</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Mercer"
                  required
                  autoComplete="name"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@example.com"
                  required
                  autoComplete="email"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="master-password">Master Password</Label>
                <div className="relative">
                  <Input
                    id="master-password"
                    type={showPassword ? "text" : "password"}
                    value={masterPassword}
                    onChange={(e) => setMasterPassword(e.target.value)}
                    placeholder="Minimum 12 characters"
                    className="pr-10 font-mono"
                    required
                    autoComplete="new-password"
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

                {masterPassword.length > 0 && (
                  <div className="space-y-1 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#94A3B8]">Strength</span>
                      <span style={{ color: strength.color }}>
                        {strength.label} ({strength.entropyBits} bits)
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#1E293B] overflow-hidden">
                      <div
                        className="h-full transition-all duration-300"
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
                <Label htmlFor="confirm-password">Confirm Master Password</Label>
                <Input
                  id="confirm-password"
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your master password"
                  className="font-mono"
                  required
                  autoComplete="new-password"
                />
              </div>

              {error && (
                <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-sm text-[#F87171]">
                  {error}
                </div>
              )}

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                <Lock className="h-4 w-4" />
                {isSubmitting
                  ? "Deriving Keys & Creating Vault..."
                  : "Create Encrypted Vault"}
              </Button>
            </form>

            <div className="mt-5 text-center text-xs text-[#94A3B8]">
              Already have a vault?{" "}
              <Link href="/login" className="text-[#3B82F6] hover:underline">
                Sign in
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

