import type { Role } from '../dictionary/dictionary';
import { describeRule } from '../dictionary/dictionary';
import { fixedEntries, issueChanges, type ComparedGroup, type Comparison, type GroupComparison } from './compare';
import { groupByRole, groupReport, toSeverity, type ReportIssue, type Severity } from './groupReport';
import { formatPageUrl } from './toMarkdown';
import type { HighlightTarget, ViolationItem } from './violations';

/** The version of the shape below. It goes up when a field is renamed, removed or changes its meaning. */
export const EXPORT_VERSION = 1;

/** What the CSV and JSON files are made from: the shown result, as for “Copy report”. */
export interface ExportInput {
  url: string;
  checkedAt: Date;
  items: readonly ViolationItem[];
  review: readonly ViolationItem[];
  aaa: readonly ViolationItem[];
  /** AAA recommendations go into the file only when the AAA block is shown, as in the Markdown report. */
  includeAaa: boolean;
  /** The comparison with the previous check of the same page, when there was one. */
  comparison?: Comparison;
}

/** One finding: one rule with its elements. */
export interface ExportFinding {
  /** The rule id, for example `image-alt`. */
  rule: string;
  title: string;
  /** `critical`, `serious` or `minor` for issues; `null` in the manual review and the AAA list. */
  severity: Severity | null;
  role: Role;
  whoIsAffected: string | null;
  howToFix: string | null;
  /** WCAG success criteria, for example `["1.4.3"]`; `[]`: a best practice; `null`: not known. */
  wcag: string[] | null;
  /** A page about the rule, or `null` when not known. */
  helpUrl: string | null;
  /** The number of elements. */
  elements: number;
  /** Selectors of the elements that could be found: a string, or a path through open shadow roots. */
  selectors: HighlightTarget[];
  /** `new` or `still there` compared with the previous check; `null` without a previous check. */
  change: 'new' | 'still there' | null;
  /** The number of elements in the previous check, for a rule that is still there; otherwise `null`. */
  elementsBefore: number | null;
}

/** A rule of the previous check that is not found now. */
export interface ExportFixed {
  /** The list it was in: `issues`, `review` or `aaa`. */
  list: ComparedGroup;
  rule: string;
  title: string;
  severity: Severity | null;
  role: Role;
  elementsBefore: number;
}

export interface ExportComparison {
  /** When the previous check ran (ISO 8601, UTC). */
  previousCheckedAt: string;
  /** The numbers for the issues, as in the line of the popup. */
  issues: { fixed: number; new: number; stillThere: number };
  /** Fixed rules of all lists; AAA ones only when `aaaIncluded` is true. */
  fixed: ExportFixed[];
}

/** The whole file. */
export interface ExportData {
  version: typeof EXPORT_VERSION;
  tool: 'Plain A11y';
  /** Scheme, host and path only: queries and fragments can carry tokens. */
  page: string;
  /** When the check ran (ISO 8601, UTC). */
  checkedAt: string;
  note: string;
  /** Whether AAA recommendations are in `aaa` (they are only when the AAA block is shown). */
  aaaIncluded: boolean;
  issues: ExportFinding[];
  review: ExportFinding[];
  aaa: ExportFinding[];
  /** `null` when there was no previous check of the same page. */
  comparison: ExportComparison | null;
}

export const EXPORT_NOTE =
  'The automated check covers only part of the accessibility requirements, so check the rest manually.';

function finding(
  { item, rule }: ReportIssue,
  withSeverity: boolean,
  changes: GroupComparison | undefined,
): ExportFinding {
  const before = changes?.before[item.id];
  return {
    rule: item.id,
    title: rule.title,
    severity: withSeverity ? toSeverity(item.impact) : null,
    role: rule.role,
    whoIsAffected: rule.whoIsAffected,
    howToFix: rule.howToFix,
    wcag: item.wcag ?? null,
    helpUrl: item.helpUrl ?? null,
    elements: item.nodeCount,
    selectors: item.targets,
    change: changes === undefined ? null : changes.added.includes(item.id) ? 'new' : 'still there',
    elementsBefore: before ?? null,
  };
}

/** The result in the order of the popup: issues by severity and role, the other lists by role. */
export function toExportData(input: ExportInput): ExportData {
  const { comparison } = input;
  const issues = groupReport(input.items)
    .flatMap((group) => group.roles.flatMap((role) => role.issues))
    .map((issue) => finding(issue, true, comparison?.issues));
  const byRole = (items: readonly ViolationItem[], changes: GroupComparison | undefined) =>
    groupByRole(items)
      .flatMap((role) => role.issues)
      .map((issue) => finding(issue, false, changes));

  let exported: ExportComparison | null = null;
  if (comparison) {
    const { fixed, added, still } = issueChanges(comparison);
    exported = {
      previousCheckedAt: new Date(comparison.previousCheckedAt).toISOString(),
      issues: { fixed, new: added, stillThere: still },
      fixed: fixedEntries(comparison, input.includeAaa).map(({ item, group }) => {
        const rule = describeRule(item.id, item.help);
        return {
          list: group,
          rule: item.id,
          title: rule.title,
          severity: group === 'issues' ? toSeverity(item.impact) : null,
          role: rule.role,
          elementsBefore: item.nodeCount,
        };
      }),
    };
  }

  return {
    version: EXPORT_VERSION,
    tool: 'Plain A11y',
    page: formatPageUrl(input.url),
    checkedAt: input.checkedAt.toISOString(),
    note: EXPORT_NOTE,
    aaaIncluded: input.includeAaa,
    issues,
    review: byRole(input.review, comparison?.review),
    aaa: input.includeAaa ? byRole(input.aaa, comparison?.aaa) : [],
    comparison: exported,
  };
}

/** The JSON file: the shape above, indented by two spaces, with a line break at the end. */
export function toJson(data: ExportData): string {
  return `${JSON.stringify(data, null, 2)}\n`;
}
