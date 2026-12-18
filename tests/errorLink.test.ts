// @vitest-environment jsdom
import axe from 'axe-core';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { isInvalidField, linkedErrorText } from '../src/content/errorLink';
import { OWN_RULES_SPEC } from '../src/content/ownRules';

function field(html: string): Element {
  document.body.innerHTML = html;
  const found = document.body.querySelector('#f');
  if (found === null) throw new Error('no #f in the markup');
  return found;
}

/** jsdom does not attach declarative shadow roots set with innerHTML, so do it as the browser does. */
function attachDeclarativeShadowRoots(): void {
  for (const template of Array.from(document.querySelectorAll('template[shadowrootmode]'))) {
    const host = template.parentElement;
    if (host === null || !(template instanceof HTMLTemplateElement)) continue;
    host.attachShadow({ mode: 'open' }).append(template.content.cloneNode(true));
    template.remove();
  }
}

describe('isInvalidField', () => {
  it('takes form fields and custom fields marked invalid', () => {
    const cases = [
      '<input id="f" aria-invalid="true">',
      '<input id="f" type="email" aria-invalid=" TRUE ">',
      '<input id="f" type="checkbox" aria-invalid="true">',
      '<select id="f" aria-invalid="true"></select>',
      '<textarea id="f" aria-invalid="true"></textarea>',
      '<div id="f" role="textbox" aria-invalid="true"></div>',
      '<div id="f" role="combobox" aria-invalid="true"></div>',
      '<div id="f" role="radiogroup" aria-invalid="true"></div>',
      '<span id="f" role="switch" aria-invalid="true"></span>',
    ];
    for (const html of cases) expect(isInvalidField(field(html)), html).toBe(true);
  });

  it('skips other values, buttons, hidden inputs and elements that are not fields', () => {
    const cases = [
      '<input id="f">',
      '<input id="f" aria-invalid="false">',
      '<input id="f" aria-invalid="">',
      '<textarea id="f" aria-invalid="grammar"></textarea>',
      '<input id="f" aria-invalid="spelling">',
      '<input id="f" aria-invalid="yes">',
      '<input id="f" type="hidden" aria-invalid="true">',
      '<input id="f" type="submit" aria-invalid="true">',
      '<input id="f" type="button" aria-invalid="true">',
      '<button id="f" aria-invalid="true">Send</button>',
      '<div id="f" aria-invalid="true"></div>',
      '<div id="f" role="group" aria-invalid="true"></div>',
    ];
    for (const html of cases) expect(isInvalidField(field(html)), html).toBe(false);
  });
});

describe('linkedErrorText', () => {
  it('reads visible linked text from aria-describedby and aria-errormessage', () => {
    expect(linkedErrorText(field('<input id="f" aria-describedby="e"><p id="e">Enter a date</p>'))).toBe('Enter a date');
    expect(linkedErrorText(field('<input id="f" aria-errormessage="e"><p id="e">Enter a date</p>'))).toBe('Enter a date');
    expect(linkedErrorText(field('<input id="f" aria-describedby="missing e"><p id="e">Enter a date</p>'))).toBe(
      'Enter a date',
    );
    expect(linkedErrorText(field('<input id="f" aria-describedby="h" aria-errormessage="e"><p id="h" hidden>Hint</p><p id="e">Wrong</p>'))).toBe(
      'Wrong',
    );
  });

  it('is empty when nothing is linked, or the linked element is missing, empty or hidden', () => {
    const cases = [
      '<input id="f"><p>Enter a date</p>',
      '<input id="f" aria-describedby="missing">',
      '<input id="f" aria-describedby=" ">',
      '<input id="f" aria-describedby="e"><p id="e">  </p>',
      '<input id="f" aria-describedby="e"><p id="e" hidden>Enter a date</p>',
      '<input id="f" aria-describedby="e"><p id="e" aria-hidden="true">Enter a date</p>',
      '<input id="f" aria-describedby="e"><p id="e" style="display: none">Enter a date</p>',
      '<input id="f" aria-describedby="e"><p id="e" style="visibility: hidden">Enter a date</p>',
      '<input id="f" aria-describedby="e"><div style="display: none"><p id="e">Enter a date</p></div>',
      '<input id="f" aria-describedby="e"><div aria-hidden="true"><p id="e">Enter a date</p></div>',
      '<input id="f" aria-errormessage="e"><p id="e" hidden>Enter a date</p>',
    ];
    for (const html of cases) expect(linkedErrorText(field(html)), html).toBe('');
  });

  it('looks up ids in the shadow root of the field, and sees a hidden host', () => {
    document.body.innerHTML = '<div id="host"></div><p id="outside">Outside</p><div id="hidden-host" hidden></div>';
    const root = document.getElementById('host')?.attachShadow({ mode: 'open' });
    if (root === undefined) throw new Error('no host');
    root.innerHTML = '<input id="a" aria-describedby="outside"><input id="b" aria-describedby="inside"><p id="inside">Inside</p>';
    const [a, b] = Array.from(root.querySelectorAll('input'));
    if (a === undefined || b === undefined) throw new Error('no fields');
    expect(linkedErrorText(a)).toBe('');
    expect(linkedErrorText(b)).toBe('Inside');

    const hiddenRoot = document.getElementById('hidden-host')?.attachShadow({ mode: 'open' });
    if (hiddenRoot === undefined) throw new Error('no hidden host');
    hiddenRoot.innerHTML = '<input id="c" aria-describedby="err"><p id="err">Inside a hidden host</p>';
    const c = hiddenRoot.querySelector('input');
    if (c === null) throw new Error('no field');
    expect(linkedErrorText(c)).toBe('');
  });
});

describe('plain-error-not-linked in axe', () => {
  beforeEach(() => {
    const page = readFileSync('tests/fixtures/errors.html', 'utf8');
    document.head.innerHTML = page.split('<head>')[1]?.split('</head>')[0] ?? '';
    document.body.innerHTML = page.split('<body>')[1]?.split('</body>')[0] ?? '';
    attachDeclarativeShadowRoots();
  });

  it('puts invalid fields without a visible linked error into the review, never into the issues', async () => {
    axe.configure(OWN_RULES_SPEC);
    const results = await axe.run(document, { runOnly: ['plain-error-not-linked'] });
    expect(results.violations).toEqual([]);
    const target = (node: { target: unknown[] }) => node.target.flat().join(' ');
    expect(results.incomplete.map((rule) => [rule.id, rule.nodes.map(target)])).toEqual([
      [
        'plain-error-not-linked',
        [
          '#no-link',
          '#hidden-target',
          '#hidden-parent',
          '#empty-target',
          '#missing-id',
          '#select-bad',
          '#custom-bad',
          '#live-only',
          '#errmsg-hidden',
          '#host #shadow-bad',
        ],
      ],
    ]);
    const passed = results.passes.flatMap((rule) => rule.nodes.map(target));
    expect(passed).toEqual(['#host #shadow-good', '#linked', '#linked-two', '#errmsg', '#note']);
  });
});
