"use client";

import { CredentialList } from "@/components/vault/credential-list";

export default function FavoritesPage() {
  return (
    <CredentialList
      title="Favorites"
      subtitle="Quick access to your starred credentials."
      onlyFavorites
    />
  );
}

