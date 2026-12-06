import type { DecryptedCredential } from "@/context/vault-context";
import { evaluatePasswordStrength } from "@/lib/crypto/password-generator";

export interface SecurityRecommendation {
  id: string;
  severity: "critical" | "warning" | "info";
  title: string;
  description: string;
  affectedCount: number;
}

export interface VaultSecurityAudit {
  totalCredentials: number;
  favoriteCount: number;
  weakCredentials: DecryptedCredential[];
  reusedGroups: Array<{ passwordHashHint: string; credentials: DecryptedCredential[] }>;
  reusedCount: number;
  oldCredentials: DecryptedCredential[];
  strengthDistribution: {
    veryWeak: number;
    weak: number;
    fair: number;
    strong: number;
    veryStrong: number;
  };
  healthScore: number;
  recommendations: SecurityRecommendation[];
}

const OLD_PASSWORD_DAYS = 90;

/**
 * Performs 100% local in-memory security analysis on decrypted credentials.
 * Never transmits plaintext passwords or analysis results to the server.
 */
export function analyzeVaultSecurity(
  credentials: DecryptedCredential[],
  totpEnabled: boolean
): VaultSecurityAudit {
  const weakCredentials: DecryptedCredential[] = [];
  const oldCredentials: DecryptedCredential[] = [];
  const passwordMap = new Map<string, DecryptedCredential[]>();

  const strengthDistribution = {
    veryWeak: 0,
    weak: 0,
    fair: 0,
    strong: 0,
    veryStrong: 0,
  };

  const now = Date.now();
  const oldThresholdMs = OLD_PASSWORD_DAYS * 24 * 60 * 60 * 1000;

  let favoriteCount = 0;

  for (const cred of credentials) {
    if (cred.isFavorite) favoriteCount += 1;

    const strength = evaluatePasswordStrength(cred.password);
    if (strength.score === 0) strengthDistribution.veryWeak += 1;
    else if (strength.score === 1) strengthDistribution.weak += 1;
    else if (strength.score === 2) strengthDistribution.fair += 1;
    else if (strength.score === 3) strengthDistribution.strong += 1;
    else strengthDistribution.veryStrong += 1;

    if (strength.score <= 1) {
      weakCredentials.push(cred);
    }

    const updatedMs = new Date(cred.updatedAt).getTime();
    if (!Number.isNaN(updatedMs) && now - updatedMs > oldThresholdMs) {
      oldCredentials.push(cred);
    }

    const list = passwordMap.get(cred.password) ?? [];
    list.push(cred);
    passwordMap.set(cred.password, list);
  }

  const reusedGroups: Array<{
    passwordHashHint: string;
    credentials: DecryptedCredential[];
  }> = [];
  let reusedCount = 0;

  for (const [pwd, creds] of passwordMap.entries()) {
    if (creds.length > 1) {
      reusedCount += creds.length;
      const masked =
        pwd.length <= 4
          ? "••••"
          : `${pwd.slice(0, 2)}${"•".repeat(Math.min(8, pwd.length - 4))}${pwd.slice(-2)}`;
      reusedGroups.push({
        passwordHashHint: masked,
        credentials: creds,
      });
    }
  }

  let healthScore = 100;
  if (credentials.length > 0) {
    const weakPenalty = (weakCredentials.length / credentials.length) * 45;
    const reusePenalty = (reusedCount / credentials.length) * 35;
    const oldPenalty = (oldCredentials.length / credentials.length) * 15;
    const totpPenalty = totpEnabled ? 0 : 5;
    healthScore = Math.max(
      0,
      Math.round(100 - weakPenalty - reusePenalty - oldPenalty - totpPenalty)
    );
  } else if (!totpEnabled) {
    healthScore = 90;
  }

  const recommendations: SecurityRecommendation[] = [];

  if (weakCredentials.length > 0) {
    recommendations.push({
      id: "weak-passwords",
      severity: "critical",
      title: "Replace weak passwords",
      description: `${weakCredentials.length} credential(s) have low entropy or short passwords. Use the Password Generator to create strong 16+ character passwords.`,
      affectedCount: weakCredentials.length,
    });
  }

  if (reusedCount > 0) {
    recommendations.push({
      id: "reused-passwords",
      severity: "critical",
      title: "Eliminate reused passwords",
      description: `${reusedCount} credential(s) share identical passwords across ${reusedGroups.length} group(s). A breach on one site compromises all of them.`,
      affectedCount: reusedCount,
    });
  }

  if (oldCredentials.length > 0) {
    recommendations.push({
      id: "old-passwords",
      severity: "warning",
      title: "Rotate aging passwords",
      description: `${oldCredentials.length} credential(s) haven't been updated in over ${OLD_PASSWORD_DAYS} days.`,
      affectedCount: oldCredentials.length,
    });
  }

  if (!totpEnabled) {
    recommendations.push({
      id: "enable-2fa",
      severity: "info",
      title: "Enable Two-Factor Authentication (TOTP)",
      description:
        "Add an authenticator app in Security Settings for an extra layer of account protection.",
      affectedCount: 1,
    });
  }

  return {
    totalCredentials: credentials.length,
    favoriteCount,
    weakCredentials,
    reusedGroups,
    reusedCount,
    oldCredentials,
    strengthDistribution,
    healthScore,
    recommendations,
  };
}

