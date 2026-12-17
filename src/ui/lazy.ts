// Pedaços do site carregados sob demanda (import dinâmico): o menu aparece antes de o 3D e a mesa chegarem.

/** Tela da mesa (HUD, fichas, inventário). */
export const loadGameScreen = () => import('./GameScreen');
