import { Router } from "express";
import { createVault, getVaults, getVaultById } from "../controllers/vault.controller";
import { authMiddleware } from "../middlewares/auth.middleware";

const router = Router();

// Apply auth to all routes
router.use(authMiddleware as any);

router.post("/", createVault as any);
router.get("/", getVaults as any);
router.get("/:id", getVaultById as any);

export default router;
