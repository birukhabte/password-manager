"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Shield,
  LayoutDashboard,
  KeyRound,
  Star,
  FolderKanban,
  FileText,
  Wand2,
  ShieldAlert,
  Archive,
  Settings,
  Search,
  Lock,
  LogOut,
  Menu,
  X,
  ClipboardCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useVault } from "@/context/vault-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/vault", label: "All Passwords", icon: KeyRound },
  { href: "/dashboard/favorites", label: "Favorites", icon: Star },
  { href: "/dashboard/categories", label: "Categories", icon: FolderKanban },
  { href: "/dashboard/notes", label: "Secure Notes", icon: FileText },
  { href: "/dashboard/generator", label: "Generator", icon: Wand2 },
  { href: "/dashboard/audit", label: "Security Audit", icon: ShieldAlert },
  { href: "/dashboard/backup", label: "Backup", icon: Archive },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

function SidebarContent({
  pathname,
  userName,
  userEmail,
  onNavigate,
  onSignOut,
}: {
  pathname: string;
  userName: string;
  userEmail: string;
  onNavigate?: () => void;
  onSignOut: () => Promise<void>;
}) {
  return (
    <div className="flex h-full flex-col bg-[#0F172A] border-r border-[#263449]">
      <div className="flex h-16 items-center gap-2.5 px-5 border-b border-[#263449]">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#3B82F6]/15 border border-[#3B82F6]/30 text-[#3B82F6]">
          <Shield className="h-5 w-5" />
        </div>
        <div>
          <span className="text-base font-semibold tracking-tight text-[#F8FAFC] block">
            SecureVault
          </span>
          <span className="text-[11px] text-[#06B6D4] font-medium block -mt-0.5">
            Midnight Security
          </span>
        </div>
      </div>

      <nav className="flex-1 space-y-1 p-3 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150",
                active
                  ? "bg-[#3B82F6]/15 text-[#60A5FA] border border-[#3B82F6]/30 shadow-sm"
                  : "text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#F8FAFC] border border-transparent"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#263449] space-y-2">
        <div className="rounded-lg bg-[#111827] border border-[#263449] p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#F8FAFC] truncate">
              {userName}
            </span>
            <span className="inline-flex h-2 w-2 rounded-full bg-[#22C55E]" />
          </div>
          <p className="text-xs text-[#94A3B8] truncate">{userEmail}</p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start text-[#94A3B8] hover:text-[#EF4444]"
          onClick={onSignOut}
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </Button>
      </div>
    </div>
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    isAuthenticated,
    isUnlocked,
    isLoading,
    lockVault,
    logout,
    clipboardCountdown,
  } = useVault();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");

  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated) {
        router.replace("/login");
      } else if (!isUnlocked) {
        router.replace("/unlock");
      }
    }
  }, [isLoading, isAuthenticated, isUnlocked, router]);

  if (isLoading || !isAuthenticated || !isUnlocked || !user) {
    return (
      <div className="min-h-screen bg-[#0B1120] flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalSearch.trim();
    if (q) {
      router.push(`/dashboard/vault?q=${encodeURIComponent(q)}`);
    } else {
      router.push("/dashboard/vault");
    }
  };

  const handleSignOut = async () => {
    await logout();
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-[#0B1120] text-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        <SidebarContent
          pathname={pathname}
          userName={user.name}
          userEmail={user.email}
          onSignOut={handleSignOut}
        />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 h-full">
            <SidebarContent
              pathname={pathname}
              userName={user.name}
              userEmail={user.email}
              onNavigate={() => setMobileOpen(false)}
              onSignOut={handleSignOut}
            />
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
              className="absolute right-3 top-4 rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#1E293B]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Nav */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#263449] bg-[#0B1120]/90 backdrop-blur-md px-4 sm:px-6">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden rounded-lg p-2 text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#F8FAFC]"
            >
              <Menu className="h-5 w-5" />
            </button>
            <form onSubmit={handleGlobalSearch} className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B]" />
              <Input
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search vault credentials..."
                className="pl-9 h-9 bg-[#111827]"
              />
            </form>
          </div>

          <div className="flex items-center gap-2.5">
            {clipboardCountdown !== null && (
              <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-[#06B6D4]/30 bg-[#06B6D4]/10 px-2.5 py-1 text-xs text-[#22D3EE]">
                <ClipboardCheck className="h-3.5 w-3.5" />
                <span>Clipboard clears in {clipboardCountdown}s</span>
              </div>
            )}

            <div className="hidden md:flex items-center gap-1.5 rounded-lg border border-[#22C55E]/30 bg-[#22C55E]/10 px-2.5 py-1 text-xs text-[#4ADE80]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
              <span>Vault Unlocked</span>
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                lockVault();
                router.push("/unlock");
              }}
              title="Lock Vault Now"
            >
              <Lock className="h-3.5 w-3.5 text-[#3B82F6]" />
              <span className="hidden sm:inline">Lock Vault</span>
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

