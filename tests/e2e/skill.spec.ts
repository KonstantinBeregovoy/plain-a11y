import { execFile } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { SkillPageResult } from '../../src/skill/result';
import { expect, test } from './harness';

const SCRIPTS = join(process.cwd(), 'plugin', 'plain-a11y', 'skills', 'check-accessibility', 'scripts');
const CHECK_FILE = join(SCRIPTS, 'plain-a11y-check.js');
const RUNNER = join(SCRIPTS, 'check.mjs');
const FIXTURES = readdirSync(join(process.cwd(), 'tests', 'fixtures')).filter((name) => name.endsWith('.html'));

/** Rule and number of elements, sorted, for one list. */
const summary = (list: { rule: string; elements: number }[]) =>
  list.map(({ rule, elements }) => `${rule}:${elements}`).sort();
const fromExtension = (list: { id: string; nodeCount: number }[]) =>
  list.map(({ id, nodeCount }) => `${id}:${nodeCount}`).sort();

interface RunnerOutput {
  tool: string;
  results: SkillPageResult[];
  errors: { address: string; error: string }[];
}

async function runRunner(args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  try {
    const { stdout, stderr } = await promisify(execFile)(process.execPath, [RUNNER, ...args], { cwd: process.cwd() });
    return { code: 0, stdout, stderr };
  } catch (error) {
    const failed = error as { code?: number; stdout?: string; stderr?: string };
    return { code: failed.code ?? -1, stdout: failed.stdout ?? '', stderr: failed.stderr ?? '' };
  }
}

test.describe('the Claude Code skill', () => {
  test('finds 19 fixture pages to compare', () => {
    expect(FIXTURES).toHaveLength(19);
  });

  for (const fixture of FIXTURES) {
    test(`finds what the extension finds on ${fixture}`, async ({ tools }) => {
      const page = await tools.open(fixture);
      const popup = await tools.popup();
      const extension = await tools.check(page, popup);

      const plain = await tools.open(fixture);
      await plain.addScriptTag({ path: CHECK_FILE });
      const skill = await plain.evaluate(() => {
        if (window.plainA11y === undefined) throw new Error('The check file did not run.');
        return window.plainA11y.check();
      });

      expect(summary(skill.issues), 'issues').toEqual(fromExtension(extension.items));
      expect(summary(skill.review), 'review').toEqual(fromExtension(extension.review));
      expect(summary(skill.aaa), 'aaa').toEqual(fromExtension(extension.aaa));
    });
  }

  test('check.mjs prints the result as JSON and asks only for the page it was given', async () => {
    const requests: string[] = [];
    const html = readFileSync(join(process.cwd(), 'tests', 'fixtures', 'basic.html'));
    const server = createServer((request, response) => {
      requests.push(request.url ?? '');
      if (request.url === '/basic.html') {
        response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html);
      } else {
        response.writeHead(404).end();
      }
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const { port } = server.address() as AddressInfo;
    try {
      const run = await runRunner([`http://127.0.0.1:${port}/basic.html`]);
      expect(run.code, run.stderr).toBe(0);
      const output = JSON.parse(run.stdout) as RunnerOutput;
      expect(output.tool).toBe('Plain A11y');
      expect(output.errors).toEqual([]);
      expect(output.results).toHaveLength(1);
      expect(output.results[0]?.page).toBe(`http://127.0.0.1:${port}/basic.html`);
      expect(output.results[0]?.issues.map((finding) => finding.rule).sort()).toEqual([
        'color-contrast',
        'image-alt',
        'label',
        'link-name',
        'target-size',
      ]);
      for (const finding of output.results[0]?.issues ?? []) {
        expect(finding.howToFix, finding.rule).toBeTruthy();
        expect(finding.html.length, finding.rule).toBeGreaterThan(0);
      }
      // The browser may ask for a favicon by itself; the script asks for nothing else.
      expect(requests.filter((path) => path !== '/favicon.ico')).toEqual(['/basic.html']);
    } finally {
      server.close();
    }
  });

  test('check.mjs reports an address it cannot open and exits with 1', async () => {
    const run = await runRunner([join(process.cwd(), 'tests', 'fixtures', 'missing.html')]);
    expect(run.code).toBe(1);
    const output = JSON.parse(run.stdout) as RunnerOutput;
    expect(output.results).toEqual([]);
    expect(output.errors).toHaveLength(1);
    expect(output.errors[0]?.address).toMatch(/^file:.*missing\.html$/);
  });

  test('check.mjs without an address says what to give and exits with 2', async () => {
    const run = await runRunner([]);
    expect(run.code).toBe(2);
    expect(run.stderr).toContain('Give at least one address');
  });
});
