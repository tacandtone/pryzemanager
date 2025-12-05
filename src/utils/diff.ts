/**
 * Utility functions for computing diffs between objects
 */

export interface DiffResult {
  added: Record<string, any>;
  modified: Record<string, { from: any; to: any }>;
  removed: Record<string, any>;
}

export const computeDiff = (before: any, after: any): DiffResult => {
  const diff: DiffResult = {
    added: {},
    modified: {},
    removed: {},
  };

  if (!before && after) {
    return { added: after, modified: {}, removed: {} };
  }

  if (before && !after) {
    return { added: {}, modified: {}, removed: before };
  }

  // Check for added and modified fields
  for (const key in after) {
    if (!(key in before)) {
      diff.added[key] = after[key];
    } else if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
      diff.modified[key] = { from: before[key], to: after[key] };
    }
  }

  // Check for removed fields
  for (const key in before) {
    if (!(key in after)) {
      diff.removed[key] = before[key];
    }
  }

  return diff;
};

export const hasDifferences = (diff: DiffResult): boolean => {
  return (
    Object.keys(diff.added).length > 0 ||
    Object.keys(diff.modified).length > 0 ||
    Object.keys(diff.removed).length > 0
  );
};

