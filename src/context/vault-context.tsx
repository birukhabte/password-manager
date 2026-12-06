"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  deriveMasterKey,
  deriveSubkeys,
  unwrapDek,
  verifyVaultVerifier,
  encryptJsonWithDek,
  decryptJsonWithDek,
  type EncryptedEnvelope,
  type KdfParams,
} from "@/lib/crypto/vault-crypto";
import { apiFetch } from "@/lib/auth/client-api";

export interface VaultUser {
  id: string;
  name: string;
  email: string;
  totpEnabled: boolean;
  autoLockMinutes: number;
  clipboardClearSeconds: number;
}

export interface VaultMetadata {
  encryptedDekByMaster: EncryptedEnvelope;
  encryptedDekByRecovery?: EncryptedEnvelope;
  vaultVerifier: EncryptedEnvelope;
  version: number;
}

export interface DecryptedCredential {
  id: string;
  categoryId: string | null;
  isFavorite: boolean;
  title: string;
  url: string;
  username: string;
  email: string;
  password: string;
  notes: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DecryptedNote {
  id: string;
  categoryId: string | null;
  isFavorite: boolean;
  title: string;
  content: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface VaultCategory {
  id: string;
  name: string;
  icon: string;
  color: string;
  isDefault: boolean;
}

interface RawCredentialRecord {
  id: string;
  categoryId: string | null;
  isFavorite: boolean;
  encryptedPayload: EncryptedEnvelope;
  createdAt: string;
  updatedAt: string;
}

interface RawNoteRecord {
  id: string;
  categoryId: string | null;
  isFavorite: boolean;
  encryptedPayload: EncryptedEnvelope;
  createdAt: string;
  updatedAt: string;
}

interface VaultContextValue {
  user: VaultUser | null;
  kdfSalt: string | null;
  kdfParams: KdfParams | null;
  vaultMeta: VaultMetadata | null;
  isAuthenticated: boolean;
  isUnlocked: boolean;
  isLoading: boolean;
  credentials: DecryptedCredential[];
  notes: DecryptedNote[];
  categories: VaultCategory[];
  clipboardCountdown: number | null;
  setSessionData: (data: {
    user: VaultUser;
    kdfSalt: string;
    kdfParams: KdfParams;
    vault: VaultMetadata;
  }) => void;
  unlockWithMasterPassword: (masterPassword: string) => Promise<void>;
  unlockWithDek: (dek: CryptoKey) => Promise<void>;
  lockVault: () => void;
  logout: () => Promise<void>;
  refreshVaultItems: () => Promise<void>;
  getDekOrThrow: () => CryptoKey;
  encryptCredentialPayload: (
    payload: Omit<
      DecryptedCredential,
      "id" | "categoryId" | "isFavorite" | "createdAt" | "updatedAt"
    >
  ) => Promise<EncryptedEnvelope>;
  encryptNotePayload: (
    payload: Omit<
      DecryptedNote,
      "id" | "categoryId" | "isFavorite" | "createdAt" | "updatedAt"
    >
  ) => Promise<EncryptedEnvelope>;
  copySensitive: (text: string) => Promise<void>;
  refreshSession: () => Promise<void>;
}

const VaultContext = createContext<VaultContextValue | null>(null);

export function VaultProvider({ children }: { children: React.ReactNode }) {
  // DEK stays strictly in a ref (never in React state, URL, or storage)
  const dekRef = useRef<CryptoKey | null>(null);
  const clipboardTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [user, setUser] = useState<VaultUser | null>(null);
  const [kdfSalt, setKdfSalt] = useState<string | null>(null);
  const [kdfParams, setKdfParams] = useState<KdfParams | null>(null);
  const [vaultMeta, setVaultMeta] = useState<VaultMetadata | null>(null);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [credentials, setCredentials] = useState<DecryptedCredential[]>([]);
  const [notes, setNotes] = useState<DecryptedNote[]>([]);
  const [categories, setCategories] = useState<VaultCategory[]>([]);
  const [clipboardCountdown, setClipboardCountdown] = useState<number | null>(
    null
  );

  const lockVault = useCallback(() => {
    dekRef.current = null;
    setIsUnlocked(false);
    setCredentials([]);
    setNotes([]);
    setCategories([]);
  }, []);

  const refreshSession = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await apiFetch<{
        user: VaultUser;
        kdfSalt: string;
        kdfParams: KdfParams;
        vault: VaultMetadata;
      }>("/api/auth/me");
      setUser(data.user);
      setKdfSalt(data.kdfSalt);
      setKdfParams(data.kdfParams);
      setVaultMeta(data.vault);
    } catch {
      setUser(null);
      setKdfSalt(null);
      setKdfParams(null);
      setVaultMeta(null);
      lockVault();
    } finally {
      setIsLoading(false);
    }
  }, [lockVault]);

  useEffect(() => {
    let cancelled = false;
    apiFetch<{
      user: VaultUser;
      kdfSalt: string;
      kdfParams: KdfParams;
      vault: VaultMetadata;
    }>("/api/auth/me")
      .then((data) => {
        if (cancelled) return;
        setUser(data.user);
        setKdfSalt(data.kdfSalt);
        setKdfParams(data.kdfParams);
        setVaultMeta(data.vault);
        setIsLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setUser(null);
        setKdfSalt(null);
        setKdfParams(null);
        setVaultMeta(null);
        lockVault();
        setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [lockVault]);

  const setSessionData = useCallback(
    (data: {
      user: VaultUser;
      kdfSalt: string;
      kdfParams: KdfParams;
      vault: VaultMetadata;
    }) => {
      setUser(data.user);
      setKdfSalt(data.kdfSalt);
      setKdfParams(data.kdfParams);
      setVaultMeta(data.vault);
      setIsLoading(false);
    },
    []
  );

  const loadAndDecryptVaultItems = useCallback(
    async (dek: CryptoKey, userId: string) => {
      const [credsRes, notesRes, catsRes] = await Promise.all([
        apiFetch<{ credentials: RawCredentialRecord[] }>("/api/credentials"),
        apiFetch<{ notes: RawNoteRecord[] }>("/api/notes"),
        apiFetch<{ categories: VaultCategory[] }>("/api/categories"),
      ]);

      const decryptedCreds = await Promise.all(
        credsRes.credentials.map(async (item) => {
          const payload = await decryptJsonWithDek<{
            title: string;
            url?: string;
            username?: string;
            email?: string;
            password: string;
            notes?: string;
            tags?: string[];
          }>(dek, item.encryptedPayload, `credential:${userId}:`);
          return {
            id: item.id,
            categoryId: item.categoryId,
            isFavorite: item.isFavorite,
            title: payload.title,
            url: payload.url ?? "",
            username: payload.username ?? "",
            email: payload.email ?? "",
            password: payload.password,
            notes: payload.notes ?? "",
            tags: payload.tags ?? [],
            createdAt: item.createdAt,
            updatedAt: item.updatedAt,
          };
        })
      );

      const decryptedNotes = await Promise.all(
        notesRes.notes.map(async (item) => {
          const payload = await decryptJsonWithDek<{
            title: string;
            content: string;
            tags?: string[];
          }>(dek, item.encryptedPayload, `note:${userId}:`);
          return {
            id: item.id,
            categoryId: item.categoryId,
            isFavorite: item.isFavorite,
            title: payload.title,
            content: payload.content,
            tags: payload.tags ?? [],
            createdAt: item.createdAt,
            updatedAt: item.updatedAt,
          };
        })
      );

      setCredentials(decryptedCreds);
      setNotes(decryptedNotes);
      setCategories(catsRes.categories);
    },
    []
  );

  const unlockWithDek = useCallback(
    async (dek: CryptoKey) => {
      if (!user || !vaultMeta) {
        throw new Error("Session not initialized.");
      }
      const verified = await verifyVaultVerifier(
        dek,
        vaultMeta.vaultVerifier,
        user.email
      );
      if (!verified) {
        throw new Error("Vault verification failed.");
      }
      dekRef.current = dek;
      await loadAndDecryptVaultItems(dek, user.id);
      setIsUnlocked(true);
      apiFetch("/api/vault/unlock", { method: "POST" }).catch(() => {});
    },
    [user, vaultMeta, loadAndDecryptVaultItems]
  );

  const unlockWithMasterPassword = useCallback(
    async (masterPassword: string) => {
      if (!user || !kdfSalt || !kdfParams || !vaultMeta) {
        throw new Error("Vault metadata not loaded.");
      }
      const masterKey = await deriveMasterKey(
        masterPassword,
        kdfSalt,
        kdfParams
      );
      const { vaultKey } = await deriveSubkeys(masterKey);
      masterKey.fill(0);

      const dek = await unwrapDek(vaultMeta.encryptedDekByMaster, vaultKey, false);
      await unlockWithDek(dek);
    },
    [user, kdfSalt, kdfParams, vaultMeta, unlockWithDek]
  );

  const refreshVaultItems = useCallback(async () => {
    if (!dekRef.current || !user) return;
    await loadAndDecryptVaultItems(dekRef.current, user.id);
  }, [user, loadAndDecryptVaultItems]);

  const getDekOrThrow = useCallback((): CryptoKey => {
    if (!dekRef.current) {
      throw new Error("Vault is locked.");
    }
    return dekRef.current;
  }, []);

  const encryptCredentialPayload = useCallback(
    async (
      payload: Omit<
        DecryptedCredential,
        "id" | "categoryId" | "isFavorite" | "createdAt" | "updatedAt"
      >
    ) => {
      const dek = getDekOrThrow();
      if (!user) throw new Error("Not authenticated.");
      return encryptJsonWithDek(dek, payload, `credential:${user.id}:v1`);
    },
    [getDekOrThrow, user]
  );

  const encryptNotePayload = useCallback(
    async (
      payload: Omit<
        DecryptedNote,
        "id" | "categoryId" | "isFavorite" | "createdAt" | "updatedAt"
      >
    ) => {
      const dek = getDekOrThrow();
      if (!user) throw new Error("Not authenticated.");
      return encryptJsonWithDek(dek, payload, `note:${user.id}:v1`);
    },
    [getDekOrThrow, user]
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } finally {
      lockVault();
      setUser(null);
      setKdfSalt(null);
      setKdfParams(null);
      setVaultMeta(null);
    }
  }, [lockVault]);

  const copySensitive = useCallback(
    async (text: string) => {
      await navigator.clipboard.writeText(text);
      if (clipboardTimerRef.current) {
        clearInterval(clipboardTimerRef.current);
      }
      const seconds = user?.clipboardClearSeconds ?? 30;
      setClipboardCountdown(seconds);

      clipboardTimerRef.current = setInterval(() => {
        setClipboardCountdown((prev) => {
          if (prev === null || prev <= 1) {
            if (clipboardTimerRef.current) {
              clearInterval(clipboardTimerRef.current);
              clipboardTimerRef.current = null;
            }
            navigator.clipboard.writeText("").catch(() => {});
            return null;
          }
          return prev - 1;
        });
      }, 1000);
    },
    [user?.clipboardClearSeconds]
  );

  // Automatic inactivity lock
  useEffect(() => {
    if (!isUnlocked || !user) return;
    const timeoutMs = (user.autoLockMinutes ?? 15) * 60 * 1000;
    let timer: ReturnType<typeof setTimeout>;

    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        lockVault();
      }, timeoutMs);
    };

    const events = ["mousemove", "keydown", "mousedown", "touchstart", "scroll"];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [isUnlocked, user, lockVault]);

  return (
    <VaultContext.Provider
      value={{
        user,
        kdfSalt,
        kdfParams,
        vaultMeta,
        isAuthenticated: Boolean(user),
        isUnlocked,
        isLoading,
        credentials,
        notes,
        categories,
        clipboardCountdown,
        setSessionData,
        unlockWithMasterPassword,
        unlockWithDek,
        lockVault,
        logout,
        refreshVaultItems,
        getDekOrThrow,
        encryptCredentialPayload,
        encryptNotePayload,
        copySensitive,
        refreshSession,
      }}
    >
      {children}
    </VaultContext.Provider>
  );
}

export function useVault(): VaultContextValue {
  const ctx = useContext(VaultContext);
  if (!ctx) {
    throw new Error("useVault must be used within a VaultProvider");
  }
  return ctx;
}
