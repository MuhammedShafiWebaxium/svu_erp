import 'dotenv/config'
import { defineConfig } from 'vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { serveApi } from './src/server/http.js'

export default defineConfig({
  plugins: [
    {
      name: 'erp-api',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const url = new URL(req.url ?? '/', 'http://localhost')
          if (url.pathname.startsWith('/api/')) void serveApi(req,res,url).catch(next)
          else next()
        })
      },
    },
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    viteReact(),
    tailwindcss(),
  ],
  resolve: { alias: { '@': '/src' } },
})
