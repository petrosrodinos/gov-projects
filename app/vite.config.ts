import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from "path"
import tailwindcss from "@tailwindcss/vite"

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist',
    // No manualChunks: hand-split vendor chunks created circular chunk imports
    // (vendor-charts evaluated before React was ready -> "reading 'forwardRef'").
    // Pages are already split per route via React.lazy; Rollup handles vendor chunking safely.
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
