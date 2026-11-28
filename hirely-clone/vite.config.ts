import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Production only: inline the single CSS file (~6KB gzipped) into index.html so it
// doesn't block the first render with an extra request.
function inlineCss(): Plugin {
  return {
    name: 'inline-css',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.bundle) return html
        for (const [file, chunk] of Object.entries(ctx.bundle)) {
          if (chunk.type !== 'asset' || !file.endsWith('.css')) continue
          const tag = new RegExp(`<link[^>]+href="/${file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>`)
          if (!tag.test(html)) continue
          html = html.replace(tag, () => `<style>${chunk.source}</style>`)
          delete ctx.bundle[file]
        }
        return html
      },
    },
  }
}

export default defineConfig({
  plugins: [react(), inlineCss()],
  server: { port: 5173 },
})
