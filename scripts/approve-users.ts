
import { db } from "../lib/db";
import { accounts } from "../lib/db/schema";
import { eq } from "drizzle-orm";

async function main() {
    console.log("Approving all users...");

    // Update all accounts to be approved
    // In a real app, you'd select specific users
    await db.update(accounts).set({ isApproved: true, globalRole: 'admin' });

    console.log("All users approved and set to admin for development.");
    process.exit(0);
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
