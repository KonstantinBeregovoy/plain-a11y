// @vitest-environment jsdom
import axe from 'axe-core';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { OWN_RULES_SPEC } from '../src/content/ownRules';
import { cancelsEvent, isSignInSecretField, pasteBlocker } from '../src/content/paste';

function field(html: string): Element {
  document.body.innerHTML = html;
  const found = document.body.querySelector('#f');
  if (found === null) throw new Error('no #f in the markup');
  return found;
}

describe('isSignInSecretField', () => {
  it('is an enabled password field or an input for a one-time code', () => {
    const cases = [
      '<input id="f" type="password">',
      '<input id="f" type="password" autocomplete="off">',
      '<input id="f" autocomplete="one-time-code">',
      '<input id="f" type="tel" autocomplete="section-sms One-Time-Code">',
      '<input id="f" type="number" autocomplete="one-time-code">',
    ];
    for (const html of cases) expect(isSignInSecretField(field(html)), html).toBe(true);
  });

  it('is not another field, a disabled one, or a field that only looks like a code field', () => {
    const cases = [
      '<input id="f">',
      '<input id="f" type="email" autocomplete="username">',
      '<input id="f" type="password" disabled>',
      '<input id="f" autocomplete="one-time-code" disabled>',
      '<input id="f" name="otp" inputmode="numeric" maxlength="6">',
      '<textarea id="f" autocomplete="one-time-code"></textarea>',
      '<div id="f" autocomplete="one-time-code"></div>',
    ];
    for (const html of cases) expect(isSignInSecretField(field(html)), html).toBe(false);
  });
});

describe('cancelsEvent', () => {
  it('finds return false, preventDefault() and returnValue = false', () => {
    const cancelling = [
      'return false',
      'return false;',
      '  return  false ; ',
      'return !1',
      'return!1',
      'event.preventDefault()',
      'e.preventDefault();',
      'evt . preventDefault ( )',
      'alert("No pasting"); return false',
      'if (this.value.length > 3) return false',
      'event.returnValue = false',
      'window.event.returnValue=!1',
      '(function (e) { e.preventDefault(); })(event)',
    ];
    for (const text of cancelling) expect(cancelsEvent(text), text).toBe(true);
  });

  it('does not find harmless handlers', () => {
    const harmless = [
      '',
      'track()',
      'window.pasted = true',
      'return true',
      'return falsehood',
      'returnfalse',
      'return !10',
      'setTimeout(format)',
      'return checkPaste(event)',
      'preventDefault',
      'if (event.returnValue == false) log()',
      'event.returnValue = true',
      'Return False',
    ];
    for (const text of harmless) expect(cancelsEvent(text), text).toBe(false);
  });
});

describe('pasteBlocker', () => {
  it('finds a blocking onpaste on the field itself', () => {
    const input = field('<input id="f" type="password" onpaste="return false">');
    expect(pasteBlocker(input)).toBe(input);
  });

  it('finds a blocking onpaste on an element around the field', () => {
    const input = field('<form id="form" onpaste="event.preventDefault()"><div><input id="f" type="password"></div></form>');
    expect(pasteBlocker(input)?.id).toBe('form');
    const onBody = field('<input id="f" type="password">');
    document.body.setAttribute('onpaste', 'return false');
    try {
      expect(pasteBlocker(onBody)).toBe(document.body);
    } finally {
      document.body.removeAttribute('onpaste');
    }
  });

  it('crosses open shadow roots up to the host', () => {
    document.body.innerHTML = '<div id="outer" onpaste="return false"><div id="host"></div></div>';
    const host = document.querySelector('#host');
    if (host === null) throw new Error('no host');
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<input id="f" type="password">';
    const input = root.querySelector('#f');
    if (input === null) throw new Error('no field');
    expect(pasteBlocker(input)?.id).toBe('outer');
  });

  it('finds nothing without a blocking onpaste, and ignores other events', () => {
    const cases = [
      '<input id="f" type="password">',
      '<input id="f" type="password" onpaste="track()">',
      '<input id="f" type="password" oncopy="return false" ondrop="return false" oncut="return false">',
      '<input id="f" type="password" onkeydown="return false">',
      '<div onpaste="track()"><input id="f" type="password"></div>',
      '<div onpaste="return false"></div><input id="f" type="password">',
    ];
    for (const html of cases) expect(pasteBlocker(field(html)), html).toBeNull();
  });
});

describe('plain-paste-blocked in axe', () => {
  beforeEach(() => {
    const page = readFileSync('tests/fixtures/paste.html', 'utf8');
    document.body.innerHTML = page.split('<body>')[1]?.split('<script>')[0] ?? '';
    // The fixture fills the shadow root with a script; jsdom does not run scripts set as innerHTML.
    const host = document.querySelector('#shadow-host');
    if (host === null) throw new Error('no shadow host in the fixture');
    host.attachShadow({ mode: 'open' }).innerHTML =
      '<label for="shadow-pass">Password in a component</label><input id="shadow-pass" type="password">';
  });

  it('puts the sign-in fields that block pasting into the review on the fixture page', async () => {
    axe.configure(OWN_RULES_SPEC);
    const results = await axe.run(document, { runOnly: ['plain-paste-blocked'] });
    expect(results.violations).toEqual([]);
    expect(results.incomplete.map((rule) => rule.id)).toEqual(['plain-paste-blocked']);
    expect(results.incomplete[0]?.nodes.map((node) => node.target)).toEqual([
      ['#blocked-pass'],
      ['#blocked-code'],
      ['#form-pass'],
      [['#shadow-host', '#shadow-pass']],
    ]);
    expect(results.passes[0]?.nodes.map((node) => node.target)).toEqual([
      ['#harmless-pass'],
      ['#harmless-code'],
      ['#plain-pass'],
    ]);
  });

  it('never runs the attribute text', async () => {
    document.body.innerHTML = '<label for="p">Password</label><input id="p" type="password" onpaste="window.ran = true; return false">';
    axe.configure(OWN_RULES_SPEC);
    const results = await axe.run(document, { runOnly: ['plain-paste-blocked'] });
    expect(results.incomplete[0]?.nodes).toHaveLength(1);
    expect(Reflect.get(window, 'ran')).toBeUndefined();
  });
});
