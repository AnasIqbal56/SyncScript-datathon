import { Router } from "express";
import { createSource, createAnnotation, updateAnnotation } from "../controllers/research.controller";
import { authMiddleware } from "../middlewares/auth.middleware";

const router = Router();

router.use(authMiddleware as any);

router.post("/sources", createSource as any);
router.post("/annotations", createAnnotation as any);
router.put("/annotations/:id", updateAnnotation as any);

export default router;
