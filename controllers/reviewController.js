import Review from "../models/Review.js";
import Product from "../models/Product.js";
import logger from '../utils/logger.js';

// فنكشن مساعدة: تعيد حساب متوسط الـ rating وعدد المراجعات على المنتج
const recalculateProductRating = async (productId) => {
  const reviews = await Review.find({ product: productId });

  const numReviews = reviews.length;
  const avgRating =
    numReviews === 0
      ? 0
      : reviews.reduce((sum, r) => sum + r.rating, 0) / numReviews;

  await Product.findByIdAndUpdate(productId, {
    rating: Math.round(avgRating * 10) / 10, // تقريب لخانة عشرية واحدة
    numReviews,
  });
};

// @desc    Add a review to a product
// @route   POST /api/products/:id/reviews
// @access  Private
export const addReview = async (req, res) => {
  try {
    const { rating, comment } = req.body;
    const productId = req.params.id;

    if (!rating) {
      return res.status(400).json({ message: "التقييم مطلوب" });
    }

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: "المنتج غير موجود" });
    }

    const existingReview = await Review.findOne({
      product: productId,
      user: req.user._id,
    });
    if (existingReview) {
      return res.status(400).json({ message: "أنت قيّمت المنتج ده قبل كده" });
    }

    const review = await Review.create({
      product: productId,
      user: req.user._id,
      rating,
      comment,
    });

    await recalculateProductRating(productId);

    const populatedReview = await review.populate("user", "name");
    res.status(201).json(populatedReview);
  } catch (error) {
    logger.error(`addReview failed for product ${req.params.id}: ${error.message}\n${error.stack}`);
    res.status(500).json({ message: "خطأ في السيرفر", error: error.message });
  }
};

// @desc    Get all reviews for a product
// @route   GET /api/products/:id/reviews
// @access  Public
export const getProductReviews = async (req, res) => {
  try {
    const reviews = await Review.find({ product: req.params.id })
      .populate("user", "name")
      .sort({ createdAt: -1 });
    res.json(reviews);
  } catch (error) {
    logger.error(`getProductReviews failed for product ${req.params.id}: ${error.message}\n${error.stack}`);
    res.status(500).json({ message: "خطأ في السيرفر", error: error.message });
  }
};

// @desc    Delete a review (owner or admin)
// @route   DELETE /api/reviews/:id
// @access  Private
export const deleteReview = async (req, res) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) {
      return res.status(404).json({ message: "المراجعة غير موجودة" });
    }

    const isOwner = review.user.toString() === req.user._id.toString();
    if (!isOwner && !req.user.isAdmin) {
      return res.status(403).json({ message: "غير مصرح لك بحذف المراجعة دي" });
    }

    const productId = review.product;
    await review.deleteOne();
    await recalculateProductRating(productId);

    res.json({ message: "تم حذف المراجعة بنجاح" });
  } catch (error) {
    logger.error(`deleteReview failed for review ${req.params.id}: ${error.message}\n${error.stack}`);
    res.status(500).json({ message: "خطأ في السيرفر", error: error.message });
  }
};