import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import './style.css';
import { app, ui } from './store';

// atalhos de depuração no console do navegador (só em desenvolvimento)
if (import.meta.env.DEV) Object.assign(window, { __app: app, __ui: ui });

createRoot(document.getElementById('root')!).render(<App />);
