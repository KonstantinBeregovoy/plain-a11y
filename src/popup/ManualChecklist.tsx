import { ROLE_LABELS } from '../report/groupReport';
import { CHECKLIST } from './checklist';

interface Props {
  done: readonly string[];
  onToggle: (id: string, checked: boolean) => void;
  shown: boolean;
  onChangeShown: (shown: boolean) => void;
}

/**
 * What an automatic check cannot judge, as a list to tick by hand (TASK-45). Hidden until the
 * person opens it, so that the result stays short. The toggle is one button that keeps its
 * place, like the one of the AAA block, so keyboard focus is not lost.
 */
export function ManualChecklist({ done, onToggle, shown, onChangeShown }: Props) {
  return (
    <section className="severity checklist" aria-labelledby="checklist-heading">
      <h2 id="checklist-heading">
        Check by hand: {done.length} of {CHECKLIST.length} done
      </h2>
      <p>
        An automatic check cannot judge these. Go through them on the page and tick each one you
        have checked. The ticks are kept for this page until the tab is closed.
      </p>
      <button
        type="button"
        className="secondary"
        aria-expanded={shown}
        onClick={() => onChangeShown(!shown)}
      >
        {shown ? 'Hide the checklist' : 'Show the checklist'}
      </button>
      {shown && (
        <ul className="checklist-items">
          {CHECKLIST.map((item) => {
            const inputId = `checklist-${item.id}`;
            return (
              <li key={item.id}>
                <input
                  type="checkbox"
                  id={inputId}
                  checked={done.includes(item.id)}
                  aria-describedby={`${inputId}-how`}
                  onChange={(event) => onToggle(item.id, event.currentTarget.checked)}
                />
                <div>
                  <label htmlFor={inputId}>{item.title}</label>
                  <p id={`${inputId}-how`}>{item.how}</p>
                  <p className="meta">
                    Role: {ROLE_LABELS[item.role]}. {item.wcag === null ? 'No WCAG criterion' : `WCAG ${item.wcag}`}.
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
