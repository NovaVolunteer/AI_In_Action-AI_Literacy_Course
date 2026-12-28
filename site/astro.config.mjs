import { defineConfig } from 'astro/config';

// Set `site` to the real address once a domain is chosen.
export default defineConfig({
  devToolbar: { enabled: false },
  // Locally, the topic board runs separately: npm run dev:board
  vite: { server: { proxy: { '/api': { target: 'http://127.0.0.1:8888', changeOrigin: false } } } },
});
