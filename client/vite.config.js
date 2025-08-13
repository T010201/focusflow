import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
export default defineConfig({plugins:[react(), VitePWA({registerType:'autoUpdate', includeAssets:['favicon.ico','alarm.wav'], manifest:{name:'FocusFlow', short_name:'FocusFlow', start_url:'/', display:'standalone', theme_color:'#0f172a', background_color:'#ffffff', icons:[{src:'/icons/icon-192.png', sizes:'192x192'},{src:'/icons/icon-512.png', sizes:'512x512'}]}})]})
