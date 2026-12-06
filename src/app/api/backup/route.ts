import { NextRequest, NextResponse } from "next/server";
import {
  Vault,
  Category,
  CredentialMetadata,
  SecureNote,
} from "@/lib/db/models";
import { backupFileSchema } from "@/lib/validation/schemas";
import {
  getAuthenticatedSession,
  verifyCsrfToken,
  logSecurityEvent,
} from "@/lib/auth/server-auth";

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthenticatedSession();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [vault, categories, credentials, notes] = await Promise.all([
      Vault.findOne({ userId: auth.user._id }).lean(),
      Category.find({ userId: auth.user._id }).lean(),
      CredentialMetadata.find({ userId: auth.user._id }).lean(),
      SecureNote.find({ userId: auth.user._id }).lean(),
    ]);

    if (!vault) {
      return NextResponse.json({ error: "Vault not found." }, { status: 404 });
    }

    const categoryMap = new Map(
      categories.map((c) => [c._id.toString(), c.name])
    );

    const backup = {
      format: "securevault-encrypted-backup" as const,
      version: 1 as const,
      exportedAt: new Date().toISOString(),
      kdfSalt: auth.user.kdfSalt,
      kdfParams: auth.user.kdfParams,
      encryptedDekByMaster: vault.encryptedDekByMaster,
      vaultVerifier: vault.vaultVerifier,
      categories: categories.map((c) => ({
        id: c._id.toString(),
        name: c.name,
        icon: c.icon,
        color: c.color,
        isDefault: c.isDefault,
      })),
      credentials: credentials.map((cred) => ({
        id: cred._id.toString(),
        categoryName: cred.categoryId
          ? categoryMap.get(cred.categoryId.toString()) ?? null
          : null,
        isFavorite: cred.isFavorite,
        encryptedPayload: cred.encryptedPayload,
        createdAt: cred.createdAt.toISOString(),
        updatedAt: cred.updatedAt.toISOString(),
      })),
      notes: notes.map((note) => ({
        id: note._id.toString(),
        categoryName: note.categoryId
          ? categoryMap.get(note.categoryId.toString()) ?? null
          : null,
        isFavorite: note.isFavorite,
        encryptedPayload: note.encryptedPayload,
        createdAt: note.createdAt.toISOString(),
        updatedAt: note.updatedAt.toISOString(),
      })),
    };

    await logSecurityEvent({
      userId: auth.user._id,
      eventType: "BACKUP_EXPORTED",
      req,
      metadata: {
        credentialsCount: credentials.length,
        notesCount: notes.length,
      },
    });

    return NextResponse.json({ backup });
  } catch {
    return NextResponse.json(
      { error: "Failed to export encrypted backup." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedSession();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!verifyCsrfToken(req, auth.session)) {
      return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = backupFileSchema.safeParse(body?.backup ?? body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid encrypted backup structure." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const mode: "skip" | "replace" =
      body?.duplicateMode === "replace" ? "replace" : "skip";

    // Ensure categories exist
    const existingCats = await Category.find({ userId: auth.user._id });
    const catByName = new Map(existingCats.map((c) => [c.name, c._id]));

    for (const cat of data.categories) {
      if (!catByName.has(cat.name)) {
        const created = await Category.create({
          userId: auth.user._id,
          name: cat.name,
          icon: cat.icon,
          color: cat.color,
          isDefault: cat.isDefault,
        });
        catByName.set(created.name, created._id);
      }
    }

    // Duplicate detection via ciphertext fingerprint
    const existingCreds = await CredentialMetadata.find({
      userId: auth.user._id,
    }).select("encryptedPayload.ciphertext _id");
    const existingCredCiphertexts = new Set(
      existingCreds.map((c) => c.encryptedPayload.ciphertext)
    );

    let importedCreds = 0;
    let skippedCreds = 0;

    if (mode === "replace") {
      await CredentialMetadata.deleteMany({ userId: auth.user._id });
      existingCredCiphertexts.clear();
    }

    for (const cred of data.credentials) {
      if (existingCredCiphertexts.has(cred.encryptedPayload.ciphertext)) {
        skippedCreds += 1;
        continue;
      }
      await CredentialMetadata.create({
        userId: auth.user._id,
        categoryId: cred.categoryName
          ? catByName.get(cred.categoryName) ?? null
          : null,
        isFavorite: cred.isFavorite,
        encryptedPayload: cred.encryptedPayload,
      });
      importedCreds += 1;
    }

    const existingNotes = await SecureNote.find({
      userId: auth.user._id,
    }).select("encryptedPayload.ciphertext _id");
    const existingNoteCiphertexts = new Set(
      existingNotes.map((n) => n.encryptedPayload.ciphertext)
    );

    let importedNotes = 0;
    let skippedNotes = 0;

    if (mode === "replace") {
      await SecureNote.deleteMany({ userId: auth.user._id });
      existingNoteCiphertexts.clear();
    }

    for (const note of data.notes) {
      if (existingNoteCiphertexts.has(note.encryptedPayload.ciphertext)) {
        skippedNotes += 1;
        continue;
      }
      await SecureNote.create({
        userId: auth.user._id,
        categoryId: note.categoryName
          ? catByName.get(note.categoryName) ?? null
          : null,
        isFavorite: note.isFavorite,
        encryptedPayload: note.encryptedPayload,
      });
      importedNotes += 1;
    }

    await logSecurityEvent({
      userId: auth.user._id,
      eventType: "BACKUP_IMPORTED",
      req,
      metadata: { importedCreds, skippedCreds, importedNotes, skippedNotes },
    });

    return NextResponse.json({
      success: true,
      summary: {
        importedCreds,
        skippedCreds,
        importedNotes,
        skippedNotes,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to import encrypted backup." },
      { status: 500 }
    );
  }
}

