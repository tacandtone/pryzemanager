import { describe, it, expect } from 'vitest';
import { computeDiff, hasDifferences } from '../../src/utils/diff';

describe('Diff Utilities', () => {
  describe('computeDiff', () => {
    it('should detect added fields', () => {
      const before = { name: 'John' };
      const after = { name: 'John', age: 30 };

      const diff = computeDiff(before, after);

      expect(diff.added).toEqual({ age: 30 });
      expect(diff.modified).toEqual({});
      expect(diff.removed).toEqual({});
    });

    it('should detect modified fields', () => {
      const before = { name: 'John', age: 30 };
      const after = { name: 'Jane', age: 30 };

      const diff = computeDiff(before, after);

      expect(diff.added).toEqual({});
      expect(diff.modified).toEqual({
        name: { from: 'John', to: 'Jane' },
      });
      expect(diff.removed).toEqual({});
    });

    it('should detect removed fields', () => {
      const before = { name: 'John', age: 30 };
      const after = { name: 'John' };

      const diff = computeDiff(before, after);

      expect(diff.added).toEqual({});
      expect(diff.modified).toEqual({});
      expect(diff.removed).toEqual({ age: 30 });
    });

    it('should handle null before (creation)', () => {
      const after = { name: 'John', age: 30 };

      const diff = computeDiff(null, after);

      expect(diff.added).toEqual(after);
      expect(diff.modified).toEqual({});
      expect(diff.removed).toEqual({});
    });

    it('should handle null after (deletion)', () => {
      const before = { name: 'John', age: 30 };

      const diff = computeDiff(before, null);

      expect(diff.added).toEqual({});
      expect(diff.modified).toEqual({});
      expect(diff.removed).toEqual(before);
    });
  });

  describe('hasDifferences', () => {
    it('should return true when there are differences', () => {
      const diff = {
        added: { age: 30 },
        modified: {},
        removed: {},
      };

      expect(hasDifferences(diff)).toBe(true);
    });

    it('should return false when there are no differences', () => {
      const diff = {
        added: {},
        modified: {},
        removed: {},
      };

      expect(hasDifferences(diff)).toBe(false);
    });
  });
});

