import { useMemo, useState } from 'react';
import { comparisonLine } from '../report/compare';
import { groupByRole, groupReport } from '../report/groupReport';
import { summarize, summaryLine } from '../report/summary';
import { toMarkdown } from '../report/toMarkdown';
import { FOCUS_LOSS_RULE_ID } from '../content/focusWatch';
import { IssueGroups } from './IssueGroups';
import { AaaSection } from './AaaSection';
import { FixedSection } from './FixedSection';
import { ManualChecklist } from './ManualChecklist';
import { ReviewSection } from './ReviewSection';
import { RoleFilterField } from './RoleFilterField';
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
        <button type="button" className="secondary" onClick={copyReport}>
          Copy report
        </button>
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
            changes={state.comparison?.issues}
          />
          <ReviewSection
            roles={reviewRoles}
            highlightedId={highlight.highlightedId}
            onToggleHighlight={highlight.toggle}
            changes={state.comparison?.review}
          />
          <AaaSection
            roles={aaaRoles}
            shown={showAaa}
            onChangeShown={setAaaShown}
            highlightedId={highlight.highlightedId}
            onToggleHighlight={highlight.toggle}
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
