import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app.js';
import User from '../models/User.js';
import Product from '../models/Product.js';

const signToken = (userId) =>
  jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '1h' });

const createUser = async (isAdmin = false) => {
  const user = await User.create({
    name: isAdmin ? 'Admin User' : 'Regular User',
    email: isAdmin ? 'admin@test.com' : 'regular@test.com',
    password: 'hashedplaceholder123',
    isAdmin,
  });
  return { user, token: signToken(user._id) };
};

const sampleProduct = {
  name: 'Test Whey Protein',
  brand: 'TestBrand',
  description: 'وصف تجريبي',
  price: 500,
  category: 'whey-protein',
  image: 'https://example.com/image.jpg',
  countInStock: 20,
};

describe('GET /api/products', () => {
  it('should return a plain array of products (no ?page=)', async () => {
    await Product.create(sampleProduct);

    const res = await request(app).get('/api/products');

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(1);
  });
});

describe('GET /api/products/:id', () => {
  it('should return a single product by id', async () => {
    const product = await Product.create(sampleProduct);

    const res = await request(app).get(`/api/products/${product._id}`);

    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Test Whey Protein');
  });

  it('should return 404 for a non-existent product id', async () => {
    const fakeId = '64f1a2b3c4d5e6f7a8b9c0d1';

    const res = await request(app).get(`/api/products/${fakeId}`);

    expect(res.status).toBe(404);
  });
});

describe('POST /api/products (admin only)', () => {
  it('should reject creation with no token', async () => {
    const res = await request(app).post('/api/products').send(sampleProduct);

    expect(res.status).toBe(401);
  });

  it('should reject creation from a non-admin user', async () => {
    const { token } = await createUser(false);

    const res = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${token}`)
      .send(sampleProduct);

    expect(res.status).toBe(403);
  });

  it('should create a product successfully as admin', async () => {
    const { token } = await createUser(true);

    const res = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${token}`)
      .send(sampleProduct);

    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Test Whey Protein');

    const productInDb = await Product.findOne({ name: 'Test Whey Protein' });
    expect(productInDb).not.toBeNull();
  });
});

describe('PUT /api/products/:id (admin only)', () => {
  it('should reject update from a non-admin user', async () => {
    const product = await Product.create(sampleProduct);
    const { token } = await createUser(false);

    const res = await request(app)
      .put(`/api/products/${product._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ price: 999 });

    expect(res.status).toBe(403);
  });

  it('should update a product successfully as admin', async () => {
    const product = await Product.create(sampleProduct);
    const { token } = await createUser(true);

    const res = await request(app)
      .put(`/api/products/${product._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ price: 999 });

    expect(res.status).toBe(200);
    expect(res.body.price).toBe(999);
    // باقي الحقول لازم تفضل زي ما هي (نص ??  fallback)
    expect(res.body.name).toBe('Test Whey Protein');
  });

  it('should return 404 when updating a non-existent product', async () => {
    const { token } = await createUser(true);
    const fakeId = '64f1a2b3c4d5e6f7a8b9c0d1';

    const res = await request(app)
      .put(`/api/products/${fakeId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ price: 999 });

    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/products/:id (admin only)', () => {
  it('should reject delete from a non-admin user', async () => {
    const product = await Product.create(sampleProduct);
    const { token } = await createUser(false);

    const res = await request(app)
      .delete(`/api/products/${product._id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });

  it('should delete a product successfully as admin', async () => {
    const product = await Product.create(sampleProduct);
    const { token } = await createUser(true);

    const res = await request(app)
      .delete(`/api/products/${product._id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);

    const productInDb = await Product.findById(product._id);
    expect(productInDb).toBeNull();
  });

  it('should return 404 when deleting a non-existent product', async () => {
    const { token } = await createUser(true);
    const fakeId = '64f1a2b3c4d5e6f7a8b9c0d1';

    const res = await request(app)
      .delete(`/api/products/${fakeId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(404);
  });
});