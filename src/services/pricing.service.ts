import prisma from '../config/database';
import { Decimal } from '@prisma/client/runtime/library';
import { calculatePriceScore, comparePriceScores } from '../utils/precedence';
import { redisClient, cachePrefix } from '../config/redis';

export interface PriceResolutionRequest {
  productId: string;
  organizationId: string;
  orgUnitId?: string;
  marketId?: string;
  segmentId?: string;
  plantId?: string;
  locale?: string;
  at?: Date;
}

export interface PriceBreakdown {
  basePrice: string;
  currency: string;
  source: {
    priceItemId: string;
    priceListId: string;
    level: string;
  };
  adders: Array<{
    id: string;
    key: string;
    calculation: string;
    value: string;
    appliedAmount: string;
  }>;
  finalPrice: string;
  computedAt: Date;
}

export const resolvePrice = async (
  req: PriceResolutionRequest
): Promise<PriceBreakdown | null> => {
  const at = req.at || new Date();

  // Check cache first
  const cacheKey = `${cachePrefix}price:${req.productId}:${req.organizationId}:${req.marketId || 'null'}:${req.segmentId || 'null'}:${req.plantId || 'null'}`;

  try {
    const cached = await redisClient.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch (error) {
    console.error('Cache read error:', error);
  }

  // 1. Fetch applicable price items
  const priceItems = await prisma.priceItem.findMany({
    where: {
      productId: req.productId,
      priceList: {
        organizationId: req.organizationId,
        isActive: true,
      },
      OR: [
        { startAt: null, endAt: null },
        { startAt: { lte: at }, endAt: null },
        { startAt: null, endAt: { gte: at } },
        { startAt: { lte: at }, endAt: { gte: at } },
      ],
    },
    include: {
      priceList: true,
      product: true,
    },
  });

  if (priceItems.length === 0) return null;

  // 2. Score and rank by specificity and level
  const scored = priceItems.map((item) => {
    const score = calculatePriceScore(
      item.priceList.level,
      item.conditions,
      {
        marketId: req.marketId,
        segmentId: req.segmentId,
        plantId: req.plantId,
        locale: req.locale,
      }
    );

    return { item, score };
  });

  scored.sort((a, b) => comparePriceScores(a.score, b.score));
  const bestPrice = scored[0].item;

  // 3. Apply adders
  const adders = await prisma.priceAdder.findMany({
    where: {
      organizationId: req.organizationId,
      OR: [
        { startAt: null, endAt: null },
        { startAt: { lte: at }, endAt: null },
        { startAt: null, endAt: { gte: at } },
        { startAt: { lte: at }, endAt: { gte: at } },
      ],
    },
  });

  let runningPrice = new Decimal(bestPrice.amount);
  const appliedAdders: any[] = [];

  // Apply absolute adders first
  for (const adder of adders.filter((a) => a.calculation === 'ABSOLUTE')) {
    const appliedAmount = new Decimal(adder.value);
    runningPrice = runningPrice.plus(appliedAmount);
    appliedAdders.push({
      id: adder.id,
      key: adder.key,
      calculation: adder.calculation,
      value: adder.value.toString(),
      appliedAmount: appliedAmount.toString(),
    });
  }

  // Then percentage adders
  for (const adder of adders.filter((a) => a.calculation === 'PCT')) {
    const appliedAmount = runningPrice.times(new Decimal(adder.value)).div(100);
    runningPrice = runningPrice.plus(appliedAmount);
    appliedAdders.push({
      id: adder.id,
      key: adder.key,
      calculation: adder.calculation,
      value: adder.value.toString(),
      appliedAmount: appliedAmount.toString(),
    });
  }

  const result: PriceBreakdown = {
    basePrice: bestPrice.amount.toString(),
    currency: bestPrice.currency,
    source: {
      priceItemId: bestPrice.id,
      priceListId: bestPrice.priceListId,
      level: bestPrice.priceList.level,
    },
    adders: appliedAdders,
    finalPrice: runningPrice.toString(),
    computedAt: new Date(),
  };

  // Cache for 5 minutes
  try {
    await redisClient.setex(cacheKey, 300, JSON.stringify(result));
  } catch (error) {
    console.error('Cache write error:', error);
  }

  return result;
};

export const invalidatePriceCache = async (
  productId: string,
  organizationId: string
): Promise<void> => {
  const pattern = `${cachePrefix}price:${productId}:${organizationId}:*`;
  try {
    const keys = await redisClient.keys(pattern);
    if (keys.length > 0) {
      await redisClient.del(...keys);
    }
  } catch (error) {
    console.error('Cache invalidation error:', error);
  }
};

