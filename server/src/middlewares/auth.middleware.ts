import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { db } from "../db";
import { accounts } from "../db/schema";
import { eq } from "drizzle-orm";
import { createClient } from "@supabase/supabase-js";

interface AuthenticatedRequest extends Request {
    user?: {
        id: string;
        email: string;
        role: string; // global_role
    };
}

export const authMiddleware = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
) => {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith("Bearer ")) {
        return res.status(401).json({ error: "Missing or invalid token" });
    }

    const token = authHeader.split(" ")[1];

    try {
        // Instantiate Supabase Client
        // We use the ANON key to create a client, but we verify the USER TOKEN via getUser()
        const supabaseUrl = process.env.SUPABASE_URL;
        const supabaseKey = process.env.SUPABASE_ANON_KEY;

        if (!supabaseUrl || !supabaseKey) {
            throw new Error("SUPABASE_URL or SUPABASE_ANON_KEY not configured");
        }

        const supabase = createClient(supabaseUrl, supabaseKey);

        // Verify token by fetching user details from Supabase Auth
        const { data: { user: authUser }, error: authError } = await supabase.auth.getUser(token);

        if (authError || !authUser) {
            console.error("Supabase Auth Error:", authError);
            return res.status(401).json({ error: "Invalid token" });
        }

        const userId = authUser.id;

        // Optional: Fetch user global role from DB if needed for optimizing context
        // For strict RBAC, we might want to attach it here
        const [user] = await db.select().from(accounts).where(eq(accounts.id, userId)).limit(1);

        if (!user) {
            return res.status(401).json({ error: "User not found" });
        }

        if (!user.isApproved && user.globalRole !== 'admin') {
            return res.status(403).json({ error: "Account not approved by admin" });
        }

        req.user = {
            id: userId,
            email: user.email || "",
            role: user.globalRole,
        };

        next();
    } catch (error) {
        console.error("Auth Error:", error);
        return res.status(401).json({ error: "Invalid token" });
    }
};
