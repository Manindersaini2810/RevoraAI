import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { getDashboardStats } from "../controllers/dashboardController.js";

const router = Router();

router.get("/stats", protect, getDashboardStats);
router.get("/metrics", protect, getDashboardStats); // backwards-compatible alias

export default router;