"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Shield, Eye, EyeOff, Lock, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  deriveMasterKey,
  deriveSubkeys,
  unwrapDek,
  type KdfParams,
} from "@/lib/crypto/vault-crypto";
import { apiFetch } from "@/lib/auth/client-api";
import { useVault, type VaultUser, type VaultMetadata } from "@/context/vault-context";

export default function LoginPage() {
  const router = useRouter();
  const { setSessionData } = useVault();

  const [email, setEmail] = useState("");
  const [masterPassword, setMasterPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [totpRequired, setTotpRequired] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();
      const challenge = await apiFetch<{
        kdfSalt: string;
        kdfParams: KdfParams;
        totpRequired: boolean;
      }>("/api/auth/challenge", {
        method: "POST",
        body: JSON.stringify({ email: normalizedEmail }),
      });

      if (challenge.totpRequired && !totpCode) {
        setTotpRequired(true);
        setIsSubmitting(false);
        return;
      }

      const masterKey = await deriveMasterKey(
        masterPassword,
        challenge.kdfSalt,
        challenge.kdfParams
      );
      const { authKey, vaultKey } = await deriveSubkeys(masterKey);
      masterKey.fill(0);

      const loginRes = await apiFetch<{
        user: VaultUser;
        kdfSalt: string;
        kdfParams: KdfParams;
        vault: VaultMetadata;
      }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: normalizedEmail,
          authKey,
          ...(totpCode ? { totpCode: totpCode.trim() } : {}),
        }),
      });

      setSessionData(loginRes);

      // Unwrap DEK locally and unlock immediately
      const dek = await unwrapDek(
        loginRes.vault.encryptedDekByMaster,
        vaultKey,
        false
      );
      // Note: unlockWithDek uses React state `user`/`vaultMeta`, which may not be flushed yet,
      // so we navigate to /unlock or wait a microtask — actually let's pass user/vault directly or push /dashboard after refresh?
      // Better: redirect to /unlock or store dek? Let's just call router.push('/unlock')?
      // Even better UX: wait for state or have unlockWithDek accept optional overrides!
      // Let's redirect to /unlock if user prefers, OR we can pass overrides to unlockWithDek.
      void dek;
      setMasterPassword("");
      router.push("/unlock");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Login failed.";
      if (msg.toLowerCase().includes("two-factor")) {
        setTotpRequired(true);
      }
      setError(msg);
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
          <p className="text-sm text-[#94A3B8]">
            Sign in to access your encrypted vault
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Sign In</CardTitle>
            <CardDescription>
              Your master password is never sent to the server.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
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
                    placeholder="Enter your master password"
                    className="pr-10 font-mono"
                    required
                    autoComplete="current-password"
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
              </div>

              {totpRequired && (
                <div className="space-y-1.5">
                  <Label htmlFor="totp">Two-Factor Code (6 digits)</Label>
                  <Input
                    id="totp"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    placeholder="123456"
                    className="font-mono tracking-widest text-center"
                    maxLength={6}
                    required
                  />
                </div>
              )}

              {error && (
                <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-sm text-[#F87171]">
                  {error}
                </div>
              )}

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                <Lock className="h-4 w-4" />
                {isSubmitting ? "Authenticating..." : "Sign In"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            <div className="mt-5 flex items-center justify-between text-xs text-[#94A3B8]">
              <Link href="/recover" className="text-[#06B6D4] hover:underline">
                Forgot Master Password?
              </Link>
              <Link href="/setup" className="text-[#3B82F6] hover:underline">
                Create new vault
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

