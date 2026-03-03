import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
    base: '/scratch/',
    plugins: [vue(), tailwindcss()],
    server: {
        host: '::',
        port: 5173
    }
})