import { defineConfig } from 'vitest/config';
import path from 'path';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { visualizer } from 'rollup-plugin-visualizer';

const isAnalyze = process.env.ANALYZE === 'true';

// https://vite.dev/config/
export default defineConfig({
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, 'src/components/shared'),
      '@hooks': path.resolve(__dirname, 'src/hooks'),
      '@utils': path.resolve(__dirname, 'src/utils'),
      '@contexts': path.resolve(__dirname, 'src/contexts'),
      '@data': path.resolve(__dirname, 'src/data'),
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'icons/*.png'],
      manifest: {
        id: '/',
        name: 'ClassRex Teacher Tools',
        short_name: 'ClassRex',
        description:
          'Free, privacy-first, offline-capable interactive classroom tools, math manipulatives, science simulations, and educational games.',
        start_url: '/',
        scope: '/',
        theme_color: '#f8fafc',
        background_color: '#f8fafc',
        display: 'standalone',
        categories: ['education', 'utilities'],
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-192-maskable.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/icons/icon-512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        shortcuts: [
          {
            name: 'Countdown Timer',
            short_name: 'Timer',
            url: '/TeacherTools/countdown',
            icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Name Picker',
            short_name: 'Picker',
            url: '/TeacherTools/namepicker',
            icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Interactive Whiteboard',
            short_name: 'Whiteboard',
            url: '/TeacherTools/whiteboard',
            icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Classroom Games',
            short_name: 'Games',
            url: '/ClassroomGames',
            icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
        ],
        screenshots: [
          {
            src: '/og/teacher-tools.png',
            sizes: '1200x630',
            type: 'image/png',
            form_factor: 'wide',
            label: 'ClassRex Teacher Tools',
          },
          {
            src: '/og/student-tools.png',
            sizes: '1200x630',
            type: 'image/png',
            form_factor: 'wide',
            label: 'ClassRex Student Tools',
          },
        ],
      },
      workbox: {
        globPatterns: ['index.html', '**/*.{js,css,ico,png,svg,ttf,woff,woff2,ogg}'],
        globIgnores: ['og/**'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/(sitemap\.xml|robots\.txt|llms(-full)?\.txt|version\.json|og\/)/],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /\/plays\/shakespeare\/.*\.json$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'shakespeare-plays',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
            },
          },
        ],
      },
    }),
    ...(isAnalyze
      ? [
          visualizer({
            open: false,
            filename: 'stats.html',
            gzipSize: true,
            brotliSize: true,
          }),
        ]
      : []),
  ],
  define: {
    'import.meta.env.PACKAGE_VERSION': JSON.stringify(process.env.npm_package_version),
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/matter-js')) return 'vendor-physics';
          if (id.includes('node_modules/framer-motion')) return 'vendor-animations';
          if (id.includes('node_modules/lucide-react')) return 'vendor-icons';
          if (id.includes('node_modules/react-intl') || id.includes('node_modules/@formatjs')) {
            return 'vendor-i18n';
          }
          if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) {
            return 'vendor-react';
          }
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/tests/setup.ts',
    css: true,
  },
});
