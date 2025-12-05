import { describe, it, expect } from 'vitest';
import { calculatePriceScore, comparePriceScores } from '../../src/utils/precedence';
import { PriceLevel } from '@prisma/client';

describe('Price Precedence Utilities', () => {
  describe('calculatePriceScore', () => {
    it('should calculate correct score for PLANT level', () => {
      const score = calculatePriceScore(
        PriceLevel.PLANT,
        { marketId: 'market-1' },
        { marketId: 'market-1' }
      );

      expect(score.level).toBe(PriceLevel.PLANT);
      expect(score.total).toBe(410); // 400 (level) + 10 (market match)
    });

    it('should calculate correct score for CORPORATE level', () => {
      const score = calculatePriceScore(PriceLevel.CORPORATE, {}, {});

      expect(score.level).toBe(PriceLevel.CORPORATE);
      expect(score.total).toBe(100); // 100 (level) + 0 (no conditions)
    });

    it('should add specificity for multiple matching conditions', () => {
      const score = calculatePriceScore(
        PriceLevel.LOCAL,
        {
          marketId: 'market-1',
          segmentId: 'segment-1',
          plantId: 'plant-1',
        },
        {
          marketId: 'market-1',
          segmentId: 'segment-1',
          plantId: 'plant-1',
        }
      );

      expect(score.total).toBe(330); // 300 (LOCAL) + 10 + 10 + 10
    });

    it('should not add specificity for non-matching conditions', () => {
      const score = calculatePriceScore(
        PriceLevel.REGIONAL,
        { marketId: 'market-1' },
        { marketId: 'market-2' }
      );

      expect(score.total).toBe(200); // 200 (REGIONAL) + 0 (no match)
    });
  });

  describe('comparePriceScores', () => {
    it('should rank PLANT higher than CORPORATE', () => {
      const plantScore = calculatePriceScore(PriceLevel.PLANT, {}, {});
      const corpScore = calculatePriceScore(PriceLevel.CORPORATE, {}, {});

      const result = comparePriceScores(plantScore, corpScore);

      expect(result).toBeLessThan(0); // plant should come first (higher score)
    });

    it('should rank more specific prices higher', () => {
      const specificScore = calculatePriceScore(
        PriceLevel.LOCAL,
        { marketId: 'market-1', segmentId: 'segment-1' },
        { marketId: 'market-1', segmentId: 'segment-1' }
      );

      const genericScore = calculatePriceScore(PriceLevel.LOCAL, {}, {});

      const result = comparePriceScores(specificScore, genericScore);

      expect(result).toBeLessThan(0); // specific should come first
    });
  });
});

