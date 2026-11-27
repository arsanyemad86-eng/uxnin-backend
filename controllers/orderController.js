import Order from "../models/Order.js";
import User from "../models/User.js";
import Product from "../models/Product.js";
import Coupon from "../models/Coupon.js";
import sendEmail from '../utils/sendEmail.js';
import logger from '../utils/logger.js';
import { calculateMaxRedeemablePoints, POINT_VALUE_EGP } from "./loyaltyController.js";

// إرجاع الكميات لكل منتج في الأوردر للمخزون — بتتنادى عند الإلغاء أو الإرجاع
const restoreStock = async (orderItems) => {
  for (const item of orderItems) {
    await Product.findByIdAndUpdate(item.product, { $inc: { countInStock: item.qty } });
  }
};

// عملية الإرجاع الكاملة لأوردر اتلغى أو اترجع: استرجاع المخزون + تسوية
// النقاط، الاتنين مع بعض تحت قفل pointsRevoked عشان محدش يتنفذ مرتين
// (سواء نادى عليه admin أو العميل نفسه)
const processOrderReversal = async (order) => {
  if (order.pointsRevoked) return;

  await restoreStock(order.orderItems);

  if (order.pointsEarned > 0 || order.pointsUsed > 0) {
    try {
      await User.findByIdAndUpdate(order.user, {
        $inc: { loyaltyPoints: order.pointsUsed - order.pointsEarned },
      });
    } catch (pointsErr) {
      logger.error(`Failed to revoke loyalty points for order ${order._id}: ${pointsErr.message}\n${pointsErr.stack}`);
    }
  }

  order.pointsRevoked = true;
};

