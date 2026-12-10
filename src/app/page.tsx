"use client";

import Link from "next/link";
import { Shield, Lock, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useVault } from "@/context/vault-context";

export default function LandingPage() {
  const { isAuthenticated, isUnlocked } = useVault();

  return (
    <div className="min-h-screen bg-[#0B1120] text-[#F8FAFC] flex flex-col">
      {/* Minimal Header */}
      <header className="border-b border-[#263449]/70 bg-[#0B1120]">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3B82F6]/15 border border-[#3B82F6]/30 text-[#3B82F6]">
              <Shield className="h-4 w-4" />
            </div>
            <span className="text-base font-semibold tracking-tight">
              SecureVault
            </span>
          </Link>

          <div className="flex items-center gap-2.5">
            <Link href="/interview-bank">
              <Button variant="ghost" size="sm">
                Interview Bank
              </Button>
            </Link>
            {isAuthenticated ? (
              <Link href={isUnlocked ? "/dashboard" : "/unlock"}>
                <Button size="sm">
                  {isUnlocked ? "Dashboard" : "Unlock Vault"}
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

      {/* Clean Centered Hero */}
      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-xl text-center space-y-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#111827] border border-[#263449] text-[#3B82F6] shadow-lg shadow-black/30">
            <Lock className="h-6 w-6" />
          </div>

          <div className="space-y-4">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#F8FAFC]">
              Simple, Zero-Knowledge Password Security
            </h1>
            <p className="text-base text-[#94A3B8] leading-relaxed">
              Your passwords and notes are encrypted locally with Argon2id and
              AES-256-GCM before leaving your browser.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            {isAuthenticated ? (
              <Link
                href={isUnlocked ? "/dashboard" : "/unlock"}
                className="w-full sm:w-auto"
              >
                <Button size="lg" className="w-full sm:w-auto">
                  {isUnlocked ? "Open Dashboard" : "Unlock Your Vault"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login" className="w-full sm:w-auto">
                  <Button size="lg" className="w-full sm:w-auto min-w-[160px]">
                    Sign In
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/setup" className="w-full sm:w-auto">
                  <Button
                    variant="secondary"
                    size="lg"
                    className="w-full sm:w-auto min-w-[160px]"
                  >
                    Create Vault
                  </Button>
                </Link>
              </>
            )}
          </div>

          <div className="pt-6 border-t border-[#263449]/60 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-[#64748B]">
            <span>Client-side Argon2id + AES-256-GCM</span>
            <span>•</span>
            <span>In-memory decryption only</span>
            <span>•</span>
            <span>Encrypted backups</span>
          </div>
        </div>
      </main>
    </div>
  );
}
