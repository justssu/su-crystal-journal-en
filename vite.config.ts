import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
export default defineConfig({ base: process.env.GH_PAGES ? `/${process.env.GITHUB_REPOSITORY?.split('/')[1] ?? 'su-journal-notion-plus'}/` : '/', plugins: [react({ jsxImportSource: 'su-jsx' })], resolve: { alias: { 'su-jsx': fileURLToPath(new URL('./src/su19/jsx', import.meta.url)) } }, server: { port: 5206, strictPort: true, hmr: false } }); // no hot swap: the live painter owns one WebGL context; reload the page instead
