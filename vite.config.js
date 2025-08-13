import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'alarm1.wav', 'alarm2.wav', 'alarm3.wav'],
      manifest: {
        name: 'FocusFlow Pro',
        short_name: 'FocusFlow',
        description: 'Красивый помодоро-таймер: офлайн, уведомления, звук, тёмная тема.',
        theme_color: '#0f172a',
        background_color: '#0f172a',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest,wav}'],
        runtimeCaching: [
          { urlPattern: ({ request }) => ['document','script','style'].includes(request.destination), handler: 'NetworkFirst', options: { cacheName: 'app-shell' } },
          { urlPattern: ({ request }) => ['image','audio','font'].includes(request.destination), handler: 'CacheFirst', options: { cacheName: 'assets' } }
        ]
      }
    })
  ]
})
