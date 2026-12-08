// @vitest-environment jsdom
import axe from 'axe-core';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { OWN_RULES_SPEC } from '../src/content/ownRules';
import { hintGivenElsewhere, isPlaceholderField, looksLikeHint, ownName } from '../src/content/placeholder';

function field(html: string): Element {
  document.body.innerHTML = html;
  const found = document.body.querySelector('#f');
  if (found === null) throw new Error('no #f in the markup');
  return found;
}

describe('isPlaceholderField', () => {
  it('takes text fields with a placeholder', () => {
    const cases = [
      '<input id="f" placeholder="Email">',
      '<input id="f" type="email" placeholder="Email">',
      '<input id="f" type="password" placeholder="Password">',
      '<input id="f" type="tel" placeholder="Phone">',
      '<textarea id="f" placeholder="Message"></textarea>',
    ];
    for (const html of cases) expect(isPlaceholderField(field(html)), html).toBe(true);
  });

  it('skips search fields, empty placeholders, disabled fields and other kinds of inputs', () => {
    const cases = [
      '<input id="f" type="search" placeholder="Search">',
      '<input id="f" role="searchbox" placeholder="Search">',
      '<div role="search"><input id="f" placeholder="Search"></div>',
      '<search><input id="f" placeholder="Search"></search>',
      '<input id="f" placeholder="   ">',
      '<input id="f">',
      '<input id="f" disabled placeholder="Email">',
      '<input id="f" type="checkbox" placeholder="Email">',
      '<select id="f"></select>',
    ];
    for (const html of cases) expect(isPlaceholderField(field(html)), html).toBe(false);
  });
});

describe('ownName', () => {
  it('is empty when the placeholder is the only name', () => {
    expect(ownName(field('<input id="f" placeholder="Email">'))).toBe('');
    expect(ownName(field('<label for="f"> </label><input id="f" placeholder="Email">'))).toBe('');
    expect(ownName(field('<input id="f" aria-label=" " aria-labelledby="none" placeholder="Email">'))).toBe('');
  });

  it('reads every other source of a name', () => {
    expect(ownName(field('<label for="f">Email</label><input id="f" placeholder="x">'))).toBe('Email');
    expect(ownName(field('<label>Email <input id="f" placeholder="x"></label>'))).toBe('Email');
    expect(ownName(field('<input id="f" aria-label="Email" placeholder="x">'))).toBe('Email');
    expect(ownName(field('<span id="l">Email</span><input id="f" aria-labelledby="l" placeholder="x">'))).toBe('Email');
    expect(ownName(field('<input id="f" title="Email" placeholder="x">'))).toBe('Email');
  });
});

describe('looksLikeHint', () => {
  it('recognises formats and rules by their shape, in any language', () => {
    const hints = [
      'DD/MM/YYYY',
      'TT.MM.JJJJ',
      'ΗΗ/ΜΜ/ΕΕΕΕ',
      'hh:mm',
      'MM / YY',
      'YYYY-MM-DD',
      'At least 8 characters',
      '+44 7700 900123',
      '12/05/1990',
      '___-___',
      '### ###',
      'XXXX XXXX XXXX XXXX',
    ];
    for (const text of hints) expect(looksLikeHint(text), text).toBe(true);
  });

  it('leaves plain words and examples alone', () => {
    const plain = ['Email', 'Jane Smith', 'Search the site', 'e.g. London', 'and/or', 'A/B', 'Your message', 'Too-good', 'XXL'];
    for (const text of plain) expect(looksLikeHint(text), text).toBe(false);
  });
});

describe('hintGivenElsewhere', () => {
  it('is true for a visible linked hint or a format in the label', () => {
    expect(hintGivenElsewhere(field('<input id="f" aria-describedby="h"><p id="h">Format: DD/MM/YYYY</p>'))).toBe(true);
    expect(hintGivenElsewhere(field('<label for="f">Expiry date (MM/YY)</label><input id="f">'))).toBe(true);
  });

  it('is false when the hint is missing, empty or hidden', () => {
    expect(hintGivenElsewhere(field('<label for="f">Date of birth</label><input id="f">'))).toBe(false);
    expect(hintGivenElsewhere(field('<input id="f" aria-describedby="h"><p id="h"> </p>'))).toBe(false);
    expect(hintGivenElsewhere(field('<input id="f" aria-describedby="h"><p id="h" hidden>DD/MM/YYYY</p>'))).toBe(false);
    expect(hintGivenElsewhere(field('<input id="f" aria-describedby="h"><p id="h" style="display: none">DD/MM/YYYY</p>'))).toBe(false);
    expect(hintGivenElsewhere(field('<input id="f" aria-describedby="missing">'))).toBe(false);
  });
});

describe('plain-placeholder-label and plain-placeholder-hint in axe', () => {
  beforeEach(() => {
    const page = readFileSync('tests/fixtures/forms.html', 'utf8');
    document.body.innerHTML = page.split('<body>')[1]?.split('</body>')[0] ?? '';
  });

  it('puts the fields named only by a placeholder, and formats only in the placeholder, into the review', async () => {
    axe.configure(OWN_RULES_SPEC);
    const results = await axe.run(document, { runOnly: ['plain-placeholder-label', 'plain-placeholder-hint'] });
    expect(results.violations).toEqual([]);
    const review = Object.fromEntries(
      results.incomplete.map((rule) => [rule.id, rule.nodes.map((node) => node.target.join(' '))]),
    );
    expect(review).toEqual({
      'plain-placeholder-label': ['#ph-email', '#ph-note', '#ph-date-only'],
      'plain-placeholder-hint': ['#birth', '#code', '#birth-de'],
    });
    const passed = results.passes.flatMap((rule) => rule.nodes.map((node) => `${rule.id} ${node.target.join(' ')}`));
    expect(passed.sort()).toEqual(
      [
        'plain-placeholder-hint #in-label',
        'plain-placeholder-hint #linked',
        'plain-placeholder-label #birth',
        'plain-placeholder-label #birth-de',
        'plain-placeholder-label #city',
        'plain-placeholder-label #code',
        'plain-placeholder-label #in-label',
        'plain-placeholder-label #labelled',
        'plain-placeholder-label #linked',
      ].sort(),
    );
  });
});
