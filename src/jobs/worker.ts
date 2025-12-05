import { releaseWorker } from './releaseProcessor';

console.log('🚀 Worker started');
console.log('Listening for jobs on queue: releases');

// Graceful shutdown
const shutdown = async () => {
  console.log('Shutting down worker...');
  await releaseWorker.close();
  process.exit(0);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

// Keep the process running
process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled rejection at:', promise, 'reason:', reason);
});

