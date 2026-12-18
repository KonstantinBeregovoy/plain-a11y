// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  FOCUS_LOSS_RULE_ID,
  ancestry,
  elementState,
  focusLossItem,
  highlightTargetFor,
  isFocusLoss,
  type FocusLoss,
  type FocusLossFacts,
} from '../src/content/focusWatch';

// The browser side (which events fire, what is visible) is covered by tests/e2e/focusLoss.spec.ts:
// jsdom has no layout and no checkVisibility().

const LOST: FocusLossFacts = { focusOnBody: true, elementState: 'removed', addressChanged: false };

describe('isFocusLoss', () => {
  it('counts an element that is gone while focus stays on the body', () => {
    for (const state of ['removed', 'hidden', 'disabled', 'inert'] as const) {
      expect(isFocusLoss({ ...LOST, elementState: state }), state).toBe(true);
    }
  });

  it('does not count an element that is still there: a click on an empty spot, another window, Tab out of the page', () => {
    expect(isFocusLoss({ ...LOST, elementState: 'alive' })).toBe(false);
  });

  it('does not count focus that the page put somewhere in time', () => {
    expect(isFocusLoss({ ...LOST, focusOnBody: false })).toBe(false);
  });

  it('does not count a move to another page of a single-page site', () => {
    expect(isFocusLoss({ ...LOST, addressChanged: true })).toBe(false);
  });
});

describe('elementState', () => {
  it('sees a removed element', () => {
    const button = document.createElement('button');
    expect(elementState(button)).toBe('removed');
  });
});

describe('ancestry', () => {
  it('goes up to the root element, also out of a shadow root', () => {
    document.body.innerHTML = '<div id="host"></div>';
    const host = document.getElementById('host');
    if (host === null) throw new Error('no host');
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<ul><li><button>Delete</button></li></ul>';
    const button = root.querySelector('button');
    if (button === null) throw new Error('no button');
    expect(ancestry(button).map((element) => element.localName)).toEqual(['button', 'li', 'ul', 'div', 'body', 'html']);
  });

  it('keeps what was around an element after it is removed only if read before', () => {
    document.body.innerHTML = '<ul id="list"><li id="row"><button>Delete</button></li></ul>';
    const button = document.querySelector('button');
    if (button === null) throw new Error('no button');
    const before = ancestry(button);
    document.getElementById('row')?.remove();
    expect(before.map((element) => element.id || element.localName)).toEqual(['button', 'row', 'list', 'body', 'html']);
    expect(ancestry(button).map((element) => element.id || element.localName)).toEqual(['button', 'row']);
  });
});

describe('highlightTargetFor', () => {
  it('uses a unique id', () => {
    document.body.innerHTML = '<section><ul id="list"><li>One</li></ul></section>';
    const list = document.getElementById('list');
    if (list === null) throw new Error('no list');
    expect(highlightTargetFor(list)).toBe('[id="list"]');
  });

  it('builds a path that finds only this element when there is no id', () => {
    document.body.innerHTML = '<main><ul><li>A</li></ul><ul><li>B</li></ul></main>';
    const second = document.querySelectorAll('ul')[1];
    if (second === undefined) throw new Error('no list');
    const target = highlightTargetFor(second);
    if (typeof target !== 'string') throw new Error('expected a selector');
    expect(document.querySelectorAll(target)).toHaveLength(1);
    expect(document.querySelector(target)).toBe(second);
  });

  it('reads an id with quotes and other characters', () => {
    document.body.innerHTML = '<ul id=\'a"b\\c:d\'><li>A</li></ul>';
    const list = document.querySelector('ul');
    if (list === null) throw new Error('no list');
    const target = highlightTargetFor(list);
    if (typeof target !== 'string') throw new Error('expected a selector');
    expect(document.querySelector(target)).toBe(list);
  });

  it('does not trust an id that is used twice', () => {
    document.body.innerHTML = '<ul id="same"><li>A</li></ul><ul id="same"><li>B</li></ul>';
    const second = document.querySelectorAll('ul')[1];
    if (second === undefined) throw new Error('no list');
    const target = highlightTargetFor(second);
    if (typeof target !== 'string') throw new Error('expected a selector');
    expect(document.querySelector(target)).toBe(second);
  });

  it('gives a path through an open shadow root', () => {
    document.body.innerHTML = '<div id="host"></div>';
    const host = document.getElementById('host');
    if (host === null) throw new Error('no host');
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<ul><li>One</li></ul>';
    const list = root.querySelector('ul');
    if (list === null) throw new Error('no list');
    expect(highlightTargetFor(list)).toEqual(['[id="host"]', 'ul']);
  });

  it('gives nothing for an element that is not on the page', () => {
    expect(highlightTargetFor(document.createElement('ul'))).toBeNull();
  });
});

describe('focusLossItem', () => {
  const PAGE = 'https://example.test/list';

  it('gives nothing when focus was not lost', () => {
    expect(focusLossItem([], PAGE)).toBeNull();
  });

  it('makes one review item from all losses on this page, with each place once', () => {
    const losses: FocusLoss[] = [
      { url: PAGE, target: '#list' },
      { url: PAGE, target: '#list' },
      { url: PAGE, target: ['#host', 'ul'] },
      { url: PAGE, target: null },
    ];
    expect(focusLossItem(losses, PAGE)).toEqual({
      id: FOCUS_LOSS_RULE_ID,
      help: 'Keyboard focus was lost when an element disappeared',
      impact: 'unknown',
      nodeCount: 4,
      targets: ['#list', ['#host', 'ul']],
    });
  });

  it('leaves out losses from another address of the same tab', () => {
    const losses: FocusLoss[] = [
      { url: 'https://example.test/other', target: '#list' },
      { url: PAGE, target: '#rows' },
    ];
    expect(focusLossItem(losses, PAGE)?.targets).toEqual(['#rows']);
    expect(focusLossItem(losses, 'https://example.test/third')).toBeNull();
  });
});
