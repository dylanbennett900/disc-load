import { defineConfig, loadEnv } from 'vite'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import ftPlugin from './build/ft-plugin.js'

const root = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig(({ mode }) => {
  // Reads .env files and real environment variables (GitHub Actions passes secrets this way).
  const env = { ...loadEnv(mode, root, 'VITE_'), ...pickVite(process.env) }

  // Where the site lives: '/disc-load/' for live, '/disc-load-staging/' for staging.
  let base = env.VITE_BASE || '/disc-load/'
  if (!base.startsWith('/')) base = '/' + base
  if (!base.endsWith('/')) base += '/'

  return {
    base,
    // Only files in public/ are copied as-is (the DBSP Hub icon).
    publicDir: 'public',
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      rollupOptions: {
        input: {
          main: resolve(root, 'index.html'),
          roster: resolve(root, 'roster.html'),
        },
      },
    },
    plugins: [ftPlugin({ root, base, env })],
  }
})

function pickVite(obj) {
  const out = {}
  for (const k of Object.keys(obj)) if (k.startsWith('VITE_')) out[k] = obj[k]
  return out
}
