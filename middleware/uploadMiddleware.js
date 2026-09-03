import multer from "multer";

// بنخزن الصورة مؤقتًا في الـ memory (مش على الهارد ديسك) قبل ما نبعتها لـ Cloudinary
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith("image/")) {
    cb(null, true);
  } else {
    cb(new Error("الملف المرفوع لازم يكون صورة"), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // حد أقصى 5 ميجا للصورة
});

export default upload;