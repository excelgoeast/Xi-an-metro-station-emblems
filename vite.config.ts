import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Subpath matches GitHub Pages URL: https://excelgoeast.github.io/Xi-an-metro-station-emblems/
  // Change to '/' later when moving to a custom root domain.
  base: '/Xi-an-metro-station-emblems/',
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
});
