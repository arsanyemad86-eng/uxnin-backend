import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app.js';
import User from '../models/User.js';
import Coupon from '../models/Coupon.js';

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

describe('POST /api/coupons/validate', () => {
  let token;

  beforeEach(async () => {
    const result = await createTestUser();
    token = result.token;
  });

  it('يرفض الطلب من غير token', async () => {
    const res = await request(app)
      .post('/api/coupons/validate')
      .send({ code: 'SAVE20' });

    expect(res.status).toBe(401);
  });

  it('يرفض كود كوبون غير موجود', async () => {
    const res = await request(app)
      .post('/api/coupons/validate')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'NOTEXIST' });

    expect(res.status).toBe(404);
  });

  it('يقبل كوبون صحيح ويرجع نسبة الخصم الصح', async () => {
    await Coupon.create({
      code: 'SAVE20',
      discountPercent: 20,
      expiryDate: new Date(Date.now() + 86400000),
      minOrderAmount: 0,
    });

    const res = await request(app)
      .post('/api/coupons/validate')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'SAVE20', orderAmount: 1000 });

    expect(res.status).toBe(200);
    expect(res.body.valid).toBe(true);
    expect(res.body.discountPercent).toBe(20);
  });

  it('يقبل الكود بحروف صغيرة برضو (case insensitive)', async () => {
    await Coupon.create({
      code: 'SAVE20',
      discountPercent: 20,
      expiryDate: new Date(Date.now() + 86400000),
      minOrderAmount: 0,
    });

    const res = await request(app)
      .post('/api/coupons/validate')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'save20', orderAmount: 1000 });

    expect(res.status).toBe(200);
    expect(res.body.valid).toBe(true);
  });

  it('يرفض كوبون منتهي الصلاحية', async () => {
    await Coupon.create({
      code: 'EXPIRED10',
      discountPercent: 10,
      expiryDate: new Date(Date.now() - 86400000),
      minOrderAmount: 0,
    });

    const res = await request(app)
      .post('/api/coupons/validate')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'EXPIRED10', orderAmount: 1000 });

    expect(res.status).toBe(400);
    expect(res.body.message).toContain('منتهي الصلاحية');
  });

  it('يرفض الطلب لو الأوردر أقل من الحد الأدنى', async () => {
    await Coupon.create({
      code: 'MIN500',
      discountPercent: 15,
      expiryDate: new Date(Date.now() + 86400000),
      minOrderAmount: 500,
    });

    const res = await request(app)
      .post('/api/coupons/validate')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'MIN500', orderAmount: 100 });

    expect(res.status).toBe(400);
    expect(res.body.message).toContain('500');
  });

  it('يرفض الكوبون لو وصل للحد الأقصى من الاستخدام', async () => {
    await Coupon.create({
      code: 'LIMITED1',
      discountPercent: 10,
      expiryDate: new Date(Date.now() + 86400000),
      usageLimit: 1,
      usedCount: 1,
    });

    const res = await request(app)
      .post('/api/coupons/validate')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'LIMITED1', orderAmount: 100 });

    expect(res.status).toBe(400);
    expect(res.body.message).toContain('الأقصى');
  });
});