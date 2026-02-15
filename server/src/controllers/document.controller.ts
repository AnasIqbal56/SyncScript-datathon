
import { Request, Response } from "express";
import { db } from "../db";
import { documents, vaults } from "../db/schema";
import { eq, and, isNull } from "drizzle-orm";
import { z } from "zod";

export const getDocuments = async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user.id;
        const { vaultId } = req.query;

        let query = db.select().from(documents).where(eq(documents.userId, userId));

        // Filter by vaultId if provided (or strictly null if 'null' string passed)
        if (vaultId === 'null') {
            // Fetch documents NOT in any vault
            query.where(and(eq(documents.userId, userId), isNull(documents.vaultId)));
        } else if (vaultId) {
            query.where(and(eq(documents.userId, userId), eq(documents.vaultId, vaultId as string)));
        }

        const docs = await query;
        res.json(docs);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Failed to fetch documents" });
    }
};

const addToVaultSchema = z.object({
    documentIds: z.array(z.string().uuid()),
    vaultId: z.string().uuid()
});

export const addDocumentsToVault = async (req: Request, res: Response) => {
    try {
        const validated = addToVaultSchema.parse(req.body);
        const userId = (req as any).user.id;

        // Verify Vault Ownership/Access
        const [vault] = await db.select().from(vaults).where(eq(vaults.id, validated.vaultId)).limit(1);
        if (!vault) return res.status(404).json({ error: "Vault not found" });
        if (vault.createdBy !== userId) {
            // For now, restrictive: only owner can add docs. 
            // Could check vaultMembers for 'contributor' role too.
            return res.status(403).json({ error: "Only vault owner can add documents" });
        }

        // Update documents
        // Verify documents belong to user first? Yes.
        // Drizzle update with where in list... 

        // We iterate or use `inArray` if generic update supports it. 
        // Or just run update where id IN (...) AND userId = ...

        // Drizzle doesn't support `inArray` in `update` `where` easily in all versions, but `inArray` is standard.
        // Let's import inArray.
        const { inArray } = require("drizzle-orm");

        await db.update(documents)
            .set({ vaultId: validated.vaultId, updatedAt: new Date() })
            .where(
                and(
                    eq(documents.userId, userId),
                    inArray(documents.id, validated.documentIds)
                )
            );

        res.json({ success: true });
    } catch (error: any) {
        if (error.name === 'ZodError') return res.status(400).json({ errors: error.errors });
        console.error(error);
        res.status(500).json({ error: "Failed to add documents" });
    }
}
