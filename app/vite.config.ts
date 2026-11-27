import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from "path"
import tailwindcss from "@tailwindcss/vite"

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist',
    rollupOptions: {
      output: {
        // Long-term cacheable vendor chunks; pages are already split per route via React.lazy.
        manualChunks: (id) => {
          if (!id.includes('node_modules')) return undefined;
          if (/[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(id)) return 'vendor-react';
          if (id.includes('@radix-ui') || id.includes('cmdk')) return 'vendor-ui';
          if (id.includes('@tanstack') || id.includes('zustand') || id.includes('axios')) return 'vendor-data';
          if (id.includes('recharts') || id.includes('d3-')) return 'vendor-charts';
          if (id.includes('zod') || id.includes('react-hook-form') || id.includes('@hookform')) return 'vendor-forms';
          return undefined;
        },
      },
    },
  },
  server: {
    open: true,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
})
