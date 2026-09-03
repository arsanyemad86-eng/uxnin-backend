import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import User from '../models/User.js';
import bcrypt from 'bcryptjs';

describe('POST /api/auth/register', () => {
    it('should register a new user successfully', async () => {
     const res = await request(app)
       .post('/api/auth/register')
       .send({
         name: 'Test User',
         email: 'newuser@test.com',
         password: 'password123',
       });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('_id');
    expect(res.body.email).toBe('newuser@test.com');
    expect(res.body.name).toBe('Test User');
    // register مابيرجعش token — لازم تعمل login منفصل بعده
    expect(res.body).not.toHaveProperty('token');

    // تأكيد إن اليوزر فعلاً اتخزن في الداتابيز
    const userInDb = await User.findOne({ email: 'newuser@test.com' });
    expect(userInDb).not.toBeNull();
  });

  it('should reject registration with a duplicate email', async () => {
    await User.create({
      name: 'Existing User',
      email: 'exists@test.com',
      password: await bcrypt.hash('password123', 10),
    });

    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Another User',
        email: 'exists@test.com',
        password: 'password123',
      });

    expect(res.status).toBe(400);
  });

  it('should reject registration with an invalid email format', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Bad Email User',
        email: 'not-an-email',
        password: 'password123',
      });

    expect(res.status).toBe(400);
  });

  it('should reject registration with a short/weak password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Weak Pass User',
        email: 'weakpass@test.com',
        password: '123',
      });

    expect(res.status).toBe(400);
  });
});

describe('POST /api/auth/login', () => {
  it('should login successfully and return a valid token with isAdmin', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Login Test User',
      email: 'logintest@test.com',
      password: 'password123',
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'logintest@test.com',
        password: 'password123',
      });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(res.body).toHaveProperty('isAdmin');
    expect(res.body.email).toBe('logintest@test.com');
  });

  it('should reject login with wrong password', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Wrong Pass User',
      email: 'wrongpass@test.com',
      password: 'password123',
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'wrongpass@test.com',
        password: 'incorrectpassword',
      });

    expect(res.status).toBe(400);
  });

  it('should reject login for a non-existent user', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'doesnotexist@test.com',
        password: 'password123',
      });

    expect(res.status).toBe(400);
  });
});