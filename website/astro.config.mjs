import { defineConfig } from 'astro/config';

// PUBLIC_SITE_URL is the public address once a domain is chosen. Until then pages carry "noindex" (see src/config.ts).
export default defineConfig({
  site: process.env.PUBLIC_SITE_URL || 'https://talkamigo.example',
  trailingSlash: 'always',
  build: { inlineStylesheets: 'never' },
  // tsconfig is named here so the bundler never looks at the phone app's tsconfig one folder up.
  vite: { tsconfig: './tsconfig.json', build: { assetsInlineLimit: 0 } },
});
