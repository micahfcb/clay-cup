import { createHash } from 'node:crypto'
import { globSync, readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// Writes one build id into <meta name="build">: a hash of every output file.
// The app shows it as its build label, and publish.sh waits for it on the live page.
function buildId(): Plugin {
  return {
    name: 'ghp-build-id',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.bundle) return html
        const hash = createHash('sha256').update(html)
        for (const name of Object.keys(ctx.bundle).sort()) {
          const out = ctx.bundle[name]
          hash.update(name).update(out.type === 'chunk' ? out.code : out.source)
        }
        return html.replace('<meta name="build" content="dev">', `<meta name="build" content="${hash.digest('hex').slice(0, 8)}">`)
      },
    },
  }
}

// The version of every file in public/, from its content. src/files.ts and the style sheet put it behind the address.
const FILES = Object.fromEntries(globSync('public/**/*.{webp,bin}').sort().map((f) => [f.slice(7), createHash('sha256').update(readFileSync(f)).digest('hex').slice(0, 8)]))
function versionedStyles(): Plugin {
  return {
    name: 'versioned-styles', apply: 'build', enforce: 'pre',
    transform(code, id) { if (id.endsWith('.css')) return code.replace(/url\("\/([^"?]+)"\)/g, (all, f) => (FILES[f] ? `url("/${f}?v=${FILES[f]}")` : all)) },
  }
}

export default defineConfig(({ command }) => ({
  define: { FILE_VERSIONS: JSON.stringify(command === 'build' ? FILES : {}) },
  base: './',                 // relative URLs: works under /<repo>/ and survives a rename
  build: { outDir: 'docs' },  // Pages serves main /docs; commit docs/
  plugins: [react(), versionedStyles(), buildId()],
}))
