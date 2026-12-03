import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vite';

export default defineConfig({
  build: {
    rollupOptions: {
      input: [
        fileURLToPath(new URL('./index.html', import.meta.url)),
        fileURLToPath(new URL('./player.html', import.meta.url)),
      ],
    },
  },
});
