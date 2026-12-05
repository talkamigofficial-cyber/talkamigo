import { defineConfig } from 'astro/config';
import { readFile, writeFile } from 'node:fs/promises';

// PUBLIC_SITE_URL is the public address once a domain is chosen. Until then pages carry "noindex" (see src/config.ts).
const SITE = process.env.PUBLIC_SITE_URL || 'https://talkamigo.example';
const LIVE = process.env.PUBLIC_SITE_LIVE === 'true';

// public/_headers is the private-preview version (it tells search engines to stay away). A launch build (PUBLIC_SITE_LIVE=true)
// drops that line in dist/. robots.txt is made by src/pages/robots.txt.ts and follows the same switch.
const launchFiles = {
  name: 'talkamigo-launch-files',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      if (!LIVE) return;
      const h = new URL('_headers', dir);
      await writeFile(h, (await readFile(h, 'utf8')).split('\n').filter((l) => !/X-Robots-Tag/i.test(l)).join('\n'));
    },
  },
};

export default defineConfig({
  site: SITE,
  trailingSlash: 'always',
  build: { inlineStylesheets: 'never' },
  integrations: [launchFiles],
  // tsconfig is named here so the bundler never looks at the phone app's tsconfig one folder up.
  vite: { tsconfig: './tsconfig.json', build: { assetsInlineLimit: 0 } },
});
