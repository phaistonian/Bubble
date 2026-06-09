import { defineConfig } from 'vite';

export default defineConfig({
  // Root directory is default (project root)
  // Public directory defaults to 'public', containing static assets like sounds, textures
  server: {
    port: 3000,
    open: false, // Set to false to avoid starting browser during test checks
    host: true    // Bind to all network interfaces, allowing cross-device testing for multiplayer WebRTC
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: true
  }
});
