# Mesa ASCII: instruções para o Claude

Mesa de RPG (D&D 5e/SRD 5.2) por turnos, P2P, renderizada em 3D (o estilo ASCII foi abandonado).
O dono trabalha neste projeto em **vários PCs**: o GitHub é a fonte da verdade e o
`HISTORICO.md` é a memória do projeto. Escreva sempre em **português do Brasil**.

## Ao começar
1. O hook `SessionStart` já roda `git pull --ff-only`. Se ele avisar falha, resolva antes de editar.
2. Leia `HISTORICO.md` (estado atual, decisões, próximos passos).
3. `npm install` se `node_modules` não existir. Dev: `npm run dev` → http://localhost:5173.

## Durante o trabalho
- Depois de cada mudança no jogo, rode `npm run build` (faz `tsc --noEmit` + `vite build`) sem erros.
- **Não faça commit nem push por conta própria.** As mudanças ficam só neste PC até o envio.

## Enviar para o GitHub: só quando o usuário pedir
Envie **apenas** quando o usuário pedir ("manda pro repo", "sobe", "faz o commit", "publica")
ou quando ele encerrar a sessão ("vamos encerrar por hoje", "por hoje é só", "vou parar",
"fecha o dia"). O hook `UserPromptSubmit` avisa quando detecta uma frase assim, mas siga a
intenção do usuário, não só as palavras. Nesse momento:
1. `npm run build` sem erros (se falhar, avise e não envie código quebrado).
2. Atualize o `HISTORICO.md` com tudo o que mudou desde o último envio:
   - uma entrada no **Diário** (data AAAA-MM-DD, o que mudou e por quê);
   - decisões novas em **Decisões**;
   - tire de **Próximos passos** o que foi feito e acrescente o que surgiu.
3. Commit em português, mensagem curta no imperativo, terminando com a linha de coautoria.
4. `git push`. Cada push na `main` republica o site https://herethere04.github.io/mesa-ascii/
   (confira com `gh run list -L 1`): os amigos jogam por esse link.
5. Responda com um resumo curto do que foi enviado. Se o push falhar (gh sem login, sem rede), avise.

Nunca commite: `node_modules/`, `dist/`, `.env*`, `.claude/settings.local.json`, `LDJ.md`, `GM.md`, `MM.md`, nem os vídeos
de referência que ficam na pasta-mãe (`../*.mp4`): são de terceiros e não entram no repositório.

## Livros de regras (D&D 5e 2014, em português)
- `LDJ.md` (Livro do Jogador), `GM.md` (Guia do Mestre) e `MM.md` (Manual dos Monstros) ficam na raiz e são a **base das regras** do jogo:
  criação de personagem, raças, classes, magias, PV, dano, combate, criaturas do bestiário. Consulte-os (com grep/trechos) antes de
  implementar ou corrigir qualquer regra.
- São material com direitos autorais: estão no `.gitignore` e **nunca** vão para o repositório público.
  Em cada PC, copie os arquivos para a raiz do projeto.
- Nos dados do jogo (`src/game/dnd/`), os textos são resumos próprios; não copie frases dos livros.

## Convenções do código
- `src/game/`: regras puras, sem DOM nem Three. O **host é autoritativo**: toda ação vira um
  `Intent` aplicado por `applyIntent` em `engine.ts`; clientes só enviam intents.
- `src/net/`: transporte (BroadcastChannel local, PeerJS online) e sessão (saves no localStorage).
- `src/render/`: Three.js. Todo material novo deve vir de `lit()`/`glow()` em `materials.ts`
  (eles escrevem o `gInfo` que o acabamento em `post.ts` lê: grade, marcas e névoa). Modelos procedurais ficam em `builders.ts`.
- `src/ui/`: React. Textos visíveis em português; estilo dark fantasy (variáveis em `style.css`).
- Personagens olham para +z; braço direito = `arms[1]` (lado −x) segura a arma; escudo em `elbows[0]`.
- Câmera: `panBy(direita, frente)`; setas/WASD já estão corretas, não inverter.

## Testando no painel do navegador
- rAF/timers ficam lentos quando o painel está oculto: use `computer wait` ou alterne de aba.
- `confirm()` é cancelado automaticamente: sobrescreva `window.confirm = () => true` para testar.
- Depois de HMR em `engine.ts`/`net/*`, recarregue as duas abas (mestre e jogador).
