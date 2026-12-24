import { execFileSync } from 'node:child_process';
import { lstatSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import { describe, expect, it } from 'vitest';
import { HTML_LENGTH, HTML_LIMIT, cutHtml, skillResult, type RawRule } from '../src/skill/result';
import type { ViolationItem } from '../src/report/violations';

const ROOT = process.cwd();
const PLUGIN = join(ROOT, 'plugin', 'plain-a11y');
const SKILL = join(PLUGIN, 'skills', 'check-accessibility');
const CHECK_FILE = join(SKILL, 'scripts', 'plain-a11y-check.js');

function item(id: string, nodeCount = 1): ViolationItem {
  return { id, help: id, impact: 'serious', nodeCount, targets: [`#${id}`], wcag: [] };
}

function raw(id: string, ...html: string[]): RawRule {
  return { id, nodes: html.map((one) => ({ html: one })) };
}

describe('skillResult', () => {
  const checkedAt = new Date('2026-12-21T10:00:00Z');

  it('is the JSON export with AAA included and the markup of each finding from its own axe list', () => {
    const result = skillResult({
      url: 'http://localhost:5173/page?token=1#top',
      checkedAt,
      result: {
        items: [item('image-alt')],
        review: [item('color-contrast'), item('label-content-name-mismatch')],
        aaa: [item('color-contrast-enhanced')],
      },
      raw: {
        violations: [
          raw('image-alt', '<img src="a.png">'),
          raw('color-contrast', '<p class="issue">'),
          raw('label-content-name-mismatch', '<a aria-label="Find">Search</a>'),
          raw('color-contrast-enhanced', '<p class="aaa">'),
        ],
        incomplete: [raw('color-contrast', '<p class="unclear">')],
      },
      aaaRuleIds: ['color-contrast-enhanced'],
    });
    expect(result.page).toBe('http://localhost:5173/page');
    expect(result.checkedAt).toBe('2026-12-21T10:00:00.000Z');
    expect(result.aaaIncluded).toBe(true);
    expect(result.issues.map((f) => [f.rule, f.html])).toEqual([['image-alt', ['<img src="a.png">']]]);
    expect(Object.fromEntries(result.review.map((f) => [f.rule, f.html]))).toEqual({
      'color-contrast': ['<p class="unclear">'],
      'label-content-name-mismatch': ['<a aria-label="Find">Search</a>'],
    });
    expect(result.aaa.map((f) => [f.rule, f.html])).toEqual([['color-contrast-enhanced', ['<p class="aaa">']]]);
    expect(result.issues[0]?.severity).toBe('serious');
    expect(result.review[0]?.severity).toBeNull();
  });

  it('gives the markup of every link of a group with the same text, which axe marks as unclear (TASK-48)', () => {
    const result = skillResult({
      url: 'http://localhost/',
      checkedAt,
      result: { items: [], review: [], aaa: [item('identical-links-same-purpose', 2)] },
      raw: {
        violations: [],
        incomplete: [
          {
            id: 'identical-links-same-purpose',
            nodes: [{ html: '<a href="/a">Read more</a>', all: [{ relatedNodes: [{ html: '<a href="/b">Read more</a>' }] }] }],
          },
        ],
      },
      aaaRuleIds: ['identical-links-same-purpose'],
    });
    expect(result.aaa.map((f) => [f.rule, f.html])).toEqual([
      ['identical-links-same-purpose', ['<a href="/a">Read more</a>', '<a href="/b">Read more</a>']],
    ]);
  });

  it('gives an empty markup list for a finding axe has no elements for, such as lost focus', () => {
    const result = skillResult({
      url: 'http://localhost/',
      checkedAt,
      result: { items: [], review: [item('plain-focus-lost')], aaa: [] },
      raw: { violations: [], incomplete: [] },
      aaaRuleIds: [],
    });
    expect(result.review.map((f) => [f.rule, f.html])).toEqual([['plain-focus-lost', []]]);
  });

  it('keeps at most the first elements, each cut and on one line', () => {
    const many = Array.from({ length: HTML_LIMIT + 5 }, (_, i) => `<li>\n  ${i}\n</li>`);
    const result = skillResult({
      url: 'http://localhost/',
      checkedAt,
      result: { items: [item('listitem', many.length)], review: [], aaa: [] },
      raw: { violations: [raw('listitem', ...many)], incomplete: [] },
      aaaRuleIds: [],
    });
    expect(result.issues[0]?.html).toHaveLength(HTML_LIMIT);
    expect(result.issues[0]?.html[0]).toBe('<li> 0 </li>');
  });
});

describe('cutHtml', () => {
  it('leaves short markup as it is and cuts long markup with an ellipsis', () => {
    expect(cutHtml('<b>x</b>')).toBe('<b>x</b>');
    const cut = cutHtml(`<p>${'a'.repeat(HTML_LENGTH * 2)}</p>`);
    expect(cut).toHaveLength(HTML_LENGTH);
    expect(cut.endsWith('…')).toBe(true);
  });
});

describe('check.mjs', () => {
  it('takes addresses as they are and turns paths into file addresses', async () => {
    const script = join(SKILL, 'scripts', 'check.mjs');
    const { toAddress } = (await import(pathToFileURL(script).href)) as { toAddress(input: string): string };
    expect(toAddress('http://localhost:5173/a?b=1')).toBe('http://localhost:5173/a?b=1');
    expect(toAddress('file:///tmp/a.html')).toBe('file:///tmp/a.html');
    expect(toAddress('tests/fixtures/basic.html')).toBe(pathToFileURL(resolve('tests/fixtures/basic.html')).href);
  });
});

/** The files of the plugin folder that git would commit. */
function pluginFiles(): string[] {
  return execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'plugin/plain-a11y'], {
    cwd: ROOT,
    encoding: 'utf8',
  })
    .split('\n')
    .filter((line) => line !== '');
}

