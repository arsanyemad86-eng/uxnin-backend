// scripts/testExtractKey.js
// اختبار سريع لـ extractS3Key بـ CDN_URL وهمي (مفيش اتصال بأي خدمة)

process.env.CDN_URL = "https://d1234abcd.cloudfront.net";

import { extractS3Key } from "../utils/extractS3Key.js";

const cases = [
  // [الوصف, الـ URL, النتيجة المتوقعة]
  ["صورة منتج من الـ CDN", "https://d1234abcd.cloudfront.net/products/abc.jpg", "products/abc.jpg"],
  ["صورة ماركة من الـ CDN", "https://d1234abcd.cloudfront.net/brands/logo.png", "brands/logo.png"],
  ["الـ CDN URL وفي آخره slash", "https://d1234abcd.cloudfront.net//products/abc.jpg", null],
  ["صورة Cloudinary قديمة", "https://res.cloudinary.com/demo/image/upload/uxnin-products/x.jpg", null],
  ["folder مش مسموح", "https://d1234abcd.cloudfront.net/secrets/x.jpg", null],
  ["URL فيه query string", "https://d1234abcd.cloudfront.net/products/abc.jpg?v=2", "products/abc.jpg"],
  ["اسم ملف فيه مسافة (encoded)", "https://d1234abcd.cloudfront.net/products/my%20pic.jpg", "products/my pic.jpg"],
  ["URL فاضي", "", null],
  ["undefined", undefined, null],
];

let failed = 0;
for (const [label, url, expected] of cases) {
  const actual = extractS3Key(url);
  const ok = actual === expected;
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} | ${label} -> ${JSON.stringify(actual)}`);
}

console.log(failed === 0 ? "\nكل الحالات نجحت" : `\n${failed} حالة فشلت`);
process.exit(failed === 0 ? 0 : 1);