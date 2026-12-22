// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// The link you will send her. If you pick a different Cloudflare Pages
// name, change it here so the WhatsApp preview image works.
const SITE_URL = 'https://shenuka-christmas.pages.dev';

export default defineConfig({
  site: SITE_URL,
  devToolbar: { enabled: false },
  build: { inlineStylesheets: 'always' },
  vite: { plugins: [tailwindcss()] },
});
