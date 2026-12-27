import { describe, expect, it } from 'vitest';
import { isTransparentColor, isZeroLength, type Declarations } from '../src/content/cssValues';
import {
  drawsFocusSign,
  isFontService,
  readFocusSelector,
  removesOutline,
  resolveNested,
  splitSelectorList,
} from '../src/content/focusStyle';

/** Declared values of one rule, as `getPropertyValue` gives them: '' for what is not set. */
function rule(values: Record<string, string>): Declarations {
  return (property) => values[property] ?? '';
}

describe('selector lists (TASK-34)', () => {
  it('splits only at commas outside functions, strings and attribute selectors', () => {
    expect(splitSelectorList('a:focus, :is(b, c):focus-visible , [title="x, y"]')).toEqual([
      'a:focus',
      ':is(b, c):focus-visible',
      '[title="x, y"]',
    ]);
  });

  it('puts the parent in place of & and makes a selector without & a descendant', () => {
    expect(resolveNested('&:focus-visible', '.nest')).toBe(':is(.nest):focus-visible');
    expect(resolveNested('.child, & + &', '.a, .b')).toBe(':is(.a, .b) .child, :is(.a, .b) + :is(.a, .b)');
    expect(resolveNested('[data-x="&"]', '.p')).toBe(':is(.p) [data-x="&"]');
  });
});

describe('how a selector relates to focus (TASK-34)', () => {
  it('reads a focus state on the element itself and takes it out for matches()', () => {
    expect(readFocusSelector('.btn:focus')).toEqual({ kind: 'focus', match: '.btn:is(*)' });
    expect(readFocusSelector('nav a:focus-visible')).toEqual({ kind: 'focus', match: 'nav a:is(*)' });
    expect(readFocusSelector(':focus')).toEqual({ kind: 'focus', match: ':is(*)' });
    expect(readFocusSelector('form :focus-within')).toEqual({ kind: 'focus', match: 'form :is(*)' });
  });

  it('reads a selector without a focus state as plain', () => {
    expect(readFocusSelector('.outline-none')).toEqual({ kind: 'plain', match: '.outline-none' });
    expect(readFocusSelector('*')).toEqual({ kind: 'plain', match: '*' });
  });

  it('never counts a negated focus state: hiding the outline for the mouse only is fine', () => {
    expect(readFocusSelector('button:focus:not(:focus-visible)').kind).toBe('skip');
    expect(readFocusSelector('a:not(:focus)').kind).toBe('skip');
    expect(readFocusSelector('.card:has(:focus)').kind).toBe('skip');
  });

  it('reads a focus state on another element, or drawn by ::before or ::after, as nearby', () => {
    expect(readFocusSelector('.card:focus-visible .title')).toEqual({ kind: 'focus-nearby', match: '.card:is(*) .title' });
    expect(readFocusSelector('.pseudo:focus-visible::after')).toEqual({ kind: 'focus-nearby', match: '.pseudo:is(*)' });
    expect(readFocusSelector('a:focus:before')).toEqual({ kind: 'focus-nearby', match: 'a:is(*)' });
    expect(readFocusSelector('a:is(:focus, :hover)').kind).toBe('focus-nearby');
  });

  it('skips other pseudo-elements, :host and a plain ::before', () => {
    expect(readFocusSelector('button::-moz-focus-inner').kind).toBe('skip');
    expect(readFocusSelector('input:focus::placeholder').kind).toBe('skip');
    expect(readFocusSelector(':host(:focus-visible)').kind).toBe('skip');
    expect(readFocusSelector('a::before').kind).toBe('skip');
  });

  it('does not take an escaped colon in a class name for a pseudo-class', () => {
    expect(readFocusSelector('.focus\\:outline-none')).toEqual({ kind: 'plain', match: '.focus\\:outline-none' });
    expect(readFocusSelector('.focus-visible\\:ring:focus-visible')).toEqual({
      kind: 'focus',
      match: '.focus-visible\\:ring:is(*)',
    });
    expect(readFocusSelector('.\\31 0:focus')).toEqual({ kind: 'focus', match: '.\\31 0:is(*)' });
  });

  it('ignores focus written inside an attribute selector', () => {
    expect(readFocusSelector('[data-state=":focus"]').kind).toBe('plain');
  });
});

