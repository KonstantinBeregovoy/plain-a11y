import type { ViolationItem } from './violations';

/** What changed in one list (issues, manual review or AAA) between two checks. */
export interface GroupComparison {
  /** Rules of the previous check that are gone now, as they were then. */
  fixed: ViolationItem[];
  /** Rules that were not in the previous check. */
  added: string[];
  /** For rules in both checks: the number of elements in the previous check. */
  before: Record<string, number>;
}

/** The current check compared with the previous check of the same page in the same tab. */
export interface Comparison {
  /** When the previous check ran, in milliseconds since 1970. */
  previousCheckedAt: number;
  issues: GroupComparison;
  review: GroupComparison;
  aaa: GroupComparison;
}

interface CheckLists {
  items: readonly ViolationItem[];
  review: readonly ViolationItem[];
  aaa: readonly ViolationItem[];
}

/**
 * Two addresses are the same page when they differ at most in the part after `#`.
 * The query (`?…`) counts, because it often selects other content.
 */
export function samePage(first: string, second: string): boolean {
  const withoutFragment = (url: string) => url.split('#')[0] ?? '';
  return withoutFragment(first) === withoutFragment(second);
}

/**
 * Compares by rule: rule ids do not change between checks, while the selectors
 * that axe builds for elements can change when the page changes.
 */
export function compareGroup(
  previous: readonly ViolationItem[],
  current: readonly ViolationItem[],
): GroupComparison {
  const currentIds = new Set(current.map((item) => item.id));
  const previousCounts = new Map(previous.map((item) => [item.id, item.nodeCount]));
  const before: Record<string, number> = {};
  for (const item of current) {
    const count = previousCounts.get(item.id);
    if (count !== undefined) before[item.id] = count;
  }
  return {
    fixed: previous.filter((item) => !currentIds.has(item.id)),
    added: current.filter((item) => !previousCounts.has(item.id)).map((item) => item.id),
    before,
  };
}

export function compareChecks(
  previous: CheckLists & { checkedAt: number },
  current: CheckLists,
): Comparison {
  return {
    previousCheckedAt: previous.checkedAt,
    issues: compareGroup(previous.items, current.items),
    review: compareGroup(previous.review, current.review),
    aaa: compareGroup(previous.aaa, current.aaa),
  };
}

/** The numbers of the comparison line, for the list of issues. */
export function issueChanges(comparison: Comparison): {
  fixed: number;
  added: number;
  still: number;
} {
  const { issues } = comparison;
  return {
    fixed: issues.fixed.length,
    added: issues.added.length,
    still: Object.keys(issues.before).length,
  };
}

/** One line for the popup and the report. `time` is the time of the previous check, already formatted. */
export function comparisonLine(comparison: Comparison, time: string): string {
  const { fixed, added, still } = issueChanges(comparison);
  return `Since the check at ${time}, issues: ${fixed} fixed, ${added} new, ${still} still there.`;
}

/** A light check of a stored comparison, so a damaged value is not shown. */
export function isComparison(value: unknown): value is Comparison {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  const isGroup = (group: unknown) => {
    if (typeof group !== 'object' || group === null) return false;
    const g = group as Record<string, unknown>;
    return (
      Array.isArray(g.fixed) &&
      Array.isArray(g.added) &&
      typeof g.before === 'object' &&
      g.before !== null
    );
  };
  return (
    typeof candidate.previousCheckedAt === 'number' &&
    isGroup(candidate.issues) &&
    isGroup(candidate.review) &&
    isGroup(candidate.aaa)
  );
}

export type ComparedGroup = 'issues' | 'review' | 'aaa';

/** One problem of the previous check that is not found now. */
export interface FixedEntry {
  item: ViolationItem;
  group: ComparedGroup;
}

/** The fixed problems of all lists, issues first. AAA ones only when the AAA block is shown. */
export function fixedEntries(comparison: Comparison, includeAaa: boolean): FixedEntry[] {
  const groups: ComparedGroup[] = includeAaa ? ['issues', 'review', 'aaa'] : ['issues', 'review'];
  return groups.flatMap((group) => comparison[group].fixed.map((item) => ({ item, group })));
}
