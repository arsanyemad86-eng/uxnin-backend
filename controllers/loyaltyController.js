import User from "../models/User.js";
import Order from "../models/Order.js";
import logger from '../utils/logger.js';

// نسبة الاسترداد: كل نقطة = 0.5 جنيه خصم
export const POINT_VALUE_EGP = 0.5;
// أقصى نسبة من قيمة الأوردر ممكن تتغطى بالنقاط
const MAX_REDEMPTION_PERCENT = 0.5;

// دالة مشتركة هنستخدمها هنا وفي createOrder لاحقًا — عشان نضمن إن نفس
// منطق الحد الأقصى مطبّق في المكانين، من غير تكرار أو اختلاف بينهم بالغلط
export const calculateMaxRedeemablePoints = (userPoints, orderValue) => {
  const capAmountEGP = orderValue * MAX_REDEMPTION_PERCENT;
  const maxPointsFromCap = Math.floor(capAmountEGP / POINT_VALUE_EGP);
  return Math.max(0, Math.min(userPoints, maxPointsFromCap));
};

// @desc    معاينة عدد النقاط القابلة للاستخدام وقيمة الخصم الناتجة
// @route   POST /api/loyalty/preview
// @access  Private
export const previewPointsRedemption = async (req, res) => {
  try {
    const { pointsToRedeem, orderValue } = req.body;

    if (typeof orderValue !== "number" || orderValue <= 0) {
      return res.status(400).json({ message: "orderValue غير صالح" });
    }

    const user = await User.findById(req.user._id).select("loyaltyPoints");
    const userPoints = user.loyaltyPoints || 0;

    const maxRedeemablePoints = calculateMaxRedeemablePoints(userPoints, orderValue);

    const requested = Number(pointsToRedeem) || 0;
    const isValid = requested > 0 && requested <= maxRedeemablePoints;
    const discountAmount = isValid ? requested * POINT_VALUE_EGP : 0;

    res.json({
      userPoints,
      maxRedeemablePoints,
      requestedPoints: requested,
      isValid,
      discountAmount,
    });
  } catch (error) {
    logger.error(`previewPointsRedemption failed: ${error.message}\n${error.stack}`);
    res.status(500).json({ message: "خطأ في السيرفر", error: error.message });
  }
};


// @desc    رصيد النقاط الحالي للعميل
// @route   GET /api/loyalty/balance
// @access  Private
export const getPointsBalance = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("loyaltyPoints");
    res.json({ loyaltyPoints: user?.loyaltyPoints || 0 });
  } catch (error) {
    logger.error(`getPointsBalance failed: ${error.message}\n${error.stack}`);
    res.status(500).json({ message: "خطأ في السيرفر", error: error.message });
  }
};

// @desc    سجل عمليات النقاط (كسب / استرداد / إلغاء) لليوزر الحالي
// @route   GET /api/loyalty/history
// @access  Private
export const getPointsHistory = async (req, res) => {
  try {
    const orders = await Order.find({
      user: req.user._id,
      $or: [{ pointsEarned: { $gt: 0 } }, { pointsUsed: { $gt: 0 } }],
    })
      .select("pointsEarned pointsUsed pointsRevoked status createdAt updatedAt")
      .sort("-createdAt");

    const transactions = [];

    orders.forEach((order) => {
      // حالة عادية: النقاط لسه سارية (الأوردر مش ملغي/مرتجع)
      if (!order.pointsRevoked) {
        if (order.pointsEarned > 0) {
          transactions.push({
            type: "earned",
            points: order.pointsEarned,
            orderId: order._id,
            date: order.createdAt,
          });
        }
        if (order.pointsUsed > 0) {
          transactions.push({
            type: "redeemed",
            points: -order.pointsUsed,
            orderId: order._id,
            date: order.createdAt,
          });
        }
      } else {
        // الأوردر اتلغى/اترجع: النقاط اتعكست (صافي: pointsUsed - pointsEarned)
        const netAdjustment = order.pointsUsed - order.pointsEarned;
        transactions.push({
          type: "reversed",
          points: netAdjustment,
          orderId: order._id,
          status: order.status,
          date: order.updatedAt,
        });
      }
    });

    // ترتيب زمني تنازلي بعد الدمج (لأن الـ reversed بيستخدم updatedAt مش createdAt)
    transactions.sort((a, b) => new Date(b.date) - new Date(a.date));

    res.json({ transactions });
  } catch (error) {
    logger.error(`getPointsHistory failed: ${error.message}\n${error.stack}`);
    res.status(500).json({ message: "خطأ في السيرفر", error: error.message });
  }
};