// @desc    Create new order
// @route   POST /api/orders
// @access  Private
export const createOrder = async (req, res) => {
  try {
    const { orderItems, shippingInfo, paymentMethod, promoCode, pointsToRedeem } = req.body;

    if (!orderItems || orderItems.length === 0) {
      return res.status(400).json({ message: "No order items" });
    }

    const productIds = orderItems.map((i) => i.product);
    const dbProducts = await Product.find({ _id: { $in: productIds } });

    let subtotal = 0;
    const verifiedItems = orderItems.map((item) => {
      const dbProduct = dbProducts.find((p) => p._id.toString() === item.product);
      if (!dbProduct) {
        throw new Error(`Product not found: ${item.product}`);
      }
      if (dbProduct.countInStock < item.qty) {
        throw new Error(`Not enough stock for ${dbProduct.name}`);
      }
      const lineTotal = dbProduct.price * item.qty;
      subtotal += lineTotal;
      return {
        product: dbProduct._id,
        name: dbProduct.name,
        image: dbProduct.image,
        price: dbProduct.price,
        qty: item.qty,
      };
    });

    // خصم الكمية فعليًا بطريقة atomic — نفس أسلوب حل الـ race condition
    // اللي استخدمناه مع usageLimit بتاع الكوبون. الشرط countInStock >= qty
    // بيتفحص جوه الداتابيز نفسها في نفس عملية التحديث، عشان لو أوردرين
    // جم في نفس اللحظة على آخر كمية متاحة، التاني منهم يفشل بدل ما الاتنين ينجحوا.
    const decrementedProducts = [];
    try {
      for (const item of verifiedItems) {
        const updated = await Product.findOneAndUpdate(
          { _id: item.product, countInStock: { $gte: item.qty } },
          { $inc: { countInStock: -item.qty } },
          { returnDocument: 'after' }
        );

        if (!updated) {
          throw new Error(`Not enough stock for ${item.name}`);
        }
        decrementedProducts.push({ id: item.product, qty: item.qty });
      }
    } catch (stockErr) {
      // rollback: رجّع أي كمية اتخصمت فعلاً من منتجات سابقة في نفس الأوردر
      for (const p of decrementedProducts) {
        await Product.findByIdAndUpdate(p.id, { $inc: { countInStock: p.qty } });
      }
      throw stockErr;
    }

    let discount = 0;
    let appliedCoupon = null;

    if (promoCode?.trim()) {
      const coupon = await Coupon.findOne({ code: promoCode.trim().toUpperCase() });

      if (coupon && coupon.isActive && coupon.expiryDate >= new Date()) {
        const meetsMinAmount = subtotal >= coupon.minOrderAmount;

        if (meetsMinAmount) {
          discount = Math.round(subtotal * (coupon.discountPercent / 100));

          appliedCoupon = await Coupon.findOneAndUpdate(
            {
              _id: coupon._id,
              $or: [
                { usageLimit: null },
                { $expr: { $lt: ["$usedCount", "$usageLimit"] } },
              ],
            },
            { $inc: { usedCount: 1 } },
            { returnDocument: 'after' }
          );

          if (!appliedCoupon) {
            discount = 0;
          }
        }
      }
    }

    // تطبيق خصم النقاط — نفس أسلوب usedCount بتاع الكوبون بالظبط: تحديث
    // atomic بشرط (loyaltyPoints >= candidatePoints) عشان لو نفس العميل
    // بعت طلبين في نفس اللحظة، التاني منهم يفشل الشرط بدل ما الرصيد ينزل تحت الصفر.
    let pointsUsed = 0;
    let pointsDiscountAmount = 0;

    const requestedPoints = Number(pointsToRedeem) || 0;
    if (requestedPoints > 0) {
      const currentUser = await User.findById(req.user._id).select("loyaltyPoints");
      const userPoints = currentUser?.loyaltyPoints || 0;
      const redemptionBasis = subtotal - discount;
      const maxRedeemablePoints = calculateMaxRedeemablePoints(userPoints, redemptionBasis);
      const candidatePoints = Math.min(requestedPoints, maxRedeemablePoints);

      if (candidatePoints > 0) {
        const pointsDeducted = await User.findOneAndUpdate(
          { _id: req.user._id, loyaltyPoints: { $gte: candidatePoints } },
          { $inc: { loyaltyPoints: -candidatePoints } },
          { returnDocument: 'after' }
        );

        if (pointsDeducted) {
          pointsUsed = candidatePoints;
          pointsDiscountAmount = pointsUsed * POINT_VALUE_EGP;
        }
      }
    }

    const shipping = subtotal - discount < 300 ? 50 : 0;
    const total = subtotal - discount - pointsDiscountAmount + shipping;

    // النقاط المكتسبة بتتحسب على قيمة الأوردر الأصلية (subtotal - discount)
    // من غير النظر لخصم النقاط المستخدمة — قرار مقصود، مش بند تقني.
    const pointsEarned = Math.floor((subtotal - discount) / 10);

    const order = new Order({
      user: req.user._id,
      orderItems: verifiedItems,
      shippingInfo,
      paymentMethod,
      subtotal,
      discount,
      shipping,
      total,
      pointsEarned,
      pointsUsed,
    });

    const createdOrder = await order.save();

    try {
      await User.findByIdAndUpdate(req.user._id, {
        $inc: { loyaltyPoints: pointsEarned },
      });
    } catch (pointsErr) {
      logger.error(`Failed to add loyalty points for order ${createdOrder._id}: ${pointsErr.message}\n${pointsErr.stack}`);
    }

    try {
      const itemsHtml = verifiedItems
        .map(
          (item) => `
            <tr>
              <td style="padding:8px;border-bottom:1px solid #eee;">${item.name}</td>
              <td style="padding:8px;border-bottom:1px solid #eee;text-align:center;">${item.qty}</td>
              <td style="padding:8px;border-bottom:1px solid #eee;text-align:right;">${item.price} ج.م</td>
            </tr>`
        )
        .join("");

      const emailHtml = `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;">
          <h2>تم استلام طلبك بنجاح 🎉</h2>
          <p>شكرًا لطلبك من UXNIN Store، رقم الطلب: <strong>${createdOrder._id}</strong></p>
          <table style="width:100%;border-collapse:collapse;margin-top:16px;">
            <thead>
              <tr style="background:#f5f5f5;">
                <th style="padding:8px;text-align:right;">المنتج</th>
                <th style="padding:8px;">الكمية</th>
                <th style="padding:8px;text-align:right;">السعر</th>
              </tr>
            </thead>
            <tbody>${itemsHtml}</tbody>
          </table>
          <p style="margin-top:16px;">
            الإجمالي الفرعي: ${subtotal} ج.م<br/>
            الخصم: ${discount} ج.م<br/>
            الشحن: ${shipping} ج.م<br/>
            <strong>الإجمالي الكلي: ${total} ج.م</strong>
          </p>
        </div>
      `;

      await sendEmail({
        email: req.user.email,
        subject: "تأكيد طلبك في UXNIN Store",
        html: emailHtml,
      });

    } catch (emailErr) {
      logger.warn(`Order confirmation email failed for order ${createdOrder._id}: ${emailErr.message}`);
    }

    res.status(201).json(createdOrder);
  } catch (err) {
    logger.error(`createOrder failed: ${err.message}\n${err.stack}`);
    res.status(400).json({ message: err.message });
  }
};

