import Coupon from "../models/Coupon.js";
import logger from '../utils/logger.js';

// @desc    Create a new coupon
// @route   POST /api/coupons
// @access  Private/Admin
export const createCoupon = async (req, res) => {
  try {
    const { code, discountPercent, expiryDate, minOrderAmount, usageLimit } = req.body;

    if (!code || !discountPercent || !expiryDate) {
      return res.status(400).json({ message: "الكود ونسبة الخصم وتاريخ الانتهاء مطلوبين" });
    }

    const normalizedCode = code.trim().toUpperCase();

    const existingCoupon = await Coupon.findOne({ code: normalizedCode });
    if (existingCoupon) {
      return res.status(400).json({ message: "الكود ده مستخدم بالفعل" });
    }

    const coupon = await Coupon.create({
      code: normalizedCode,
      discountPercent,
      expiryDate,
      minOrderAmount: minOrderAmount ?? 0,
      usageLimit: usageLimit ?? null,
    });

    res.status(201).json(coupon);
  } catch (error) {
    logger.error(`createCoupon failed: ${error.message}\n${error.stack}`);
    res.status(500).json({ message: "خطأ في السيرفر", error: error.message });
  }
};

// @desc    Get all coupons
// @route   GET /api/coupons
// @access  Private/Admin
export const getCoupons = async (req, res) => {
  try {
    const coupons = await Coupon.find({}).sort({ createdAt: -1 });
    res.json(coupons);
  } catch (error) {
    logger.error(`getCoupons failed: ${error.message}\n${error.stack}`);
    res.status(500).json({ message: "خطأ في السيرفر", error: error.message });
  }
};

// @desc    Update a coupon
// @route   PUT /api/coupons/:id
// @access  Private/Admin
export const updateCoupon = async (req, res) => {
  try {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) {
      return res.status(404).json({ message: "الكوبون غير موجود" });
    }

    const { discountPercent, expiryDate, isActive, minOrderAmount, usageLimit } = req.body;

    coupon.discountPercent = discountPercent ?? coupon.discountPercent;
    coupon.expiryDate = expiryDate ?? coupon.expiryDate;
    coupon.isActive = isActive ?? coupon.isActive;
    coupon.minOrderAmount = minOrderAmount ?? coupon.minOrderAmount;
    coupon.usageLimit = usageLimit ?? coupon.usageLimit;

    const updatedCoupon = await coupon.save();
    res.json(updatedCoupon);
  } catch (error) {
    logger.error(`updateCoupon failed for coupon ${req.params.id}: ${error.message}\n${error.stack}`);
    res.status(500).json({ message: "خطأ في السيرفر", error: error.message });
  }
};

// @desc    Delete a coupon
// @route   DELETE /api/coupons/:id
// @access  Private/Admin
export const deleteCoupon = async (req, res) => {
  try {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) {
      return res.status(404).json({ message: "الكوبون غير موجود" });
    }

    await coupon.deleteOne();
    res.json({ message: "تم حذف الكوبون بنجاح" });
  } catch (error) {
    logger.error(`deleteCoupon failed for coupon ${req.params.id}: ${error.message}\n${error.stack}`);
    res.status(500).json({ message: "خطأ في السيرفر", error: error.message });
  }
};

// @desc    Validate a coupon (used internally by createOrder, and can be called by frontend to preview discount)
// @route   POST /api/coupons/validate
// @access  Private
export const validateCoupon = async (req, res) => {
  try {
    const { code, orderAmount } = req.body;

    if (!code) {
      return res.status(400).json({ message: "الرجاء إدخال كود الكوبون" });
    }

    const coupon = await Coupon.findOne({ code: code.toUpperCase() });

    if (!coupon) {
      return res.status(404).json({ message: "كود الكوبون غير صحيح" });
    }

    if (!coupon.isActive) {
      return res.status(400).json({ message: "الكوبون ده متوقف حاليًا" });
    }

    if (coupon.expiryDate < new Date()) {
      return res.status(400).json({ message: "الكوبون ده منتهي الصلاحية" });
    }

    if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
      return res.status(400).json({ message: "الكوبون ده وصل للحد الأقصى من الاستخدام" });
    }

    if (orderAmount !== undefined && orderAmount < coupon.minOrderAmount) {
      return res.status(400).json({
        message: `الكوبون ده يشتغل بس على طلبات أكبر من ${coupon.minOrderAmount} جنيه`,
      });
    }

    res.json({
      valid: true,
      discountPercent: coupon.discountPercent,
      code: coupon.code,
    });
  } catch (error) {
    logger.error(`validateCoupon failed: ${error.message}\n${error.stack}`);
    res.status(500).json({ message: "خطأ في السيرفر", error: error.message });
  }
};