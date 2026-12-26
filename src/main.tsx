import { connect, core } from './rust/core';
import { connectTown } from './rust/town';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import './style.css';
import './tema.css';
import { app, stage, ui } from './store';
import type { Intent } from './game/types';

// atalhos de depuração no console do navegador (só em desenvolvimento)
if (import.meta.env.DEV) Object.assign(window, { __app: app, __ui: ui, __stage: stage, __send: (intent: Intent) => import('./net/session').then(m => m.send(intent)) });

async function start() {
  const ts = new URLSearchParams(location.search).get('motor') === 'ts';
  {
    try {
      const modules = import.meta.glob<() => Promise<WebAssembly.Instance>>('./rust/*.wasm', { query: '?init', import: 'default' });
      const load = modules['./rust/mesa_core.wasm'];
      if (!load) throw new Error('Execute npm run build:rust para ativar o Rust.');
      const init = await load();
      const wasm = await init();
      // O predev pode encontrar um binário local de uma versão anterior.
      if (typeof wasm.exports.death_save !== 'function' || typeof wasm.exports.combat_turn !== 'function') {
        throw new Error('Núcleo Rust desatualizado. Execute npm run build:rust.');
      }
      connectTown(wasm);
      if (!ts) connect(wasm);
    } catch (error) {
      console.warn('WebAssembly indisponível. Usando o motor TypeScript.', error);
    }
  }
  document.documentElement.dataset.motor = core ? 'rust' : 'ts';
  createRoot(document.getElementById('root')!).render(<App />);
}
void start();
