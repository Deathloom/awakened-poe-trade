import path from 'path'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { readFileSync } from 'fs'
import { makeIndexFilesPlugin } from './src/assets/vite-plugin-make-indexes'
import { trimChangelog } from './build/changelog-trim.mjs'

// https://vitejs.dev/config/
export default defineConfig({
  build: {
    target: 'esnext',
    assetsInlineLimit: 0
  },
  plugins: [
    vue({
      template: {
        compilerOptions: {
          isCustomElement: (tag) => tag === 'webview'
        }
      }
    }),
    makeIndexFilesPlugin(),
    // Deathloom fork (idea 38): What's new gets only the newest versions of CHANGELOG.md
    {
      name: 'recent-changelog',
      enforce: 'pre',
      load (id: string) {
        if (!/CHANGELOG\.md\?raw$/.test(id)) return null
        return `export default ${JSON.stringify(trimChangelog(readFileSync(id.split('?')[0], 'utf8'), 10))}`
      }
    }
  ],
  resolve: {
    alias: [
      { find: '@', replacement: path.resolve(__dirname, './src') },
      { find: '@ipc', replacement: path.resolve(__dirname, './src/../../ipc') },
      // Deathloom fork (F4): vuedraggable's UMD build require()s 'vue', which
      // resolves to the full build with the template compiler (~70 kB). All
      // templates are compiled at build time (.vue files), so the runtime build is enough.
      { find: /^vue$/, replacement: 'vue/dist/vue.runtime.esm-bundler.js' }
    ]
  },
  server: {
    // Deathloom fork: the What's new popup reads ../CHANGELOG.md
    fs: { allow: ['..'] },
    proxy: {
      '^/(config|uploads|proxy)': { target: 'http://127.0.0.1:8584' },
      '/events': { ws: true, target: 'http://127.0.0.1:8584' }
    }
  }
})
