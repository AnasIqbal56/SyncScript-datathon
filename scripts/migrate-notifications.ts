import { db } from "../lib/db";
import { sql } from "drizzle-orm";

async function main() {
    console.log("Applying notifications migration...");

    try {
        // 1. Create enum type for status if it doesn't exist
        await db.execute(sql`
      DO $$ BEGIN
        CREATE TYPE account_status_enum AS ENUM ('active', 'pending');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

        // 2. Add status column to shared_documents
        await db.execute(sql`
      ALTER TABLE "shared_documents" 
      ADD COLUMN IF NOT EXISTS "status" account_status_enum DEFAULT 'pending' NOT NULL;
    `);

        // 3. Create notifications table
        await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "notifications" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL REFERENCES "accounts"("id") ON DELETE CASCADE,
        "type" text NOT NULL,
        "title" text NOT NULL,
        "message" text,
        "resource_id" uuid,
        "is_read" boolean DEFAULT false NOT NULL,
        "created_at" timestamptz DEFAULT now() NOT NULL
      );
    `);

        // 4. Enable RLS on notifications
        await db.execute(sql`
      ALTER TABLE "notifications" ENABLE ROW LEVEL SECURITY;
    `);

        // 5. Create RLS policies for notifications
        await db.execute(sql`
      DROP POLICY IF EXISTS "Users can manage their own notifications" ON "notifications";
      CREATE POLICY "Users can manage their own notifications" ON "notifications"
        USING (auth.uid() = user_id)
        WITH CHECK (auth.uid() = user_id);
    `);

        // 6. Enable Realtime for notifications
        // We need to add it to the supabase_realtime publication
        await db.execute(sql`
      ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
    `);

        console.log("Notifications migration applied successfully!");
    } catch (error) {
        console.error("Error applying migration:", error);
        process.exit(1);
    }

    process.exit(0);
}

main();
