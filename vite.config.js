import { defineConfig } from 'vite';

export default defineConfig({
  root: 'frontend',
  server: {
    port: 5173,
    host: true, // Listen on 0.0.0.0 for mobile network testing
    open: true  // Auto open browser
  }
});
