// scripts/migrateCouponCodes.js
//
// Migration script: توحيد كل أكواد الكوبونات الموجودة في الداتابيز لحروف كبيرة (UPPERCASE).
// يتشغّل مرة واحدة بس، ومصمم إنه "idempotent" — يعني لو شغّلته أكتر من مرة بالغلط، مش هيكسر حاجة.
//
// طريقة التشغيل:
//   node scripts/migrateCouponCodes.js

import mongoose from "mongoose";
import dotenv from "dotenv";
import Coupon from "../models/Coupon.js";

dotenv.config();

async function migrateCouponCodes() {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;

  if (!mongoUri) {
    console.error("❌ مفيش MONGO_URI أو MONGODB_URI في الـ .env — عدّل الاسم لو متغيّر البيئة عندك مختلف.");
    process.exit(1);
  }

  await mongoose.connect(mongoUri);
  console.log("✅ اتصل بالداتابيز بنجاح.");

  const allCoupons = await Coupon.find({});
  console.log(`📦 لقيت ${allCoupons.length} كوبون في الداتابيز.`);

  let updatedCount = 0;
  let mergedCount = 0;
  let skippedCount = 0;

  for (const coupon of allCoupons) {
    const normalizedCode = coupon.code.trim().toUpperCase();

    if (coupon.code === normalizedCode) {
      skippedCount++;
      continue;
    }

    const conflictingCoupon = await Coupon.findOne({
      code: normalizedCode,
      _id: { $ne: coupon._id },
    });

    if (conflictingCoupon) {
      console.warn(
        `⚠️  تعارض: الكوبون "${coupon.code}" (id: ${coupon._id}) ` +
        `هيتعارض مع الكوبون الموجود بالفعل "${conflictingCoupon.code}" (id: ${conflictingCoupon._id}). ` +
        `تم تخطيه — راجعه يدويًا.`
      );
      mergedCount++;
      continue;
    }

    coupon.code = normalizedCode;
    await coupon.save();
    updatedCount++;
    console.log(`   ✓ اتعدّل: "${coupon.code}"`);
  }

  console.log("\n📊 ملخص النتيجة:");
  console.log(`   اتعدّل: ${updatedCount}`);
  console.log(`   اتخطى (كان موحّد أصلاً): ${skippedCount}`);
  console.log(`   فيه تعارض ومحتاج مراجعة يدوية: ${mergedCount}`);

  await mongoose.disconnect();
  console.log("\n✅ خلص. الاتصال بالداتابيز اتقفل.");
  process.exit(0);
}

migrateCouponCodes().catch((err) => {
  console.error("❌ حصل خطأ أثناء الـ migration:", err);
  process.exit(1);
});