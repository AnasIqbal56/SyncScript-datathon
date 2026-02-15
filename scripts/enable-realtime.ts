import { config } from "dotenv";
import { db } from "../lib/db";
import { sql } from "drizzle-orm";

config({ path: ".env" });

async function main() {
    console.log("Enabling Realtime for 'comments' table...");

    try {
        // Add 'comments' table to the 'supabase_realtime' publication
        // This is required for client-side subscriptions to receive events
        await db.execute(sql`
      alter publication supabase_realtime add table comments;
    `);

        console.log("✅ Realtime enabled for 'comments' table.");
        process.exit(0);

    } catch (error: any) {
        if (error.message?.includes("already in publication")) {
            console.log("✅ 'comments' table is already in supabase_realtime publication.");
            process.exit(0);
        }
        console.error("❌ Failed to enable realtime:", error);
        process.exit(1);
    }
}

main();
