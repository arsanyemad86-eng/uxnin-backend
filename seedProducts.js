import mongoose from "mongoose";
import dotenv from "dotenv";
import Product from "./models/Product.js"; // عدّل المسار لو الموديل في مكان مختلف

dotenv.config();

const RAW_PRODUCTS = [
  // Whey Protein
  { name: "Optimum Nutrition Gold Standard 100% Whey", brand: "Optimum Nutrition", category: "whey-protein", price: 2200, oldPrice: 2500, image: "whey-protein/whey-protein-optimum-nutrition-gold-standard-100-whey-protein-29serv.png", rating: 4.9, stock: 24 },
  { name: "Optimum Nutrition Gold Standard 100% Isolate", brand: "Optimum Nutrition", category: "whey-protein", price: 2750, oldPrice: 0, image: "whey-protein/whey-protein-optimum-nutrition-gold-standard-100-isolate-44serv-132kg.png", rating: 4.8, stock: 12 },
  { name: "Muscletech Nitrotech Whey Gold 31 Serv", brand: "Muscletech", category: "whey-protein", price: 1990, oldPrice: 2200, image: "whey-protein/whey-protein-muscletech-nitrotech-whey-gold-31serv.png", rating: 4.7, stock: 18 },
  { name: "Muscletech Cell-Tech Performance Series", brand: "Muscletech", category: "whey-protein", price: 2100, oldPrice: 0, image: "whey-protein/whey-protein-muscletech-performance-series-cell-tech-28serv-1.png", rating: 4.6, stock: 9 },
  { name: "Now Sports Whey Protein Isolate 2268g", brand: "Now Sports", category: "whey-protein", price: 2950, oldPrice: 0, image: "whey-protein/whey-protein-now-sports-whey-protein-isolate-81serv-2268g.png", rating: 4.7, stock: 6 },
  { name: "DY Nutrition Shadowhey Hydrolysate 90 Serv", brand: "DY Nutrition", category: "whey-protein", price: 2650, oldPrice: 2900, image: "whey-protein/whey-protein-dy-nutrition-shadowhey-hydrolysate-hydrolysed-whey-protein-90serv-2270g.png", rating: 4.8, stock: 14 },
  { name: "Bad Ass 100% Whey Concentrate Vanilla", brand: "Bad Ass", category: "whey-protein", price: 2390, oldPrice: 0, image: "whey-protein/whey-protein-bad-ass-whey-100-whey-protein-concentrate-66serv-2kg-vanilla-ice-cream.png", rating: 4.5, stock: 22 },
  { name: "Bad Ass Zero 100% Isolate Snickers", brand: "Bad Ass", category: "whey-protein", price: 2790, oldPrice: 3050, image: "whey-protein/whey-protein-bad-ass-zero-100-whey-protein-isolate-66serv-2kg-snikers.png", rating: 4.8, stock: 11 },
  { name: "Yava Labs Pure Elite Whey Concentrate", brand: "Yava Labs", category: "whey-protein", price: 2150, oldPrice: 0, image: "whey-protein/whey-protein-yava-labs-pure-elite-whey-protein-concentrate-66serv-2kg-vanilla-ice-cream.png", rating: 4.4, stock: 17 },
  { name: "Limitless Alpha Whey Isolate 30 Serv", brand: "Limitless", category: "whey-protein", price: 1490, oldPrice: 1690, image: "whey-protein/whey-protein-limitless-alpha-whey-protein-isolate-30serv-1kg.png", rating: 4.6, stock: 25 },
  { name: "Limitless Alpha Whey Concentrate 30 Serv", brand: "Limitless", category: "whey-protein", price: 1290, oldPrice: 0, image: "whey-protein/whey-protein-limitless-alpha-whey-protein-concentrate-30serv-1kg.png", rating: 4.5, stock: 30 },
  { name: "ASN Advanced 100% Whey Protein 30 Serv", brand: "ASN", category: "whey-protein", price: 1390, oldPrice: 0, image: "whey-protein/whey-protein-asn-advanced-100-whey-protein-30serv.png", rating: 4.4, stock: 28 },

  // Creatine
  { name: "Optimum Nutrition Creatine 120 Serv", brand: "Optimum Nutrition", category: "creatine", price: 850, oldPrice: 950, image: "creatine/creatine-optimum-nutrition-creatine-120serv.png", rating: 4.9, stock: 42 },
  { name: "Dymatize Creatine Micronized", brand: "Dymatize", category: "creatine", price: 790, oldPrice: 0, image: "creatine/creatine-dymatize-creatine-micronized.png", rating: 4.8, stock: 36 },
  { name: "Rule One Creatine Monohydrate 75 Serv", brand: "Rule One", category: "creatine", price: 690, oldPrice: 0, image: "creatine/creatine-rule-one-creatine-monohydrate-75serv.png", rating: 4.7, stock: 22 },
  { name: "Universal Creatine Monohydrate Classic", brand: "Universal", category: "creatine", price: 590, oldPrice: 690, image: "creatine/creatine-universal-creatine-monohydrate-classic-series-40serv.png", rating: 4.6, stock: 31 },
  { name: "Allmax Creatine 100% Micronized 80 Serv", brand: "Allmax", category: "creatine", price: 720, oldPrice: 0, image: "creatine/creatine-allmax-nutrition-creatine-100-micronized-80serv.png", rating: 4.7, stock: 19 },
  { name: "Max Muscle Creatine 999 Creapure 40 Serv", brand: "Max Muscle", category: "creatine", price: 990, oldPrice: 1100, image: "creatine/creatine-max-muscle-creatine-999-creapure-40serv.png", rating: 4.9, stock: 14 },
  { name: "Big Ramy Labs Red Rex Creatine 60 Serv", brand: "Big Ramy Labs", category: "creatine", price: 750, oldPrice: 0, image: "creatine/creatine-big-ramy-labs-red-rex-creatine-5000mg-60serv-300g.png", rating: 4.7, stock: 16 },
  { name: "Limitless Alpha Creatine Mono 90 Serv", brand: "Limitless", category: "creatine", price: 650, oldPrice: 750, image: "creatine/creatine-limitless-alpha-creatine-monohydrate-micronized-90serv-450g.png", rating: 4.6, stock: 28 },
  { name: "Kevin Levrone Gold Creatine 60 Serv", brand: "Kevin Levrone", category: "creatine", price: 690, oldPrice: 0, image: "creatine/creatine-kevin-levrone-gold-creatine-60serv.png", rating: 4.5, stock: 17 },
  { name: "Bad Ass Creatine Monohydrate 60 Serv", brand: "Bad Ass", category: "creatine", price: 590, oldPrice: 0, image: "creatine/creatine-bad-ass-creatine-monohydrate-60serv-300g.png", rating: 4.5, stock: 25 },
  { name: "Skeleton Nutrition Creatine 165 Serv", brand: "Skeleton", category: "creatine", price: 990, oldPrice: 0, image: "creatine/creatine-skeleton-nutrition-creatine-monohydrate-165serv-495g.png", rating: 4.7, stock: 11 },
  { name: "Quamtrax Pure 100% Creatine 100 Serv", brand: "Quamtrax", category: "creatine", price: 720, oldPrice: 0, image: "creatine/creatine-quamtrax-pure-100-creatine-monohydrate-100serv.png", rating: 4.6, stock: 21 },

  // Mass Gainers
  { name: "Optimum Nutrition Serious Mass 5lb", brand: "Optimum Nutrition", category: "mass", price: 1490, oldPrice: 1690, image: "mass/mass-optimum-nutrition-serious-mass-16serv-5-1.png", rating: 4.8, stock: 18 },
  { name: "Optimum Nutrition Serious Mass 2lb", brand: "Optimum Nutrition", category: "mass", price: 990, oldPrice: 0, image: "mass/mass-optimum-nutrition-serious-mass-8serv-2.png", rating: 4.7, stock: 15 },
  { name: "Dymatize Super Mass Gainer 2.7kg", brand: "Dymatize", category: "mass", price: 1690, oldPrice: 0, image: "mass/mass-dymatize-super-mass-gainer-8serv-27kg.png", rating: 4.7, stock: 9 },
  { name: "Nutrabolics Mass Fusion Gainer 5lb", brand: "Nutrabolics", category: "mass", price: 1590, oldPrice: 1790, image: "mass/mass-nutrabolics-mass-fusion-gainer-22serv-5-1.png", rating: 4.6, stock: 12 },
  { name: "DY Nutrition Game Changer Mass 3kg", brand: "DY Nutrition", category: "mass", price: 1390, oldPrice: 0, image: "mass/mass-dy-nutrition-game-changer-mass-revolutionary-mass-gainer-20serv-3000g.png", rating: 4.7, stock: 14 },
  { name: "DY Nutrition Metabolic Mass Gainer 6kg", brand: "DY Nutrition", category: "mass", price: 2390, oldPrice: 0, image: "mass/mass-dy-nutrition-metabolic-mass-gainer-lean-muscle-catalyst-40serv-6kg.png", rating: 4.8, stock: 7 },
  { name: "Bad Ass Mass Vanilla 3kg", brand: "Bad Ass", category: "mass", price: 1290, oldPrice: 1490, image: "mass/mass-bad-ass-mass-30serving-3kg-vanilla.png", rating: 4.5, stock: 16 },
  { name: "Big Ramy Red Rex Big Mass 5.4kg", brand: "Big Ramy Labs", category: "mass", price: 1990, oldPrice: 0, image: "mass/mass-big-ramy-labs-red-rex-big-mass-16serv-5443g.png", rating: 4.7, stock: 10 },
  { name: "Big Ramy Beef Mass 2.7kg", brand: "Big Ramy Labs", category: "mass", price: 1790, oldPrice: 0, image: "mass/mass-big-ramy-labs-building-bigger-bodies-beef-mass-14serv-2722g-vanilla.png", rating: 4.6, stock: 8 },
  { name: "Novogen Pharma Mass Gainer 5lb", brand: "Novogen", category: "mass", price: 1190, oldPrice: 0, image: "mass/mass-novogen-pharma-mass-gainer-16serv-5.png", rating: 4.4, stock: 19 },

  // Pre-Workout
  { name: "Optimum Nutrition Gold Standard Pre-Workout", brand: "Optimum Nutrition", category: "pre-workout", price: 1290, oldPrice: 1490, image: "pre-workout/pre-workout-optimum-nutrition-gold-standard-pre-workout-30serv-1.png", rating: 4.8, stock: 17 },
  { name: "JNX Sports The Shadow Pre-Workout 30 Serv", brand: "JNX Sports", category: "pre-workout", price: 1190, oldPrice: 0, image: "pre-workout/pre-workout-jnxsports-the-shadow-pre-workout-30serv-1.png", rating: 4.7, stock: 22 },
  { name: "GAT Sport Nitraflex Pre-Workout 30 Serv", brand: "GAT Sport", category: "pre-workout", price: 1090, oldPrice: 0, image: "pre-workout/pre-workout-gat-sport-nitraflex-pre-workout-30serv.png", rating: 4.6, stock: 14 },
  { name: "BSN N.O.-Xplode Legendary Pre-Workout", brand: "BSN", category: "pre-workout", price: 1390, oldPrice: 1590, image: "pre-workout/pre-workout-bsn-no-xplode-legendary-pre-workout-30serv-1.png", rating: 4.8, stock: 13 },
  { name: "DY Nutrition Blood & Guts Pre-Workout", brand: "DY Nutrition", category: "pre-workout", price: 1190, oldPrice: 0, image: "pre-workout/pre-workout-dy-nutrition-blood-guts-the-mind-body-pre-workout-20serv-380g.png", rating: 4.7, stock: 19 },
  { name: "Max Muscle No Joke Reda Ragab Series", brand: "Max Muscle", category: "pre-workout", price: 1490, oldPrice: 0, image: "pre-workout/pre-workout-max-muscle-no-joke-hardcore-pre-workout-reda-ragab-signature-series-1serv-1930g.png", rating: 4.9, stock: 6 },
  { name: "Big Ramy Red Rex Stomp Pre-Workout", brand: "Big Ramy Labs", category: "pre-workout", price: 1290, oldPrice: 1390, image: "pre-workout/pre-workout-big-ramy-labs-red-rex-stomp-pre-workout-massive-pumps-endurance-26serv-455g-1.png", rating: 4.7, stock: 11 },
  { name: "Universal Fury Pre-Workout 30 Serv", brand: "Universal", category: "pre-workout", price: 990, oldPrice: 0, image: "pre-workout/pre-workout-universal-fury-pre-workout-30serv.png", rating: 4.5, stock: 24 },
  { name: "Challenger The Pump Xtreme 30 Serv", brand: "Challenger", category: "pre-workout", price: 890, oldPrice: 0, image: "pre-workout/pre-workout-challenger-nutrition-the-pump-xtreme-pre-workout-30serv-258g.png", rating: 4.5, stock: 17 },
  { name: "Muscleseed Big Bang Pre-Workout", brand: "Muscleseed", category: "pre-workout", price: 790, oldPrice: 0, image: "pre-workout/pre-workout-muscleseed-big-bang-pre-workout-30serv-300g.png", rating: 4.4, stock: 21 },

  // Vitamins
  { name: "Universal Animal Pak 22 Serv", brand: "Universal", category: "vitamins", price: 990, oldPrice: 0, image: "vitamins/vitamins-universal-animal-pak-22serv.png", rating: 4.9, stock: 16 },
  { name: "Centrum Silver Multivitamin Men 50+", brand: "Centrum", category: "vitamins", price: 690, oldPrice: 790, image: "vitamins/vitamins-centrum-silver-multivitamin-for-men-50-200serv-200tabs.png", rating: 4.7, stock: 22 },
  { name: "Centrum Silver Multivitamin Women 50+", brand: "Centrum", category: "vitamins", price: 690, oldPrice: 0, image: "vitamins/vitamins-centrum-silver-multivitamin-for-women-50-100serv-100tabs.png", rating: 4.7, stock: 18 },
  { name: "Muscletech Platinum Multivitamin 30 Serv", brand: "Muscletech", category: "vitamins", price: 590, oldPrice: 0, image: "vitamins/vitamins-muscletech-platinum-multivitamin-30serv-90tabs.png", rating: 4.6, stock: 28 },
  { name: "Rule One Men's Multi Active 60 Serv", brand: "Rule One", category: "vitamins", price: 690, oldPrice: 0, image: "vitamins/vitamins-rule-one-men-s-multi-active-lifestyle-60serv.png", rating: 4.7, stock: 19 },
  { name: "Natrol Biotin 10000mg 100 Serv", brand: "Natrol", category: "vitamins", price: 490, oldPrice: 0, image: "vitamins/vitamins-natrol-biotin-10000mg-100serv-100tabs.png", rating: 4.6, stock: 31 },
  { name: "Natrol Omega 3-6-9 90 Serv", brand: "Natrol", category: "vitamins", price: 590, oldPrice: 690, image: "vitamins/vitamins-natrol-omega-3-6-9-90serv.png", rating: 4.7, stock: 26 },
  { name: "Redcon1 Omega-3 Fish Oil 90 Serv", brand: "Redcon1", category: "vitamins", price: 590, oldPrice: 0, image: "vitamins/vitamins-redcon1-omega3-fish-oil-1000mg-90serv.png", rating: 4.7, stock: 24 },
  { name: "Genesisvit Vitamin D3 10000IU 100 Serv", brand: "Genesisvit", category: "vitamins", price: 390, oldPrice: 490, image: "vitamins/vitamins-genesisvit-pharma-vitamin-d3-10000iu-100serv-100tabs.png", rating: 4.8, stock: 35 },
  { name: "Genesisvit Zinc 50mg 100 Serv", brand: "Genesisvit", category: "vitamins", price: 290, oldPrice: 0, image: "vitamins/vitamins-genesisvit-pharma-zinc-50mg-100serv-100tabs.png", rating: 4.7, stock: 41 },
  { name: "Puritan's Pride Hydrolyzed Collagen 45 Serv", brand: "Puritan's Pride", category: "vitamins", price: 690, oldPrice: 0, image: "vitamins/vitamins-puritan-s-pride-hydrolyzed-collagen-45serv.png", rating: 4.7, stock: 17 },
  { name: "Puritan's Pride Magnesium 250mg 100 Serv", brand: "Puritan's Pride", category: "vitamins", price: 390, oldPrice: 0, image: "vitamins/vitamins-puritan-s-pride-magnesium-250mg-100serv.png", rating: 4.6, stock: 29 },
  { name: "Redcon1 Vitamin C 1000mg 120 Serv", brand: "Redcon1", category: "vitamins", price: 490, oldPrice: 0, image: "vitamins/vitamins-redcon1-vitamin-c-1000mg-basic-training-series-120serv-120tabs.png", rating: 4.8, stock: 22 },

  // Beta Alanine
  { name: "Allmax Beta Alanine 125 Serv", brand: "Allmax", category: "beta-alanine", price: 690, oldPrice: 0, image: "beta-alanine/beta-alanine-allmax-beta-alanine-125serv.png", rating: 4.7, stock: 19 },
  { name: "Redcon1 Beta Alanine 3200mg 30 Serv", brand: "Redcon1", category: "beta-alanine", price: 590, oldPrice: 690, image: "beta-alanine/beta-alanine-redcon1-beta-alanine-3200mg-30serv.png", rating: 4.6, stock: 24 },
  { name: "Bad Ass Beta Alanine 100 Serv", brand: "Bad Ass", category: "beta-alanine", price: 490, oldPrice: 0, image: "beta-alanine/beta-alanine-bad-ass-beta-alanine-100serv-300g.png", rating: 4.5, stock: 27 },
  { name: "Muscle Add Beta Alanine 3200mg 30 Serv", brand: "Muscle Add", category: "beta-alanine", price: 450, oldPrice: 0, image: "beta-alanine/beta-alanine-muscle-add-beta-alanine-3200mg-30serv.png", rating: 4.5, stock: 21 },
];

const products = RAW_PRODUCTS.map((p) => ({
  name: p.name,
  brand: p.brand,
  category: p.category,
  price: p.price,
  oldPrice: p.oldPrice || 0,
  image: p.image,
  rating: p.rating,
  countInStock: p.stock,
  description: `${p.brand} ${p.category.replace(/-/g, " ")} — premium quality supplement for serious athletes.`,
}));

const seed = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("✅ Connected to MongoDB");

    await Product.deleteMany({}); // بيمسح كل المنتجات الحالية (زي الـ Whey المكرر) قبل الإضافة
    console.log("🗑️  Old products cleared");

    const inserted = await Product.insertMany(products);
    console.log(`✅ Inserted ${inserted.length} products`);

    process.exit(0);
  } catch (err) {
    console.error("❌ Seed failed:", err);
    process.exit(1);
  }
};

seed();