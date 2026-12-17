import { lazy, Suspense } from 'react';
import { useStore, app } from '../store';
import { LoadingScreen } from './Loading';
import { Menu } from './Menu';
import { loadGameScreen } from './lazy';

const GameScreen = lazy(() => loadGameScreen().then((m) => ({ default: m.GameScreen })));

export function App() {
  const screen = useStore(app, (s) => s.screen);
  return screen === 'menu' ? <Menu /> : (
    <Suspense fallback={<LoadingScreen title="Abrindo a mesa…" />}>
      <GameScreen />
    </Suspense>
  );
}
