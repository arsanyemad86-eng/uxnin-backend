import express from "express";
import {
  registerUser,
  loginUser,
  getProfile,
  forgotPassword,
  resetPassword,
} from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";
import { authLimiter, forgotPasswordLimiter } from "../middleware/rateLimiter.js";
import { registerValidation, loginValidation } from "../middleware/validators.js";

const router = express.Router();

router.post("/register", authLimiter, registerValidation, registerUser);
router.post("/login", authLimiter, loginValidation, loginUser);
router.get("/profile", protect, getProfile);
router.post("/forgot-password", forgotPasswordLimiter, forgotPassword);
router.put("/reset-password/:token", authLimiter, resetPassword);

export default router;