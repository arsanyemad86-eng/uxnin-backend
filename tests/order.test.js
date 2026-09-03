import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app.js';
import User from '../models/User.js';
import Product from '../models/Product.js';
import Coupon from '../models/Coupon.js';

// نمنع إرسال إيميلات حقيقية أثناء الاختبارات
vi.mock('../utils/sendEmail.js', () => ({
  default: vi.fn().mockResolvedValue(true),
}));

const createTestUser = async () => {
  const user = await User.create({
    name: 'Test User',
    email: `test-${Date.now()}@example.com`,
    password: 'hashed_placeholder',
  });

  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });

  return { user, token };
};

const createTestProduct = async (overrides = {}) => {
  return Product.create({
    name: 'Test Whey Protein',
    brand: 'TestBrand',
    description: 'وصف تجريبي',
    price: 500,
    category: 'whey-protein',
    image: 'https://example.com/image.jpg',
    countInStock: 10,
    ...overrides,
  });
};

const validShippingInfo = {
  firstName: 'Ahmed',
  lastName: 'Test',
  email: 'ahmed@example.com',
  phone: '01000000000',
  address: 'شارع تجريبي',
  city: 'Alexandria',
};

describe('POST /api/orders', () => {
  let token;

  beforeEach(async () => {
    const result = await createTestUser();
    token = result.token;
  });

  it('يرفض الطلب لو مفيش orderItems', async () => {
    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        orderItems: [],
        shippingInfo: validShippingInfo,
        paymentMethod: 'cod',
      });

    expect(res.status).toBe(400);
  });

  it('يرفض الطلب لو المنتج مش موجود', async () => {
    const fakeId = '507f1f77bcf86cd799439011';

    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        orderItems: [{ product: fakeId, qty: 1 }],
        shippingInfo: validShippingInfo,
        paymentMethod: 'cod',
      });

    expect(res.status).toBe(400);
  });

  it('يرفض الطلب لو المخزون مش كافي', async () => {
    const product = await createTestProduct({ countInStock: 2 });

    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        orderItems: [{ product: product._id.toString(), qty: 5 }],
        shippingInfo: validShippingInfo,
        paymentMethod: 'cod',
      });

    expect(res.status).toBe(400);
  });

  it('يحسب subtotal والشحن صح لطلب أقل من 300 بعد الخصم', async () => {
    const product = await createTestProduct({ price: 200 });

    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        orderItems: [{ product: product._id.toString(), qty: 1 }],
        shippingInfo: validShippingInfo,
        paymentMethod: 'cod',
      });

    expect(res.status).toBe(201);
    expect(res.body.subtotal).toBe(200);
    expect(res.body.shipping).toBe(50);
    expect(res.body.total).toBe(250);
  });

  it('الشحن بيبقى صفر لطلب 300 أو أكتر', async () => {
    const product = await createTestProduct({ price: 300 });

    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        orderItems: [{ product: product._id.toString(), qty: 1 }],
        shippingInfo: validShippingInfo,
        paymentMethod: 'cod',
      });

    expect(res.status).toBe(201);
    expect(res.body.shipping).toBe(0);
    expect(res.body.total).toBe(300);
  });

  it('يطبّق كوبون صحيح ويحسب الخصم صح', async () => {
    const product = await createTestProduct({ price: 1000 });

    await Coupon.create({
      code: 'SAVE20',
      discountPercent: 20,
      expiryDate: new Date(Date.now() + 86400000),
      minOrderAmount: 0,
    });

    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        orderItems: [{ product: product._id.toString(), qty: 1 }],
        shippingInfo: validShippingInfo,
        paymentMethod: 'cod',
        promoCode: 'SAVE20',
      });

    expect(res.status).toBe(201);
    expect(res.body.discount).toBe(200); // 20% من 1000
    expect(res.body.total).toBe(800); // subtotal - discount, shipping = 0 لأنه فوق 300
  });

  it('يزود usedCount بتاع الكوبون بعد الاستخدام', async () => {
    const product = await createTestProduct({ price: 1000 });

    const coupon = await Coupon.create({
      code: 'SAVE20',
      discountPercent: 20,
      expiryDate: new Date(Date.now() + 86400000),
      minOrderAmount: 0,
    });

    await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        orderItems: [{ product: product._id.toString(), qty: 1 }],
        shippingInfo: validShippingInfo,
        paymentMethod: 'cod',
        promoCode: 'SAVE20',
      });

    const updatedCoupon = await Coupon.findById(coupon._id);
    expect(updatedCoupon.usedCount).toBe(1);
  });

  it('متطبقش خصم لو الطلب أقل من minOrderAmount بتاع الكوبون', async () => {
    const product = await createTestProduct({ price: 100 });

    await Coupon.create({
      code: 'MIN500',
      discountPercent: 15,
      expiryDate: new Date(Date.now() + 86400000),
      minOrderAmount: 500,
    });

    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        orderItems: [{ product: product._id.toString(), qty: 1 }],
        shippingInfo: validShippingInfo,
        paymentMethod: 'cod',
        promoCode: 'MIN500',
      });

    expect(res.status).toBe(201);
    expect(res.body.discount).toBe(0);
  });

  it('متطبقش خصم لو الكوبون منتهي الصلاحية، بس الأوردر بيتعمل عادي', async () => {
    const product = await createTestProduct({ price: 1000 });

    await Coupon.create({
      code: 'EXPIRED10',
      discountPercent: 10,
      expiryDate: new Date(Date.now() - 86400000),
      minOrderAmount: 0,
    });

    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        orderItems: [{ product: product._id.toString(), qty: 1 }],
        shippingInfo: validShippingInfo,
        paymentMethod: 'cod',
        promoCode: 'EXPIRED10',
      });

    expect(res.status).toBe(201);
    expect(res.body.discount).toBe(0);
  });

  it('should decrement product stock after a successful order', async () => {
    const product = await Product.create({
      name: 'Stock Test Product',
      brand: 'TestBrand',
      description: 'test',
      price: 100,
      category: 'creatine',
      image: 'https://example.com/image.jpg',
      countInStock: 10,
    });

    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        orderItems: [{ product: product._id.toString(), qty: 3 }],
        shippingInfo: validShippingInfo,
        paymentMethod: 'cod',
      });

    expect(res.status).toBe(201);

    const updatedProduct = await Product.findById(product._id);
    expect(updatedProduct.countInStock).toBe(7); // 10 - 3
  });

  it('should roll back stock decrement if one product in the order fails', async () => {
    const productA = await Product.create({
      name: 'Rollback Product A',
      brand: 'TestBrand',
      description: 'test',
      price: 100,
      category: 'creatine',
      image: 'https://example.com/image.jpg',
      countInStock: 10,
    });

    const productB = await Product.create({
      name: 'Rollback Product B',
      brand: 'TestBrand',
      description: 'test',
      price: 100,
      category: 'creatine',
      image: 'https://example.com/image.jpg',
      countInStock: 2, // كمية أقل من المطلوب عمدًا
    });

    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        orderItems: [
          { product: productA._id.toString(), qty: 3 },
          { product: productB._id.toString(), qty: 5 }, // هيفشل هنا
        ],
        shippingInfo: { firstName: 'A', lastName: 'B', address: 'x', city: 'x', phone: '0100000000' },
        paymentMethod: 'cash',
      });

    expect(res.status).toBe(400);

    // productA كان اتخصم منه فعلاً قبل ما نوصل لـ productB، فلازم يرجع لكميته الأصلية
    const updatedA = await Product.findById(productA._id);
    expect(updatedA.countInStock).toBe(10);

    // productB أصلاً معدلش
    const updatedB = await Product.findById(productB._id);
    expect(updatedB.countInStock).toBe(2);
  });
});