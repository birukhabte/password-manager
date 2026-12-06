"use client";

import { useEffect, useState } from "react";
import {
  Settings,
  Lock,
  ShieldCheck,
  Smartphone,
  Activity,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useVault } from "@/context/vault-context";
import { apiFetch } from "@/lib/auth/client-api";
import {
  DEFAULT_KDF_PARAMS,
  deriveMasterKey,
  deriveSubkeys,
  generateSaltBase64,
  unwrapDek,
  wrapDek,
} from "@/lib/crypto/vault-crypto";

interface SecurityEventItem {
  id: string;
  eventType: string;
  userAgent: string;
  createdAt: string;
}

export default function SettingsPage() {
  const { user, kdfSalt, kdfParams, vaultMeta, refreshSession } = useVault();

  // Preferences
  const [name, setName] = useState(user?.name ?? "");
  const [autoLockMinutes, setAutoLockMinutes] = useState(
    user?.autoLockMinutes ?? 15
  );
  const [clipboardClearSeconds, setClipboardClearSeconds] = useState(
    user?.clipboardClearSeconds ?? 30
  );
  const [prefMessage, setPrefMessage] = useState<string | null>(null);
  const [prefSaving, setPrefSaving] = useState(false);

  // Master password change
  const [currentMaster, setCurrentMaster] = useState("");
  const [newMaster, setNewMaster] = useState("");
  const [confirmMaster, setConfirmMaster] = useState("");
  const [pwdMessage, setPwdMessage] = useState<string | null>(null);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSaving, setPwdSaving] = useState(false);

  // TOTP 2FA
  const [totpSecret, setTotpSecret] = useState<string | null>(null);
  const [totpUri, setTotpUri] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [totpError, setTotpError] = useState<string | null>(null);

  // Security Events
  const [events, setEvents] = useState<SecurityEventItem[]>([]);

  useEffect(() => {
    apiFetch<{ events: SecurityEventItem[] }>("/api/security-events")
      .then((res) => setEvents(res.events))
      .catch(() => {});
  }, []);

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setPrefMessage(null);
    setPrefSaving(true);
    try {
      await apiFetch("/api/settings", {
        method: "PATCH",
        body: JSON.stringify({
          name: name.trim(),
          autoLockMinutes: Number(autoLockMinutes),
          clipboardClearSeconds: Number(clipboardClearSeconds),
        }),
      });
      await refreshSession();
      setPrefMessage("Vault preferences saved.");
    } finally {
      setPrefSaving(false);
    }
  };

  const handleRotateMasterPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    setPwdMessage(null);

    if (!user || !kdfSalt || !kdfParams || !vaultMeta) return;
    if (newMaster.length < 12) {
      setPwdError("New master password must be at least 12 characters.");
      return;
    }
    if (newMaster !== confirmMaster) {
      setPwdError("New master passwords do not match.");
      return;
    }

    setPwdSaving(true);
    try {
      const currentMasterKey = await deriveMasterKey(
        currentMaster,
        kdfSalt,
        kdfParams
      );
      const { authKey: currentAuthKey, vaultKey: currentVaultKey } =
        await deriveSubkeys(currentMasterKey);
      currentMasterKey.fill(0);

      // Unwrap DEK as extractable=true solely to re-wrap under new vaultKey
      const dek = await unwrapDek(
        vaultMeta.encryptedDekByMaster,
        currentVaultKey,
        true
      );

      const newKdfSalt = generateSaltBase64(16);
      const newKdfParams = DEFAULT_KDF_PARAMS;
      const newMasterKey = await deriveMasterKey(
        newMaster,
        newKdfSalt,
        newKdfParams
      );
      const { authKey: newAuthKey, vaultKey: newVaultKey } =
        await deriveSubkeys(newMasterKey);
      newMasterKey.fill(0);

      const newEncryptedDekByMaster = await wrapDek(
        dek,
        newVaultKey,
        `dek-master:${user.email}:v1`
      );

      await apiFetch("/api/settings/master-password", {
        method: "POST",
        body: JSON.stringify({
          currentAuthKey,
          newAuthKey,
          newKdfSalt,
          newKdfParams,
          newEncryptedDekByMaster,
        }),
      });

      setCurrentMaster("");
      setNewMaster("");
      setConfirmMaster("");
      await refreshSession();
      setPwdMessage("Master password rotated successfully (DEK re-wrapped).");
    } catch (err) {
      setPwdError(
        err instanceof Error ? err.message : "Failed to change master password."
      );
    } finally {
      setPwdSaving(false);
    }
  };

  const handleStartTotp = async () => {
    setTotpError(null);
    try {
      const res = await apiFetch<{ secret: string; otpauthUrl: string }>(
        "/api/settings/totp",
        { method: "POST" }
      );
      setTotpSecret(res.secret);
      setTotpUri(res.otpauthUrl);
    } catch (err) {
      setTotpError(err instanceof Error ? err.message : "Failed to start 2FA.");
    }
  };

  const handleVerifyTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    setTotpError(null);
    try {
      await apiFetch("/api/settings/totp", {
        method: "PUT",
        body: JSON.stringify({ code: totpCode.trim() }),
      });
      setTotpSecret(null);
      setTotpUri(null);
      setTotpCode("");
      await refreshSession();
    } catch (err) {
      setTotpError(err instanceof Error ? err.message : "Invalid code.");
    }
  };

  const handleDisableTotp = async () => {
    await apiFetch("/api/settings/totp", { method: "DELETE" });
    await refreshSession();
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
          Settings &amp; Security
        </h1>
        <p className="text-sm text-[#94A3B8]">
          Configure auto-lock timeouts, master password rotation, 2FA, and audit logs.
        </p>
      </div>

      {/* General & Timeout Preferences */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Settings className="h-4 w-4 text-[#3B82F6]" />
            Vault Preferences
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSavePreferences} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="pref-name">Display Name</Label>
                <Input
                  id="pref-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pref-autolock">Auto-Lock (minutes)</Label>
                <Input
                  id="pref-autolock"
                  type="number"
                  min={1}
                  max={120}
                  value={autoLockMinutes}
                  onChange={(e) => setAutoLockMinutes(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pref-clipboard">Clipboard Clear (seconds)</Label>
                <Input
                  id="pref-clipboard"
                  type="number"
                  min={5}
                  max={300}
                  value={clipboardClearSeconds}
                  onChange={(e) =>
                    setClipboardClearSeconds(Number(e.target.value))
                  }
                />
              </div>
            </div>
            {prefMessage && (
              <p className="text-sm text-[#4ADE80] flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" />
                {prefMessage}
              </p>
            )}
            <Button type="submit" disabled={prefSaving}>
              {prefSaving ? "Saving..." : "Save Preferences"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Change Master Password */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Lock className="h-4 w-4 text-[#06B6D4]" />
            Change Master Password
          </CardTitle>
          <CardDescription>
            Re-wraps your Data Encryption Key locally without re-encrypting every record.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleRotateMasterPassword} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="cur-master">Current Master Password</Label>
                <Input
                  id="cur-master"
                  type="password"
                  className="font-mono"
                  value={currentMaster}
                  onChange={(e) => setCurrentMaster(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-master">New Master Password</Label>
                <Input
                  id="new-master"
                  type="password"
                  className="font-mono"
                  value={newMaster}
                  onChange={(e) => setNewMaster(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="conf-master">Confirm New Password</Label>
                <Input
                  id="conf-master"
                  type="password"
                  className="font-mono"
                  value={confirmMaster}
                  onChange={(e) => setConfirmMaster(e.target.value)}
                  required
                />
              </div>
            </div>
            {pwdError && <p className="text-sm text-[#F87171]">{pwdError}</p>}
            {pwdMessage && (
              <p className="text-sm text-[#4ADE80] flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" />
                {pwdMessage}
              </p>
            )}
            <Button type="submit" variant="secondary" disabled={pwdSaving}>
              {pwdSaving ? "Rotating Keys..." : "Update Master Password"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Two-Factor Authentication */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Smartphone className="h-4 w-4 text-[#22C55E]" />
                Two-Factor Authentication (TOTP)
              </CardTitle>
              <CardDescription>
                Protect account sign-in with an authenticator app.
              </CardDescription>
            </div>
            <Badge variant={user?.totpEnabled ? "success" : "secondary"}>
              {user?.totpEnabled ? "Enabled" : "Disabled"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {user?.totpEnabled ? (
            <Button variant="destructive" onClick={handleDisableTotp}>
              Disable Two-Factor Authentication
            </Button>
          ) : totpSecret ? (
            <form onSubmit={handleVerifyTotp} className="space-y-4">
              <div className="rounded-lg border border-[#263449] bg-[#0B1120] p-4 space-y-2">
                <p className="text-xs text-[#94A3B8]">
                  Add this secret key to Google Authenticator, 1Password, or Authy:
                </p>
                <p className="font-mono text-sm text-[#22D3EE] select-all break-all">
                  {totpSecret}
                </p>
                {totpUri && (
                  <p className="font-mono text-[11px] text-[#64748B] break-all">
                    {totpUri}
                  </p>
                )}
              </div>
              <div className="flex gap-3 items-end">
                <div className="space-y-1.5 flex-1 max-w-xs">
                  <Label htmlFor="totp-verify">6-Digit Verification Code</Label>
                  <Input
                    id="totp-verify"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    placeholder="123456"
                    className="font-mono text-center tracking-widest"
                    maxLength={6}
                    required
                  />
                </div>
                <Button type="submit">
                  <ShieldCheck className="h-4 w-4" />
                  Verify &amp; Enable
                </Button>
              </div>
              {totpError && <p className="text-sm text-[#F87171]">{totpError}</p>}
            </form>
          ) : (
            <Button onClick={handleStartTotp}>
              Set Up Authenticator App
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Security Event Log */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Activity className="h-4 w-4 text-[#3B82F6]" />
            Recent Security Events
          </CardTitle>
          <CardDescription>
            Audit trail of account and vault activity (zero sensitive payloads logged)
          </CardDescription>
        </CardHeader>
        <CardContent>
          {events.length === 0 ? (
            <p className="text-sm text-[#94A3B8]">No recent events recorded.</p>
          ) : (
            <div className="divide-y divide-[#263449] max-h-80 overflow-y-auto">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="py-2.5 flex items-center justify-between gap-4 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Badge variant="secondary" className="font-mono">
                      {ev.eventType}
                    </Badge>
                    <span className="text-[#64748B] truncate max-w-xs">
                      {ev.userAgent}
                    </span>
                  </div>
                  <span className="text-[#94A3B8] shrink-0">
                    {new Date(ev.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

