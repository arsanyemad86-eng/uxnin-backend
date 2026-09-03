import express from "express";
import {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  uploadProductImage,
} from "../controllers/productController.js";
import { protect, admin } from "../middleware/authMiddleware.js";
import { productValidation } from "../middleware/validators.js";
import { addReview, getProductReviews } from "../controllers/reviewController.js";
import upload from "../middleware/uploadMiddleware.js";

const router = express.Router();

router.get("/", getProducts);
router.get("/:id", getProductById);
router.post("/", protect, admin, productValidation, createProduct);
router.put("/:id", protect, admin, productValidation, updateProduct);
router.delete("/:id", protect, admin, deleteProduct);
router.post("/:id/reviews", protect, addReview);
router.get("/:id/reviews", getProductReviews);
router.post("/upload", protect, admin, upload.single("image"), uploadProductImage);

export default router;