"use client";

import { createContext, useContext, useEffect, useState } from "react";

import { User } from "@supabase/supabase-js";

import { Tables } from "@/lib/database.types";
import { createClient } from "@/lib/supabase/client";

import { getDocumentComments } from "@/actions/comments";
import { Comments } from "../types";

type SaveStatus = "idle" | "saving" | "saved";
type DocumentMode = "editing" | "viewing" | "commenting";

type EditorContextType = {
  document: Tables<"documents"> & {
    starred_documents: Tables<"starred_documents">[];
  };
  comments: Comments[];
  collaborators: Tables<"shared_documents">[];
  user?: User;
  saveStatus: SaveStatus;
  setSaveStatus: (status: SaveStatus) => void;
  documentMode: DocumentMode;
  setDocumentMode: (mode: DocumentMode) => void;
};

const EditorContext = createContext<EditorContextType | undefined>(undefined);

export function EditorProvider({
  children,
  document,
  comments: initialComments,
  collaborators: initialCollaborators,
  user,
}: React.PropsWithChildren<{
  document: Tables<"documents"> & {
    starred_documents: Tables<"starred_documents">[];
  };
  comments: Comments[];
  collaborators: Tables<"shared_documents">[];
  user?: User;
}>) {
  const [comments, setComments] = useState<Comments[]>(initialComments);
  const [collaborators, setCollaborators] =
    useState<Tables<"shared_documents">[]>(initialCollaborators);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [documentMode, setDocumentMode] = useState<DocumentMode>("editing");

  useEffect(() => {
    const supabase = createClient();

    // Subscribe to comments for this document
    // We use a simplified subscription that fetches fresh data on any change
    // This ensures we always have the joined user data
    const commentsChannel = supabase
      .channel(`comments:${document.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "comments",
          filter: `document_id=eq.${document.id}`,
        },
        async () => {
          const freshComments = await getDocumentComments(document.id);
          setComments(freshComments);
        },
      )
      .subscribe();

    // Subscribe to collaborators for this document
    const collaboratorsChannel = supabase
      .channel(`collaborators:${document.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "shared_documents",
          filter: `document_id=eq.${document.id}`,
        },
        (payload) => {
          const newCollaborator = payload.new as Tables<"shared_documents">;
          setCollaborators((current) => [...current, newCollaborator]);
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "shared_documents",
          filter: `document_id=eq.${document.id}`,
        },
        (payload) => {
          const updatedCollaborator = payload.new as Tables<"shared_documents">;
          setCollaborators((current) =>
            current.map((collaborator) =>
              collaborator.id === updatedCollaborator.id
                ? updatedCollaborator
                : collaborator,
            ),
          );
        },
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "shared_documents",
          filter: `document_id=eq.${document.id}`,
        },
        (payload) => {
          const deletedCollaborator = payload.old as Tables<"shared_documents">;
          setCollaborators((current) =>
            current.filter(
              (collaborator) => collaborator.id !== deletedCollaborator.id,
            ),
          );
        },
      )
      .subscribe();

    // Cleanup subscriptions on unmount
    return () => {
      supabase.removeChannel(commentsChannel);
      supabase.removeChannel(collaboratorsChannel);
    };
  }, [document.id, user]);

  return (
    <EditorContext.Provider
      value={{
        document,
        comments,
        collaborators,
        user,
        saveStatus,
        setSaveStatus,
        documentMode,
        setDocumentMode,
      }}
    >
      {children}
    </EditorContext.Provider>
  );
}

export function useEditorContext() {
  const context = useContext(EditorContext);

  if (context === undefined) {
    throw new Error("useEditorContext must be used within EditorProvider");
  }

  return context;
}

export type { SaveStatus, DocumentMode };
