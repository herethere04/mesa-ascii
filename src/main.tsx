import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import './style.css';
import { app, stage, ui } from './store';
import { send } from './net/session';

// atalhos de depuração no console do navegador (só em desenvolvimento)
if (import.meta.env.DEV) Object.assign(window, { __app: app, __ui: ui, __stage: stage, __send: send });

createRoot(document.getElementById('root')!).render(<App />);
