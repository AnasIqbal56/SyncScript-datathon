import { config } from "dotenv";
import { db } from "../lib/db";
import { accounts, documents } from "../lib/db/schema";
import { sql } from "drizzle-orm";

config({ path: ".env" });

async function main() {
    try {
        console.log("Testing DB connection...");

        // Check accounts table
        const users = await db.select().from(accounts);
        console.log("Accounts query success. Found:", users.length, "users in public.accounts");

        // Check auth.users (raw query)
        const authResult = await db.execute(sql`SELECT count(*) as count FROM auth.users`);
        const authCount = Number(authResult[0].count);
        console.log("Auth users query success. Found:", authCount, "users in auth.users");

        if (authCount > 0 && users.length === 0) {
            console.warn("\n⚠️  WARNING: Users exist in auth system but not in public.accounts.");
            console.warn("This means existing users cannot use the app until accounts are backfilled.");
        }

        // Check for critical function
        const funcResult = await db.execute(sql`
      SELECT routine_name 
      FROM information_schema.routines 
      WHERE routine_schema = 'public' 
      AND routine_name = 'new_user_created_setup'
    `);

        if (funcResult.length === 0) {
            console.error("\n❌ CRITICAL: Function 'new_user_created_setup' is MISSING.");
            console.error("New users will NOT have accounts created automatically.");
            console.error("Run the original migration SQL or a repair script to fix this.");
            process.exit(1);
        } else {
            console.log("Function 'new_user_created_setup' exists.");
        }

        console.log("\n✅ Verification Passed! DB structure appears correct.");
        process.exit(0);
    } catch (error) {
        console.error("\n❌ Verification Failed:", error);
        process.exit(1);
    }
}

main();
