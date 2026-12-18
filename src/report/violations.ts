export type Impact = 'minor' | 'moderate' | 'serious' | 'critical';

/** The minimal set of axe violation fields the rest of the code needs. */
export interface AxeViolationLike {
  id: string;
  help: string;
  impact?: Impact | null;
  nodes: readonly { target: readonly unknown[] }[];
  /** A page about the rule (axe gives one for every rule). */
  helpUrl?: string;
  /** Rule tags, for example `wcag2aa` and `wcag143`. */
  tags?: readonly string[];
}

/**
 * Where to find an element that can be highlighted:
 * - a string is a CSS selector in the page document;
 * - an array of strings is a path through open shadow roots: the first selector
 *   is looked up in the document, each next one inside the shadow root of the
 *   element found by the previous one.
 */
export type HighlightTarget = string | string[];

/** One row of the popup list. */
export interface ViolationItem {
  id: string;
  help: string;
  impact: Impact | 'unknown';
  nodeCount: number;
  /** Elements of this problem that can be highlighted on the page. */
  targets: HighlightTarget[];
  /** A page about the rule. Missing in results kept by version 0.2.5 and older. */
  helpUrl?: string;
  /**
   * WCAG success criteria of the rule, for example `1.4.3`. An empty list: the rule is not
   * tied to a criterion (a best practice). Missing in results kept by version 0.2.5 and older.
   */
  wcag?: string[];
}

/** WCAG success criteria from axe tags: `wcag143` is 1.4.3, `wcag1411` is 1.4.11. */
export function wcagCriteria(tags: readonly string[]): string[] {
  const found: string[] = [];
  for (const tag of tags) {
    const match = /^wcag(\d)(\d)(\d{1,2})$/.exec(tag);
    if (!match) continue;
    const criterion = `${match[1]}.${match[2]}.${match[3]}`;
    if (!found.includes(criterion)) found.push(criterion);
  }
  return found;
}

/**
 * From an axe target we take what can be highlighted: a simple selector or a
 * path through shadow roots, both within the page document. A target with more
 * than one entry points into an iframe, which cannot be reached from here.
 */
function highlightTarget(target: readonly unknown[]): HighlightTarget | null {
  if (target.length !== 1) return null;
  const [first] = target;
  if (typeof first === 'string') return first;
  if (
    Array.isArray(first) &&
    first.length > 0 &&
    first.every((part): part is string => typeof part === 'string')
  ) {
    return first;
  }
  return null;
}

export function toViolationItems(
  violations: readonly AxeViolationLike[],
): ViolationItem[] {
  return violations.map((violation) => ({
    id: violation.id,
    help: violation.help,
    impact: violation.impact ?? 'unknown',
    nodeCount: violation.nodes.length,
    targets: violation.nodes.flatMap((node) => {
      const found = highlightTarget(node.target);
      return found === null ? [] : [found];
    }),
    ...(violation.helpUrl === undefined ? {} : { helpUrl: violation.helpUrl }),
    ...(violation.tags === undefined ? {} : { wcag: wcagCriteria(violation.tags) }),
  }));
}

/**
 * Rules where a difference that axe reports is often fine in real life and needs a person to
 * decide: a link named "Notifications" that shows "5" is normal, a button that shows "Search" and
 * is named "Find" is not. Their violations go to the manual review, not to the issues.
 */
export const REVIEW_ONLY_RULES: readonly string[] = ['label-content-name-mismatch'];

/** The same rule can be in two lists of one axe run: one item per rule, the elements added up. */
function mergeById(list: readonly ViolationItem[]): ViolationItem[] {
  const merged = new Map<string, ViolationItem>();
  for (const item of list) {
    const earlier = merged.get(item.id);
    merged.set(
      item.id,
      earlier === undefined
        ? item
        : {
            ...earlier,
            impact: 'unknown',
            nodeCount: earlier.nodeCount + item.nodeCount,
            targets: [...earlier.targets, ...item.targets],
          },
    );
  }
  return [...merged.values()];
}

/** What one axe run turns into: issues, cases to review by hand, and AAA recommendations. */
export interface CheckResult {
  items: ViolationItem[];
  review: ViolationItem[];
  aaa: ViolationItem[];
}

/**
 * Splits an axe result. AAA rules are optional recommendations, so their
 * violations go to `aaa`, and neither their violations nor their unclear cases
 * end up in the main list or in the manual-review list. Violations of the
 * review-only rules go to the manual-review list.
 */
export function buildCheckResult(
  results: {
    violations: readonly AxeViolationLike[];
    incomplete: readonly AxeViolationLike[];
  },
  aaaRuleIds: readonly string[],
): CheckResult {
  const isAaa = (rule: AxeViolationLike) => aaaRuleIds.includes(rule.id);
  const isReviewOnly = (rule: AxeViolationLike) => REVIEW_ONLY_RULES.includes(rule.id);
  const issues = results.violations.filter((rule) => !isAaa(rule) && !isReviewOnly(rule));
  const moved = results.violations.filter((rule) => !isAaa(rule) && isReviewOnly(rule));
  return {
    items: toViolationItems(issues),
    review: mergeById([
      ...toViolationItems(results.incomplete.filter((rule) => !isAaa(rule))),
      // Their impact is not shown in the review list, so it is the same as for unclear cases.
      ...toViolationItems(moved).map((item) => ({ ...item, impact: 'unknown' as const })),
    ]),
    aaa: toViolationItems(results.violations.filter(isAaa)),
  };
}
