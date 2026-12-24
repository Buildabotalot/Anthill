import {existsSync} from 'node:fs'
import { defineConfig } from 'vite'
export default defineConfig({
  define:{'import.meta.env.VITE_SKY':JSON.stringify(String(existsSync('public/light/garden.hdr')))},
  build: {target:'esnext',rollupOptions:{input:{index:'index.html',ants:'ants.html'}}},
  server: {proxy:{'/rooms':{target:'ws://127.0.0.1:8787',ws:true}}}
})
