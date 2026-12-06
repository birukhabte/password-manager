"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { CredentialList } from "@/components/vault/credential-list";
import { Skeleton } from "@/components/ui/skeleton";

function VaultPageInner() {
  const searchParams = useSearchParams();
  const initialSearch = searchParams.get("q") ?? "";
  const initialCategoryId = searchParams.get("category") ?? "";

  return (
    <CredentialList
      title="All Passwords"
      subtitle="Manage your zero-knowledge encrypted credentials."
      initialSearch={initialSearch}
      initialCategoryId={initialCategoryId}
    />
  );
}

export default function VaultPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <VaultPageInner />
    </Suspense>
  );
}

