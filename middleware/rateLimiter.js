import rateLimit from "express-rate-limit";

// ليميت صارم على تسجيل الدخول والتسجيل — يمنع محاولات تخمين الباسورد
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 دقيقة
  max: 10, // أقصى 10 محاولات لكل IP خلال الـ 15 دقيقة
  message: { message: "محاولات كتيرة جدًا، حاول تاني بعد 15 دقيقة" },
  standardHeaders: true,
  legacyHeaders: false,
});

// ليميت أشد على forgot-password — عشان منفجرش الـ Gmail SMTP بإيميلات كتير
export const forgotPasswordLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // ساعة كاملة
  max: 3, // أقصى 3 طلبات لكل IP خلال الساعة
  message: { message: "طلبات إعادة تعيين كلمة السر كتيرة جدًا، حاول تاني بعد ساعة" },
  standardHeaders: true,
  legacyHeaders: false,
});

// ليميت عام وخفيف على كل الـ API — حماية أساسية من إغراق السيرفر بالطلبات
export const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200, // أقصى 200 طلب لكل IP خلال 15 دقيقة
  message: { message: "طلبات كتيرة جدًا من الجهاز ده، حاول تاني بعد شوية" },
  standardHeaders: true,
  legacyHeaders: false,
});