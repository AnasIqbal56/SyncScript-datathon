import { db } from "../lib/db";
import { sharedDocuments } from "../lib/db/schema";
import { isNotNull, eq } from "drizzle-orm";

async function main() {
    console.log("Fixing shared document statuses...");

    // Update all rows where userId is NOT NULL to 'active'
    // (Assuming existing shares with a user attached should be active)
    const result = await db
        .update(sharedDocuments)
        .set({ status: "active" })
        .where(isNotNull(sharedDocuments.userId))
        .returning();

    console.log(`Updated ${result.length} shared documents to 'active'.`);
    process.exit(0);
}

main();
