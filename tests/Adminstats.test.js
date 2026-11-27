import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import app from '../app.js';
import User from '../models/User.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';

let userCounter = 0;

const createUser = async ({ isAdmin = false } = {}) => {
  userCounter += 1;
  const user = await User.create({
    name: isAdmin ? 'Admin User' : 'Customer User',
    email: `stats-${userCounter}-${Date.now()}@example.com`,
    password: 'hashed_placeholder',
    isAdmin,
  });
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
  return { user, token };
};

const createTestProduct = (overrides = {}) =>
  Product.create({
    name: 'Test Whey Protein',
    brand: 'TestBrand',
    description: 'وصف تجريبي',
    price: 500,
    category: 'whey-protein',
    image: 'https://example.com/image.jpg',
    countInStock: 10,
    ...overrides,
  });

const shippingInfo = {
  firstName: 'Ahmed',
  lastName: 'Test',
  email: 'ahmed@example.com',
  phone: '01000000000',
  address: 'شارع تجريبي',
  city: 'Alexandria',
};

// بيعمل أوردر مباشرة في الداتابيز (من غير ما نعدي على createOrder) عشان نتحكم في createdAt والحالة
const makeOrder = (customer, overrides = {}) =>
  Order.create({
    user: customer._id,
    orderItems: [{ product: new mongoose.Types.ObjectId(), name: 'Item', price: 500, qty: 1 }],
    shippingInfo,
    paymentMethod: 'cod',
    subtotal: 500,
    discount: 0,
    shipping: 0,
    total: 500,
    status: 'processing',
    ...overrides,
  });

// 12:00 UTC = 2:00 PM بتوقيت القاهرة، يعني نفس اليوم بالظبط
const at = (year, month, day, hour = 12) => new Date(Date.UTC(year, month - 1, day, hour));

const getStats = (token, month) =>
  request(app)
    .get('/api/orders/stats/admin')
    .query(month ? { month } : {})
    .set('Authorization', `Bearer ${token}`);

