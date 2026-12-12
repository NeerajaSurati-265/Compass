import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/  ·  Tailwind v4 runs as a Vite plugin (no tailwind.config file).
export default defineConfig({
  plugins: [react(), tailwindcss()],
})
