import { z } from "zod";

export const createVaultSchema = z.object({
    name: z.string().min(1, "Name is required").max(100),
    description: z.string().optional(),
});

export const updateVaultSchema = z.object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().optional(),
});