describe('the plugin folder', () => {
  it('has the files the plugin directory requires, and nothing it refuses', () => {
    const files = pluginFiles();
    for (const needed of [
      '.claude-plugin/plugin.json',
      '.claude-plugin/icon.png',
      'README.md',
      'LICENSE',
      'THIRD_PARTY_NOTICES.md',
      'licenses/axe-core-MPL-2.0.txt',
      'skills/check-accessibility/SKILL.md',
      'skills/check-accessibility/scripts/check.mjs',
      'skills/check-accessibility/scripts/plain-a11y-check.js',
    ]) {
      expect(files).toContain(`plugin/plain-a11y/${needed}`);
    }
    for (const file of files) {
      expect(file).not.toMatch(/(^|\/)(node_modules|\.DS_Store|Thumbs\.db|desktop\.ini|__MACOSX)(\/|$)/);
      expect(file).not.toMatch(/(^|\/)(\.npmrc|package\.json|package-lock\.json)$/);
      expect(lstatSync(join(ROOT, file)).isSymbolicLink(), file).toBe(false);
    }
  });

  it('has a manifest with the name, version, description, author and licence', () => {
    const manifest = JSON.parse(readFileSync(join(PLUGIN, '.claude-plugin', 'plugin.json'), 'utf8')) as Record<
      string,
      unknown
    >;
    expect(manifest.name).toMatch(/^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/);
    expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(typeof manifest.description).toBe('string');
    expect(manifest.author).toBeTruthy();
    expect(manifest.license).toBe('MIT');
  });

  it('is listed by the marketplace of the repository', () => {
    const marketplace = JSON.parse(readFileSync(join(ROOT, '.claude-plugin', 'marketplace.json'), 'utf8')) as {
      name: string;
      plugins: { name: string; source: string }[];
    };
    const manifest = JSON.parse(readFileSync(join(PLUGIN, '.claude-plugin', 'plugin.json'), 'utf8')) as {
      name: string;
    };
    expect(marketplace.plugins).toEqual([expect.objectContaining({ name: manifest.name, source: './plugin/plain-a11y' })]);
  });

  it('has a README of more than 40 words outside code blocks', () => {
    const text = readFileSync(join(PLUGIN, 'README.md'), 'utf8').replace(/```[\s\S]*?```/g, '');
    expect(text.split(/\s+/).filter(Boolean).length).toBeGreaterThan(40);
  });

  it('has a skill with only the front matter fields a claude.ai upload accepts', () => {
    const text = readFileSync(join(SKILL, 'SKILL.md'), 'utf8');
    const front = /^---\n([\s\S]*?)\n---\n/.exec(text)?.[1];
    expect(front).toBeDefined();
    const keys = (front ?? '').split('\n').map((line) => /^([a-z-]+):/.exec(line)?.[1]).filter(Boolean);
    expect(keys).toEqual(['name', 'description', 'license', 'allowed-tools']);
    expect(front).toContain('name: check-accessibility\n');
    expect(text.split('\n').length).toBeLessThan(500);
  });
});

describe('the check file', () => {
  it('is what npm run build:skill makes from the sources now', async () => {
    const outDir = mkdtempSync(join(tmpdir(), 'plain-a11y-skill-'));
    try {
      await build({ configFile: join(ROOT, 'vite.skill.config.ts'), logLevel: 'silent', build: { outDir } });
      const fresh = readFileSync(join(outDir, 'plain-a11y-check.js'), 'utf8');
      // Run `npm run build:skill` and commit the file when this fails.
      expect(fresh === readFileSync(CHECK_FILE, 'utf8')).toBe(true);
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  }, 60_000);
});
