import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../../src/server';
import prisma from '../../src/config/database';

describe('Auth Routes', () => {
  beforeAll(async () => {
    // Ensure roles exist
    await prisma.role.upsert({
      where: { key: 'ORG_ADMIN' },
      update: {},
      create: { key: 'ORG_ADMIN', description: 'Organization administrator' },
    });
  });

  describe('POST /auth/register', () => {
    it('should register a new user', async () => {
      const uniqueEmail = `test-${Date.now()}@example.com`;
      const uniqueSlug = `test-org-${Date.now()}`;

      const res = await request(app).post('/auth/register').send({
        email: uniqueEmail,
        name: 'Test User',
        password: 'password123',
        organizationName: 'Test Organization',
        organizationSlug: uniqueSlug,
      });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('token');
      expect(res.body.user).toHaveProperty('email', uniqueEmail);
      expect(res.body.organization).toHaveProperty('slug', uniqueSlug);
    });

    it('should fail with duplicate email', async () => {
      const email = `duplicate-${Date.now()}@example.com`;
      const slug1 = `org-${Date.now()}-1`;
      const slug2 = `org-${Date.now()}-2`;

      // First registration
      await request(app).post('/auth/register').send({
        email,
        name: 'Test User',
        password: 'password123',
        organizationName: 'Test Org 1',
        organizationSlug: slug1,
      });

      // Duplicate registration
      const res = await request(app).post('/auth/register').send({
        email,
        name: 'Test User 2',
        password: 'password456',
        organizationName: 'Test Org 2',
        organizationSlug: slug2,
      });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error', 'Email already registered');
    });

    it('should fail with invalid email', async () => {
      const res = await request(app).post('/auth/register').send({
        email: 'invalid-email',
        name: 'Test User',
        password: 'password123',
        organizationName: 'Test Org',
        organizationSlug: 'test-org',
      });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error', 'Validation failed');
    });
  });

  describe('POST /auth/login', () => {
    it('should login with valid credentials', async () => {
      const email = `login-test-${Date.now()}@example.com`;
      const password = 'password123';
      const slug = `login-org-${Date.now()}`;

      // Register first
      await request(app).post('/auth/register').send({
        email,
        name: 'Login Test User',
        password,
        organizationName: 'Login Test Org',
        organizationSlug: slug,
      });

      // Login
      const res = await request(app).post('/auth/login').send({
        email,
        password,
      });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('token');
      expect(res.body.user).toHaveProperty('email', email);
    });

    it('should fail with invalid password', async () => {
      const email = `invalid-pass-${Date.now()}@example.com`;
      const slug = `invalid-org-${Date.now()}`;

      // Register
      await request(app).post('/auth/register').send({
        email,
        name: 'Test User',
        password: 'correctpassword',
        organizationName: 'Test Org',
        organizationSlug: slug,
      });

      // Login with wrong password
      const res = await request(app).post('/auth/login').send({
        email,
        password: 'wrongpassword',
      });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Invalid credentials');
    });

    it('should fail with non-existent user', async () => {
      const res = await request(app).post('/auth/login').send({
        email: 'nonexistent@example.com',
        password: 'password123',
      });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Invalid credentials');
    });
  });
});

