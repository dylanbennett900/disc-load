// Frisbee Track build plugin.
//
// The app is written as plain (non-module) scripts: every function is global and the
// HTML calls them directly with onclick="...". To keep behaviour identical, the files in
// SCRIPT_GROUPS are NOT turned into ES modules. They are joined back together, in order,
// into one plain script per group, and loaded at exactly the spot in the page where the
// original inline <script> block used to be.
//
// It also:
//  - replaces <!-- ft:config --> with the config values (from VITE_ env variables),
//    exactly like the old CI-generated config.js did
//  - replaces %FT_BASE% with the site base path (/disc-load/ live, /disc-load-staging/ staging)
//    in the HTML, sw.js and manifest.json
//  - writes sw.js and manifest.json to the root of the built site

import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { transform } from 'esbuild'

// Order matters: files are joined top to bottom, exactly as they appeared in the old index.html.
export const SCRIPT_GROUPS = {
  head: ['src/app/01-icon.js'],
  app: [
    'src/app/10-data.js',
    'src/app/11-load-maths.js',
    'src/app/20-supabase.js',
    'src/app/21-subscription.js',
    'src/app/22-auth.js',
    'src/app/30-aggregates.js',
    'src/app/31-scheduling.js',
    'src/app/32-ai-prescription.js',
    'src/app/33-drill-library.js',
    'src/app/34-sessions.js',
    'src/app/35-sport-science.js',
    'src/app/40-log-form.js',
    'src/app/41-home-planner.js',
    'src/app/42-profile-tabs.js',
    'src/app/43-rtr.js',
    'src/app/44-team-programs.js',
    'src/app/45-coach-panel.js',
  ],
  pwa: ['src/app/50-pwa.js'],
  roster: ['src/roster/roster.js'],
}

// Files written to the root of the site with %FT_BASE% filled in.
const PWA_FILES = { 'sw.js': 'src/pwa/sw.js', 'manifest.json': 'src/pwa/manifest.json' }

export default function ftPlugin({ root, base, env }) {
  let isBuild = false
  const read = (p) => readFileSync(resolve(root, p), 'utf8')
  const fillBase = (s) => s.split('%FT_BASE%').join(base)

  // Joins a group's files. Each file ends with a newline, so this rebuilds the original text.
  const groupSource = (name) => SCRIPT_GROUPS[name].map(read).join('')

  // Built group files, computed once per build: { name: { fileName, code } }
  let built = null
  async function buildGroups() {
    if (built) return built
    built = {}
    for (const name of Object.keys(SCRIPT_GROUPS)) {
      // Whitespace-only minify: keeps every name and all behaviour, just drops comments and spacing.
      const { code } = await transform(groupSource(name), {
        loader: 'js',
        minifyWhitespace: true,
        legalComments: 'none',
      })
      const hash = createHash('sha256').update(code).digest('hex').slice(0, 8)
      built[name] = { fileName: `assets/${name}-${hash}.js`, code }
    }
    return built
  }

  const configScript = () => {
    const v = (k) => JSON.stringify(env[k] || '')
    return (
      '<script>\n' +
      `var SUPABASE_URL = ${v('VITE_SUPABASE_URL')};\n` +
      `var SUPABASE_ANON_KEY = ${v('VITE_SUPABASE_ANON_KEY')};\n` +
      `var STRIPE_PK = ${v('VITE_STRIPE_PK')};\n` +
      `var STRIPE_PRICE_MONTHLY = ${v('VITE_STRIPE_PRICE_MONTHLY')};\n` +
      `var STRIPE_PRICE_ANNUAL = ${v('VITE_STRIPE_PRICE_ANNUAL')};\n` +
      `var FT_BASE = ${JSON.stringify(base)};\n` +
      '</script>'
    )
  }

  const main = {
    name: 'frisbee-track',

    configResolved(config) {
      isBuild = config.command === 'build'
    },

    // Dev server: serve the joined scripts and the PWA files.
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url || '').split('?')[0]
        const m = url.match(/\/@ft\/(\w+)\.js$/)
        if (m && SCRIPT_GROUPS[m[1]]) {
          res.setHeader('Content-Type', 'text/javascript')
          res.end(groupSource(m[1]))
          return
        }
        for (const [out, src] of Object.entries(PWA_FILES)) {
          if (url === base + out) {
            res.setHeader('Content-Type', out.endsWith('.json') ? 'application/json' : 'text/javascript')
            res.end(fillBase(read(src)))
            return
          }
        }
        next()
      })
    },

    // Before Vite processes the HTML: fill in the base path and the config values.
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return fillBase(html).replace('<!-- ft:config -->', configScript())
      },
    },

    // Build: write the joined scripts and the PWA files into dist.
    async generateBundle() {
      if (!isBuild) return
      const groups = await buildGroups()
      for (const g of Object.values(groups)) {
        this.emitFile({ type: 'asset', fileName: g.fileName, source: g.code })
      }
      for (const [out, src] of Object.entries(PWA_FILES)) {
        this.emitFile({ type: 'asset', fileName: out, source: fillBase(read(src)) })
      }
    },
  }

  // Runs after Vite has processed the HTML, so Vite leaves these plain script tags alone.
  // Swaps each <!-- ft:scripts NAME --> marker for its <script> tag.
  const tags = {
    name: 'frisbee-track-script-tags',
    transformIndexHtml: {
      order: 'post',
      async handler(html) {
        const groups = isBuild ? await buildGroups() : null
        return html.replace(/<!-- ft:scripts (\w+) -->/g, (all, name) => {
          if (!SCRIPT_GROUPS[name]) throw new Error('Unknown script group: ' + name)
          const src = isBuild ? base + groups[name].fileName : base + '@ft/' + name + '.js'
          return `<script src="${src}"></script>`
        })
      },
    },
  }

  return [main, tags]
}
