import express from "express";
import { previewPointsRedemption, getPointsBalance } from "../controllers/loyaltyController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/preview", protect, previewPointsRedemption);
router.get("/balance", protect, getPointsBalance);

export default router;