describe('GET /api/orders/stats/admin', () => {
  let adminToken;
  let customer;

  beforeEach(async () => {
    const admin = await createUser({ isAdmin: true });
    adminToken = admin.token;
    const c = await createUser();
    customer = c.user;
  });

  it('يرفض الطلب من غير توكن (401)', async () => {
    const res = await request(app).get('/api/orders/stats/admin');
    expect(res.status).toBe(401);
  });

  it('يرفض مستخدم عادي مش أدمن (403)', async () => {
    const regular = await createUser();
    const res = await getStats(regular.token);
    expect(res.status).toBe(403);
  });

  it('يرفض صيغة شهر غلط (400)', async () => {
    const res = await getStats(adminToken, '2026-13');
    expect(res.status).toBe(400);
  });

  it('من غير month بيرجّع الشهر الحالي بتوقيت القاهرة، والعملاء الجدد من غير الأدمن', async () => {
    const res = await getStats(adminToken);
    const currentMonth = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }).slice(0, 7);

    expect(res.status).toBe(200);
    expect(res.body.month).toBe(currentMonth);
    // في الداتابيز أدمن واحد وعميل واحد، والأدمن مش بيتحسب
    expect(res.body.summary.newCustomers).toBe(1);
  });

  it('يحسب ملخص الشهر صح: الملغي والمرتجع بره المبيعات، وdelivered منفصل', async () => {
    await makeOrder(customer, {
      status: 'delivered',
      total: 1000,
      subtotal: 1000,
      orderItems: [{ product: new mongoose.Types.ObjectId(), name: 'A', price: 500, qty: 2 }],
      createdAt: at(2026, 3, 15),
    });
    await makeOrder(customer, {
      status: 'processing',
      total: 500,
      subtotal: 600,
      discount: 100,
      createdAt: at(2026, 3, 15),
    });
    await makeOrder(customer, { status: 'cancelled', total: 300, createdAt: at(2026, 3, 16) });
    await makeOrder(customer, { status: 'returned', total: 200, createdAt: at(2026, 3, 17) });

    const res = await getStats(adminToken, '2026-03');

    expect(res.status).toBe(200);
    expect(res.body.summary).toMatchObject({
      sales: 1500,
      delivered: 1000,
      orders: 2,
      units: 3, // 2 + 1
      avgOrder: 750,
      totalOrders: 4,
      cancelledOrReturned: 2,
      cancelRate: 50,
      couponOrders: 1,
      couponDiscount: 100,
      newCustomers: 0, // المستخدمين اتعملوا النهارده مش في مارس
    });
  });

  it('يرجّع بيانات الشهر اللي قبله للمقارنة', async () => {
    await makeOrder(customer, { status: 'delivered', total: 400, createdAt: at(2026, 2, 10) });
    await makeOrder(customer, { status: 'delivered', total: 900, createdAt: at(2026, 3, 10) });

    const res = await getStats(adminToken, '2026-03');

    expect(res.body.summary.sales).toBe(900);
    expect(res.body.previous.sales).toBe(400);
    expect(res.body.previous.orders).toBe(1);
  });

  it('أوردر الساعة 12:30 بالليل بتوقيت القاهرة بيتحسب في الشهر الجديد مش القديم', async () => {
    // 22:30 UTC يوم 31 مارس = 00:30 يوم 1 أبريل بتوقيت القاهرة
    await makeOrder(customer, { status: 'delivered', total: 700, createdAt: at(2026, 3, 31, 22) });

    const march = await getStats(adminToken, '2026-03');
    const april = await getStats(adminToken, '2026-04');

    expect(march.body.summary.orders).toBe(0);
    expect(april.body.summary.orders).toBe(1);
    expect(april.body.summary.sales).toBe(700);
  });

  it('أكتر المنتجات مبيعًا: مرتبة بالكمية، وبتستبعد الأوردرات الملغية', async () => {
    const productA = new mongoose.Types.ObjectId();
    const productB = new mongoose.Types.ObjectId();

    await makeOrder(customer, {
      status: 'delivered',
      orderItems: [
        { product: productA, name: 'Product A', price: 100, qty: 3 },
        { product: productB, name: 'Product B', price: 200, qty: 1 },
      ],
      createdAt: at(2026, 3, 5),
    });
    await makeOrder(customer, {
      status: 'processing',
      orderItems: [{ product: productA, name: 'Product A', price: 100, qty: 2 }],
      createdAt: at(2026, 3, 6),
    });
    await makeOrder(customer, {
      status: 'cancelled',
      orderItems: [{ product: productB, name: 'Product B', price: 200, qty: 10 }],
      createdAt: at(2026, 3, 7),
    });

    const res = await getStats(adminToken, '2026-03');

    expect(res.body.topProducts).toHaveLength(2);
    expect(res.body.topProducts[0]).toMatchObject({ name: 'Product A', units: 5, revenue: 500 });
    expect(res.body.topProducts[1]).toMatchObject({ name: 'Product B', units: 1, revenue: 200 });
  });

  it('السلاسل: 12 شهر، وأيام الشهر كلها، و8 أسابيع بتبدأ من الاتنين', async () => {
    await makeOrder(customer, { status: 'delivered', total: 1000, createdAt: at(2026, 3, 15) });
    await makeOrder(customer, { status: 'processing', total: 500, createdAt: at(2026, 3, 15) });
    await makeOrder(customer, { status: 'delivered', total: 400, createdAt: at(2026, 2, 10) });

    const res = await getStats(adminToken, '2026-03');
    const { month, days, week } = res.body.series;

    expect(month.labels).toHaveLength(12);
    expect(month.labels[0]).toBe('Apr');
    expect(month.labels[11]).toBe('Mar');
    expect(month.titles[11]).toBe('Mar 2026');
    expect(month.sales[11]).toBe(1500);
    expect(month.sales[10]).toBe(400);
    expect(month.delivered[11]).toBe(1000);

    expect(days.labels).toHaveLength(31);
    expect(days.sales[14]).toBe(1500); // يوم 15
    expect(days.delivered[14]).toBe(1000);
    expect(days.titles[14]).toBe('15 Mar 2026');

    expect(week.labels).toHaveLength(8);
    expect(week.labels[0]).toBe('Feb 9');
    expect(week.labels[7]).toBe('Mar 30');
    expect(week.titles[7]).toBe('Week of Mar 30');
    expect(week.sales[4]).toBe(1500); // أسبوع 9 مارس
  });

  it('تنبيهات المخزون: المنتجات اللي 5 أو أقل بس، مرتبة من الأقل', async () => {
    await createTestProduct({ name: 'Five', countInStock: 5 });
    await createTestProduct({ name: 'Zero', countInStock: 0 });
    await createTestProduct({ name: 'Three', countInStock: 3 });
    await createTestProduct({ name: 'Plenty', countInStock: 6 });

    const res = await getStats(adminToken);

    expect(res.body.lowStockThreshold).toBe(5);
    expect(res.body.stockAlerts.map((p) => p.name)).toEqual(['Zero', 'Three', 'Five']);
  });

  it('processingCount بيعد الأوردرات المستنية الشحن في أي شهر', async () => {
    await makeOrder(customer, { status: 'processing', createdAt: at(2026, 3, 5) });
    await makeOrder(customer, { status: 'processing', createdAt: at(2026, 1, 5) });
    await makeOrder(customer, { status: 'delivered', createdAt: at(2026, 3, 6) });

    const res = await getStats(adminToken, '2026-03');

    expect(res.body.processingCount).toBe(2);
  });

  it('آخر الأوردرات: 5 بس، الأحدث الأول، ومعاها بيانات العميل', async () => {
    for (let day = 1; day <= 6; day += 1) {
      await makeOrder(customer, { total: 100 * day, createdAt: at(2026, 3, day) });
    }

    const res = await getStats(adminToken, '2026-03');

    expect(res.body.recentOrders).toHaveLength(5);
    expect(res.body.recentOrders[0].total).toBe(600);
    expect(res.body.recentOrders[4].total).toBe(200);
    expect(res.body.recentOrders[0].user.email).toBe(customer.email);
  });

  it('شهر من غير أي أوردرات بيرجّع أصفار من غير ما يقع', async () => {
    const res = await getStats(adminToken, '2020-01');

    expect(res.status).toBe(200);
    expect(res.body.summary.sales).toBe(0);
    expect(res.body.summary.orders).toBe(0);
    expect(res.body.summary.avgOrder).toBe(0);
    expect(res.body.summary.cancelRate).toBe(0);
    expect(res.body.topProducts).toEqual([]);
    expect(res.body.series.month.sales.every((v) => v === 0)).toBe(true);
    expect(res.body.series.days.labels).toHaveLength(31);
  });
});

