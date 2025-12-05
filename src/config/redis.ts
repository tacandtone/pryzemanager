import Redis from 'ioredis';
import { Queue, Worker } from 'bullmq';
import { env } from './env';

export const redisClient = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
});

export const releaseQueue = new Queue('releases', {
  connection: redisClient,
});

export const cachePrefix = 'pryze:';

// Redis connection event handlers
redisClient.on('connect', () => {
  console.log('✅ Redis connected');
});

redisClient.on('error', (err) => {
  console.error('❌ Redis error:', err);
});

