"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  KeyRound,
  Star,
  ShieldAlert,
  Clock,
  ShieldCheck,
  Plus,
  Wand2,
  ArrowRight,
  AlertTriangle,
  Info,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useVault, type DecryptedCredential } from "@/context/vault-context";
import { analyzeVaultSecurity } from "@/lib/security/password-audit";
import { CredentialFormDialog } from "@/components/vault/credential-form-dialog";

export default function DashboardOverviewPage() {
  const { user, credentials, notes } = useVault();
  const [formOpen, setFormOpen] = useState(false);

  const audit = useMemo(
    () => analyzeVaultSecurity(credentials, Boolean(user?.totpEnabled)),
    [credentials, user?.totpEnabled]
  );

  const recentCredentials = useMemo(() => {
    return [...credentials]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, 5);
  }, [credentials]);

  const totalDist = Math.max(audit.totalCredentials, 1);

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC]">
            Welcome back, {user?.name.split(" ")[0]}
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Your vault is decrypted locally in memory. {notes.length} secure note
            {notes.length === 1 ? "" : "s"} stored.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/dashboard/generator">
            <Button variant="secondary">
              <Wand2 className="h-4 w-4 text-[#06B6D4]" />
              Generate Password
            </Button>
          </Link>
          <Button onClick={() => setFormOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Credential
          </Button>
        </div>
      </div>

      {/* Security Overview Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-[#94A3B8]">
              Total Saved
            </span>
            <KeyRound className="h-4 w-4 text-[#3B82F6]" />
          </div>
          <p className="mt-3 text-3xl font-bold text-[#F8FAFC]">
            {audit.totalCredentials}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Encrypted credentials</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-[#94A3B8]">
              Favorites
            </span>
            <Star className="h-4 w-4 text-[#F59E0B]" />
          </div>
          <p className="mt-3 text-3xl font-bold text-[#F8FAFC]">
            {audit.favoriteCount}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Starred accounts</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-[#94A3B8]">
              Weak Passwords
            </span>
            <ShieldAlert className="h-4 w-4 text-[#EF4444]" />
          </div>
          <p className="mt-3 text-3xl font-bold text-[#EF4444]">
            {audit.weakCredentials.length}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Low entropy</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-[#94A3B8]">
              Reused
            </span>
            <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />
          </div>
          <p className="mt-3 text-3xl font-bold text-[#F59E0B]">
            {audit.reusedCount}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Shared passwords</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-[#94A3B8]">
              Aging (&gt;90d)
            </span>
            <Clock className="h-4 w-4 text-[#06B6D4]" />
          </div>
          <p className="mt-3 text-3xl font-bold text-[#F8FAFC]">
            {audit.oldCredentials.length}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Need rotation</p>
        </Card>
      </div>

      {/* Password Health & Recommendations */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Password Health Score</CardTitle>
                <CardDescription>
                  Computed locally in memory — never transmitted
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className="h-5 w-5"
                  style={{
                    color:
                      audit.healthScore >= 80
                        ? "#22C55E"
                        : audit.healthScore >= 50
                        ? "#F59E0B"
                        : "#EF4444",
                  }}
                />
                <span className="text-2xl font-bold font-mono text-[#F8FAFC]">
                  {audit.healthScore}%
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-3 w-full rounded-full bg-[#1E293B] overflow-hidden flex">
              <div
                style={{
                  width: `${(audit.strengthDistribution.veryStrong / totalDist) * 100}%`,
                }}
                className="bg-[#22C55E]"
                title="Very Strong"
              />
              <div
                style={{
                  width: `${(audit.strengthDistribution.strong / totalDist) * 100}%`,
                }}
                className="bg-[#06B6D4]"
                title="Strong"
              />
              <div
                style={{
                  width: `${(audit.strengthDistribution.fair / totalDist) * 100}%`,
                }}
                className="bg-[#F59E0B]"
                title="Fair"
              />
              <div
                style={{
                  width: `${((audit.strengthDistribution.weak + audit.strengthDistribution.veryWeak) / totalDist) * 100}%`,
                }}
                className="bg-[#EF4444]"
                title="Weak / Very Weak"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-lg bg-[#0B1120] border border-[#263449] p-2.5">
                <span className="text-[#22C55E] font-semibold block">
                  {audit.strengthDistribution.veryStrong}
                </span>
                <span className="text-[#94A3B8]">Very Strong</span>
              </div>
              <div className="rounded-lg bg-[#0B1120] border border-[#263449] p-2.5">
                <span className="text-[#06B6D4] font-semibold block">
                  {audit.strengthDistribution.strong}
                </span>
                <span className="text-[#94A3B8]">Strong</span>
              </div>
              <div className="rounded-lg bg-[#0B1120] border border-[#263449] p-2.5">
                <span className="text-[#F59E0B] font-semibold block">
                  {audit.strengthDistribution.fair}
                </span>
                <span className="text-[#94A3B8]">Fair</span>
              </div>
              <div className="rounded-lg bg-[#0B1120] border border-[#263449] p-2.5">
                <span className="text-[#EF4444] font-semibold block">
                  {audit.strengthDistribution.weak +
                    audit.strengthDistribution.veryWeak}
                </span>
                <span className="text-[#94A3B8]">Weak</span>
              </div>
            </div>

            <Link
              href="/dashboard/audit"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3B82F6] hover:underline"
            >
              Open Full Security Audit
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Security Recommendations</CardTitle>
            <CardDescription>
              Actionable steps to harden your vault
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {audit.recommendations.length === 0 ? (
              <div className="rounded-lg border border-[#22C55E]/30 bg-[#22C55E]/10 p-4 text-sm text-[#4ADE80]">
                Excellent! No weak, reused, or aging passwords detected and 2FA
                is enabled.
              </div>
            ) : (
              audit.recommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-lg border border-[#263449] bg-[#0B1120] p-3.5 flex items-start gap-3"
                >
                  {rec.severity === "critical" ? (
                    <ShieldAlert className="h-4 w-4 text-[#EF4444] shrink-0 mt-0.5" />
                  ) : rec.severity === "warning" ? (
                    <AlertTriangle className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
                  ) : (
                    <Info className="h-4 w-4 text-[#06B6D4] shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-[#F8FAFC]">
                        {rec.title}
                      </p>
                      <Badge
                        variant={
                          rec.severity === "critical"
                            ? "danger"
                            : rec.severity === "warning"
                            ? "warning"
                            : "cyan"
                        }
                      >
                        {rec.severity}
                      </Badge>
                    </div>
                    <p className="text-xs text-[#94A3B8]">{rec.description}</p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recently Added */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recently Added Credentials</CardTitle>
            <CardDescription>Latest encrypted entries in your vault</CardDescription>
          </div>
          <Link href="/dashboard/vault">
            <Button variant="ghost" size="sm">
              View All
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {recentCredentials.length === 0 ? (
            <p className="text-sm text-[#94A3B8] py-4">
              No credentials saved yet. Click &ldquo;Add Credential&rdquo; to
              get started.
            </p>
          ) : (
            <div className="divide-y divide-[#263449]">
              {recentCredentials.map((cred: DecryptedCredential) => (
                <div
                  key={cred.id}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#F8FAFC] truncate">
                      {cred.title}
                    </p>
                    <p className="text-xs text-[#94A3B8] truncate">
                      {cred.email || cred.username || cred.url || "No identifier"}
                    </p>
                  </div>
                  <span className="text-xs text-[#64748B] shrink-0">
                    {new Date(cred.createdAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <CredentialFormDialog open={formOpen} onOpenChange={setFormOpen} />
    </div>
  );
}

