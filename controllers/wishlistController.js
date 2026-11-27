import User from '../models/User.js';
import logger from '../utils/logger.js';

// @desc    Get logged-in user's wishlist (populated with product data)
// @route   GET /api/wishlist
// @access  Private
export const getWishlist = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate('wishlist');
    res.json(user.wishlist);
  } catch (error) {
    logger.error(`getWishlist failed: ${error.message}\n${error.stack}`);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Add a product to the wishlist
// @route   POST /api/wishlist/:productId
// @access  Private
export const addToWishlist = async (req, res) => {
  try {
    const { productId } = req.params;
    const user = await User.findById(req.user._id);

    // امنع التكرار لو المنتج موجود بالفعل
    const alreadyExists = user.wishlist.some(
      (id) => id.toString() === productId
    );

    if (alreadyExists) {
      return res.status(400).json({ message: 'المنتج موجود بالفعل في الـ wishlist' });
    }

    user.wishlist.push(productId);
    await user.save();

    const updatedUser = await User.findById(req.user._id).populate('wishlist');
    res.status(201).json(updatedUser.wishlist);
  } catch (error) {
    logger.error(`addToWishlist failed for product ${req.params.productId}: ${error.message}\n${error.stack}`);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Remove a product from the wishlist
// @route   DELETE /api/wishlist/:productId
// @access  Private
export const removeFromWishlist = async (req, res) => {
  try {
    const { productId } = req.params;
    const user = await User.findById(req.user._id);

    user.wishlist = user.wishlist.filter(
      (id) => id.toString() !== productId
    );

    await user.save();

    const updatedUser = await User.findById(req.user._id).populate('wishlist');
    res.status(200).json(updatedUser.wishlist);
  } catch (error) {
    logger.error(`removeFromWishlist failed for product ${req.params.productId}: ${error.message}\n${error.stack}`);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};