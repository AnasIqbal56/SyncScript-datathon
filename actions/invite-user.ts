"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { accounts, notifications, sharedDocuments, documents } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function inviteUser({
    email,
    documentId,
    accessLevel,
}: {
    email: string;
    documentId: string;
    accessLevel: "view" | "comment" | "edit";
}) {
    const supabase = await createClient();
    const {
        data: { user: currentUser },
    } = await supabase.auth.getUser();

    if (!currentUser) {
        throw new Error("Unauthorized");
    }

    // 1. Check if user exists in accounts table
    // Since we backfilled accounts, this is reliable for registered users
    const [existingUser] = await db
        .select()
        .from(accounts)
        .where(eq(accounts.email, email))
        .limit(1);

    // 2. Check if document exists and get title
    const [doc] = await db
        .select({ title: documents.title, ownerId: documents.userId })
        .from(documents)
        .where(eq(documents.id, documentId))
        .limit(1);

    if (!doc) throw new Error("Document not found");
    if (doc.ownerId !== currentUser.id) throw new Error("Only owner can invite");

    // 3. Insert into shared_documents
    // If user exists, we link userId and set status to pending
    // If not, we just store email and status pending (waiting for them to sign up)
    const [sharedDoc] = await db
        .insert(sharedDocuments)
        .values({
            documentId,
            email,
            accessLevel,
            sharedBy: currentUser.id,
            userId: existingUser ? existingUser.id : null, // Link if exists
            status: "pending", // Always pending initially
        })
        .returning();

    // 4. If user exists, create notification
    if (existingUser) {
        await db.insert(notifications).values({
            userId: existingUser.id,
            type: "invite",
            title: "New Document Invitation",
            message: `${currentUser.user_metadata.full_name || currentUser.email} invited you to edit "${doc.title}"`,
            resourceId: sharedDoc.id, // We link to the shared_document trigger
        });
    }

    return { success: true, sharedDoc };
}
