import { defineConfig } from 'vite'
export default defineConfig({
  build: {target:'esnext',rollupOptions:{input:{index:'index.html',ants:'ants.html'}}},
  server: {proxy:{'/rooms':{target:'ws://127.0.0.1:8787',ws:true}}}
})
