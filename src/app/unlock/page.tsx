"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Shield, Lock, Eye, EyeOff, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useVault } from "@/context/vault-context";

export default function UnlockPage() {
  const router = useRouter();
  const {
    user,
    isAuthenticated,
    isUnlocked,
    isLoading,
    unlockWithMasterPassword,
    logout,
  } = useVault();

  const [masterPassword, setMasterPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isUnlocking, setIsUnlocking] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/login");
    } else if (!isLoading && isUnlocked) {
      router.replace("/dashboard");
    }
  }, [isLoading, isAuthenticated, isUnlocked, router]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsUnlocking(true);
    try {
      await unlockWithMasterPassword(masterPassword);
      setMasterPassword("");
      router.replace("/dashboard");
    } catch {
      setError("Incorrect Master Password. Unable to decrypt vault.");
    } finally {
      setIsUnlocking(false);
    }
  };

  if (isLoading || !user) {
    return (
      <div className="min-h-screen bg-[#0B1120] flex items-center justify-center p-6">
        <div className="text-sm text-[#94A3B8]">Loading session...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B1120] flex items-center justify-center p-6">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#3B82F6]/15 border border-[#3B82F6]/30 text-[#3B82F6]">
            <Shield className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-semibold text-[#F8FAFC]">
            Vault Locked
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Signed in as <span className="text-[#F8FAFC]">{user.email}</span>
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Unlock Your Vault</CardTitle>
            <CardDescription>
              Enter your Master Password to decrypt your vault locally in memory.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleUnlock} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="unlock-password">Master Password</Label>
                <div className="relative">
                  <Input
                    id="unlock-password"
                    type={showPassword ? "text" : "password"}
                    value={masterPassword}
                    onChange={(e) => setMasterPassword(e.target.value)}
                    placeholder="Enter master password"
                    className="pr-10 font-mono"
                    required
                    autoFocus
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

              {error && (
                <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-sm text-[#F87171]">
                  {error}
                </div>
              )}

              <Button type="submit" className="w-full" disabled={isUnlocking}>
                <Lock className="h-4 w-4" />
                {isUnlocking ? "Decrypting Vault..." : "Unlock Vault"}
              </Button>
            </form>

            <div className="pt-2 border-t border-[#263449] flex justify-center">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={async () => {
                  await logout();
                  router.push("/login");
                }}
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

