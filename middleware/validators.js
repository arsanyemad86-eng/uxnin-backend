import { body, validationResult } from "express-validator";

// الميدل وير اللي بيجمع نتيجة الفحص ويرد بالأخطاء لو فيه
export const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      message: "بيانات غير صحيحة",
      errors: errors.array().map((err) => err.msg),
    });
  }
  next();
};

// قواعد التسجيل
export const registerValidation = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("الاسم مطلوب")
    .isLength({ min: 2 })
    .withMessage("الاسم لازم يكون حرفين على الأقل"),
  body("email")
    .trim()
    .notEmpty()
    .withMessage("البريد الإلكتروني مطلوب")
    .isEmail()
    .withMessage("صيغة البريد الإلكتروني غير صحيحة")
    .normalizeEmail(),
  body("password")
    .notEmpty()
    .withMessage("كلمة المرور مطلوبة")
    .isLength({ min: 6 })
    .withMessage("كلمة المرور لازم تكون 6 حروف على الأقل"),
  handleValidationErrors,
];

// قواعد تسجيل الدخول
export const loginValidation = [
  body("email")
    .trim()
    .notEmpty()
    .withMessage("البريد الإلكتروني مطلوب")
    .isEmail()
    .withMessage("صيغة البريد الإلكتروني غير صحيحة")
    .normalizeEmail(),
  body("password").notEmpty().withMessage("كلمة المرور مطلوبة"),
  handleValidationErrors,
];

// قواعد إنشاء/تعديل منتج
export const productValidation = [
  body("name").optional().trim().notEmpty().withMessage("اسم المنتج مطلوب"),
  body("price")
    .optional()
    .isFloat({ min: 0 })
    .withMessage("السعر لازم يكون رقم موجب"),
  body("countInStock")
    .optional()
    .isInt({ min: 0 })
    .withMessage("الكمية في المخزون لازم تكون رقم صحيح موجب"),
  body("category").optional().trim().notEmpty().withMessage("الفئة مطلوبة"),
  handleValidationErrors,
];