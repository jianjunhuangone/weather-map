import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  build: {
    chunkSizeWarningLimit: 1000,
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('maplibre-gl')) return 'maplibre'
          if (id.includes('three')) return 'three'
          if (id.includes('d3-contour') || id.includes('d3-array')) return 'd3'
          if (id.includes('@lucide/vue') || id.includes('pinia') || id.includes('vue')) return 'vendor'
        },
      },
    },
  },
})
