// Pedaços do site carregados sob demanda (import dinâmico): o menu aparece antes de o 3D e a mesa chegarem.

/** Renderizador 3D (Three.js, materiais, efeitos). */
export const loadRenderer = () => import('../render/Renderer');

/** Tela da mesa (HUD, fichas, inventário). */
export const loadGameScreen = () => import('./GameScreen');
