import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import crypto from "crypto";
import dotenv from "dotenv";

dotenv.config();

const REQUIRED_ENV = [
  "AWS_ACCESS_KEY_ID",
  "AWS_SECRET_ACCESS_KEY",
  "AWS_REGION",
  "S3_BUCKET_NAME",
];

for (const name of REQUIRED_ENV) {
  if (!process.env[name]) {
    throw new Error(`Missing environment variable: ${name}`);
  }
}

const BUCKET = process.env.S3_BUCKET_NAME;

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/**
 * يرفع صورة (من multer memoryStorage) على S3 ويرجّع الـ key.
 * @param {Express.Multer.File} file
 * @param {string} folder مثال: "products" أو "brands"
 * @returns {Promise<string>} الـ key المحفوظ في الـ bucket
 */
export async function uploadImage(file, folder = "products") {
  const ext = EXTENSIONS[file.mimetype];
  if (!ext) {
    throw new Error("نوع الصورة غير مدعوم (JPG أو PNG أو WEBP فقط)");
  }

  const key = `${folder}/${crypto.randomUUID()}.${ext}`;

  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype,
    })
  );

  return key;
}

/**
 * يمسح صورة من S3 بالـ key بتاعها.
 * @param {string} key
 */
export async function deleteImage(key) {
  if (!key) return;
  await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
}

export { s3, BUCKET };