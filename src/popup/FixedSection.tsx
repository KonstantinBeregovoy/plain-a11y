import { describeRule, type Role } from '../dictionary/dictionary';
import { fixedEntries, type Comparison, type FixedEntry } from '../report/compare';
import { SEVERITY_LABELS, toSeverity } from '../report/groupReport';

interface Props {
  comparison: Comparison;
  /** The time of the previous check, already formatted. */
  time: string;
  includeAaa: boolean;
  /** Only this role, or all roles when undefined. */
  role?: Role;
}

function wasText({ item, group }: FixedEntry): string {
  const elements = `${item.nodeCount} ${item.nodeCount === 1 ? 'element' : 'elements'}`;
  if (group === 'review') return `Was in “Needs manual review”, ${elements}.`;
  if (group === 'aaa') return `Was an AAA recommendation, ${elements}.`;
  return `Was a ${SEVERITY_LABELS[toSeverity(item.impact)].toLowerCase()} issue, ${elements}.`;
}

/** Problems of the previous check of the same page that the new check does not find. */
export function FixedSection({ comparison, time, includeAaa, role }: Props) {
  const entries = fixedEntries(comparison, includeAaa)
    .map((entry) => ({ entry, rule: describeRule(entry.item.id, entry.item.help) }))
    .filter(({ rule }) => role === undefined || rule.role === role);
  if (entries.length === 0) return null;
  return (
    <section className="severity fixed" aria-labelledby="fixed-heading">
      <h2 id="fixed-heading">Fixed since the previous check: {entries.length}</h2>
      <p>Found by the check at {time} and not found now.</p>
      <ul className="violations">
        {entries.map(({ entry, rule }) => (
          <li key={`${entry.group}:${entry.item.id}`}>
            <h3>{rule.title}</h3>
            <p className="meta">
              {wasText(entry)} Rule: <code>{entry.item.id}</code>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
