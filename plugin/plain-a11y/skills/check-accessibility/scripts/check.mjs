#!/usr/bin/env node
// Plain A11y check for Claude Code.
//
// Opens each given address in headless Chromium, puts plain-a11y-check.js (next to this file)
// on the page, runs the checks and prints one JSON document to standard output.
//
//   node check.mjs <address or file> [<address or file> ...]
//
// The browser comes from the Playwright of the project in the current folder: this script
// installs nothing, downloads nothing and sends the results nowhere.
//
// Exit codes: 0 every page was checked; 1 some page could not be checked (see "errors");
// 2 no address was given, or Playwright or its Chromium is missing.

import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const CHECK_FILE = join(dirname(fileURLToPath(import.meta.url)), 'plain-a11y-check.js');
const LOAD_TIMEOUT_MS = 30_000;

const INSTALL_HINT =
  'Playwright was not found in this project. Ask the person before installing anything. ' +
  'To install it: npm install --save-dev playwright, then npx playwright install chromium.';

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(2);
}

/** An address as it is, or a path to a local file as a file: address. */
export function toAddress(input) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(input) && !/^[a-z]:[\\/]/i.test(input)) return input;
  return pathToFileURL(resolve(input)).href;
}

/** Playwright's chromium from the project in the current folder, or null. */
function findChromium() {
  const require = createRequire(join(process.cwd(), 'package.json'));
  for (const name of ['playwright', '@playwright/test', 'playwright-core']) {
    try {
      const found = require(name);
      if (found && found.chromium) return found.chromium;
    } catch {
      // Try the next name.
    }
  }
  return null;
}

async function checkPage(context, address) {
  const page = await context.newPage();
  try {
    await page.goto(address, { waitUntil: 'load', timeout: LOAD_TIMEOUT_MS });
    await page.addScriptTag({ path: CHECK_FILE });
    return await page.evaluate(() => window.plainA11y.check());
  } finally {
    await page.close();
  }
}

async function main(args) {
  if (args.length === 0) fail('Give at least one address or file: node check.mjs <address> [...]');
  if (!existsSync(CHECK_FILE)) fail(`The check file is missing: ${CHECK_FILE}`);
  const chromium = findChromium();
  if (chromium === null) fail(INSTALL_HINT);

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
  } catch (error) {
    fail(
      'Chromium for Playwright could not start. Ask the person before installing anything. ' +
        `To install it: npx playwright install chromium.\n${error instanceof Error ? error.message : String(error)}`,
    );
  }

  const results = [];
  const errors = [];
  try {
    // bypassCSP: a page's Content Security Policy would block the check file.
    const context = await browser.newContext({ bypassCSP: true });
    for (const input of args) {
      const address = toAddress(input);
      try {
        results.push(await checkPage(context, address));
      } catch (error) {
        errors.push({ address, error: error instanceof Error ? error.message.split('\n')[0] : String(error) });
      }
    }
  } finally {
    await browser.close();
  }

  process.stdout.write(`${JSON.stringify({ tool: 'Plain A11y', results, errors }, null, 2)}\n`);
  process.exit(errors.length === 0 ? 0 : 1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main(process.argv.slice(2));
}
