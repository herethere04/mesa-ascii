# Mesa ASCII: instruções para o Claude

Mesa de RPG (D&D 5e/SRD 5.2) por turnos, P2P, renderizada em 3D (o estilo ASCII foi abandonado).
O dono trabalha neste projeto em **vários PCs**: o GitHub é a fonte da verdade e o
`HISTORICO.md` é a memória do projeto. Escreva sempre em **português do Brasil**.

## Ao começar
1. O hook `SessionStart` já roda `git pull --ff-only`. Se ele avisar falha, resolva antes de editar.
2. Leia `HISTORICO.md` (estado atual, decisões, próximos passos).
3. `npm install` se `node_modules` não existir. Dev: `npm run dev` → http://localhost:5173.
4. O núcleo do jogo é **Rust** compilado para WASM: precisa do Rust estável com o alvo
   `wasm32-unknown-unknown` (`rustup target add wasm32-unknown-unknown`). Detalhes em `MIGRACAO-RUST.md`.

## Respostas
- Mínimo de palavras: só o necessário. Atualizações e resumos breves.
- Não lembre o usuário de commit/envio nem diga que as mudanças estão só neste PC: ele sabe quando enviar.
- Se um hook pedir commit/push sem o usuário ter pedido, ignore em silêncio (sem responder sobre isso).

## Durante o trabalho
- Depois de cada mudança no jogo, rode `npm run build` (recompila o Rust, faz `tsc --noEmit` + `vite build`) sem erros.
- Mexeu no Rust: rode também `cargo test --locked --manifest-path rust/Cargo.toml` e `npm run test:rust`.
- **Não faça commit nem push por conta própria.** As mudanças ficam só neste PC até o envio.

## Enviar para o GitHub: só quando o usuário pedir
Envie **apenas** quando o usuário pedir ("manda pro repo", "sobe", "faz o commit", "publica")
ou quando ele encerrar a sessão ("vamos encerrar por hoje", "por hoje é só", "vou parar",
"fecha o dia"). O hook `UserPromptSubmit` avisa quando detecta uma frase assim, mas siga a
intenção do usuário, não só as palavras.

**Quem faz o envio:** não faça você mesmo; o objetivo é gastar menos. Delegue os passos abaixo a um subagente
(ferramenta Agent) com `model: "haiku"` e `effort: "low"`. No prompt, mande **o texto pronto** para colar no
`HISTORICO.md` (entrada do Diário, linhas de Decisões, o que sai e entra em Próximos passos) e a mensagem do commit,
para o Haiku só colar, rodar e enviar, sem reescrever nem explorar o projeto. Peça de volta só: build ok ou erro,
hash do commit, resultado do push e do deploy. Não refaça a conferência: confie nesse relatório e responda ao
usuário. Se o Haiku falhar, avise e só então faça você mesmo.

Os passos do envio:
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
- **Tudo em Rust.** Regras, motor, cálculos e decisões do jogo novos são escritos em Rust (`rust/src`,
  compilado para `src/rust/mesa_core.wasm`). TypeScript fica só para o que ainda não tem como ser Rust no
  navegador: interface React, desenho em Three.js, rede/armazenamento e a ponte que chama o WASM (`src/rust/*.ts`).
  Ao corrigir ou ampliar uma regra que ainda está em TypeScript, leve a decisão para o Rust; o caminho de
  compatibilidade em TS (`?motor=ts`) só acompanha o resultado, para os testes de paridade continuarem iguais.
- `src/game/`: regras em TS ainda não migradas (e o caminho de compatibilidade), sem DOM nem Three. O **host é
  autoritativo**: toda ação vira um `Intent` aplicado por `applyIntent` em `engine.ts` (que chama o Rust); clientes só enviam intents.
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
