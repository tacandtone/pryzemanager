import { PriceLevel } from '@prisma/client';

/**
 * Utility functions for computing price precedence scores
 */

export interface PricingContext {
  marketId?: string;
  segmentId?: string;
  plantId?: string;
  locale?: string;
}

export interface PriceScore {
  level: PriceLevel;
  specificity: number;
  total: number;
}

const LEVEL_SCORES: Record<PriceLevel, number> = {
  PLANT: 400,
  LOCAL: 300,
  REGIONAL: 200,
  CORPORATE: 100,
};

const SPECIFICITY_WEIGHTS = {
  marketId: 10,
  segmentId: 10,
  plantId: 10,
  locale: 5,
};

export const calculatePriceScore = (
  level: PriceLevel,
  conditions: any,
  context: PricingContext
): PriceScore => {
  let specificityScore = 0;

  if (conditions) {
    if (conditions.marketId && conditions.marketId === context.marketId) {
      specificityScore += SPECIFICITY_WEIGHTS.marketId;
    }
    if (conditions.segmentId && conditions.segmentId === context.segmentId) {
      specificityScore += SPECIFICITY_WEIGHTS.segmentId;
    }
    if (conditions.plantId && conditions.plantId === context.plantId) {
      specificityScore += SPECIFICITY_WEIGHTS.plantId;
    }
    if (conditions.locale && conditions.locale === context.locale) {
      specificityScore += SPECIFICITY_WEIGHTS.locale;
    }
  }

  const levelScore = LEVEL_SCORES[level];
  const totalScore = levelScore + specificityScore;

  return {
    level,
    specificity: specificityScore,
    total: totalScore,
  };
};

export const comparePriceScores = (a: PriceScore, b: PriceScore): number => {
  // Higher score wins
  return b.total - a.total;
};

