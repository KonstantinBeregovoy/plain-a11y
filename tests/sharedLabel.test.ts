// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import axe from 'axe-core';
import { beforeEach, describe, expect, it } from 'vitest';
import { hasContactPurpose, isContactField } from '../src/content/autocomplete';
import { OWN_RULES_SPEC } from '../src/content/ownRules';
import { hasNameOfItsOwn, isSharedLabelField } from '../src/content/sharedLabel';

function field(html: string): Element {
  document.body.innerHTML = html;
  const found = document.querySelector('#f');
  if (found === null) throw new Error('no #f');
  return found;
}

describe('email and telephone fields (TASK-50)', () => {
  it('takes email and telephone inputs a person can type into', () => {
    expect(isContactField(field('<input id="f" type="email">'))).toBe(true);
    expect(isContactField(field('<input id="f" type="tel">'))).toBe(true);
    expect(isContactField(field('<input id="f" type="text" name="email">'))).toBe(false);
    expect(isContactField(field('<input id="f" type="email" disabled>'))).toBe(false);
    expect(isContactField(field('<input id="f" type="tel" readonly>'))).toBe(false);
  });

  it('leaves the sign-in name before a password to the user name check', () => {
    expect(isContactField(field('<form><input id="f" type="email"><input type="password"></form>'))).toBe(false);
  });

  it('accepts any autocomplete word besides on and off', () => {
    expect(hasContactPurpose(field('<input id="f" type="email" autocomplete="email">'))).toBe(true);
    expect(hasContactPurpose(field('<input id="f" type="tel" autocomplete="shipping tel">'))).toBe(true);
    for (const value of ['', 'on', 'off', 'OFF']) {
      expect(hasContactPurpose(field(`<input id="f" type="email" autocomplete="${value}">`)), value).toBe(false);
    }
  });
});

describe('a label around several controls (TASK-50)', () => {
  it('takes the fields the label does not belong to', () => {
    expect(isSharedLabelField(field('<label>A <input> <input id="f"></label>'))).toBe(true);
    expect(isSharedLabelField(field('<label>A <input id="f"> <input></label>'))).toBe(false);
    expect(isSharedLabelField(field('<label>A <button>?</button> <input id="f"></label>'))).toBe(true);
    expect(isSharedLabelField(field('<label for="x">A <input id="f"> <input id="x"></label>'))).toBe(true);
    expect(isSharedLabelField(field('<label>A <input type="hidden"> <input id="f"></label>'))).toBe(false);
    expect(isSharedLabelField(field('<label>A <input> <input id="f" type="submit"></label>'))).toBe(false);
    expect(isSharedLabelField(field('<label>A <input> <input id="f" disabled></label>'))).toBe(false);
    expect(isSharedLabelField(field('<label>A <input> <input id="f" placeholder="B"></label>'))).toBe(false);
    expect(isSharedLabelField(field('<input id="f">'))).toBe(false);
    // One control in a label that belongs elsewhere is not a shared label.
    expect(isSharedLabelField(field('<label for="x">A <input id="f"></label><input id="x">'))).toBe(false);
  });

  it('sees a name from another label, an attribute or a title', () => {
    expect(hasNameOfItsOwn(field('<label>A <input> <input id="f"></label>'))).toBe(false);
    expect(hasNameOfItsOwn(field('<input id="f" aria-label="B">'))).toBe(true);
    expect(hasNameOfItsOwn(field('<input id="f" title="B">'))).toBe(true);
    expect(hasNameOfItsOwn(field('<p id="p">B</p><input id="f" aria-labelledby="p">'))).toBe(true);
    expect(hasNameOfItsOwn(field('<label for="f">B</label><select id="f"></select>'))).toBe(true);
  });
});

describe('plain-contact-autocomplete and plain-shared-label in axe', () => {
  const IDS = ['plain-contact-autocomplete', 'plain-shared-label'];

  beforeEach(() => {
    const page = readFileSync('tests/fixtures/contact-labels.html', 'utf8');
    document.body.innerHTML = page.split('<body>')[1]?.split('</body>')[0] ?? '';
  });

  it('puts the planted cases of the fixture page into the review', async () => {
    axe.configure(OWN_RULES_SPEC);
    const results = await axe.run(document, { runOnly: IDS });
    expect(results.violations).toEqual([]);
    const review = Object.fromEntries(
      results.incomplete.map((rule) => [rule.id, rule.nodes.map((node) => node.target.join(' '))]),
    );
    expect(review).toEqual({
      'plain-contact-autocomplete': ['#mail-none', '#tel-off', '#mail-on', '#tel-empty'],
      'plain-shared-label': ['#range-to', '#number', '#age', '#unit'],
    });
  });

  it('agrees that axe itself says nothing about these cases', async () => {
    const results = await axe.run(document, { runOnly: ['autocomplete-valid', 'label', 'select-name'] });
    const found = results.violations.flatMap((rule) => rule.nodes.map((node) => node.target.join(' ')));
    expect(found).toEqual([]);
  });
});
