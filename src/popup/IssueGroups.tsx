import {
  ROLE_LABELS,
  SEVERITY_LABELS,
  type RoleGroup,
  type SeverityGroup,
} from '../report/groupReport';
import { rulePageUrl } from '../dictionary/dictionary';
import type { GroupComparison } from '../report/compare';
import type { ViolationItem } from '../report/violations';

type ToggleHighlight = (item: ViolationItem, key: string) => void;
/** Copies one finding as a ticket (TASK-44). */
export type CopyTicket = (item: ViolationItem) => void;

interface RoleGroupListProps {
  roles: RoleGroup[];
  highlightedId: string | null;
  /** Added to the rule id to make the highlight key unique per section. */
  keyPrefix: string;
  onToggleHighlight: ToggleHighlight;
  onCopyTicket: CopyTicket;
  /** What changed in this list since the previous check of the page. */
  changes?: GroupComparison;
}

/** “Elements: 3”, or “Elements: 3 (was 5)” when the number changed since the previous check. */
function elementsText(item: ViolationItem, changes?: GroupComparison): string {
  const before = changes?.before[item.id];
  return before === undefined || before === item.nodeCount
    ? `Elements: ${item.nodeCount}.`
    : `Elements: ${item.nodeCount} (was ${before}).`;
}

/**
 * The rule on the website, in a new tab (TASK-48). An ordinary link: nothing is loaded until it is
 * pressed, and the website does not learn which page was checked. The name starts with the visible
 * text, tells the links apart and says that a tab opens; the arrow says it to the eye.
 */
function LearnMoreLink({ id, title }: { id: string; title: string }) {
  const url = rulePageUrl(id);
  if (url === null) return null;
  return (
    <a
      className="learn-more"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Learn more: ${title} (opens in a new tab)`}
    >
      Learn more <span aria-hidden="true">↗</span>
    </a>
  );
}

/** Role headings, each with its issues, “Show on page” buttons and links to the rules. */
export function RoleGroupList({
  roles,
  highlightedId,
  keyPrefix,
  onToggleHighlight,
  onCopyTicket,
  changes,
}: RoleGroupListProps) {
  return (
    <>
      {roles.map((roleGroup) => (
        <div key={roleGroup.role}>
          <h3>
            {ROLE_LABELS[roleGroup.role]}: {roleGroup.issues.length}
          </h3>
          <ul className="violations">
            {roleGroup.issues.map(({ item, rule }) => {
              const key = `${keyPrefix}${item.id}`;
              return (
                <li key={item.id}>
                  <h4>
                    {changes?.added.includes(item.id) && (
                      <span className="new-mark">New</span>
                    )}
                    {rule.title}
                  </h4>
                  {rule.whoIsAffected && (
                    <p>
                      <strong>Who is affected:</strong> {rule.whoIsAffected}
                    </p>
                  )}
                  {rule.howToFix && (
                    <p>
                      <strong>How to fix:</strong> {rule.howToFix}
                    </p>
                  )}
                  <p className="meta">
                    {elementsText(item, changes)} Rule: <code>{item.id}</code>
                  </p>
                  <div className="actions">
                    <button
                      type="button"
                      className="secondary"
                      aria-pressed={highlightedId === key}
                      aria-label={`Show on page: ${rule.title}`}
                      aria-describedby={
                        item.targets.length === 0 ? `no-highlight-${key}` : undefined
                      }
                      disabled={item.targets.length === 0}
                      onClick={() => onToggleHighlight(item, key)}
                    >
                      Show on page
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      aria-label={`Copy as ticket: ${rule.title}`}
                      onClick={() => onCopyTicket(item)}
                    >
                      Copy as ticket
                    </button>
                    <LearnMoreLink id={item.id} title={rule.title} />
                  </div>
                  {item.targets.length === 0 && (
                    <p className="meta" id={`no-highlight-${key}`}>
                      Cannot be shown on the page: the elements are inside an
                      embedded frame.
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </>
  );
}

interface IssueGroupsProps {
  groups: SeverityGroup[];
  highlightedId: string | null;
  onToggleHighlight: ToggleHighlight;
  onCopyTicket: CopyTicket;
  changes?: GroupComparison;
}

/** Issues grouped by severity, then by role. */
export function IssueGroups({
  groups,
  highlightedId,
  onToggleHighlight,
  onCopyTicket,
  changes,
}: IssueGroupsProps) {
  return (
    <>
      {groups.map((group) => (
        <section
          key={group.severity}
          className="severity"
          aria-labelledby={`severity-${group.severity}`}
        >
          <h2 id={`severity-${group.severity}`}>
            {SEVERITY_LABELS[group.severity]}: {group.count}
          </h2>
          <RoleGroupList
            roles={group.roles}
            highlightedId={highlightedId}
            keyPrefix=""
            onToggleHighlight={onToggleHighlight}
            onCopyTicket={onCopyTicket}
            changes={changes}
          />
        </section>
      ))}
    </>
  );
}
