// Generates the extension icons from scripts/icon.svg into src/public/icon.
import { mkdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const svg = await readFile(join(root, 'scripts', 'icon.svg'));
const outDir = join(root, 'src', 'public', 'icon');
await mkdir(outDir, { recursive: true });

for (const size of [16, 48, 128]) {
  // High density keeps the small sizes crisp.
  await sharp(svg, { density: 384 })
    .resize(size, size)
    .png()
    .toFile(join(outDir, `${size}.png`));
  console.log(`icon/${size}.png`);
}

// The icon of the Claude Code plugin (TASK-46): a square PNG of 512 to 2048 pixels.
const pluginIcon = join(root, 'plugin', 'plain-a11y', '.claude-plugin', 'icon.png');
await sharp(svg, { density: 384 }).resize(512, 512).png().toFile(pluginIcon);
console.log('plugin/plain-a11y/.claude-plugin/icon.png');
