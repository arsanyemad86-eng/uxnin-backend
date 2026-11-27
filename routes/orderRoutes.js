import express from "express";
import {
    createOrder,
    getMyOrders,
    getWeeklyStats,
    getAllOrders,
    updateOrderStatus,
    cancelOrder,
} from "../controllers/orderController.js";
import { protect, admin } from "../middleware/authMiddleware.js";
import { deleteOrder } from "../controllers/orderController.js";
import { getAdminStats, getProductSales } from "../controllers/adminStatsController.js";

const router = express.Router();

router.post("/", protect, createOrder);
router.get("/myorders", protect, getMyOrders);
router.get("/stats/weekly", protect, getWeeklyStats);
router.put("/:id/cancel", protect, cancelOrder);

// Admin routes
router.get("/stats/admin", protect, admin, getAdminStats);
router.get("/stats/product-sales", protect, admin, getProductSales);
router.get("/", protect, admin, getAllOrders);
router.put("/:id/status", protect, admin, updateOrderStatus);
router.delete("/:id", protect, admin, deleteOrder);

export default router;