// utils/extractS3Key.js
// بتحوّل رابط الـ CDN الكامل لـ S3 key. بترجّع null لو الرابط مش بتاعنا (مثلاً Cloudinary).

const ALLOWED_PREFIXES = ["products/", "brands/"];

export const extractS3Key = (url) => {
  const cdnUrl = process.env.CDN_URL;
  if (!url || typeof url !== "string" || !cdnUrl) return null;

  const base = `${cdnUrl.replace(/\/$/, "")}/`;
  if (!url.startsWith(base)) return null;

  const key = decodeURIComponent(url.slice(base.length).split("?")[0]);

  return ALLOWED_PREFIXES.some((prefix) => key.startsWith(prefix)) ? key : null;
};