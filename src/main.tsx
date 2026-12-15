import { connect, core } from './rust/core';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import './style.css';
import { app, stage, ui } from './store';
import { send } from './net/session';

// atalhos de depuração no console do navegador (só em desenvolvimento)
if (import.meta.env.DEV) Object.assign(window, { __app: app, __ui: ui, __stage: stage, __send: send });

async function start() {
  if (new URLSearchParams(location.search).get('motor') !== 'ts') {
    try {
      const modules = import.meta.glob<() => Promise<WebAssembly.Instance>>('./rust/*.wasm', { query: '?init', import: 'default' });
      const load = modules['./rust/mesa_core.wasm'];
      if (!load) throw new Error('Execute npm run build:rust para ativar o Rust.');
      const init = await load();
      connect(await init());
    } catch (error) {
      console.warn('WebAssembly indisponível. Usando o motor TypeScript.', error);
    }
  }
  document.documentElement.dataset.motor = core ? 'rust' : 'ts';
  createRoot(document.getElementById('root')!).render(<App />);
}
void start();
