import { useMemo, useState } from 'react';
import { comparisonLine, type ComparedGroup } from '../report/compare';
import { exportFileName } from '../report/fileName';
import { groupByRole, groupReport } from '../report/groupReport';
import { summarize, summaryLine } from '../report/summary';
import { toCsv } from '../report/toCsv';
import { toExportData, toJson } from '../report/toJson';
import { toMarkdown } from '../report/toMarkdown';
import { toTicket } from '../report/toTicket';
import type { ViolationItem } from '../report/violations';
import { FOCUS_LOSS_RULE_ID } from '../content/focusWatch';
import { IssueGroups } from './IssueGroups';
import { AaaSection } from './AaaSection';
import { FixedSection } from './FixedSection';
import { ManualChecklist } from './ManualChecklist';
import { ReviewSection } from './ReviewSection';
import { RoleFilterField } from './RoleFilterField';
import { saveFile } from './saveFile';
import { useCheck } from './useCheck';
import { useChecklist } from './useChecklist';
import { useHighlight } from './useHighlight';
import { useRoleFilter } from './useRoleFilter';
import { useShowAaa } from './useShowAaa';

function formatTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function App() {
  const [notice, setNotice] = useState('');
  const highlight = useHighlight(setNotice);
  const { state, runCheck } = useCheck(async () => {
    setNotice('');
    await highlight.clear();
  });
  const { roleFilter, changeRoleFilter } = useRoleFilter();
  const { showAaa, changeShowAaa } = useShowAaa();
  const checklist = useChecklist(state.status === 'done' ? state.url : undefined);

  const role = roleFilter === 'all' ? undefined : roleFilter;
  const groups = useMemo(
    () => (state.status === 'done' ? groupReport(state.items, role) : []),
    [state, role],
  );
  const reviewRoles = useMemo(
    () => (state.status === 'done' ? groupByRole(state.review, role) : []),
    [state, role],
  );
  const aaaRoles = useMemo(
    () => (state.status === 'done' ? groupByRole(state.aaa, role) : []),
    [state, role],
  );

  async function copyReport() {
    if (state.status !== 'done') return;
    const markdown = toMarkdown(
      state.items,
      { url: state.url, date: state.checkedAt },
      state.review,
      showAaa ? state.aaa : [],
      state.comparison && {
        comparison: state.comparison,
        time: formatTime(new Date(state.comparison.previousCheckedAt)),
        includeAaa: showAaa,
      },
    );
    // Clear the message first so that copying again is announced again.
    setNotice('');
    try {
      await navigator.clipboard.writeText(markdown);
      setNotice('Report copied to the clipboard.');
    } catch {
      setNotice('Could not copy the report.');
    }
  }

  /** Saves the shown result as a file (TASK-43), with the same content as “Copy report”. */
  async function saveReport(kind: 'csv' | 'json') {
    if (state.status !== 'done') return;
    const data = toExportData({
      url: state.url,
      checkedAt: state.checkedAt,
      items: state.items,
      review: state.review,
      aaa: state.aaa,
      includeAaa: showAaa,
      comparison: state.comparison,
    });
    const name = exportFileName(state.url, state.checkedAt, kind);
    const label = kind === 'csv' ? 'CSV' : 'JSON';
    // Clear the message first, and let it be shown, so that saving again is announced again.
    setNotice('');
    await new Promise((resolve) => setTimeout(resolve, 0));
    try {
      if (kind === 'csv') saveFile(name, 'text/csv;charset=utf-8', toCsv(data));
      else saveFile(name, 'application/json', toJson(data));
      setNotice(`${label} file passed to the browser to save: ${name}.`);
    } catch {
      setNotice(`Could not save the ${label} file.`);
    }
  }

  /** Copies one finding as a ticket (TASK-44). */
  async function copyTicket(item: ViolationItem, list: ComparedGroup) {
    if (state.status !== 'done') return;
    setNotice('');
    try {
      await navigator.clipboard.writeText(toTicket(item, list, state.url));
      setNotice('Ticket copied to the clipboard.');
    } catch {
      setNotice('Could not copy the ticket.');
    }
  }

  function setAaaShown(value: boolean) {
    changeShowAaa(value);
    setNotice(value ? 'AAA recommendations shown.' : 'AAA recommendations hidden.');
  }

  return (
    <main>
      <h1>
        <img src="/icon/48.png" alt="" width="28" height="28" />
        Plain A11y
      </h1>
      {/* aria-disabled instead of disabled keeps keyboard focus on the button. */}
      <button
        type="button"
        onClick={runCheck}
        aria-disabled={state.status === 'loading'}
      >
        Check page
      </button>
      <div role="status" aria-live="polite">
        {state.status === 'loading' && <p>Checking…</p>}
        {state.status === 'done' && (
          <p>{summaryLine(summarize(state))}</p>
        )}
        {state.status === 'done' && state.comparison && (
          <p>
            {comparisonLine(
              state.comparison,
              formatTime(new Date(state.comparison.previousCheckedAt)),
            )}
          </p>
        )}
        {state.status === 'done' && state.restored && (
          <p>
            Showing the result of the check at {formatTime(state.checkedAt)}. Press “Check page” to
            check again.
          </p>
        )}
        {notice && <p>{notice}</p>}
      </div>
      {state.status === 'error' && (
        <p role="alert">Could not check the page: {state.message}</p>
      )}
      {state.status === 'done' && (
        <div className="actions">
          <button type="button" className="secondary" onClick={copyReport}>
            Copy report
          </button>
          <button type="button" className="secondary" onClick={() => void saveReport('csv')}>
            Save as CSV
          </button>
          <button type="button" className="secondary" onClick={() => void saveReport('json')}>
            Save as JSON
          </button>
        </div>
      )}
      {state.status === 'done' &&
        (state.items.length + state.review.length + state.aaa.length > 0 ||
          state.comparison !== undefined) && (
        <>
          <RoleFilterField value={roleFilter} onChange={changeRoleFilter} />
          {groups.length + reviewRoles.length + aaaRoles.length === 0 && (
            <p>No issues found for this role.</p>
          )}
          <IssueGroups
            groups={groups}
            highlightedId={highlight.highlightedId}
            onToggleHighlight={highlight.toggle}
            onCopyTicket={(item) => void copyTicket(item, 'issues')}
            changes={state.comparison?.issues}
          />
          <ReviewSection
            roles={reviewRoles}
            highlightedId={highlight.highlightedId}
            onToggleHighlight={highlight.toggle}
            onCopyTicket={(item) => void copyTicket(item, 'review')}
            changes={state.comparison?.review}
          />
          <AaaSection
            roles={aaaRoles}
            shown={showAaa}
            onChangeShown={setAaaShown}
            highlightedId={highlight.highlightedId}
            onToggleHighlight={highlight.toggle}
            onCopyTicket={(item) => void copyTicket(item, 'aaa')}
            changes={state.comparison?.aaa}
          />
          {state.comparison && (
            <FixedSection
              comparison={state.comparison}
              time={formatTime(new Date(state.comparison.previousCheckedAt))}
              includeAaa={showAaa}
              role={role}
            />
          )}
        </>
      )}
      {state.status === 'done' &&
        state.focusWatchSince !== undefined &&
        !state.review.some((item) => item.id === FOCUS_LOSS_RULE_ID) && (
          <p>
            Lost focus is watched on this page since {formatTime(state.focusWatchSince)}, and none
            was seen. Delete or close something on the page, then check again.
          </p>
        )}
      {state.status === 'done' && (
        <ManualChecklist
          done={checklist.done}
          onToggle={checklist.toggle}
          shown={checklist.shown}
          onChangeShown={checklist.setShown}
        />
      )}
    </main>
  );
}
