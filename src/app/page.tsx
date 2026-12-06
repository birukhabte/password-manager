"use client";

import Link from "next/link";
import { Shield, Lock, KeyRound, EyeOff, ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useVault } from "@/context/vault-context";

export default function LandingPage() {
  const { isAuthenticated, isUnlocked } = useVault();

  return (
    <div className="min-h-screen bg-[#0B1120] text-[#F8FAFC] flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-[#263449] bg-[#0F172A]/80 backdrop-blur-md sticky top-0 z-30">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#3B82F6]/15 border border-[#3B82F6]/30 text-[#3B82F6]">
              <Shield className="h-5 w-5" />
            </div>
            <span className="text-lg font-semibold tracking-tight">
              SecureVault
            </span>
          </div>
          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link href={isUnlocked ? "/dashboard" : "/unlock"}>
                <Button size="sm">
                  {isUnlocked ? "Open Dashboard" : "Unlock Vault"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="sm">
                    Sign In
                  </Button>
                </Link>
                <Link href="/setup">
                  <Button size="sm">Create Vault</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1 flex flex-col justify-center px-6 py-16">
        <div className="mx-auto max-w-5xl w-full space-y-14">
          <div className="text-center space-y-6 max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#06B6D4]/30 bg-[#06B6D4]/10 px-3.5 py-1 text-xs font-medium text-[#22D3EE]">
              <Lock className="h-3.5 w-3.5" />
              Zero-Knowledge Architecture • Argon2id + AES-256-GCM
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[#F8FAFC] leading-tight">
              Personal Password Security,{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#3B82F6] to-[#06B6D4]">
                Encrypted Before It Leaves Your Browser
              </span>
            </h1>
            <p className="text-base sm:text-lg text-[#94A3B8] leading-relaxed">
              SecureVault derives your encryption keys locally using Argon2id and
              protects every credential and secure note with AES-256-GCM. Your
              master password never touches the server or database.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              {isAuthenticated ? (
                <Link href={isUnlocked ? "/dashboard" : "/unlock"}>
                  <Button size="lg">
                    {isUnlocked ? "Go to Dashboard" : "Unlock Your Vault"}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              ) : (
                <>
                  <Link href="/setup">
                    <Button size="lg">
                      Set Up Your Vault
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link href="/login">
                    <Button variant="outline" size="lg">
                      Sign In to Existing Vault
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Security Architecture Highlights */}
          <div className="grid gap-5 sm:grid-cols-3">
            <Card className="bg-[#111827]/90">
              <CardContent className="p-6 space-y-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#3B82F6]/15 text-[#3B82F6]">
                  <KeyRound className="h-5 w-5" />
                </div>
                <h2 className="font-semibold text-[#F8FAFC]">
                  Argon2id + HKDF Key Separation
                </h2>
                <p className="text-sm text-[#94A3B8] leading-relaxed">
                  Authentication keys and vault encryption keys are cryptographically
                  separated client-side. A server session alone can never decrypt
                  your vault.
                </p>
              </CardContent>
            </Card>

            <Card className="bg-[#111827]/90">
              <CardContent className="p-6 space-y-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#06B6D4]/15 text-[#06B6D4]">
                  <Shield className="h-5 w-5" />
                </div>
                <h2 className="font-semibold text-[#F8FAFC]">
                  Authenticated AES-256-GCM
                </h2>
                <p className="text-sm text-[#94A3B8] leading-relaxed">
                  Every record uses a unique 96-bit CSPRNG nonce and Additional
                  Authenticated Data (AAD) bound to your user and record context.
                </p>
              </CardContent>
            </Card>

            <Card className="bg-[#111827]/90">
              <CardContent className="p-6 space-y-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#22C55E]/15 text-[#22C55E]">
                  <EyeOff className="h-5 w-5" />
                </div>
                <h2 className="font-semibold text-[#F8FAFC]">
                  In-Memory Only & Auto-Lock
                </h2>
                <p className="text-sm text-[#94A3B8] leading-relaxed">
                  Decrypted secrets live strictly in memory while unlocked and are
                  wiped automatically on inactivity, lock, or sign-out.
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 text-xs text-[#94A3B8]">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#22C55E]" />
              Zero plaintext in MongoDB
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#22C55E]" />
              Emergency Recovery Key support
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#22C55E]" />
              Local-only password health audit
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#22C55E]" />
              Encrypted JSON backup & restore
            </span>
          </div>
        </div>
      </main>
    </div>
  );
}
