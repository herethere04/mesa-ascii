# Mesa ASCII: instruções para o Claude

Mesa de RPG (D&D 5e/SRD 5.2) por turnos, P2P, renderizada em 3D com pós-processo ASCII.
O dono trabalha neste projeto em **vários PCs**: o GitHub é a fonte da verdade e o
`HISTORICO.md` é a memória do projeto. Escreva sempre em **português do Brasil**.

## Ao começar
1. O hook `SessionStart` já roda `git pull --ff-only`. Se ele avisar falha, resolva antes de editar.
2. Leia `HISTORICO.md` (estado atual, decisões, próximos passos).
3. `npm install` se `node_modules` não existir. Dev: `npm run dev` → http://localhost:5173.

## Ao terminar qualquer mudança no jogo (obrigatório)
1. `npm run build` (faz `tsc --noEmit` + `vite build`) sem erros.
2. Atualize o `HISTORICO.md`:
   - adicione uma entrada no **Diário** (data AAAA-MM-DD, o que mudou e por quê);
   - registre decisões novas em **Decisões**;
   - mova o que foi feito para fora de **Próximos passos** e acrescente o que surgiu.
3. Commit em português, mensagem curta no imperativo, terminando com a linha de coautoria.
4. `git push`. Cada push na `main` republica o site https://herethere04.github.io/mesa-ascii/
   (confira com `gh run list -L 1`). Não quebre a `main`: os amigos jogam por esse link. O hook `Stop` bloqueia o encerramento uma vez se houver mudança sem commit
   ou commit sem push. Se o push não for possível (gh sem login, sem rede), avise o usuário.

Nunca commite: `node_modules/`, `dist/`, `.env*`, `.claude/settings.local.json`, nem os vídeos
de referência que ficam na pasta-mãe (`../*.mp4`): são de terceiros e não entram no repositório.

## Convenções do código
- `src/game/`: regras puras, sem DOM nem Three. O **host é autoritativo**: toda ação vira um
  `Intent` aplicado por `applyIntent` em `engine.ts`; clientes só enviam intents.
- `src/net/`: transporte (BroadcastChannel local, PeerJS online) e sessão (saves no localStorage).
- `src/render/`: Three.js. Todo material novo deve vir de `lit()`/`glow()` em `materials.ts`
  (eles escrevem o `gInfo` que o passe ASCII lê). Modelos procedurais ficam em `builders.ts`.
- `src/ui/`: React. Textos visíveis em português; estilo dark fantasy (variáveis em `style.css`).
- Personagens olham para +z; braço direito = `arms[1]` (lado −x) segura a arma; escudo em `elbows[0]`.
- Câmera: `panBy(direita, frente)`; setas/WASD já estão corretas, não inverter.

## Testando no painel do navegador
- rAF/timers ficam lentos quando o painel está oculto: use `computer wait` ou alterne de aba.
- `confirm()` é cancelado automaticamente: sobrescreva `window.confirm = () => true` para testar.
- Depois de HMR em `engine.ts`/`net/*`, recarregue as duas abas (mestre e jogador).
