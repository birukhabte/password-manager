"use client";

import { useMemo, useState } from "react";
import { ShieldAlert, AlertTriangle, Clock, ShieldCheck, Pencil } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useVault, type DecryptedCredential } from "@/context/vault-context";
import { analyzeVaultSecurity } from "@/lib/security/password-audit";
import { CredentialFormDialog } from "@/components/vault/credential-form-dialog";

export default function SecurityAuditPage() {
  const { user, credentials } = useVault();
  const [editingCred, setEditingCred] = useState<DecryptedCredential | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const audit = useMemo(
    () => analyzeVaultSecurity(credentials, Boolean(user?.totpEnabled)),
    [credentials, user?.totpEnabled]
  );

  const openFix = (cred: DecryptedCredential) => {
    setEditingCred(cred);
    setFormOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
            Security Audit
          </h1>
          <p className="text-sm text-[#94A3B8]">
            100% local in-memory analysis. Plaintext passwords never leave your browser.
          </p>
        </div>
        <div className="flex items-center gap-2.5 rounded-xl border border-[#263449] bg-[#111827] px-4 py-2.5">
          <ShieldCheck className="h-5 w-5 text-[#22C55E]" />
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
              Health Score
            </p>
            <p className="text-lg font-bold font-mono text-[#F8FAFC]">
              {audit.healthScore}%
            </p>
          </div>
        </div>
      </div>

      {/* Weak Passwords */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="h-4 w-4 text-[#EF4444]" />
            Weak Passwords ({audit.weakCredentials.length})
          </CardTitle>
          <CardDescription>
            Passwords with low entropy or fewer than 8 characters
          </CardDescription>
        </CardHeader>
        <CardContent>
          {audit.weakCredentials.length === 0 ? (
            <p className="text-sm text-[#4ADE80]">
              No weak passwords found in your vault.
            </p>
          ) : (
            <div className="divide-y divide-[#263449]">
              {audit.weakCredentials.map((cred) => (
                <div
                  key={cred.id}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-medium text-[#F8FAFC]">
                      {cred.title}
                    </p>
                    <p className="text-xs text-[#94A3B8]">
                      {cred.email || cred.username || cred.url}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => openFix(cred)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Update
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Reused Passwords */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />
            Reused Passwords ({audit.reusedCount})
          </CardTitle>
          <CardDescription>
            Accounts sharing identical passwords
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {audit.reusedGroups.length === 0 ? (
            <p className="text-sm text-[#4ADE80]">
              Every credential uses a unique password.
            </p>
          ) : (
            audit.reusedGroups.map((group, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-[#263449] bg-[#0B1120] p-4 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#FBBF24]">
                    Pattern: {group.passwordHashHint}
                  </span>
                  <Badge variant="warning">
                    {group.credentials.length} accounts
                  </Badge>
                </div>
                <div className="divide-y divide-[#263449]">
                  {group.credentials.map((cred) => (
                    <div
                      key={cred.id}
                      className="py-2 flex items-center justify-between gap-3"
                    >
                      <span className="text-sm text-[#F8FAFC]">{cred.title}</span>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openFix(cred)}
                      >
                        Rotate
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Aging Passwords */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Clock className="h-4 w-4 text-[#06B6D4]" />
            Aging Passwords (&gt;90 Days) ({audit.oldCredentials.length})
          </CardTitle>
          <CardDescription>
            Credentials that have not been updated in over 90 days
          </CardDescription>
        </CardHeader>
        <CardContent>
          {audit.oldCredentials.length === 0 ? (
            <p className="text-sm text-[#4ADE80]">
              All credentials have been updated within the last 90 days.
            </p>
          ) : (
            <div className="divide-y divide-[#263449]">
              {audit.oldCredentials.map((cred) => (
                <div
                  key={cred.id}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-medium text-[#F8FAFC]">
                      {cred.title}
                    </p>
                    <p className="text-xs text-[#94A3B8]">
                      Last updated:{" "}
                      {new Date(cred.updatedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => openFix(cred)}
                  >
                    Rotate
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <CredentialFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingCredential={editingCred}
      />
    </div>
  );
}

