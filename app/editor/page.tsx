import { redirect } from "next/navigation";

import { EditorPageHeader } from "@/components/sections/editor-page-header";
import { MyDocumentsSection } from "@/components/sections/my-documents-section";
import { SharedDocumentsSection } from "@/components/sections/shared-documents-section";
import { StarredDocumentsSection } from "@/components/sections/starred-documents-section";
import { TrashSection } from "@/components/sections/trash-section";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { accounts, documents, sharedDocuments, starredDocuments, trashedDocuments } from "@/lib/db/schema";
import { desc, eq, and } from "drizzle-orm";

type EditorPageProps = {
  searchParams: Promise<{ section?: string }>;
};

export default async function EditorPage({ searchParams }: EditorPageProps) {
  const params = await searchParams;
  const section = params.section || "all-documents";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  // Fetch documents owned by user with owner data
  const documentsData = await db
    .select({
      id: documents.id,
      title: documents.title,
      updated_at: documents.updatedAt,
      user_name: accounts.name,
      user_email: accounts.email,
      user_picture_url: accounts.pictureUrl,
    })
    .from(documents)
    .innerJoin(accounts, eq(documents.userId, accounts.id))
    .where(eq(documents.userId, user.id))
    .orderBy(desc(documents.updatedAt));

  const myDocuments = documentsData.map((doc) => ({
    ...doc,
    updated_at: doc.updated_at.toISOString(),
    user_email: doc.user_email ?? undefined,
    user_picture_url: doc.user_picture_url ?? undefined,
  }));

  // Fetch starred documents with owner data
  const starredData = await db
    .select({
      id: documents.id,
      title: documents.title,
      updated_at: documents.updatedAt,
      user_name: accounts.name,
      user_email: accounts.email,
      user_picture_url: accounts.pictureUrl,
    })
    .from(starredDocuments)
    .innerJoin(documents, eq(starredDocuments.documentId, documents.id))
    .innerJoin(accounts, eq(documents.userId, accounts.id))
    .where(eq(starredDocuments.userId, user.id))
    .orderBy(desc(starredDocuments.createdAt));

  const starredDocumentsList = starredData.map((doc) => ({
    ...doc,
    updated_at: doc.updated_at.toISOString(),
    user_email: doc.user_email ?? undefined,
    user_picture_url: doc.user_picture_url ?? undefined,
  }));

  // Fetch documents shared with user with owner data
  const sharedData = await db
    .select({
      id: documents.id,
      title: documents.title,
      updated_at: documents.updatedAt,
      access_level: sharedDocuments.accessLevel,
      user_name: accounts.name,
      user_email: accounts.email,
      user_picture_url: accounts.pictureUrl,
    })
    .from(sharedDocuments)
    .innerJoin(documents, eq(sharedDocuments.documentId, documents.id))
    .innerJoin(accounts, eq(documents.userId, accounts.id))
    .where(and(eq(sharedDocuments.userId, user.id), eq(sharedDocuments.status, "active")))
    .orderBy(desc(documents.updatedAt));

  const sharedDocumentsList = sharedData.map((doc) => ({
    ...doc,
    updated_at: doc.updated_at.toISOString(),
    user_email: doc.user_email ?? undefined,
    user_picture_url: doc.user_picture_url ?? undefined,
  }));

  // Fetch trashed documents with owner data
  const trashedData = await db
    .select({
      id: trashedDocuments.id,
      title: trashedDocuments.title,
      trashed_at: trashedDocuments.trashedAt,
      user_name: accounts.name,
      user_email: accounts.email,
      user_picture_url: accounts.pictureUrl,
    })
    .from(trashedDocuments)
    .innerJoin(accounts, eq(trashedDocuments.userId, accounts.id))
    .where(eq(trashedDocuments.userId, user.id))
    .orderBy(desc(trashedDocuments.trashedAt));

  const trashedDocumentsList = trashedData.map((doc) => ({
    ...doc,
    trashed_at: doc.trashed_at.toISOString(),
    user_email: doc.user_email ?? undefined,
    user_picture_url: doc.user_picture_url ?? undefined,
  }));

  // Determine which sections to show based on the query parameter
  const showRecent = section === "recent";
  const showStarred = section === "starred";
  const showShared = section === "shared";
  const showTrash = section === "trash";
  const showAll = section === "all-documents";

  return (
    <div className="bg-background min-h-screen">
      <EditorPageHeader user={user} />
      <div className="container mx-auto max-w-7xl space-y-12 px-4 py-8">
        {(showRecent || showAll) && (
          <MyDocumentsSection initialDocuments={myDocuments || []} />
        )}
        {(showStarred || showAll) && (
          <StarredDocumentsSection initialDocuments={starredDocumentsList || []} />
        )}
        {(showShared || showAll) && (
          <SharedDocumentsSection initialDocuments={sharedDocumentsList || []} />
        )}
        {(showTrash || showAll) && (
          <TrashSection initialDocuments={trashedDocumentsList || []} />
        )}
      </div>
    </div>
  );
}
