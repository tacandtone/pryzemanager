import { Worker, Job } from 'bullmq';
import prisma from '../config/database';
import { redisClient } from '../config/redis';
import { invalidatePriceCache } from '../services/pricing.service';
import { markDraftVersionsForUpdate } from '../services/conflict-detection.service';

interface ReleaseJobData {
  releaseId: string;
}

export const releaseWorker = new Worker<ReleaseJobData>(
  'releases',
  async (job: Job<ReleaseJobData>) => {
    const { releaseId } = job.data;

    console.log(`Processing release: ${releaseId}`);

    try {
      // Update release status
      await prisma.release.update({
        where: { id: releaseId },
        data: { status: 'IN_PROGRESS' },
      });

      // Fetch release with all changes
      const release = await prisma.release.findUnique({
        where: { id: releaseId },
        include: {
          version: {
            include: {
              changes: true,
            },
          },
        },
      });

      if (!release) {
        throw new Error('Release not found');
      }

      // Apply all changes in a transaction
      await prisma.$transaction(async (tx) => {
        for (const change of release.version.changes) {
          console.log(`Applying ${change.changeType} to ${change.kind} ${change.entityId}`);

          if (change.kind === 'PRICE_ITEM') {
            if (change.changeType === 'CREATE' && change.after) {
              await tx.priceItem.create({ data: change.after as any });
            } else if (change.changeType === 'UPDATE' && change.after) {
              await tx.priceItem.update({
                where: { id: change.entityId },
                data: change.after as any,
              });
            } else if (change.changeType === 'DELETE') {
              await tx.priceItem.delete({ where: { id: change.entityId } });
            }
          } else if (change.kind === 'ADDER') {
            if (change.changeType === 'CREATE' && change.after) {
              await tx.priceAdder.create({ data: change.after as any });
            } else if (change.changeType === 'UPDATE' && change.after) {
              await tx.priceAdder.update({
                where: { id: change.entityId },
                data: change.after as any,
              });
            } else if (change.changeType === 'DELETE') {
              await tx.priceAdder.delete({ where: { id: change.entityId } });
            }
          } else if (change.kind === 'BUNDLE') {
            if (change.changeType === 'CREATE' && change.after) {
              await tx.bundle.create({ data: change.after as any });
            } else if (change.changeType === 'UPDATE' && change.after) {
              await tx.bundle.update({
                where: { id: change.entityId },
                data: change.after as any,
              });
            } else if (change.changeType === 'DELETE') {
              await tx.bundle.delete({ where: { id: change.entityId } });
            }
          }
        }

        // Mark version as released
        await tx.priceBookVersion.update({
          where: { id: release.versionId },
          data: { status: 'RELEASED', releasedAt: new Date() },
        });

        // Mark release as successful
        await tx.release.update({
          where: { id: releaseId },
          data: { status: 'SUCCESS', completedAt: new Date() },
        });
      });

      // Invalidate price caches
      // Get all affected product IDs from changes
      const affectedProductIds = new Set<string>();
      for (const change of release.version.changes) {
        if (change.kind === 'PRICE_ITEM' && change.after) {
          const data = change.after as any;
          if (data.productId) {
            affectedProductIds.add(data.productId);
          }
        }
      }

      for (const productId of affectedProductIds) {
        await invalidatePriceCache(productId, release.organizationId);
      }

      // Mark draft versions for update after release completes
      await markDraftVersionsForUpdate(release.versionId, release.organizationId);

      console.log(`✅ Release ${releaseId} completed successfully`);
    } catch (error: any) {
      console.error(`❌ Release ${releaseId} failed:`, error);

      await prisma.release.update({
        where: { id: releaseId },
        data: {
          status: 'FAILED',
          errorMessage: error.message,
          completedAt: new Date(),
        },
      });

      throw error;
    }
  },
  {
    connection: redisClient,
    concurrency: 5,
    removeOnComplete: { count: 100 },
    removeOnFail: { count: 500 },
  }
);

releaseWorker.on('completed', (job) => {
  console.log(`Job ${job.id} completed`);
});

releaseWorker.on('failed', (job, err) => {
  console.error(`Job ${job?.id} failed:`, err);
});

releaseWorker.on('error', (err) => {
  console.error('Worker error:', err);
});

