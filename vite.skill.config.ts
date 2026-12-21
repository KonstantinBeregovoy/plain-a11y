import { resolve } from 'node:path';
import { defineConfig } from 'vite';

/**
 * Builds the file of the Claude Code skill (TASK-46): axe-core, our own checks and the
 * dictionary in one script for a page. Not minified, so that people and the plugin directory
 * can read it. Run with `npm run build:skill`.
 */
export default defineConfig({
  publicDir: false,
  logLevel: 'warn',
  build: {
    outDir: resolve(import.meta.dirname, 'plugin/plain-a11y/skills/check-accessibility/scripts'),
    // The folder also holds check.mjs.
    emptyOutDir: false,
    minify: false,
    sourcemap: false,
    modulePreload: { polyfill: false },
    lib: {
      entry: resolve(import.meta.dirname, 'src/skill/entry.ts'),
      formats: ['iife'],
      name: 'plainA11yCheck',
      fileName: () => 'plain-a11y-check.js',
    },
    rollupOptions: {
      output: {
        banner:
          '/*! Plain A11y check for a page. Built from https://github.com/KonstantinBeregovoy/plain-a11y ' +
          '(src/skill/entry.ts) with `npm run build:skill`; do not edit by hand. ' +
          'Plain A11y: MIT. axe-core 4.14.1 inside: MPL-2.0, see THIRD_PARTY_NOTICES.md. */',
      },
    },
  },
});