const getProductSales = (token) =>
  request(app)
    .get('/api/orders/stats/product-sales')
    .set('Authorization', `Bearer ${token}`);

describe('GET /api/orders/stats/product-sales', () => {
  let adminToken;
  let customer;

  beforeEach(async () => {
    const admin = await createUser({ isAdmin: true });
    adminToken = admin.token;
    const c = await createUser();
    customer = c.user;
  });

  it('يرفض الطلب من غير توكن (401)', async () => {
    const res = await request(app).get('/api/orders/stats/product-sales');
    expect(res.status).toBe(401);
  });

  it('يرفض مستخدم عادي مش أدمن (403)', async () => {
    const regular = await createUser();
    const res = await getProductSales(regular.token);
    expect(res.status).toBe(403);
  });

  it('يجمّع القطع لكل منتج على كل الأوقات، ويستبعد الملغي والمرتجع', async () => {
    const productA = new mongoose.Types.ObjectId();
    const productB = new mongoose.Types.ObjectId();
    const productC = new mongoose.Types.ObjectId();

    // A: 3 + 2 = 5 (شهرين مختلفين)
    await makeOrder(customer, {
      status: 'delivered',
      orderItems: [
        { product: productA, name: 'Product A', price: 100, qty: 3 },
        { product: productB, name: 'Product B', price: 200, qty: 1 },
      ],
      createdAt: at(2026, 1, 10),
    });
    await makeOrder(customer, {
      status: 'processing',
      orderItems: [{ product: productA, name: 'Product A', price: 100, qty: 2 }],
      createdAt: at(2026, 3, 6),
    });
    // B: 1 + 3 = 4 (والتاني من سنة قبلها، فالحساب على كل الأوقات مش شهر واحد)
    await makeOrder(customer, {
      status: 'shipped',
      orderItems: [{ product: productB, name: 'Product B', price: 200, qty: 3 }],
      createdAt: at(2025, 12, 20),
    });
    // الملغي والمرتجع مايتحسبوش
    await makeOrder(customer, {
      status: 'cancelled',
      orderItems: [
        { product: productA, name: 'Product A', price: 100, qty: 10 },
        { product: productC, name: 'Product C', price: 300, qty: 5 },
      ],
      createdAt: at(2026, 3, 7),
    });
    await makeOrder(customer, {
      status: 'returned',
      orderItems: [{ product: productB, name: 'Product B', price: 200, qty: 7 }],
      createdAt: at(2026, 3, 8),
    });

    const res = await getProductSales(adminToken);

    expect(res.status).toBe(200);
    expect(res.body.sales[String(productA)]).toBe(5);
    expect(res.body.sales[String(productB)]).toBe(4);
    // C اتطلب بس في أوردر ملغي، فمش موجود في الـ map خالص
    expect(res.body.sales[String(productC)]).toBeUndefined();
    expect(Object.keys(res.body.sales)).toHaveLength(2);
  });

  it('من غير أي أوردرات بيرجّع sales فاضي', async () => {
    const res = await getProductSales(adminToken);

    expect(res.status).toBe(200);
    expect(res.body.sales).toEqual({});
  });
});