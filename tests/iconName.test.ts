// @vitest-environment jsdom
import axe from 'axe-core';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { CONTROL_SELECTOR, hasOtherName, titledSvgs } from '../src/content/iconName';
import { OWN_RULES_SPEC } from '../src/content/ownRules';

const ICON = '<path d="M2 4h12v10H2z"/>';

function button(html: string): Element {
  document.body.innerHTML = html;
  const found = document.body.querySelector(CONTROL_SELECTOR);
  if (found === null) throw new Error('no button or link in the markup');
  return found;
}

describe('titledSvgs', () => {
  it('finds an SVG named only by its own title', () => {
    expect(titledSvgs(button(`<button><svg><title>Delete</title>${ICON}</svg></button>`))).toHaveLength(1);
    expect(titledSvgs(button(`<span role="button"><span><svg><title>Delete</title></svg></span></span>`))).toHaveLength(1);
  });

  it('finds the same in links', () => {
    expect(titledSvgs(button(`<a href="delete.html"><svg><title>Delete</title>${ICON}</svg></a>`))).toHaveLength(1);
    expect(titledSvgs(button(`<span role="link"><svg><title>Delete</title></svg></span>`))).toHaveLength(1);
  });

  it('skips SVGs with a role, an own label, no title, an empty title or that are hidden', () => {
    const cases = [
      `<button><svg role="img" aria-labelledby="t"><title id="t">Delete</title></svg></button>`,
      `<button><svg aria-label="Delete"><title>Delete</title></svg></button>`,
      `<button><svg>${ICON}</svg></button>`,
      `<button><svg><title>  </title></svg></button>`,
      `<button><svg aria-hidden="true"><title>Delete</title></svg></button>`,
      `<button><span aria-hidden="true"><svg><title>Delete</title></svg></span></button>`,
      `<button><svg style="display: none"><title>Delete</title></svg></button>`,
      `<button><span style="visibility: hidden"><svg><title>Delete</title></svg></span></button>`,
      `<button><svg><g><title>Delete</title></g></svg></button>`,
    ];
    for (const html of cases) expect(titledSvgs(button(html)), html).toEqual([]);
  });
});

describe('hasOtherName', () => {
  const svg = `<svg><title>Delete</title>${ICON}</svg>`;

  it('is false when the title inside the icon is the only name', () => {
    expect(hasOtherName(button(`<button>${svg}</button>`))).toBe(false);
    expect(hasOtherName(button(`<button> <span>${svg}</span> </button>`))).toBe(false);
    expect(hasOtherName(button(`<button>${svg}<span aria-hidden="true">Delete</span></button>`))).toBe(false);
    expect(hasOtherName(button(`<button>${svg}<img src="x.svg" alt=""></button>`))).toBe(false);
    expect(hasOtherName(button(`<button>${svg}<svg aria-label="Bin"></svg></button>`))).toBe(false);
    expect(hasOtherName(button(`<button aria-label="  ">${svg}</button>`))).toBe(false);
    expect(hasOtherName(button(`<a href="delete.html">${svg}</a>`))).toBe(false);
  });

  it('does not count text that the page hides with its style', () => {
    expect(hasOtherName(button(`<button>${svg}<span style="display: none">Delete</span></button>`))).toBe(false);
    expect(hasOtherName(button(`<button>${svg}<span style="visibility: hidden">Delete</span></button>`))).toBe(false);
    expect(hasOtherName(button(`<button>${svg}<span hidden>Delete</span></button>`))).toBe(false);
  });

  it('is true for every other source of a name', () => {
    const cases = [
      `<button aria-label="Delete">${svg}</button>`,
      `<span id="l">Delete</span><button aria-labelledby="l">${svg}</button>`,
      `<button title="Delete">${svg}</button>`,
      `<label for="b">Delete</label><button id="b">${svg}</button>`,
      `<button>${svg} Delete</button>`,
      `<button>${svg}<span class="visually-hidden">Delete</span></button>`,
      `<button>${svg}<img src="x.svg" alt="Delete"></button>`,
      `<button>${svg}<span aria-label="Delete"></span></button>`,
      `<button>${svg}<svg role="img" aria-label="Bin"></svg></button>`,
      `<a href="delete.html">${svg} Delete</a>`,
      `<a href="delete.html" aria-label="Delete">${svg}</a>`,
    ];
    for (const html of cases) expect(hasOtherName(button(html)), html).toBe(true);
  });
});

describe('plain-svg-title-name in axe', () => {
  beforeEach(() => {
    const page = readFileSync('tests/fixtures/button-names.html', 'utf8');
    document.body.innerHTML = page.split('<body>')[1]?.split('</body>')[0] ?? '';
  });

  it('puts only the buttons and links named by an SVG title into the review on the fixture page', async () => {
    axe.configure(OWN_RULES_SPEC);
    const results = await axe.run(document, { runOnly: ['plain-svg-title-name'] });
    expect(results.violations).toEqual([]);
    const review = results.incomplete.flatMap((rule) => rule.nodes.map((node) => node.target.join(' ')));
    expect(review).toEqual(['#case-d', '#case-d2', '#case-d4', '#case-l1', '#case-l4']);
    const passed = results.passes.flatMap((rule) => rule.nodes.map((node) => node.target.join(' ')));
    expect(passed).toEqual(['#case-d3']);
  });
});
