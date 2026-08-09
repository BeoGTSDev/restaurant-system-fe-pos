// Source file: provides vite.config code used by this application.
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  // Electron loads the production bundle through file://. Relative asset URLs
  // keep JS, CSS and icons inside the installed app instead of resolving from
  // the root of the Windows drive.
  base: './',
  plugins: [react(), tailwindcss()],
})
