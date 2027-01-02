import { Router } from "express";
import { getRecoveries, getRecoveryById, approveRecovery, rejectRecovery, executeRecovery } from "../controllers/recoveryController.js";
import { authorize, protect } from "../middleware/auth.js";

const router = Router();

router.use(protect); // applies to every route declared below

router.get("/", getRecoveries);
router.get("/:id", getRecoveryById);

router.post("/:id/approve",authorize("ADMIN", "MERCHANT", "OPERATOR"),approveRecovery);
router.post("/:id/reject",authorize("ADMIN", "MERCHANT", "OPERATOR"), rejectRecovery);
router.post("/:id/execute", authorize("ADMIN", "MERCHANT", "OPERATOR"), executeRecovery);

export default router;
