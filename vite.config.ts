import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Em produção o site fica em https://herethere04.github.io/mesa-ascii/ (GitHub Pages),
// então os arquivos precisam do prefixo /mesa-ascii/. No dev continua na raiz.
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/mesa-ascii/' : '/',
  plugins: [react()],
  // o worker das texturas (render/texWorker.ts) carrega o núcleo Rust: módulo ES, como a página
  worker: { format: 'es' },
  build: {
    rolldownOptions: {
      output: {
        // bibliotecas em pedaços próprios: o nome (hash) não muda a cada publicação, então quem já
        // abriu o site não baixa de novo o Three.js nem o React; o 3D carrega depois do menu aparecer
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three[\\/]/ },
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'rede', test: /node_modules[\\/](peerjs|peerjs-js-binarypack|webrtc-adapter|sdp)[\\/]/ },
          ],
        },
      },
    },
  },
  server: { port: 5173, host: true },
}));
