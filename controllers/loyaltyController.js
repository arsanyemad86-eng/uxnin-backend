import User from "../models/User.js";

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
    res.status(500).json({ message: "خطأ في السيرفر", error: error.message });
  }
};