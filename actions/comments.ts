"use server";

import { db } from "@/lib/db";
import { accounts, comments } from "@/lib/db/schema";
import { asc, eq } from "drizzle-orm";

import { Comments } from "@/components/editor/types";

export async function getDocumentComments(documentId: string): Promise<Comments[]> {
    const result = await db
        .select({
            id: comments.id,
            document_id: comments.documentId,
            user_id: comments.userId,
            parent_comment_id: comments.parentCommentId,
            content: comments.content,
            quote_text: comments.quoteText,
            position: comments.position,
            is_resolved: comments.isResolved,
            created_at: comments.createdAt,
            updated_at: comments.updatedAt,
            user_name: accounts.name,
            user_email: accounts.email,
            user_picture_url: accounts.pictureUrl,
            user_public_data: accounts.publicData,
        })
        .from(comments)
        .innerJoin(accounts, eq(comments.userId, accounts.id))
        .where(eq(comments.documentId, documentId))
        .orderBy(asc(comments.createdAt));

    return result.map((c) => ({
        ...c,
        created_at: c.created_at?.toISOString() ?? new Date().toISOString(),
        updated_at: c.updated_at?.toISOString() ?? new Date().toISOString(),
        parent_comment_id: c.parent_comment_id ?? "",
        quote_text: c.quote_text ?? "",
        is_resolved: c.is_resolved ?? false,
        position: c.position as any, // Cast unknown jsonb to any/Json
    }));
}
