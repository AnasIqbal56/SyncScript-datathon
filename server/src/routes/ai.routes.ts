import { Router } from "express";
import { generateCitation } from "../controllers/ai.controller";
import { authMiddleware } from "../middlewares/auth.middleware";

const router = Router();
router.use(authMiddleware as any);
router.post("/citation", generateCitation as any);

export default router;
