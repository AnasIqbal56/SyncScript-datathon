import { Request, Response } from "express";
import { db } from "../db";
import { sources, annotations, vaultMembers } from "../db/schema";
import { eq, and } from "drizzle-orm";
import { z } from "zod";
import { io } from "../app";

const createSourceSchema = z.object({
    vaultId: z.string().uuid(),
    title: z.string().min(1),
    url: z.string().url().optional(),
    citation: z.string().optional(),
    metadata: z.record(z.string(), z.any()).optional(),
    cloudinaryPublicId: z.string().optional(),
});

const createAnnotationSchema = z.object({
    sourceId: z.string().uuid(),
    content: z.string().min(1),
});

const updateAnnotationSchema = z.object({
    content: z.string().min(1),
    version: z.number().int(), // Required for optimistic locking
});

export const createSource = async (req: Request, res: Response) => {
    try {
        const validated = createSourceSchema.parse(req.body);
        const userId = (req as any).user.id;

        // Check permission (Contributor or Owner)
        const [member] = await db
            .select()
            .from(vaultMembers)
            .where(and(eq(vaultMembers.vaultId, validated.vaultId), eq(vaultMembers.userId, userId)))
            .limit(1);

        if (!member || member.role === 'viewer') {
            return res.status(403).json({ error: "Insufficient permissions" });
        }

        const [newSource] = await db.insert(sources).values({
            ...validated,
            createdBy: userId,
        }).returning();

        io.to(validated.vaultId).emit("source_added", newSource);

        res.status(201).json(newSource);
    } catch (error: any) {
        if (error.name === 'ZodError') return res.status(400).json({ errors: error.errors });
        console.error(error);
        res.status(500).json({ error: "Failed to create source" });
    }
};

export const createAnnotation = async (req: Request, res: Response) => {
    try {
        const validated = createAnnotationSchema.parse(req.body);
        const userId = (req as any).user.id;

        // Verify source exists and user has access to vault
        const [source] = await db.select({ vaultId: sources.vaultId }).from(sources).where(eq(sources.id, validated.sourceId)).limit(1);
        if (!source) return res.status(404).json({ error: "Source not found" });

        const [member] = await db
            .select()
            .from(vaultMembers)
            .where(and(eq(vaultMembers.vaultId, source.vaultId), eq(vaultMembers.userId, userId)))
            .limit(1);

        if (!member || member.role === 'viewer') {
            return res.status(403).json({ error: "Insufficient permissions" });
        }

        const [newAnnotation] = await db.insert(annotations).values({
            sourceId: validated.sourceId,
            content: validated.content,
            createdBy: userId,
        }).returning();

        io.to(source.vaultId).emit("annotation_updated", { type: 'created', ...newAnnotation });

        res.status(201).json(newAnnotation);
    } catch (error: any) {
        if (error.name === 'ZodError') return res.status(400).json({ errors: error.errors });
        console.error(error);
        res.status(500).json({ error: "Failed to create annotation" });
    }
}

export const updateAnnotation = async (req: Request, res: Response) => {
    try {
        const { id } = req.params as { id: string };
        const validated = updateAnnotationSchema.parse(req.body);
        const userId = (req as any).user.id;

        // 1. Fetch current annotation
        const [current] = await db.select().from(annotations).where(eq(annotations.id, id)).limit(1);
        if (!current) return res.status(404).json({ error: "Annotation not found" });

        // 2. Check Permissions (via Source -> Vault)
        const [source] = await db.select({ vaultId: sources.vaultId }).from(sources).where(eq(sources.id, current.sourceId)).limit(1);
        const [member] = await db
            .select()
            .from(vaultMembers)
            .where(and(eq(vaultMembers.vaultId, source.vaultId), eq(vaultMembers.userId, userId)))
            .limit(1);

        if (!member || member.role === 'viewer') {
            return res.status(403).json({ error: "Insufficient permissions" });
        }

        // 3. Optimistic Locking Check
        if (current.version !== validated.version) {
            return res.status(409).json({
                error: "Conflict: Annotation has been modified by another user",
                currentVersion: current.version,
                yourVersion: validated.version
            });
        }

        // 4. Update
        const [updated] = await db
            .update(annotations)
            .set({
                content: validated.content,
                version: current.version + 1, // Increment version
                updatedAt: new Date()
            })
            .where(and(eq(annotations.id, id), eq(annotations.version, validated.version))) // Double safety
            .returning();

        io.to(source.vaultId).emit("annotation_updated", { type: 'updated', ...updated });

        res.json(updated);
    } catch (error: any) {
        if (error.name === 'ZodError') return res.status(400).json({ errors: error.errors });
        console.error(error);
        res.status(500).json({ error: "Failed to update annotation" });
    }
}