describe('values (TASK-34)', () => {
  it('knows a zero length', () => {
    expect(isZeroLength('0')).toBe(true);
    expect(isZeroLength('0px')).toBe(true);
    expect(isZeroLength('0.0em')).toBe(true);
    expect(isZeroLength('2px')).toBe(false);
    expect(isZeroLength('medium')).toBe(false);
  });

  it('knows a color that cannot be seen, in any notation', () => {
    for (const value of ['transparent', 'rgba(0, 0, 0, 0)', 'rgb(0 0 0 / 0)', '#0000', '#1a4fb400', 'oklch(0.5 0.1 30 / 0)']) {
      expect(isTransparentColor(value), value).toBe(true);
    }
    for (const value of ['#1a4fb4', 'rgb(0, 0, 0)', 'currentcolor', 'oklch(0.5 0.1 30)']) {
      expect(isTransparentColor(value), value).toBe(false);
    }
  });
});

describe('what a rule does to the focus sign (TASK-34)', () => {
  it('takes the outline away with none, a zero width or a transparent color', () => {
    expect(removesOutline(rule({ 'outline-style': 'none' }))).toBe(true);
    expect(removesOutline(rule({ 'outline-width': '0px' }))).toBe(true);
    expect(removesOutline(rule({ 'outline-style': 'solid', 'outline-width': '2px', 'outline-color': 'transparent' }))).toBe(true);
    expect(removesOutline(rule({ 'outline-offset': '2px' }))).toBe(false);
    expect(removesOutline(rule({ 'outline-style': 'solid', 'outline-width': '2px' }))).toBe(false);
  });

  it('counts an outline again, a box shadow, a border, a background and an underline as a sign', () => {
    expect(drawsFocusSign(rule({ 'outline-style': 'solid', 'outline-width': '2px' }))).toBe(true);
    expect(drawsFocusSign(rule({ 'outline-style': 'auto' }))).toBe(true);
    expect(drawsFocusSign(rule({ 'box-shadow': '0 0 0 3px #1a4fb4' }))).toBe(true);
    expect(drawsFocusSign(rule({ 'box-shadow': 'var(--ring)' }))).toBe(true);
    expect(drawsFocusSign(rule({ 'border-bottom-color': '#1a4fb4' }))).toBe(true);
    expect(drawsFocusSign(rule({ 'background-color': '#fde68a' }))).toBe(true);
    expect(drawsFocusSign(rule({ 'text-decoration-line': 'underline' }))).toBe(true);
    expect(drawsFocusSign(rule({ 'border-block-end-color': '#1a4fb4' }))).toBe(true);
  });

  it('counts a shorthand written with var() as a sign: its longhands are empty in the style sheet', () => {
    expect(drawsFocusSign(rule({ outline: '2px solid var(--focus-color, #0071e3)' }))).toBe(true);
    expect(drawsFocusSign(rule({ 'border-bottom': '2px solid var(--accent)' }))).toBe(true);
    expect(removesOutline(rule({ outline: 'var(--focus-outline)' }))).toBe(false);
  });

  it('does not count a removed outline, a transparent outline or an empty value as a sign', () => {
    expect(drawsFocusSign(rule({ 'outline-style': 'none' }))).toBe(false);
    expect(drawsFocusSign(rule({ 'outline-style': 'solid', 'outline-width': '2px', 'outline-color': 'transparent' }))).toBe(false);
    expect(drawsFocusSign(rule({ 'box-shadow': 'none', 'background-color': 'transparent', 'border-top-width': '0' }))).toBe(false);
    expect(drawsFocusSign(rule({ color: '#1a4fb4', 'outline-offset': '2px' }))).toBe(false);
  });
});

describe('style sheets that are not counted as unreadable (TASK-34)', () => {
  it('leaves out web font services, which only hold fonts', () => {
    expect(isFontService('https://fonts.googleapis.com/css2?family=Inter')).toBe(true);
    expect(isFontService('https://cdn.example.com/site.css')).toBe(false);
    expect(isFontService(null)).toBe(false);
  });
});
