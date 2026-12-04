import { useStore, app } from '../store';
import { Menu } from './Menu';
import { GameScreen } from './GameScreen';

export function App() {
  const screen = useStore(app, (s) => s.screen);
  return screen === 'menu' ? <Menu /> : <GameScreen />;
}
