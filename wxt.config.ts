import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  publicDir: 'src/public',
  entrypointsDir: '.',
  modules: ['@wxt-dev/module-react'],
  // The Claude Code plugin (TASK-46) is not part of the extension: its built check file stays
  // out of the sources archive for addons.mozilla.org. Its sources in src/skill stay in.
  zip: { excludeSources: ['plugin/**'] },
  filterEntrypoints: ['popup', 'background', 'content'],
  vite: () => ({
    // The module preload polyfill uses fetch, and the package must make no network requests.
    build: { modulePreload: { polyfill: false } },
  }),
  manifest: ({ browser }) => ({
    name: 'Plain A11y',
    description:
      'Check a page for accessibility problems in plain language: what is wrong, who it affects, how to fix it and who should do it.',
    permissions: ['activeTab', 'scripting', 'storage'],
    // Only the Firefox package carries these. The id is permanent for the AMO listing.
    // data_collection_permissions "none": the extension collects nothing and sends nothing.
    // gecko_android makes AMO offer the add-on in Firefox for Android; 142 is the first Android
    // version that understands the data collection line (TASK-37).
    ...(browser === 'firefox' && {
      browser_specific_settings: {
        gecko: {
          id: 'plain-a11y@bereg.dev',
          strict_min_version: '140.0',
          data_collection_permissions: { required: ['none'] },
        },
        gecko_android: {
          strict_min_version: '142.0',
        },
      },
    }),
  }),
});
