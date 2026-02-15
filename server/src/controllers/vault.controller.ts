import { Request, Response } from "express";
import { db } from "../db";
import { vaults, vaultMembers, sources } from "../db/schema";
import { createVaultSchema } from "./vault.validators";
import { eq, and } from "drizzle-orm";

export const createVault = async (req: Request, res: Response) => {
    try {
        const validated = createVaultSchema.parse(req.body);
        const userId = (req as any).user.id;

        // Transaction: Create Vault + Add Owner
        await db.transaction(async (tx) => {
            const [newVault] = await tx
                .insert(vaults)
                .values({
                    name: validated.name,
                    description: validated.description,
                    createdBy: userId,
                })
                .returning();

            await tx.insert(vaultMembers).values({
                userId,
                vaultId: newVault.id,
                role: "owner",
            });

            res.status(201).json(newVault);
            return;
        });
    } catch (error: any) {
        if (error.name === 'ZodError') {
            return res.status(400).json({ errors: error.errors });
        }
        console.error(error);
        res.status(500).json({ error: "Failed to create vault" });
    }
};

export const getVaults = async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user.id;

        // Fetch vaults where user is a member
        const userVaults = await db
            .select({
                id: vaults.id,
                name: vaults.name,
                description: vaults.description,
                createdAt: vaults.createdAt,
                role: vaultMembers.role,
            })
            .from(vaultMembers)
            .innerJoin(vaults, eq(vaultMembers.vaultId, vaults.id))
            .where(eq(vaultMembers.userId, userId));

        res.json(userVaults);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Failed to fetch vaults" });
    }
};

export const getVaultById = async (req: Request, res: Response) => {
    try {
        const id = req.params.id as string;
        const userId = (req as any).user.id;

        // Check membership
        const [member] = await db
            .select()
            .from(vaultMembers)
            .where(and(eq(vaultMembers.vaultId, id), eq(vaultMembers.userId, userId)))
            .limit(1);

        if (!member) {
            return res.status(404).json({ error: "Vault not found or access denied" });
        }

        const [vault] = await db.select().from(vaults).where(eq(vaults.id, id)).limit(1);
        const vaultSources = await db.select().from(sources).where(eq(sources.vaultId, id));

        res.json({ vault, sources: vaultSources });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Failed to fetch vault details" });
    }
};
