import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Em produção o site fica em https://herethere04.github.io/mesa-ascii/ (GitHub Pages),
// então os arquivos precisam do prefixo /mesa-ascii/. No dev continua na raiz.
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/mesa-ascii/' : '/',
  plugins: [react()],
  server: { port: 5173, host: true },
}));
