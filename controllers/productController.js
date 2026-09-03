import Product from '../models/Product.js';
import cloudinary from '../config/cloudinary.js';

// @desc    Get products — plain array by default (backward-compatible),
//          or paginated object if ?page= is explicitly provided
// @route   GET /api/products
// @route   GET /api/products?page=1&limit=12&category=whey-protein
// @access  Public
export const getProducts = async (req, res) => {
  try {
    const filter = {};
    if (req.query.category) {
      filter.category = req.query.category;
    }

    // لو الفرونت إند معملش أي طلب pagination، رجّع الشكل القديم زي ما هو
    if (!req.query.page) {
      const products = await Product.find(filter);
      return res.json(products);
    }

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 12;
    const skip = (page - 1) * limit;

    const totalProducts = await Product.countDocuments(filter);
    const products = await Product.find(filter).skip(skip).limit(limit);

    res.json({
      products,
      page,
      totalPages: Math.ceil(totalProducts / limit),
      totalProducts,
    });
  } catch (error) {
    res.status(500).json({ message: "خطأ في السيرفر", error: error.message });
  }
};

export const getProductById = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'المنتج غير موجود' });
    }
    res.status(200).json(product);
  } catch (error) {
    res.status(500).json({ message: 'حدث خطأ في السيرفر', error: error.message });
  }
};

export const createProduct = async (req, res) => {
  try {
    const { name, brand, description, price, oldPrice, rating, category, image, countInStock } = req.body;

    const product = await Product.create({
      name,
      brand,
      description,
      price,
      oldPrice,
      rating,
      category,
      image,
      countInStock,
    });

    res.status(201).json(product);
  } catch (error) {
    res.status(500).json({ message: 'حدث خطأ في السيرفر', error: error.message });
  }
};

// @desc    Update a product
// @route   PUT /api/products/:id
// @access  Private/Admin
export const updateProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ message: "المنتج غير موجود" });
    }

    const {
      name,
      description,
      price,
      category,
      image,
      countInStock,
      brand,
      oldPrice,
      rating,
    } = req.body;

    product.name = name ?? product.name;
    product.description = description ?? product.description;
    product.price = price ?? product.price;
    product.category = category ?? product.category;
    product.image = image ?? product.image;
    product.countInStock = countInStock ?? product.countInStock;
    product.brand = brand ?? product.brand;
    product.oldPrice = oldPrice ?? product.oldPrice;
    product.rating = rating ?? product.rating;

    const updatedProduct = await product.save();
    res.json(updatedProduct);
  } catch (error) {
    res.status(500).json({ message: "خطأ في السيرفر", error: error.message });
  }
};

// @desc    Delete a product
// @route   DELETE /api/products/:id
// @access  Private/Admin
export const deleteProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ message: "المنتج غير موجود" });
    }

    await product.deleteOne();
    res.json({ message: "تم حذف المنتج بنجاح" });
  } catch (error) {
    res.status(500).json({ message: "خطأ في السيرفر", error: error.message });
  }
};

// @desc    Upload a product image to Cloudinary
// @route   POST /api/products/upload
// @access  Private/Admin
export const uploadProductImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "لم يتم إرسال أي صورة" });
    }

    // بنحوّل الـ buffer اللي جاي من multer لـ stream ونبعته لـ Cloudinary
    const streamUpload = () => {
      return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder: "uxnin-products" },
          (error, result) => {
            if (result) resolve(result);
            else reject(error);
          }
        );
        stream.end(req.file.buffer);
      });
    };

    const result = await streamUpload();

    res.json({ imageUrl: result.secure_url });
  } catch (error) {
    res.status(500).json({ message: "فشل رفع الصورة", error: error.message });
  }
};