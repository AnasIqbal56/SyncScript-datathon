
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import dotenv from "dotenv";

dotenv.config();

const runMigration = async () => {
    if (!process.env.DATABASE_URL) {
        throw new Error("DATABASE_URL is not defined");
    }

    const connectionString = process.env.DATABASE_URL;
    const sql = postgres(connectionString, { max: 1 });

    console.log("Adding vault_id to documents...");
    try {
        await sql`
            ALTER TABLE "documents" 
            ADD COLUMN IF NOT EXISTS "vault_id" uuid REFERENCES "vaults"("id") ON DELETE CASCADE;
        `;
        console.log("Column added successfully.");
    } catch (e) {
        console.error("Error adding column:", e);
    }

    await sql.end();
    process.exit(0);
};

runMigration().catch((err) => {
    console.error("Script failed:", err);
    process.exit(1);
});
