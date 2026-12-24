import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Caminho relativo: funciona em usuario.github.io/avero-car e em domínio próprio.
  base: './',
  plugins: [
    preact(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['apple-touch-icon.png', 'favicon.svg'],
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png}', '**/archivo-latin-wdth*.woff2'] },
      manifest: {
        id: './', name: 'Avero, caderno do carro', short_name: 'Avero',
        description: 'Revisões, manutenção, abastecimentos e informações do seu carro.',
        lang: 'pt-BR', start_url: './', scope: './', display: 'standalone',
        background_color: '#f6f7f6', theme_color: '#f6f7f6',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Abastecimento', url: './#/novo/combustivel' },
          { name: 'Pedágio', url: './#/novo/pedagio' },
          { name: 'Serviço', url: './#/novo/servico' },
        ],
      },
    }),
  ],
});
