import Order from "../models/Order.js";
import Product from "../models/Product.js";
import User from "../models/User.js";
import logger from "../utils/logger.js";

const TZ = "Africa/Cairo";
const LOW_STOCK_THRESHOLD = 5;
const TOP_PRODUCTS_LIMIT = 10;
const EXCLUDED_STATUSES = ["cancelled", "returned"];
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY_MS = 24 * 60 * 60 * 1000;

const round2 = (n) => Math.round(n * 100) / 100;
const pad = (n) => String(n).padStart(2, "0");

// تاريخ النهارده بتوقيت القاهرة بصيغة YYYY-MM-DD
const cairoToday = () => new Date().toLocaleDateString("en-CA", { timeZone: TZ });

const parseDay = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
const formatDay = (ms) => new Date(ms).toISOString().slice(0, 10);

const shiftMonth = (ym, delta) => {
  const [y, m] = ym.split("-").map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${pad((idx % 12) + 1)}`;
};
const daysInMonth = (ym) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};
const monthStartMs = (ym) => parseDay(`${ym}-01`);
const monthLabel = (ym) => MONTH_NAMES[Number(ym.slice(5, 7)) - 1];
const monthTitle = (ym) => `${monthLabel(ym)} ${ym.slice(0, 4)}`;
const dayTitle = (day) => `${Number(day.slice(8, 10))} ${monthLabel(day.slice(0, 7))} ${day.slice(0, 4)}`;
const shortDay = (ms) => {
  const d = new Date(ms);
  return `${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCDate()}`;
};

const emptyMonth = () => ({
  sales: 0,
  delivered: 0,
  orders: 0,
  units: 0,
  cancelled: 0,
  all: 0,
  couponOrders: 0,
  couponDiscount: 0,
});

const finalizeMonth = (m, newCustomers) => ({
  sales: round2(m.sales),
  delivered: round2(m.delivered),
  orders: m.orders,
  units: m.units,
  avgOrder: m.orders ? round2(m.sales / m.orders) : 0,
  totalOrders: m.all,
  cancelledOrReturned: m.cancelled,
  cancelRate: m.all ? round2((m.cancelled / m.all) * 100) : 0,
  couponOrders: m.couponOrders,
  couponDiscount: round2(m.couponDiscount),
  newCustomers,
});

// @desc    Admin overview stats (sales, units, top products, stock alerts, ...)
// @route   GET /api/orders/stats/admin?month=YYYY-MM
// @access  Private/Admin
export const getAdminStats = async (req, res) => {
  try {
    const today = cairoToday();
    const currentMonth = today.slice(0, 7);

    let ym = currentMonth;
    if (req.query.month !== undefined) {
      if (!MONTH_RE.test(req.query.month)) {
        return res.status(400).json({ message: "Invalid month. Use YYYY-MM." });
      }
      ym = req.query.month;
    }
    const prevYm = shiftMonth(ym, -1);

    // نافذة واسعة (مع هامش يومين لفروق التوقيت) تغطي آخر 12 شهر لحد نهاية الشهر المختار
    const windowStart = monthStartMs(shiftMonth(ym, -11)) - 2 * DAY_MS;
    const windowEnd = monthStartMs(shiftMonth(ym, 1)) + 2 * DAY_MS;

    const [dailyRows, userRows, topProducts, stockAlerts, recentOrders, processingCount] = await Promise.all([
      Order.aggregate([
        { $match: { createdAt: { $gte: new Date(windowStart), $lt: new Date(windowEnd) } } },
        {
          $group: {
            _id: {
              day: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: TZ } },
              status: "$status",
            },
            total: { $sum: "$total" },
            count: { $sum: 1 },
            units: { $sum: { $sum: "$orderItems.qty" } },
            couponOrders: { $sum: { $cond: [{ $gt: ["$discount", 0] }, 1, 0] } },
            couponDiscount: { $sum: "$discount" },
          },
        },
      ]),
      // تاريخ إنشاء المستخدم بييجي من الـ _id نفسه (ObjectId فيه الوقت)، فمش محتاجين timestamps
      User.aggregate([
        { $match: { isAdmin: { $ne: true } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: { $toDate: "$_id" }, timezone: TZ } },
            count: { $sum: 1 },
          },
        },
      ]),
      Order.aggregate([
        {
          $match: {
            createdAt: {
              $gte: new Date(monthStartMs(ym) - 2 * DAY_MS),
              $lt: new Date(monthStartMs(shiftMonth(ym, 1)) + 2 * DAY_MS),
            },
            status: { $nin: EXCLUDED_STATUSES },
          },
        },
        {
          $match: {
            $expr: {
              $eq: [{ $dateToString: { format: "%Y-%m", date: "$createdAt", timezone: TZ } }, ym],
            },
          },
        },
        { $unwind: "$orderItems" },
        {
          $group: {
            _id: "$orderItems.product",
            name: { $first: "$orderItems.name" },
            image: { $first: "$orderItems.image" },
            units: { $sum: "$orderItems.qty" },
            revenue: { $sum: { $multiply: ["$orderItems.price", "$orderItems.qty"] } },
          },
        },
        { $sort: { units: -1, revenue: -1 } },
        { $limit: TOP_PRODUCTS_LIMIT },
        { $project: { _id: 0, productId: "$_id", name: 1, image: 1, units: 1, revenue: 1 } },
      ]),
      Product.find({ countInStock: { $lte: LOW_STOCK_THRESHOLD } })
        .select("name image category countInStock")
        .sort({ countInStock: 1 })
        .limit(10)
        .lean(),
      Order.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .populate("user", "name email")
        .select("status total createdAt shippingInfo user")
        .lean(),
      Order.countDocuments({ status: "processing" }),
    ]);

    // تجميع الصفوف اليومية: المبيعات = كل الأوردرات ما عدا الملغي والمرتجع، delivered = المستلم فعليًا
    const days = new Map();
    const months = new Map();
    for (const row of dailyRows) {
      const { day, status } = row._id;
      const key = day.slice(0, 7);
      const m = months.get(key) || emptyMonth();
      months.set(key, m);

      m.all += row.count;
      if (EXCLUDED_STATUSES.includes(status)) {
        m.cancelled += row.count;
        continue;
      }
      m.sales += row.total;
      m.orders += row.count;
      m.units += row.units;
      m.couponOrders += row.couponOrders;
      m.couponDiscount += row.couponDiscount;

      const d = days.get(day) || { sales: 0, delivered: 0 };
      days.set(day, d);
      d.sales += row.total;
      if (status === "delivered") {
        m.delivered += row.total;
        d.delivered += row.total;
      }
    }

    const newCustomersByMonth = new Map(userRows.map((r) => [r._id, r.count]));
    const summaryOf = (key) =>
      finalizeMonth(months.get(key) || emptyMonth(), newCustomersByMonth.get(key) || 0);

    // سلسلة Days: أيام الشهر المختار (لحد النهارده لو هو الشهر الحالي)
    const lastDay = ym === currentMonth ? Number(today.slice(8, 10)) : daysInMonth(ym);
    const daySeries = { labels: [], titles: [], sales: [], delivered: [] };
    for (let i = 1; i <= lastDay; i += 1) {
      const key = `${ym}-${pad(i)}`;
      const d = days.get(key) || { sales: 0, delivered: 0 };
      daySeries.labels.push(String(i));
      daySeries.titles.push(dayTitle(key));
      daySeries.sales.push(round2(d.sales));
      daySeries.delivered.push(round2(d.delivered));
    }

    // سلسلة Week: آخر 8 أسابيع (بتبدأ من الاتنين) لحد نهاية الفترة المختارة
    const refDay = ym === currentMonth ? today : `${ym}-${pad(daysInMonth(ym))}`;
    const refMs = parseDay(refDay);
    const refWeekStart = refMs - ((new Date(refMs).getUTCDay() + 6) % 7) * DAY_MS;
    const firstWeekStart = refWeekStart - 7 * 7 * DAY_MS;
    const weekSeries = { labels: [], titles: [], sales: Array(8).fill(0), delivered: Array(8).fill(0) };
    for (let i = 0; i < 8; i += 1) {
      const label = shortDay(firstWeekStart + i * 7 * DAY_MS);
      weekSeries.labels.push(label);
      weekSeries.titles.push(`Week of ${label}`);
    }
    for (const [day, d] of days) {
      const ms = parseDay(day);
      if (ms > refMs) continue;
      const diff = Math.floor((ms - firstWeekStart) / DAY_MS);
      if (diff < 0 || diff >= 56) continue;
      const idx = Math.floor(diff / 7);
      weekSeries.sales[idx] += d.sales;
      weekSeries.delivered[idx] += d.delivered;
    }
    weekSeries.sales = weekSeries.sales.map(round2);
    weekSeries.delivered = weekSeries.delivered.map(round2);

    // سلسلة Month: آخر 12 شهر لحد الشهر المختار
    const monthSeries = { labels: [], titles: [], sales: [], delivered: [] };
    for (let k = -11; k <= 0; k += 1) {
      const key = shiftMonth(ym, k);
      const m = months.get(key) || emptyMonth();
      monthSeries.labels.push(monthLabel(key));
      monthSeries.titles.push(monthTitle(key));
      monthSeries.sales.push(round2(m.sales));
      monthSeries.delivered.push(round2(m.delivered));
    }

    res.json({
      month: ym,
      summary: summaryOf(ym),
      previous: summaryOf(prevYm),
      series: { days: daySeries, week: weekSeries, month: monthSeries },
      topProducts,
      stockAlerts,
      lowStockThreshold: LOW_STOCK_THRESHOLD,
      processingCount,
      recentOrders,
    });
  } catch (err) {
    logger.error(`getAdminStats failed: ${err.message}\n${err.stack}`);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// @desc    Units sold per product, all time (cancelled and returned orders excluded)
// @route   GET /api/orders/stats/product-sales
// @access  Private/Admin
// Returns { sales: { "<productId>": units } }. A product that was never sold is simply missing from the map.
export const getProductSales = async (req, res) => {
  try {
    const rows = await Order.aggregate([
      { $match: { status: { $nin: EXCLUDED_STATUSES } } },
      { $unwind: "$orderItems" },
      { $group: { _id: "$orderItems.product", units: { $sum: "$orderItems.qty" } } },
    ]);

    const sales = {};
    for (const row of rows) {
      if (row._id) sales[String(row._id)] = row.units;
    }
    res.json({ sales });
  } catch (err) {
    logger.error(`getProductSales failed: ${err.message}\n${err.stack}`);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};