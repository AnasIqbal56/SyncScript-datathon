"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { notifications, sharedDocuments } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function acceptInvite(notificationId: string) {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) throw new Error("Unauthorized");

    // 1. Get notification to find resourceId (sharedDocumentId)
    const [notification] = await db
        .select()
        .from(notifications)
        .where(and(eq(notifications.id, notificationId), eq(notifications.userId, user.id)))
        .limit(1);

    if (!notification || !notification.resourceId) {
        throw new Error("Notification not found or invalid");
    }

    // 2. Update shared_documents status to active
    await db
        .update(sharedDocuments)
        .set({ status: "active" })
        .where(eq(sharedDocuments.id, notification.resourceId));

    // 3. Mark notification as read
    await db
        .update(notifications)
        .set({ isRead: true })
        .where(eq(notifications.id, notificationId));

    return { success: true };
}

export async function getNotifications() {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) return [];

    return db
        .select()
        .from(notifications)
        .where(eq(notifications.userId, user.id))
        .orderBy(notifications.createdAt); // oldest first? or desc? usually new on top, but waiting for action...
    // Let's do desc
}