// @desc    Get logged-in user's orders
// @route   GET /api/orders/myorders
// @access  Private
export const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    logger.error(`getMyOrders failed: ${err.message}\n${err.stack}`);
    res.status(500).json({ message: err.message });
  }
};

// @desc    Get sales grouped by week for the last 30 days
// @route   GET /api/orders/stats/weekly
// @access  Private
export const getWeeklyStats = async (req, res) => {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const orders = await Order.find({
      user: req.user._id,
      createdAt: { $gte: thirtyDaysAgo },
    });

    const now = new Date();
    const buckets = [0, 1, 2, 3, 4].map(() => ({ sales: 0, orders: 0 }));

    orders.forEach((o) => {
      const daysAgo = Math.floor((now - o.createdAt) / (1000 * 60 * 60 * 24));
      const weekIndex = Math.min(Math.floor(daysAgo / 7), 4);
      buckets[weekIndex].sales += o.total;
      buckets[weekIndex].orders += 1;
    });

    const chronological = buckets.slice().reverse();
    const labels = ["4 weeks ago", "3 weeks ago", "2 weeks ago", "Last week", "This week"];

    res.json({
      labels,
      sales: chronological.map((b) => b.sales),
      orders: chronological.map((b) => b.orders),
    });
  } catch (err) {
    logger.error(`getWeeklyStats failed: ${err.message}\n${err.stack}`);
    res.status(500).json({ message: err.message });
  }
};

// @desc    Get all orders (admin) with optional status filter + search
// @route   GET /api/orders?status=pending&search=ahmed
// @access  Private/Admin
export const getAllOrders = async (req, res) => {
  try {
    const { status, search } = req.query;

    const filter = {};

    if (status) {
      filter.status = status;
    }

    let orders = await Order.find(filter)
      .populate("user", "name email")
      .sort({ createdAt: -1 });

    if (search) {
      const searchLower = search.toLowerCase();
      orders = orders.filter((order) => {
        const fullName = `${order.shippingInfo?.firstName || ""} ${order.shippingInfo?.lastName || ""}`.toLowerCase();
        const nameMatch = fullName.includes(searchLower);
        const emailMatch = order.user?.email?.toLowerCase().includes(searchLower);
        return nameMatch || emailMatch;
      });
    }

    res.json(orders);
  } catch (error) {
    logger.error(`getAllOrders failed: ${error.message}\n${error.stack}`);
    res.status(500).json({ message: "خطأ في السيرفر", error: error.message });
  }
};

// PUT /api/orders/:id/status  (admin only) — تغيير حالة الطلب
export const updateOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;

    const validStatuses = ["processing", "shipped", "delivered", "cancelled", "returned"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: "Invalid status value" });
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    order.status = status;

    const revokingStatuses = ["cancelled", "returned"];
    if (revokingStatuses.includes(status)) {
      await processOrderReversal(order);
    }

    await order.save();

    res.json(order);
  } catch (error) {
    logger.error(`updateOrderStatus failed for order ${req.params.id}: ${error.message}\n${error.stack}`);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// @desc    Customer cancels their own order — مسموح بس لسه في حالة processing
// @route   PUT /api/orders/:id/cancel
// @access  Private
export const cancelOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: "الطلب غير موجود" });
    }

    if (order.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "غير مصرح لك بإلغاء هذا الطلب" });
    }

    if (order.status !== "processing") {
      return res.status(400).json({ message: "لا يمكن إلغاء الطلب في هذه المرحلة" });
    }

    order.status = "cancelled";
    await processOrderReversal(order);
    await order.save();

    res.json(order);
  } catch (error) {
    logger.error(`cancelOrder failed for order ${req.params.id}: ${error.message}\n${error.stack}`);
    res.status(500).json({ message: "خطأ في السيرفر", error: error.message });
  }
};

// @desc    Delete an order
// @route   DELETE /api/orders/:id
// @access  Private/Admin
export const deleteOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: "الطلب غير موجود" });
    }

    await order.deleteOne();
    res.json({ message: "تم حذف الطلب بنجاح" });
  } catch (error) {
    logger.error(`deleteOrder failed for order ${req.params.id}: ${error.message}\n${error.stack}`);
    res.status(500).json({ message: "خطأ في السيرفر", error: error.message });
  }
};