// Writes the rules of the extension for the page /rules of the website: the texts of the
// dictionary, the role, the WCAG criteria and the part of the result, read from the sources.
// The website lives in its own repository, so the output is a file of that repository:
//   npm run site-rules -- ../plain-a11y-site/data/rules.json
// Then run `npm run rules` there to make the page again.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(process.argv[2] ?? join(ROOT, '..', 'plain-a11y-site', 'data', 'rules.json'));

const { version } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
// The sources are TypeScript: Vite loads them the way the build does.
const { module } = await runnerImport(join(ROOT, 'scripts', 'siteRules.ts'), {
  root: ROOT,
  configFile: false,
  logLevel: 'warn',
});
const data = module.buildSiteRules(version);

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, `${JSON.stringify(data, null, 2)}\n`);
console.log(`${data.rules.length} rules of version ${version} written to ${OUT}`);
