import { lazy, Suspense } from 'react';
import { useStore, app } from '../store';
import { Menu } from './Menu';
import { loadGameScreen } from './lazy';

// A mesa (HUD, fichas, 3D) vem num pedaço separado: o menu aparece sem esperar por ela.
// O menu já pede esse pedaço em segundo plano (loadGameScreen), então abrir a mesa não espera a rede.
const GameScreen = lazy(() => loadGameScreen().then((m) => ({ default: m.GameScreen })));

export function App() {
  const screen = useStore(app, (s) => s.screen);
  return screen === 'menu' ? <Menu /> : (
    <Suspense fallback={<div className="game"><div className="loading-veil" /></div>}>
      <GameScreen />
    </Suspense>
  );
}
