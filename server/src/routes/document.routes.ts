
import { Router } from "express";
import { getDocuments, addDocumentsToVault } from "../controllers/document.controller";
import { authMiddleware } from "../middlewares/auth.middleware";

const router = Router();

router.use(authMiddleware as any);

router.get("/", getDocuments as any);
router.post("/add-to-vault", addDocumentsToVault as any);

export default router;
