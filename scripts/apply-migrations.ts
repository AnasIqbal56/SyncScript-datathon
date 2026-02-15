import { config } from "dotenv";
import { db } from "../lib/db";
import { sql } from "drizzle-orm";
import fs from "node:fs";
import path from "node:path";

config({ path: ".env" });

async function main() {
    console.log("Applying missing migrations...");

    try {
        // 1. Apply Comments Migration
        console.log("Applying 'comments.sql'...");
        const commentsSqlPath = path.join(process.cwd(), "supabase/migrations/20251117085638_comments.sql");
        const commentsSql = fs.readFileSync(commentsSqlPath, "utf-8");

        // Split statements (simple split by semicolon at end of line might be risky for functions)
        // Better: Helper function to execute raw SQL block
        // postgres.js handles multiple statements in one `sql` call usually, but let's try.
        await db.execute(sql.raw(commentsSql));
        console.log("✅ Comments migration applied.");

        // 2. Apply Buckets Migration
        console.log("Applying 'buckets.sql'...");
        const bucketsSqlPath = path.join(process.cwd(), "supabase/migrations/20251117115539_buckets.sql");
        const bucketsSql = fs.readFileSync(bucketsSqlPath, "utf-8");

        await db.execute(sql.raw(bucketsSql));
        console.log("✅ Buckets migration applied.");

        console.log("🎉 All missing migrations applied successfully.");
        process.exit(0);

    } catch (error) {
        console.error("❌ Migration Failed:", error);
        process.exit(1);
    }
}

main();
