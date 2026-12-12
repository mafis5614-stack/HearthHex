import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const modules = '/data/data/com.termux/files/home/HearthHex/node_modules/'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^react$/, replacement: modules + 'react' },
      { find: /^react\/(.*)$/, replacement: modules + 'react/$1' },
      { find: /^react-dom$/, replacement: modules + 'react-dom' },
      { find: /^react-dom\/(.*)$/, replacement: modules + 'react-dom/$1' },
      { find: /^@supabase\/supabase-js$/, replacement: modules + '@supabase/supabase-js' },
      { find: /^pdfjs-dist$/, replacement: modules + 'pdfjs-dist' },
      { find: /^pdfjs-dist\/(.*)$/, replacement: modules + 'pdfjs-dist/$1' },
    ],
  },
})
