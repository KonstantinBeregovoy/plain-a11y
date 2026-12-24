import { toExportData, type ExportData, type ExportFinding } from '../report/toJson';
import {
  REVIEW_ONLY_RULES,
  UNCLEAR_AAA_RULES,
  withRelatedNodes,
  type CheckResult,
  type WithRelated,
} from '../report/violations';

/** The elements whose markup goes into the result, per finding. */
export const HTML_LIMIT = 10;
/** The longest markup of one element, in characters. */
export const HTML_LENGTH = 300;

/** The markup of an element, and of the elements its checks point to. */
export interface RawNode extends WithRelated<{ html: string }> {
  html: string;
}

/** The parts of an axe rule result the markup is read from. */
export interface RawRule {
  id: string;
  nodes: readonly RawNode[];
}

export interface RawResults {
  violations: readonly RawRule[];
  incomplete: readonly RawRule[];
}

/** A finding of the JSON export, with the start of the markup of its elements. */
export interface SkillFinding extends ExportFinding {
  /**
   * The markup of the first elements as axe gives it, each cut to `HTML_LENGTH` characters,
   * to find the element in the code. At most `HTML_LIMIT`; empty when axe gives none.
   */
  html: string[];
}

/** The result for one page: the shape of the JSON export, AAA always included. */
export interface SkillPageResult extends Omit<ExportData, 'issues' | 'review' | 'aaa'> {
  issues: SkillFinding[];
  review: SkillFinding[];
  aaa: SkillFinding[];
}

export interface SkillInput {
  url: string;
  checkedAt: Date;
  /** The lists after `buildCheckResult`, lost focus added to `review`. */
  result: CheckResult;
  raw: RawResults;
  aaaRuleIds: readonly string[];
}

export function cutHtml(html: string): string {
  const flat = html.replace(/\s+/g, ' ').trim();
  return flat.length <= HTML_LENGTH ? flat : `${flat.slice(0, HTML_LENGTH - 1)}…`;
}

function markup(rules: readonly RawRule[], id: string, related = false): string[] {
  return rules
    .filter((rule) => rule.id === id)
    .flatMap((rule): readonly { html: string }[] =>
      related ? withRelatedNodes<{ html: string }>(rule.nodes) : rule.nodes,
    )
    .map((node) => node.html)
    .slice(0, HTML_LIMIT)
    .map(cutHtml);
}

/**
 * The lists as the extension shows them, in the shape of its JSON export, with markup added.
 * The markup is read from the same axe list the finding came from (see `buildCheckResult`).
 */
export function skillResult(input: SkillInput): SkillPageResult {
  const { raw } = input;
  const data = toExportData({
    url: input.url,
    checkedAt: input.checkedAt,
    items: input.result.items,
    review: input.result.review,
    aaa: input.result.aaa,
    includeAaa: true,
  });
  const withHtml = (findings: readonly ExportFinding[], from: (id: string) => string[]) =>
    findings.map((finding) => ({ ...finding, html: from(finding.rule) }));
  return {
    ...data,
    issues: withHtml(data.issues, (id) => markup(raw.violations, id)),
    review: withHtml(data.review, (id) => [
      ...markup(raw.incomplete, id),
      ...(REVIEW_ONLY_RULES.includes(id) ? markup(raw.violations, id) : []),
    ].slice(0, HTML_LIMIT)),
    aaa: withHtml(data.aaa, (id) => {
      if (!input.aaaRuleIds.includes(id)) return [];
      return UNCLEAR_AAA_RULES.includes(id) ? markup(raw.incomplete, id, true) : markup(raw.violations, id);
    }),
  };
}
