import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Base path do GitHub Pages: https://<usuario>.github.io/RPG-Linguagem-de-Programas/
// Pode ser sobrescrito com a variável de ambiente BASE_PATH (ex.: "/" para domínio próprio).
const base = process.env.BASE_PATH ?? '/RPG-Linguagem-de-Programas/';

export default defineConfig({
  base,
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three';
          if (id.includes('node_modules/cannon-es')) return 'cannon';
        },
      },
    },
  },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      filename: 'sw.js',
      manifestFilename: 'manifest.json',
      includeAssets: ['favicon.svg', 'thumbnail.svg', 'icons/*.png', 'apple-touch-icon.png'],
      manifest: {
        id: base,
        name: 'RPG Linguagem de Programas',
        short_name: 'RPG LdP',
        description:
          'RPG 3D educacional e offline em que linguagens de programação são personagens e as batalhas são problemas reais de código.',
        lang: 'pt-BR',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'any',
        background_color: '#0d0b1e',
        theme_color: '#1b1640',
        categories: ['education', 'games'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,json,woff2,mp3,ogg,glb,gltf}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
