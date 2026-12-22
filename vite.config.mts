import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const isWeb = mode === 'web';

  return {
    base: isWeb ? '/' : './',
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'memospace-platform-csp',
        transformIndexHtml(html) {
          if (!isWeb) return html;
          return html
            .replace(
              "connect-src 'none';",
              "connect-src 'self' https:;"
            )
            .replace(
              '</head>',
              `  <meta name="theme-color" content="#101012" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <link rel="icon" type="image/png" href="/favicon.png" />
    <link rel="apple-touch-icon" href="/icon-192.png" />
    <link rel="manifest" href="/manifest.webmanifest" />
  </head>`
            );
        },
      },
    ],
    server: {
      port: 5173,
      strictPort: true,
      host: '127.0.0.1',
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      sourcemap: false,
    },
  };
});
