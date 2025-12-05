import { beforeAll, afterAll } from 'vitest';
import prisma from '../src/config/database';

beforeAll(async () => {
  // Setup test database
  console.log('Setting up test environment...');
});

afterAll(async () => {
  // Cleanup
  console.log('Cleaning up test environment...');
  await prisma.$disconnect();
});

