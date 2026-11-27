// scripts/updatePrices.js
// تعديل أسعار المنتجات في الداتابيز بأمان (dry-run الأول، وبعدين apply، وفيه restore).
//
// الاستخدام (من جوه فولدر uxnin-backend، والـ VPN شغال):
//   node scripts/updatePrices.js            -> معاينة بس (مفيش أي كتابة)
//   node scripts/updatePrices.js --apply    -> بياخد backup الأول وبعدين بيطبّق
//   node scripts/updatePrices.js --restore  -> بيرجّع الأسعار القديمة من الـ backup
import dotenv from "dotenv";
import mongoose from "mongoose";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKUP_FILE = path.join(__dirname, "prices-backup.json");
const mode = process.argv[2] || "--dry";

// [اسم المنتج بالظبط زي الداتابيز, السعر الجديد, السعر قبل الخصم (0 = من غير خصم)]
const UPDATES = [
  ["Optimum Nutrition Gold Standard 100% Whey", 5800, 6300],
  ["Optimum Nutrition Gold Standard 100% Isolate", 6500, 0],
  ["Now Sports Whey Protein Isolate 2268g", 6500, 0],
  ["DY Nutrition Shadowhey Hydrolysate 90 Serv", 5400, 6000],
  ["Bad Ass Zero 100% Isolate Snickers", 4800, 5200],
  ["Bad Ass 100% Whey Concentrate Vanilla", 4100, 0],
  ["Yava Labs Pure Elite Whey Concentrate", 3900, 0],
  ["Muscletech Cell-Tech Performance Series", 3200, 0],
  ["Muscletech Nitrotech Whey Gold 31 Serv", 2900, 0],
  ["Limitless Alpha Whey Isolate 30 Serv", 2400, 2700],
  ["ASN Advanced 100% Whey Protein 30 Serv", 2200, 0],
  ["Limitless Alpha Whey Concentrate 30 Serv", 1800, 0],
  ["Optimum Nutrition Creatine 120 Serv", 2400, 2700],
  ["Dymatize Creatine Micronized", 1700, 0],
  ["Allmax Creatine 100% Micronized 80 Serv", 1700, 1900],
  ["Skeleton Nutrition Creatine 165 Serv", 1500, 0],
  ["Rule One Creatine Monohydrate 75 Serv", 1300, 0],
  ["Universal Creatine Monohydrate Classic", 1300, 1500],
  ["Kevin Levrone Gold Creatine 60 Serv", 1050, 0],
  ["Big Ramy Labs Red Rex Creatine 60 Serv", 1090, 0],
  ["Quamtrax Pure 100% Creatine 100 Serv", 1050, 0],
  ["Limitless Alpha Creatine Mono 90 Serv", 970, 1100],
  ["Bad Ass Creatine Monohydrate 60 Serv", 900, 0],
  ["Max Muscle Creatine 999 Creapure 40 Serv", 840, 0],
  ["DY Nutrition Metabolic Mass Gainer 6kg", 4350, 0],
  ["Nutrabolics Mass Fusion Gainer 5lb", 3800, 4200],
  ["Optimum Nutrition Serious Mass 5lb", 3300, 3700],
  ["Dymatize Super Mass Gainer 2.7kg", 3400, 0],
  ["Big Ramy Red Rex Big Mass 5.4kg", 2700, 0],
  ["DY Nutrition Game Changer Mass 3kg", 2400, 0],
  ["Bad Ass Mass Vanilla 3kg", 2400, 2900],
  ["Big Ramy Beef Mass 2.7kg", 2190, 0],
  ["Novogen Pharma Mass Gainer 5lb", 1950, 0],
  ["Optimum Nutrition Serious Mass 2lb", 1700, 0],
  ["DY Nutrition Blood & Guts Pre-Workout", 2100, 0],
  ["BSN N.O.-Xplode Legendary Pre-Workout", 2000, 2250],
  ["GAT Sport Nitraflex Pre-Workout 30 Serv", 1900, 0],
  ["Optimum Nutrition Gold Standard Pre-Workout", 1700, 1900],
  ["Max Muscle No Joke Reda Ragab Series", 1700, 0],
  ["Universal Fury Pre-Workout 30 Serv", 1700, 0],
  ["Big Ramy Red Rex Stomp Pre-Workout", 1600, 1750],
  ["JNX Sports The Shadow Pre-Workout 30 Serv", 1450, 0],
  ["Muscleseed Big Bang Pre-Workout", 1300, 0],
  ["Challenger The Pump Xtreme 30 Serv", 900, 0],
  ["Natrol Biotin 10000mg 100 Serv", 1650, 0],
  ["Centrum Silver Multivitamin Men 50+", 1800, 2000],
  ["Centrum Silver Multivitamin Women 50+", 1800, 0],
  ["Muscletech Platinum Multivitamin 30 Serv", 1300, 0],
  ["Puritan's Pride Hydrolyzed Collagen 45 Serv", 1700, 0],
  ["Natrol Omega 3-6-9 90 Serv", 1300, 1450],
  ["Redcon1 Omega-3 Fish Oil 90 Serv", 1300, 0],
  ["Rule One Men's Multi Active 60 Serv", 1250, 0],
  ["Universal Animal Pak 22 Serv", 2000, 0],
  ["Redcon1 Vitamin C 1000mg 120 Serv", 950, 0],
  ["Puritan's Pride Magnesium 250mg 100 Serv", 800, 0],
  ["Genesisvit Vitamin D3 10000IU 100 Serv", 650, 800],
  ["Genesisvit Zinc 50mg 100 Serv", 450, 0],
  ["Bad Ass Beta Alanine 100 Serv", 1250, 0],
  ["Allmax Beta Alanine 125 Serv", 1500, 0],
  ["Redcon1 Beta Alanine 3200mg 30 Serv", 1100, 1250],
  ["Muscle Add Beta Alanine 3200mg 30 Serv", 900, 0]
];

