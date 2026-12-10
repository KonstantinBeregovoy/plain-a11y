// @vitest-environment jsdom
import axe from 'axe-core';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  autocompleteWords,
  hasPasswordPurpose,
  hasUsernamePurpose,
  isPasswordField,
  isSignInName,
} from '../src/content/autocomplete';
import { OWN_RULES_SPEC } from '../src/content/ownRules';

function field(html: string): Element {
  document.body.innerHTML = html;
  const found = document.body.querySelector('#f');
  if (found === null) throw new Error('no #f in the markup');
  return found;
}

describe('autocompleteWords', () => {
  it('splits the value into lower-case words', () => {
    expect(autocompleteWords(field('<input id="f" autocomplete=" Section-Login  CURRENT-PASSWORD ">'))).toEqual([
      'section-login',
      'current-password',
    ]);
    expect(autocompleteWords(field('<input id="f">'))).toEqual([]);
  });
});

describe('password fields', () => {
  it('finds enabled password inputs only', () => {
    expect(isPasswordField(field('<input id="f" type="password">'))).toBe(true);
    expect(isPasswordField(field('<input id="f" type="PASSWORD">'))).toBe(true);
    expect(isPasswordField(field('<input id="f" type="password" disabled>'))).toBe(false);
    expect(isPasswordField(field('<input id="f" type="text">'))).toBe(false);
  });

  it('accepts current-password, new-password and one-time-code, also after a section word', () => {
    for (const value of ['current-password', 'new-password', 'one-time-code', 'section-a current-password']) {
      expect(hasPasswordPurpose(field(`<input id="f" type="password" autocomplete="${value}">`)), value).toBe(true);
    }
  });

  it('rejects no value, off, on and other values', () => {
    expect(hasPasswordPurpose(field('<input id="f" type="password">'))).toBe(false);
    for (const value of ['', 'off', 'on', 'password', 'username']) {
      expect(hasPasswordPurpose(field(`<input id="f" type="password" autocomplete="${value}">`)), value).toBe(false);
    }
  });
});

describe('isSignInName', () => {
  it('is the text, email or telephone field right before a password in the same form', () => {
    const cases = [
      '<form><input id="f"><input type="password"></form>',
      '<form><input id="f" type="email"><input type="hidden"><input type="checkbox"><input type="password"></form>',
      '<form><input id="f" type="tel"><input type="password"></form>',
      '<input id="f"><input type="password">',
    ];
    for (const html of cases) expect(isSignInName(field(html)), html).toBe(true);
  });

  it('is not a field with another text field before the password, after it, in another form, or with no password', () => {
    const cases = [
      '<form><input id="f"><input type="email"><input type="password"></form>',
      '<form><input type="password"><input id="f"></form>',
      '<form><input id="f"></form><form><input type="password"></form>',
      '<form id="a"><input id="f"></form><input type="password">',
      '<form><input id="f"><input type="checkbox"></form>',
      '<form><input id="f" type="search"><input type="password"></form>',
      '<form><input id="f" disabled><input type="password"></form>',
      '<form><textarea id="f"></textarea><input type="password"></form>',
    ];
    for (const html of cases) expect(isSignInName(field(html)), html).toBe(false);
  });

  it('accepts only username as its purpose', () => {
    expect(hasUsernamePurpose(field('<input id="f" autocomplete="username">'))).toBe(true);
    expect(hasUsernamePurpose(field('<input id="f" autocomplete="section-a username webauthn">'))).toBe(true);
    expect(hasUsernamePurpose(field('<input id="f" autocomplete="email">'))).toBe(false);
    expect(hasUsernamePurpose(field('<input id="f" autocomplete="off">'))).toBe(false);
    expect(hasUsernamePurpose(field('<input id="f">'))).toBe(false);
  });
});

describe('plain-password-autocomplete and plain-username-autocomplete in axe', () => {
  beforeEach(() => {
    const page = readFileSync('tests/fixtures/forms.html', 'utf8');
    document.body.innerHTML = page.split('<body>')[1]?.split('</body>')[0] ?? '';
  });

  it('puts the sign-in fields without a fitting autocomplete into the review on the fixture page', async () => {
    axe.configure(OWN_RULES_SPEC);
    const results = await axe.run(document, {
      runOnly: ['plain-password-autocomplete', 'plain-username-autocomplete'],
    });
    expect(results.violations).toEqual([]);
    const review = Object.fromEntries(
      results.incomplete.map((rule) => [rule.id, rule.nodes.map((node) => node.target.join(' '))]),
    );
    expect(review).toEqual({
      'plain-password-autocomplete': ['#login-pass', '#off-pass'],
      'plain-username-autocomplete': ['#login-name', '#off-name'],
    });
    const passed = results.passes.flatMap((rule) => rule.nodes.map((node) => `${rule.id} ${node.target.join(' ')}`));
    expect(passed.sort()).toEqual(
      [
        'plain-password-autocomplete #good-pass',
        'plain-password-autocomplete #section-pass',
        'plain-password-autocomplete #signup-again',
        'plain-password-autocomplete #signup-pass',
        'plain-username-autocomplete #good-name',
        'plain-username-autocomplete #section-name',
        'plain-username-autocomplete #signup-email',
      ].sort(),
    );
  });

  it('agrees that axe itself says nothing about a password field without autocomplete', async () => {
    document.body.innerHTML = '<label for="p">Password</label><input id="p" type="password">';
    const results = await axe.run(document, { runOnly: ['autocomplete-valid'] });
    expect([...results.violations, ...results.incomplete, ...results.passes]).toEqual([]);
  });
});
