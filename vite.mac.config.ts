// The desktop tools' own small web build (mac/web → mac/build/web), packed into the Mac app by mac/build.sh
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
const here = fileURLToPath(new URL('.', import.meta.url));
export default defineConfig({ root: `${here}mac/web`, envDir: here, publicDir: false, base: './', plugins: [react({ jsxImportSource: 'su-jsx' })], resolve: { alias: { 'su-jsx': fileURLToPath(new URL('./src/su19/jsx', import.meta.url)) } }, server: { port: 5207, strictPort: true, proxy: { '/collections.json': 'http://localhost:5206', '/nft': 'http://localhost:5206', '/crystal': 'http://localhost:5206' }, // her artworks come from the journal next door
   fs: { allow: [here] } }, build: { outDir: `${here}mac/build/web`, emptyOutDir: true, chunkSizeWarningLimit: 3000 } });
