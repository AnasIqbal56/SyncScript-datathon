import { db } from "../lib/db";
import { sql } from "drizzle-orm";

async function main() {
    console.log("Applying SyncScript schema migration...");

    try {
        // 1. Create Enums
        await db.execute(sql`
      DO $$ BEGIN
        CREATE TYPE global_role_enum AS ENUM ('admin', 'researcher');
        CREATE TYPE vault_role_enum AS ENUM ('owner', 'contributor', 'viewer');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

        // 2. Update Accounts table
        await db.execute(sql`
      ALTER TABLE "accounts" 
      ADD COLUMN IF NOT EXISTS "global_role" global_role_enum DEFAULT 'researcher' NOT NULL,
      ADD COLUMN IF NOT EXISTS "is_approved" boolean DEFAULT false NOT NULL;
    `);

        // 3. Create Vaults
        await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "vaults" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "name" text NOT NULL,
        "description" text,
        "created_by" uuid NOT NULL REFERENCES "accounts"("id") ON DELETE CASCADE,
        "created_at" timestamptz DEFAULT now() NOT NULL
      );
    `);

        // 4. Create Vault Members
        await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "vault_members" (
        "user_id" uuid NOT NULL REFERENCES "accounts"("id") ON DELETE CASCADE,
        "vault_id" uuid NOT NULL REFERENCES "vaults"("id") ON DELETE CASCADE,
        "role" vault_role_enum DEFAULT 'viewer' NOT NULL,
        "joined_at" timestamptz DEFAULT now() NOT NULL,
        PRIMARY KEY ("user_id", "vault_id")
      );
    `);

        // 5. Create Sources
        await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "sources" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "vault_id" uuid NOT NULL REFERENCES "vaults"("id") ON DELETE CASCADE,
        "title" text NOT NULL,
        "url" text,
        "citation" text,
        "metadata_json" jsonb DEFAULT '{}',
        "cloudinary_public_id" text,
        "created_by" uuid REFERENCES "accounts"("id") ON DELETE SET NULL,
        "created_at" timestamptz DEFAULT now() NOT NULL
      );
    `);

        // 6. Create Annotations
        await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "annotations" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "source_id" uuid NOT NULL REFERENCES "sources"("id") ON DELETE CASCADE,
        "content" text NOT NULL,
        "created_by" uuid REFERENCES "accounts"("id") ON DELETE SET NULL,
        "version" integer DEFAULT 1 NOT NULL,
        "created_at" timestamptz DEFAULT now() NOT NULL,
        "updated_at" timestamptz DEFAULT now() NOT NULL
      );
    `);

        // 7. Create Audit Logs
        await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "audit_logs" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "vault_id" uuid REFERENCES "vaults"("id") ON DELETE CASCADE,
        "user_id" uuid REFERENCES "accounts"("id") ON DELETE SET NULL,
        "action_type" text NOT NULL,
        "metadata" jsonb DEFAULT '{}',
        "timestamp" timestamptz DEFAULT now() NOT NULL
      );
    `);

        // 8. Enable Realtime for new tables
        await db.execute(sql`
      ALTER PUBLICATION supabase_realtime ADD TABLE vaults, vault_members, sources, annotations, audit_logs;
    `);

        console.log("SyncScript schema applied successfully!");
    } catch (error) {
        console.error("Error applying migration:", error);
        process.exit(1);
    }

    process.exit(0);
}

main();