const fmt = (n) => Number(n || 0).toLocaleString("en-US");

async function main() {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI مش موجود في .env");
  await mongoose.connect(process.env.MONGO_URI);
  const col = mongoose.connection.collection("products");

  if (mode === "--restore") {
    if (!fs.existsSync(BACKUP_FILE)) throw new Error("مفيش ملف backup: " + BACKUP_FILE);
    const backup = JSON.parse(fs.readFileSync(BACKUP_FILE, "utf8"));
    const ops = backup.map((b) => ({
      updateOne: {
        filter: { _id: new mongoose.Types.ObjectId(b._id) },
        update: { $set: { price: b.price, oldPrice: b.oldPrice ?? 0 } },
      },
    }));
    const res = await col.bulkWrite(ops);
    console.log("رجّعت الأسعار القديمة لـ " + res.modifiedCount + " منتج.");
    return;
  }

  const docs = await col.find({}, { projection: { name: 1, price: 1, oldPrice: 1 } }).toArray();
  const byName = new Map(docs.map((d) => [d.name, d]));

  const missing = [];
  const plan = [];
  for (const [name, price, oldPrice] of UPDATES) {
    const doc = byName.get(name);
    if (!doc) { missing.push(name); continue; }
    plan.push({ doc, name, price, oldPrice });
  }

  console.log("منتجات في الداتابيز: " + docs.length + " | في قايمة التعديل: " + UPDATES.length + " | متطابقة: " + plan.length);
  console.log("");
  for (const p of plan) {
    console.log(
      p.name.padEnd(46) +
      (fmt(p.doc.price) + " -> " + fmt(p.price)).padEnd(20) +
      "(قبل الخصم: " + fmt(p.doc.oldPrice) + " -> " + fmt(p.oldPrice) + ")"
    );
  }

  if (missing.length) {
    console.log("\nمنتجات مش لاقيها بالاسم (مفيش أي تعديل اتعمل):");
    missing.forEach((m) => console.log("  - " + m));
    return;
  }

  const untouched = docs.filter((d) => !UPDATES.some((u) => u[0] === d.name));
  if (untouched.length) {
    console.log("\nمنتجات في الداتابيز مش في القايمة (هتفضل زي ما هي): " + untouched.length);
    untouched.forEach((d) => console.log("  - " + d.name + " (" + fmt(d.price) + ")"));
  }

  if (mode !== "--apply") {
    console.log("\nده dry-run بس، مفيش حاجة اتغيّرت. لو كل حاجة تمام شغّل: node scripts/updatePrices.js --apply");
    return;
  }

  if (!fs.existsSync(BACKUP_FILE)) {
    const backup = docs.map((d) => ({ _id: String(d._id), name: d.name, price: d.price, oldPrice: d.oldPrice ?? 0 }));
    fs.writeFileSync(BACKUP_FILE, JSON.stringify(backup, null, 2));
    console.log("\nاتعمل backup: " + BACKUP_FILE);
  } else {
    console.log("\nملف الـ backup موجود من قبل، ما اتلمسش (ده الأسعار الأصلية).");
  }

  const ops = plan.map((p) => ({
    updateOne: { filter: { _id: p.doc._id }, update: { $set: { price: p.price, oldPrice: p.oldPrice } } },
  }));
  const res = await col.bulkWrite(ops);
  console.log("اتعدّل " + res.modifiedCount + " منتج.");
}

main()
  .catch((err) => {
    console.error("حصل خطأ:", err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());