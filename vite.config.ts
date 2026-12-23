import { defineConfig } from 'vite'

// no GitHub Pages o site fica em /nike-air-max-95/
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/nike-air-max-95/' : '/',
  build: { target: 'es2022' },
}))
