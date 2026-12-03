import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import wails from '@wailsio/runtime/plugins/vite';

const vitePort =
  Number(
    (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
      ?.WAILS_VITE_PORT
  ) || 9245;

// https://vitejs.dev/config/
export default defineConfig({
  server: {
    host: '127.0.0.1',
    port: vitePort,
    strictPort: true,
  },
  plugins: [react(), wails('./bindings')],
});
