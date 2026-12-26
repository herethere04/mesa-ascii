# Mesa ASCII: histórico, decisões e próximos passos

> Memória viva do projeto. Atualize a cada mudança (veja `CLAUDE.md`).

## O que é
Uma mesa de RPG para jogar D&D com os amigos pelo navegador, em **3D** com clima **dark fantasy**
(começou como arte ASCII sobre 3D; o ASCII foi abandonado em 2026-12-10). Há miniaturas
procedurais, seis visuais em GLB para os jogadores e 41 miniaturas de Baróvia para o mestre, todas com esqueleto e animação. Por turnos: o **mestre** controla a cena, os NPCs e quem pode se
mexer; os **jogadores** controlam seus personagens. Sem servidor: conexão P2P.

## Onde jogar
**https://herethere04.github.io/mesa-ascii/**: o site oficial, que todo mundo abre.
Publicado pelo GitHub Pages; cada `git push` na `main` republica sozinho em ~1 min
(workflow `.github/workflows/deploy.yml`).

Para jogar com os amigos: o mestre abre a mesa em modo **Online** e manda o código da sala;
os jogadores clicam em "Jogador: entrar", colocam o código e o nome do personagem, também
em modo Online. A mesa só existe enquanto o navegador do mestre estiver aberto, e o save
fica no navegador do mestre (use exportar/importar `.json` para trocar de PC).

## Repositório
https://github.com/herethere04/mesa-ascii (público, branch `main`)

Em outro PC: `gh auth login --web`, depois `gh repo clone herethere04/mesa-ascii`, entrar na
pasta e abrir no Claude. Os hooks de `.claude/` fazem o pull ao abrir; para enviar o que foi
feito, diga "manda pro repo" ou "vamos encerrar por hoje".

## Como rodar
```powershell
npm install
npm run dev        # http://localhost:5173
npm run build      # checagem de tipos + build de produção em dist/
```
- **Local**: abra a mesa como Mestre em modo Local e entre como Jogador em outra aba do mesmo PC.
- **Online**: Mestre abre em modo Online e passa o código da sala; jogadores entram pelo código
  (PeerJS, servidor de sinalização público).

## Funcionalidades (estado atual)
- Menu inicial só com **Mestre** e **Jogador**.
  - Mestre: suas campanhas (criar demonstração/em branco, importar, exportar, apagar) → mapa da
    campanha (mapa-múndi pintado com relevo e os lugares; arrastar reorganiza; criar lugar) → lugar
    (detalhes e planta baixa colorida, renomear) → abrir a mesa (código da sala, Local/Online).
  - Jogador: seu nome, seus personagens (biblioteca no navegador), criar personagem pelo Livro do
    Jogador (ficha completa), ver/editar a ficha, entrar numa mesa com o personagem e o código da sala.
    Cinco fichas de teste no 4º nível com as miniaturas próprias: Elfo Encapuzado (Ladino), Bardo Solar
    (Colégio da Bravura), Elfa Solar (Domínio da Luz), Guerreiro Costurado (Reborn) e Pistoleiro (Arquearia).
- Criador de personagem D&D 5e (2014): raça e sub-raça, classe com nível inicial 1–20 e multiclasse,
  subclasse, atributos (arranjo padrão, compra de pontos, 4d6), incrementos/talentos, antecedente,
  perícias e especialização, escolhas de classe (invocações, estilos...), equipamento inicial,
  truques e magias por classe, Arcana Mística; ficha completa e fluxograma de progressão 1–20.
  Dados em `src/game/dnd/` (12 classes, 9 raças, 13 antecedentes, 42 talentos, 361 magias).
- Cenas múltiplas, troca de cena pelo mestre; editor de mapa (pintar terreno, pôr props).
- Grade de D&D desenhada no chão (quadrados de 1,5 m), alcance, caminho e alvo destacados.
- Movimento controlado pelo mestre (liberar/travar quem anda); Shift = teleporte do mestre.
- Iniciativa rolada automaticamente, ordem de turno, "SUA VEZ", movimento e ação por turno.
- Ataques com rolagem, dano, morte, remoção da ordem de iniciativa, cadáver saqueável.
- Inventário numa janela no centro, no estilo The Witcher 3 (abas Inventário/Personagem com Q/E), com a foto do
  modelo 3D do personagem (equipamento atual): categorias,
  ordenação, grade com tamanho por tipo de item (1×1, 1×2, 1×3, 2×2), cartão com comparação ao equipado,
  arrastar para equipar, raridade por cor, ícones em `src/assets/itens/<id>.webp` (todos os 171 e a moeda de ouro; prompts em `ICONES.md`).
  Atualiza na hora ao equipar/guardar; descrição ao lado do item; enquanto aberto, só ele recebe mouse e teclado.
  Espaços de roupa: Torso, Mãos, Calças e Pés (mesmo tamanho). Item largado vira um saquinho no canto do quadrado.
  Arrastar de uma mão para a outra troca as armas; guardar um item abre a aba da categoria dele; X fecha a janela.
- Ficha do personagem (aba Personagem) como folha A4 de pergaminho (`ui/Ficha.tsx`): retrato, números, atributos,
  resistências e perícias (clique rola), ataques e equipamento com ícones, magia, traços, horror e edição do mestre.
  Ícones da interface em `src/assets/interface/<id>.webp` (prompts em `ICONES_INTERFACE.md`; sem a imagem, usa
  o ícone de um item parecido ou só o texto).
- Itens mágicos (`game/sintonia.ts`, `dnd/itens_magicos.ts`): espaços de Anel (2), Capa e Cinto embaixo do personagem
  no inventário; 18 itens do SRD (anéis de proteção/resistência, capas, cintos, amuletos, armas e escudo +1, Língua
  Flamejante). Sintonização pelas regras do Guia do Mestre: fica "aguardando" (⌛) e só conclui no próximo descanso
  curto ou longo dado pelo mestre; combate interrompe; máximo 3; pré-requisito de classe;
  acaba se o item sair das mãos ou o portador morrer. Criaturas do mestre se sintonizam na hora, com o mesmo limite. Antes de sintonizar o item vale como comum (propriedades
  riscadas no cartão, ícone apagado); depois somam CA, resistências, atributos fixos, bônus e dano extra.
- HUD do personagem embaixo na moldura desenhada pelo dono (`src/assets/hud/moldura.webp`): abas em placa
  na borda de cima, no máximo duas de cada lado do cristal: Ações e Magias à esquerda, Inventário à direita.
  Ações abre Atacar, Ação bônus, Automáticas e Outras ações (movimento, poderes de classe e de itens); quem não conjura não tem a aba Magias. Retrato redondo, nome, nível, barra de
  vida com coração e, à direita, "Condições e efeitos" (medo, veneno, concentração, maldição, exaustão...). O mestre
  tem o X pequeno para soltar o personagem. As opções abrem numa caixa acima das abas.
- Botões pequenos desenhados (`src/ui/botoes.tsx`: `CloseBtn` e `BackBtn`) em todas as janelas com fechar/voltar.
- Ícones das 361 magias (`src/assets/magias/<id>.webp`) no menu, na ficha e no criador; o `?` abre a página da
  magia com imagem grande, todos os dados, Conjurar e Voltar.
- Animação de conjuração para todas as magias (`render/spellfx.ts`, partículas na GPU): canalização na mão e o efeito
  pela forma (projétil, área, cone, linha, toque, cura, benefício, maldição, teleporte, runas) e pela cor do tipo de
  dano ou da escola. Passo Nebuloso e Porta Dimensional teleportam para a casa escolhida no mapa. 67 magias de
  efeito aplicam a mecânica (`EFFECTS` em `game/magia.ts`): Velocidade, Pele de Árvore, Invisibilidade, Nublar,
  resistências, PV temporários, Bruxaria/Marca do Caçador, Sono/Leque Cromático (soma de PV), Dissipar Magia,
  Restaurações, Revivificar/Ressurreição, Palavra de Poder Matar, destruições prontas para o próximo acerto.
  No total 313 das 361 mudam a mesa: áreas que ficam no mapa, invocações, transformações, controle; 48 são narradas.
- Ferramentas do mestre com imagens: terreno com amostra da textura real, objetos/baú/criatura com miniatura do
  próprio modelo 3D (`render/portrait.ts`); as opções da ferramenta abrem numa caixa ao lado.
- Telas de carregamento: no site (enquanto o jogo baixa), no menu com masmorra fixa, ao abrir a
  mesa e ao trocar de mapa; os shaders compilam em paralelo (`Renderer.warm`) com a tela coberta.
- Armas: proficiência pela classe e raça (sem ela, o ataque não soma o bônus de proficiência; aviso na barra e no
  inventário); Combater com Duas Armas (armas leves, ação bônus, sem atributo no dano) e talento Ambidestro
  (armas não leves e +1 na CA). A segunda arma aparece na mão esquerda do modelo.
- Carga (Livro do Jogador, em kg): capacidade For × 7,5 kg por tamanho, Aspecto do Urso, Força do Touro;
  regra da sala "Carga" (básica: acima da capacidade anda 1,5 m; variante: sobrecarregado −3 m e muito
  sobrecarregado −6 m com desvantagem; desligada). Pesos dos itens pelo livro.
- Baús e sacos com loot; NPCs a partir de modelos (aleatórios, monstros, chefes) com equipamento.
- Bestiário do mestre: 120 criaturas prontas (SRD 5.1 + horror gótico do Manual dos Monstros), busca,
  filtros (tipo, ND, horror gótico, só as minhas), editor completo (atributos, ataques, traços, ações,
  lendárias, resistências, visual, equipamento, saque, etiquetas) com sugestões pela tabela de ND do
  Guia do Mestre; duplicar, restaurar original, exportar/importar. Ataques do bloco valem no combate:
  dano extra rolado, teste de resistência do alvo rolado, resistências/imunidades aplicadas.
- Roubo com Prestidigitação (Sleight of Hand): sucesso transfere o item; falha é percebida e o
  mestre decide a reação (atacar, rolar iniciativa para quem quiser, etc.).
- Motor de regras SRD 5.2 + **regras da casa** configuráveis.
- Visual 3D: brilho (bloom) em fogo e magia, antisserrilhado FXAA, gradação dark fantasy, vinheta, luz de
  contorno, chão com relevo (pedra, grama, terra, tábuas), água e chão molhado refletindo luzes, borda do
  mapa sumindo no escuro, névoa de guerra com bordas suaves.
- Texturas reais (Poly Haven, CC0) no chão e nas paredes, grama 3D com vento, névoa rasteira que se arrasta,
  poeira no ar, chamas animadas com brasas subindo e pedras com musgo escaneadas (modelos .glb comprimidos).
- Clima: dia, crepúsculo, noite (lua cheia opcional = penumbra), masmorra; chuva (riscos, respingos no
  chão e relâmpagos ao ar livre).
- Luz e visão (Livro do Jogador): luz plena, penumbra e escuridão por cena, tochas/braseiros do cenário e
  luzes carregadas (tocha, lanterna, lâmpada, vela, Luz, Criar Chamas); sentidos por criatura (visão no
  escuro da raça, percepção às cegas, visão verdadeira, sentido sísmico do bestiário). Jogador vê só o que
  o personagem ativo enxerga (névoa de guerra sem memória, visão no escuro em cinza);
  atacar quem não se vê dá desvantagem e ser atacado por quem não se vê dá vantagem.
- Combate pela barra de ações do painel de baixo (Atacar, Truques, Magias, Ação bônus, Ações, Itens,
  Mãos): cada botão lista o que dá para usar agora e depois os alvos ao alcance. Magias no motor
  (ataque, resistência, cura, área, espaços, truques que escalam, concentração), ação bônus (poção,
  segunda arma, Retomar o Fôlego, Ação Ardilosa, magias bônus), Disparada/Desengajar/Esquivar/Esconder,
  ataque de oportunidade, Ataque Extra, estilos de luta, escolher o que vai em cada mão, descanso.
- Câmera: jogador com câmera fixa que segue o próprio personagem (só zoom); mestre com câmera livre e
  opção "ver pela visão do selecionado".
- Campanha de horror gótico (regras em `Curse_of_Strahd.md`, fora do repositório): subclasse da mesa
  Mestre do Tabuleiro (feiticeiro, peças de xadrez, saltos e Xeque-Mate), Colégio dos Espíritos e patrono
  Morto-vivo, linhagens Dhampir/Hexblood/Reborn, 8 Dons Sombrios, antecedentes Assombrado e Investigador,
  tabelas de horror, Sementes de Medo, itens mágicos da campanha e menu "Horror" do mestre (estresse,
  exaustão, Teste de Medo, névoa mortal, maldições, leitura das cartas).
- **Vallaki em escala real** (Cena → nova cena): 764×432 casas de 1,5 m, quase 300 construções em que dá para entrar, com andares,
  sótãos e porões, feira, cemitério, campos e paliçada. Dia, entardecer e noite próprios.
- HUD: clicar numa condição ou efeito abre uma caixa com o que ele faz, até quando dura e a causa (`src/ui/Efeitos.tsx`).

## Arquitetura
```
src/game/    regras puras: types, engine (applyIntent), rules, dice, grid, items, templates, demo
src/net/     transport (BroadcastChannel | PeerJS) e session (host/join, saves)
src/render/  Renderer (Three.js, câmera, animação), builders (modelos procedurais),
             materials (MRT: cor + gInfo), post (acabamento: bloom, grade, névoa, chuva, FXAA),
             glyphs (ids de material)
rust/src/vallaki.rs  a cidade inteira (pisos, casas, andares, móveis); traçado em dados.rs, plantas especiais em planos.rs
src/render/town/     desenho da cidade: lotes em dois níveis de detalhe, fachadas, catedral, interiores, árvores
src/game/mapas.ts    mapas prontos: a cena guarda só o nome do mapa e as casas que mudaram
src/ui/      React: Menu, GameScreen, Hud, Modals, controller, hooks
src/store.ts estado da aplicação (pequeno store com useSyncExternalStore)
```
Fluxo: cliente gera `Intent` → envia ao host → `applyIntent` valida pelas regras → host
transmite o novo `GameState` → todos re-renderizam.

## Decisões

- A Espada Colossal é um montante próprio com o GLB do Hyper3D. O motor exige os dois espaços vazios para empunhá-la e bloqueia outros itens de mão até guardá-la. A animação mantém as duas mãos no mesmo cabo.
| Data | Decisão | Por quê |
|---|---|---|
| 2026-12-26 | No modo streaming só aparece a vida dos personagens dos jogadores, sem exceção (nem companheiros nem NPCs) | Pedido do dono; e uma regra única evita esquecer algum painel. |
| 2026-12-26 | Pano da cidade é feito no material, sem textura nova | Fica no padrão das casas sem pesar no carregamento. |
| 2026-12-26 | Arma +1 usa o modelo da comum com runas gravadas pelo material, sem arquivo próprio | Pedido do dono: é a mesma espada que ficou mágica; e não pesa no carregamento. |
| 2026-12-26 | Escudo +1 e Língua Flamejante ficam diferentes do ícone (sem a águia; sem a caveira e a fita) | O dono preferiu os modelos assim. |
| 2026-12-26 | Dentro de casa não há sol, só uma penumbra e as luzes do cômodo, mesmo com a casa aberta para ver por dentro | O jogador vê através da parede, mas a luz não atravessa. |
| 2026-12-26 | Vallaki é gerada em Rust, sempre igual, a partir do traçado do mapa; nada dela vai para o save nem para a rede, só as casas que mudaram | Mapa enorme sem pesar na memória, no save nem na conexão. |
| 2026-12-26 | Andares de cima, sótãos e porões ficam na mesma grade, numa faixa abaixo do mapa; só a escada os liga | Caminho, visão, alcance e magias valem dentro das casas sem regra nova. |
| 2026-12-26 | Igreja de Vallaki: por fora, catedral gótica em toda a volta, com sóis nos vitrais e telhado cinza; por dentro, a planta de referência | Pedido do dono. |
| 2026-12-26 | Por dentro, as casas têm as medidas do kit; mansão (24×14) e igreja (27×39) seguem as plantas, maiores que o kit | As plantas de referência não cabem nas medidas do kit. |
| 2026-12-26 | A cidade tem relevo e texturas próprios; o relevo da masmorra não muda | Pedido do dono: específico, com os mesmos métodos. |
| 2026-12-24 | Figuras prontas não trazem arma colada na mão: a arma é item da bolsa e só aparece equipada. Cajado, bengala, brinquedo e orbe são parte do personagem | Pedido do dono. |
| 2026-12-20 | À distância vale só o alcance da ficha (sem alcance longo) e o alvo precisa estar à vista, dentro da visão clara de quem ataca | Pedido do dono, para armas e magias. Quem decide é o Rust (`distant_target`); o toque dispensa a visão. |
| 2026-12-20 | Com combate em andamento, quem ataca ou é alvo de magia hostil fora da iniciativa rola e entra | Pedido do dono (o atacado entra); quem ataca de fora também entra para não atacar livre. Rust: `joins_combat`. |
| 2026-12-20 | Salvaguardas contra a morte para quem cai a 0 PV (PJs; NPCs só se "NPC morre com 0 PV" estiver desligado, e ela vem ligada) | Livro do Jogador: rolagem automática no começo do turno, dano caído conta falha, dano maciço mata. Rust: `death_save`, `death_hit`. |
| 2026-12-20 | Magia de ataque que erra não gasta o espaço (nem o uso grátis); a ação é gasta | Pedido do dono. Magias de resistência gastam como antes. Rust: `slot_spent`. |
| 2026-12-20 | Modo streaming do mestre (olho na barra de cima) | Pedido do dono: a tela fica como a dos jogadores (visão somada do grupo, só com a vida dos personagens dos jogadores e sem rolagens secretas); os controles do mestre continuam. |
| 2026-12-18 | CA dos monstros secreta para os jogadores até o primeiro ataque que a alcança (escudo com "?" que quebra) | Pedido do dono. Vale por criatura (`acKnown`): todo monstro novo começa secreto. O mestre sempre vê o número. Quem decide é o Rust (`ac_secret`). |
| 2026-12-18 | Jogadores só veem a vida de personagens de jogadores | Pedido do dono. Barras no mapa, iniciativa, lista de alvos e ajustes de PV do mestre (registro secreto) escondem a vida dos monstros. |
| 2026-12-18 | Clique fora da janela de Ações/Magias só fecha a janela | Antes o clique chegava ao tabuleiro e o personagem andava. |
| 2026-12-18 | Lista de alvos do ataque com arma só tem quem o atacante enxerga | Pedido do dono: linha de visão e luz (`canSee`). |
| 2026-12-17 | Visão clara num círculo em volta do personagem; além dele, penumbra cada vez mais escura | Pedido do dono. O alcance vem da ficha (`senses.sight`, editável pelo mestre); sem ele, o maior sentido, no mínimo 18 m. Só muda o desenho (shader), não as regras de ver. |
| 2026-12-17 | Flanqueamento como regra da casa ligada por padrão: 2+ adversários em volta do alvo dão vantagem a quem ataca corpo a corpo colado nele | Pedido do dono; vale para jogadores e inimigos. À distância não conta. |
| 2026-12-17 | Arma arremessada: no acerto vai para o inventário do alvo, no erro se perde; a mão saca outra igual da mochila | Pedido do dono; dá para recuperar a arma saqueando ou furtando o alvo. |
| 2026-12-17 | Jogador sem personagem na mesa vê "Fora da mesa" com Voltar à mesa (recria pela ficha) ou Sair | Antes a tela ficava preta sem saída quando o mestre retirava o personagem. |
| 2026-12-17 | Masmorra 3D fixa no menu | O menu desenha um cenário simples sem carregar a campanha. A cena só aparece após o primeiro quadro real. |
| 2026-12-03 | Vite + React + TypeScript + Three.js + PeerJS | Roda no navegador, sem instalar nada; P2P dispensa servidor pago. |
| 2026-12-03 | Host autoritativo | Evita trapaça e conflito de estado: só o mestre aplica regras. |
| 2026-12-03 | ASCII como pós-processo sobre 3D real (MRT) | Cada material escreve normal + id + flags; o shader escolhe o "alfabeto" por superfície, como nos vídeos. |
| 2026-12-03 | Modelos 100% procedurais (lathe, extrude, tube) | Sem assets de terceiros, leve, e combina com a estilização ASCII. |
| 2026-12-03 | Regras SRD 5.2 + regras da casa | SRD é licença aberta; regras da casa permitem o jeito do grupo. |
| 2026-12-03 | Roubo decidido pelo mestre na falha | Mantém o mestre no controle da narrativa. |
| 2026-12-03 | Paleta dark fantasy (pretos quentes, ouro velho, vermelho sangue, serifa) | Pedido do dono: tudo em dark fantasy. |
| 2026-12-03 | Criaturas com flag 128 no gInfo | O passe ASCII dá halo/contorno e as destaca do chão. |
| 2026-12-03 | Câmera: setas/WASD movem na direção da tela | Antes estavam invertidas. |
| 2026-12-03 | Repositório público no GitHub + hooks de sincronia | Dono trabalha em vários PCs. |
| 2026-12-04 | Commit/push só quando o dono pedir ou encerrar a sessão ("vamos encerrar por hoje") | Evita commits a cada ajuste e republicar o site no meio do trabalho. Hook `UserPromptSubmit` detecta a frase; o hook `Stop` que cobrava push foi removido. |
| 2026-12-04 | Menu dividido em Mestre (campanha > mapa > lugar > mesa) e Jogador (personagens > entrar) | Pedido do dono: cada papel vê só o que é dele. |
| 2026-12-04 | Lugares (cenas) têm posição no mapa da campanha (`SceneData.mapPos`, opcional) | Mapa visual da campanha; saves antigos ganham posição automática. |
| 2026-12-04 | Personagens do jogador numa biblioteca local (`src/net/characters.ts`) | Primeiro passo para personagem persistente; o criador de ficha completo virá depois. |
| 2026-12-04 | Regras de criação de personagem pelo Livro do Jogador 2014 em PT-BR (`LDJ.md`, `GM.md` na raiz) | Pedido do dono. Os livros têm direitos autorais: ficam no `.gitignore`, e os dados do jogo usam resumos próprios. |
| 2026-12-04 | Ficha (`CharacterSheet` v2) separada da peça na mesa; `sheetToCreature` converte ao entrar | A ficha é persistente e editável; a peça é só o estado da partida. Fichas v1 migram sozinhas. |
| 2026-12-04 | Nível inicial e multiclasse no criador; subir de nível em jogo é decisão do mestre | O grupo já tem mesa em andamento no 3º nível; o mestre decide quem sobe no fim da sessão. |
| 2026-12-04 | Pré-requisitos de multiclasse viram pendência, com opção "ignorar (regra da casa)" | Segue o livro, mas o mestre pode liberar. |
| 2026-12-05 | Bestiário: embutidas no código + alterações/criações do mestre no `localStorage` (`mesa-bestiary`); mesmo id substitui a embutida | O mestre edita à vontade e pode restaurar a original; exporta/importa para levar a outro PC. |
| 2026-12-05 | `dm.spawn` leva o `MonsterDef` inteiro e a peça guarda uma cópia (`stat`) | O motor é puro e não lê o navegador do mestre; a peça segue igual mesmo se a criatura for editada depois. |
| 2026-12-05 | Números do SRD 5.1 (CC-BY-4.0, crédito em `CREDITOS.md`) e do Manual dos Monstros; textos sempre resumos próprios; `MM.md` fora do repositório | Licença aberta onde existe; o livro tem direitos autorais. Onde o MM em português diverge do inglês, vale o português. |
| 2026-12-05 | Dano extra "+XdY de tipo" e "CD N Atr" no ataque são rolados pelo motor (metade / só se falhar); outros efeitos ficam em texto para o mestre | Automatiza o comum sem tentar codificar todo efeito. |
| 2026-12-06 | Câmera do jogador fixa (diagonal, segue o personagem, só zoom); mestre livre | Pedido do dono, no estilo dos vídeos de referência. |
| 2026-12-06 | Visão calculada no cliente a partir do estado (`src/game/vision.ts`), névoa aplicada no passe ASCII pela profundidade | O host continua autoritativo nas regras (vantagem/desvantagem); a névoa cobre chão, paredes e objetos de uma vez. Os clientes recebem o estado inteiro (não é proteção contra trapaça). |
| 2026-12-06 | Noite e masmorra = escuridão; personagens só têm luz se acenderem algo | Segue o Livro do Jogador; antes todo jogador "carregava" uma luz à noite. |
| 2026-12-06 | Luzes da cena com contagem estável (apagadas = intensidade 0) | Mudar o número de luzes recompila todos os shaders do Three.js e causava travadas. |
| 2026-12-06 | Névoa e grade aplicadas no mesmo passe final para ASCII e 3D | Um só lugar para as regras de visão; o modo 3D mostra o mesmo que o ASCII. |
| 2026-12-06 | Câmera do jogador gira e inclina com o direito, sempre presa ao personagem; mestre arrasta o mapa com o esquerdo e gira/inclina com o direito | Pedido do dono. O jogador não leva a câmera para longe do personagem. |
| 2026-12-07 | Personagens prontos (3º nível) entram uma vez na biblioteca de todo jogador | Pedido do dono, para testar sem criar ficha; apagáveis e reponíveis. |
| 2026-12-08 | Eventos do motor passam por uma fila de apresentação; a tela congela o estado anterior enquanto o dado rola | O resultado não pode aparecer antes do dado parar; o motor continua instantâneo e autoritativo. |
| 2026-12-08 | Durante o combate, jogador fora da iniciativa não anda | Evita gente andando livre no meio do combate; o mestre põe na iniciativa. |
| 2026-12-08 | Clique do mestre: adversário da criatura selecionada abre ações; aliado troca a seleção | O mestre ataca com monstros sem perder o controle, e ainda troca rápido entre monstros do mesmo lado. |
| 2026-12-08 | Beber poção é ação bônus (SRD 5.2); regra da casa volta para ação (Livro do Jogador 2014) | Pedido do dono por poção na ação bônus; o SRD 5.2 já faz assim. |
| 2026-12-08 | Magias resolvidas pelo motor a partir dos campos de `SpellDef` (ataque, resistência, dano, cura, área); as só descritivas vão para o registro e o mestre aplica | Cobre a maioria das magias de combate sem código por magia; efeitos contínuos aplicam uma vez ao conjurar. |
| 2026-12-08 | Ataque de oportunidade automático com a reação de quem é deixado para trás; Desengajar evita; regra da casa desliga | Pedido do dono; resolver na hora evita o mestre ter que lembrar e não trava o turno. |
| 2026-12-08 | Painel do mestre em botões com as opções abrindo ao lado | Pedido do dono; ocupa menos a tela e mostra o estado de cada seção no botão. |
| 2026-12-08 | Arma arremessada vai para o chão ao lado do alvo (saco "Itens no chão") | (Substituída em 2026-12-17: acerto = fica com o alvo, erro = perdida.) Segue a regra de que a arma sai da mão; recuperar é saquear o chão, sem mecânica nova. |
| 2026-12-08 | Criaturas do mestre seguem a mesma economia de turno dos jogadores | Pedido do dono: o monstro faz só o que a ficha permite. |
| 2026-12-08 | Ataques Múltiplos contam a quantidade pelo texto do bloco, sem conferir quais ataques | Cobre todo o bestiário sem campo novo; a combinação (mordida + garras) fica com o mestre. |
| 2026-12-09 | Mestre do Tabuleiro com 2 pontos de feitiçaria no 1º nível; promoção dura 10 turnos de quem promove; Xeque-Mate volta em 7 rodadas | O homebrew não dá pontos no 1º nível e sem eles a subclasse não faz nada; tempos em rodadas cabem no motor de turnos. |
| 2026-12-09 | Ameaça das peças bloqueada por paredes, não por criaturas; saltos não gastam deslocamento | Leitura mais simples e generosa do homebrew; fica fácil de ver no mapa. |
| 2026-12-09 | Névoa mortal marcada pelo mestre por criatura (não é área no mapa) | A névoa cerca o domínio inteiro; quem decide quem está nela é o mestre. |
| 2026-12-09 | Regras da campanha (magia do domínio, Toque da Morte banido, estresse, névoa) como regras da sala, ligadas por padrão | Seguem o md da mesa, mas podem ser desligadas em outras campanhas. |
| 2026-12-09 | Dados de Ravenloft em resumo próprio e sem nomes próprios da aventura | Material com direitos autorais e repositório público. |
| 2026-12-16 | Moedas dadas pelo mestre viram po na bolsa, sem guardar cada tipo de moeda | O jogo já guarda o dinheiro só em po; separar por moeda mudaria a ficha e os saves. |
| 2026-12-16 | Ordem do glossário por força fica na interface (TS) | É só a ordem da lista, não muda nenhuma regra. |
| 2026-12-16 | Um renderizador (contexto WebGL) só para o menu e a mesa; shaders guardados entre cenas | Compilar tudo duas vezes travava o navegador na primeira visita (compilação de shader no Chrome/Windows). |
| 2026-12-16 | Quem abre um baú fechado espera a animação (`chestfx::REVEAL`, 3,4 s) antes da janela de saque | Pedido do dono: a pessoa fica parada vendo o baú abrir e só depois aparecem as opções. |
| 2026-12-16 | Sintonização só conclui no descanso curto ou longo do mestre (sem relógio) | O relógio de 1 s = 1 min fazia "uma hora" passar em 60 s reais; o dono escolheu só com descanso. |
| 2026-12-16 | Efeitos visuais (impacto, golpe, baú, magias, relevo) com linha do tempo e cálculos em Rust; TS só desenha | Regra "tudo em Rust"; o TS copia matrizes, cores e posições do buffer. |
| 2026-12-16 | Golpe animado por quadros-chave com cinemática inversa no Rust; o rastro é a ponta real da arma | Pedido do dono: o braço tem de seguir o corte; a pausa e o tremor caem quando a lâmina passa no alvo. |
| 2026-12-16 | Criatura sem mão não faz golpe com arma (continua o avanço simples) | Decisão do dono. |
| 2026-12-16 | A base da magia de terra vira biblioteca de formas e materiais (`TABLE` em `earthfx.rs`); as demais magias de dano usam camadas por elemento (`spellhit.rs`) | O dono quer a magia de terra como base para magias parecidas e as camadas do vídeo em todas. |
| 2026-12-16 | Relevo (POM) em todas as superfícies menos a água, com qualidade 0–3 ajustada pelo Rust; nível 0 tira o código do shader | "Esse parallax é em TUDO"; em máquina lenta o jogo precisa ficar tão leve quanto antes. |
| 2026-12-16 | Regras, cálculos e decisões novas sempre em Rust; TS só interface, render, rede e a ponte do WASM | Pedido do dono, depois da migração do núcleo para Rust. |
| 2026-12-16 | Item que o mestre guarda num baú não aparece no registro | O conteúdo do baú é surpresa para os jogadores. |
| 2026-12-10 | Inventário no estilo The Witcher 3, em grade com tamanho por tipo de item | Pedido do dono; o tamanho padrão por tipo dispensa configurar item a item. |
| 2026-12-10 | Carga pelo Livro do Jogador em kg, como regra da sala (básica por padrão) | A variante pesa demais para a mesa casual; fica como opção. |
| 2026-12-10 | Ícones de itens gerados por outra IA a partir de `ICONES.md`; sem arquivo, fica o glifo | O jogo funciona sem as imagens e cada ícone entra só soltando o PNG na pasta. |
| 2026-12-10 | Fim do ASCII: só 3D, com acabamento próprio em `post.ts` | Pedido do dono; os modelos definitivos virão do Tripo. O MRT/gInfo continua para a grade, as marcas e a névoa. |
| 2026-12-10 | FXAA em vez de MSAA | A média das amostras estragaria as flags do gInfo (chão, alcance, alvo). |
| 2026-12-10 | Materiais transparentes escrevem gInfo com alfa 0 | A mistura mantém o gInfo de baixo, sem sujar a grade. |
| 2026-12-10 | Chuva desenhada no acabamento (riscos na tela, respingos pelo chão reconstruído) | Sem partículas na cena e sem mexer no gInfo. |
| 2026-12-10 | Personagens prontos novos entram sozinhos na biblioteca (lista de ids já oferecidos) | Quem já tinha os três primeiros recebe o mago sem apagar nada; um pronto apagado não volta. |
| 2026-12-10 | Nome "Mesa Sombria"; endereço e repositório continuam `mesa-ascii` | Sem ASCII o nome antigo não fazia sentido; trocar a URL quebraria o link já passado aos amigos. |
| 2026-12-10 | Texturas e modelos prontos do Poly Haven (CC0), comprimidos e com reserva procedural | Visual realista sem custo de licença; arquivos pequenos (texturas em pilha, .glb com meshopt); o jogo funciona antes de carregarem. |
| 2026-12-10 | Materiais de modelos .glb passam por `adopt()` em `materials.ts` | Assim escrevem o gInfo como `lit()`: grade, marcas e névoa continuam certas sobre eles. |
| 2026-12-10 | O nível de luz das regras manda no brilho da tela | A luz 3D sozinha não bate com as regras; clarear por quadrado garante que o que a ficha diz que se vê aparece. |
| 2026-12-10 | Câmera do jogador: só gira na horizontal e dá zoom (inclinação fixa) | Pedido do dono; substitui a decisão de 2026-12-06 que deixava o jogador inclinar. |
| 2026-12-10 | Ícones em `.webp` na `main`, originais num branch à parte | Os PNGs somavam 255 MB; o site e o repositório ficam leves e os originais não se perdem. |
| 2026-12-10 | Câmera do jogador: inclinação limitada (~10°) e um eixo por arrasto | Pedido do dono; substitui a inclinação fixa da mesma data. |
| 2026-12-10 | Proficiência com armas guardada na peça (`weaponProfs`); sem a lista, conta como proficiente | Monstros e mesas antigas continuam funcionando; PJs ganham a lista pela ficha ou pela migração. |
| 2026-12-10 | Saves antigos atualizados ao abrir a mesa (`migrar.ts`) e na volta do jogador | Evita recriar personagens à mão e perder PV, itens e posição. |
| 2026-12-10 | Inventário aberto bloqueia o resto da tela | Pedido do dono: cliques no mapa por engano moviam ou selecionavam peças. |
| 2026-12-10 | Ícones de item num só módulo (`ui/icones.tsx`), usados em todas as telas | Antes cada tela mostrava o glifo e parecia que faltavam ícones que já existiam. |
| 2026-12-10 | Véu "acendendo as tochas…" até texturas e modelos carregarem (máx. 20 s) | Sem ele o mapa aparecia primeiro com a reserva procedural e parecia feio; texturas tentam de novo até 3 vezes. |
| 2026-12-10 | Câmera do jogador: inclinação de ~32° a ~80° | Pedido do dono: o ângulo vertical estava curto demais; substitui o limite de ~10° da mesma data. |
| 2026-12-10 | Montar a cena só depois que o véu de carregamento aparece, e compilar shaders com `compileAsync` antes de desenhar | Criar a cena e compilar shaders trava a página; com o véu já na tela a espera não parece travamento. |
| 2026-12-10 | Ficha do personagem em folha A4 clara de pergaminho, fonte serifada e marcadores desenhados | Pedido do dono: parecer uma ficha de verdade e tirar o que lembrava o ASCII. |
| 2026-12-10 | Ícones da interface com reserva no ícone de um item parecido | A ficha já fica ilustrada hoje; cada ícone próprio entra só soltando o arquivo na pasta. |
| 2026-12-10 | Inventário mantém os símbolos (✦ ⚔ ⛨ ⚗ ❖, ✚, ⚖); as imagens no lugar do ASCII ficam nas Ferramentas do mestre | Pedido do dono: gostava dos símbolos do inventário. |
| 2026-12-10 | Miniaturas das Ferramentas feitas dos modelos 3D e das texturas do jogo, não de ícones desenhados | Ficam sempre iguais ao que aparece no mapa e não precisam de arquivo novo. |
| 2026-12-10 | Sintonização por tempo real acelerado ou descanso, o que vier primeiro | Dá a sensação de "carregar" sem travar a mesa; o mestre ainda encerra na hora com um descanso, como no livro. |
| 2026-12-11 | No palco do dano, o total rolado e o dano final de cada alvo aparecem separados | O jogador confere a soma dos dados e entende por que o alvo perdeu menos (metade, resistência, imunidade). |
| 2026-12-11 | Animação do golpe/magia toca depois dos dados, e a vida cai só depois do impacto | Antes tudo acontecia junto e não dava para ver o que aconteceu; agora a mesa lê o dado, vê o golpe e depois o dano. |
| 2026-12-11 | Câmera do jogador troca de eixo no meio do arrasto, mas nunca gira e inclina juntos | Mantém o controle simples de um eixo só, sem obrigar a soltar o botão para mudar de movimento. |
| 2026-12-11 | Magias utilitárias viram efeitos com condição visível (`EFFECTS`), o resto fica com o mestre | Dá retorno na mesa sem implementar 361 regras; invocações, adivinhações e muralhas continuam narradas. |
| 2026-12-11 | Ícones de magia em webp 256 px no jogo; originais fora do jogo | 256 px fica nítido na página da magia e soma só ~6 MB; as PNGs de 1024 px (647 MB) não precisam ir no site. |
| 2026-12-18 | Destruição Divina escolhida antes de rolar, gasta só no acerto | O host aplica tudo numa intenção; perguntar depois do acerto exigiria uma pausa no meio do ataque. Errar não custa o espaço. |
| 2026-12-17 | HUD com moldura vazia e peças separadas (abas, X, voltar, ícones redondos) | Cada peça é uma imagem própria em `src/assets/hud/`; o React decide quais abas aparecem (sem Magias para quem não conjura). Substitui as molduras com as abas pintadas. |
| 2026-12-17 | Condições e efeitos no lugar das mãos no HUD | O que está nas mãos já aparece em Ataque e no inventário; o estado do personagem (medo, veneno, concentração) importa mais durante o turno. |
| 2026-12-10 | HUD em cima de uma imagem com áreas clicáveis por porcentagem (substituída em 2026-12-17) | A arte do dono fica intacta; abas, retrato e mãos são botões transparentes posicionados sobre ela e escalam juntos. |
| 2026-12-20 | Crítico padrão = dano máximo dos dados + rolagem normal; dados em dobro só como regra da casa | Pedido do dono: o crítico fica mais forte e previsível. Todos os dados do golpe seguem a mesma regra. |
| 2026-12-20 | Ajuda dá PV temporários ligados à magia, não PV máximos | Pedido do dono: o +5 aparece separado (dourado) e some com o dano ou no fim da magia. Difere do livro de propósito. |
| 2026-12-20 | ~~Envio ao GitHub delegado ao Haiku~~ (desfeito no mesmo dia, a pedido do dono) | O envio voltou a ser feito direto. |
| 2026-12-20 | Ataques e magias só pela barra de Ações; o menu de clique fica com furto e utilidades | Pedido do dono: um lugar só para atacar, com a lista filtrada por alcance e visão. |
| 2026-12-20 | Alvo fora da visão não aparece na lista (sem o ataque às cegas com desvantagem do livro) | Pedido do dono: só se ataca quem se vê. |
| 2026-12-20 | Alvo flanqueado anula só a desvantagem do alcance longo | Regra da casa pedida pelo dono para o tiro de apoio ao corpo a corpo. |
| 2026-12-20 | Foto do HUD recortada no navegador e guardada como webp 256 px na ficha | Limite de 500 KB no arquivo, mas o que vai para o save e a rede fica com poucos KB. |
| 2026-12-20 | CA secreta vale também na tela do mestre | Pedido do dono: a tela do mestre fica igual à dos jogadores até o escudo quebrar. |
| 2026-12-20 | O anfitrião manda a cada jogador uma cópia filtrada do estado (`visibleStateFor`) | Segredos do mestre, baús fechados, fichas de monstros e chaves de outros jogadores não chegam ao navegador do jogador. |
| 2026-12-20 | Movimento fora de combate é livre, limitado só pela trava do mestre (e em combate pelo turno) | Pedido do dono; o clique de andar usa o estado atual mesmo com a tela segurada nos dados. |
| 2026-12-04 | Site no GitHub Pages (build com `base: /mesa-ascii/`) | Amigos jogam só abrindo um link, sem instalar nada; grátis. |
| 2026-12-14 | Calcular oclusão e feixes de luz em meia resolução e reutilizar o mapa de sombras | Reduz o número de amostras e mantém os contornos das miniaturas com um filtro por profundidade. |
| 2026-12-15 | Migrar por etapas em `migracao-rust`, com WebAssembly na partida e wgpu em cena separada | Preservar as campanhas e o visual até comprovar a paridade e o ganho de desempenho. |
| 2026-12-22 | 12 luzes pontuais fixas na cena (`lightpool.ts`); tochas, magias e auras só emprestam posição e cor às mais próximas | Mudar a quantidade de luzes recompilava todos os shaders e parava a mesa por segundos. |
| 2026-12-22 | Tela de carregamento monta uma peça de cada modelo (`showroom.ts`) e baixa todos os ícones e retratos | Pedido do dono: tudo carregado antes, para a partida não travar. A tela demora mais e o jogo fica liso. |
| 2026-12-22 | Atravessar a casa de um aliado custa o dobro e não dá para parar nela; caído não bebe poção sozinho | Livro do Jogador; o dono não tinha decidido nada sobre isso. |
| 2026-12-22 | Relevo só troca de variante sob o véu; sombra refeita a cada 2 quadros; texturas dos GLB em 2048 px | Mesma imagem com metade do custo de sombra e sem recompilar no meio do jogo. |
| 2026-12-23 | Toda magia com mecânica clara age na mesa; só o que é pura história fica narrado | Pedido do dono: nada só em texto. Substitui a decisão de 2026-12-11 sobre magias utilitárias. |
| 2026-12-23 | Blocos de monstros são lidos do texto (`dnd/bloco.ts`), sem segunda tabela | Uma criatura criada no editor também ganha sopro, recarga e ações lendárias. |
| 2026-12-23 | Cargas de itens voltam todas no descanso longo; maço de munição vale 20 tiros e virote de prata só sai contra quem teme prata | Menos contas na mesa. |
| 2026-12-23 | Descanso curto gasta dados de vida sozinho enquanto a cura média couber no que falta | Evita uma janela por jogador; sobra dado para depois. |
| 2026-12-23 | Exaustão 6 mata; arma versátil sem nada na outra mão usa o dado maior e vale para Armas Grandes; armadura sem proficiência atrapalha | Livro do Jogador; o dono não tinha decidido nada sobre isso. |
| 2026-12-24 | Interface "Ferro e Rubi": molduras, cores e texturas tiradas da arte do HUD, pele separada em `src/tema.css` | Escolha do dono; o HUD desenhado e o resto da interface pareciam de jogos diferentes. |
| 2026-12-24 | Fontes Alegreya (OFL) e ícones do game-icons.net (CC BY 3.0) guardados no repositório | Não dependem da internet nem das fontes de cada PC. |
| 2026-12-17 | Miniaturas GLB selecionáveis como parte da aparência | Conserva os cálculos em Rust e usa o mesmo movimento, equipamento e iluminação das figuras do tabuleiro. |
| 2026-12-25 | Criaturas do mestre se sintonizam na hora, com o mesmo limite de 3 | Escolha do dono: só o tempo de espera não faz sentido para monstro. |
| 2026-12-25 | Os GLB de item no repositório são os já polidos e compactados; os originais ficam no commit `5cb3493` (personagens e armas solares, em `d588ddf`) | Um arquivo polido não passa de novo pelo polimento: para mudar medidas, parte-se do original. |
| 2026-12-24 | Modelo de item é achado pelo id do arquivo, com ponta em +Y, frente em +Z e origem no punho; as versões +1 usam o da comum | Dá para entregar aos poucos e sem mexer em código. |
| 2026-12-24 | A CA da ficha do bestiário já inclui o escudo da ficha; trocar o escudo muda só a diferença. Armadura equipada continua sem mudar a CA dela | Não conta duas vezes; a armadura natural ou vestida já está no número da ficha. |

- **Efeitos e movimento** — Pré-calcular no desenvolvimento os dados do ozz-animation, FastNoise Lite, Material Maker e meshoptimizer. O Three.js reproduz os movimentos, texturas e partículas no navegador. Os projetos e as licenças estão listados em `public/Creditos-3D.txt`.
- **Qualidade automática** — Ajustar somente os alvos internos 3D, mantendo interface e texto na resolução da tela. A resolução volta gradualmente depois de vários intervalos rápidos.
- **Figuras de Baróvia leves** — 60 mil triângulos e textura de 1024 px por figura: a mesa precisa aguentar dezenas delas, e de perto não se nota diferença.
- **Um GLB por miniatura de Baróvia** — malha leve, esqueleto e dados do corpo (`extras.rig`) no mesmo arquivo, com Meshopt e WebP de 1024 px. Os originais (353 MB) ficam só no histórico do git, no commit `93299ab`.
- **Ficha das miniaturas de Baróvia vem do bestiário** — `base` em `visuals.ts` aponta para um bloco de `BUILTIN_MONSTER`; nada de ficha à parte para manter.
- **Tudo o que chega de outro navegador é suspeito** — a ficha passa por `limpar.ts`, o pedido por `forged` e o anfitrião nunca cai por causa de um pacote. Foto só embutida: um endereço faria cada jogador buscar a imagem fora da mesa.
- **Saída do Rust com tamanho próprio usa `reply()`** — quem grava na área de troca sem o JS ter reservado antes não pode supor o tamanho: um estouro derruba o núcleo inteiro.

## Diário

### 2026-12-26: fogo novo, andares sem vazamento, feira refeita e vida só dos jogadores no streaming
- **Fogo:** uma chama só em shader (`src/render/fogo.ts`) para tocha, braseiro, lareira, vela e lanterna, com línguas que sobem, fagulhas e clarão.
  A cidade ainda usava cones parados. Muitas chamas saem numa chamada de desenho. Velas das mesas da feira apagam de dia, como os lampiões.
- **Postes e lanternas:** `src/render/town/lampiao.ts` (sapata de pedra, madeira cintada, braço de voluta, lanterna de vidro); a luz sai da lanterna.
  A tocha da masmorra ganhou base de pedra e cesta de ferro.
- **Andares:** chaminé e telhado não aparecem mais dentro do sótão; o peito da chaminé é cortado junto com a parede; a luz da lareira não passa para o
  andar de cima. Todo móvel cabe no seu andar (`Mesher.fit`) e não entra na parede: conferidos por código os 3.772 da cidade.
- **Feira:** pano de verdade (`src/render/town/pano.ts` e a camada 14 de `material.ts`): trama, listras tingidas à mão, costura, remendo, mancha, barra
  desfiada e sol atravessando. Bancas com toldo, tábua ou palha, tendas redondas e carroções refeitos (`src/render/town/feira.ts`).
- **Modo streaming:** só a vida dos personagens dos jogadores aparece. Uma regra única (`hpHidden` em `src/ui/controller.ts`) vale para barras, iniciativa,
  ficha, inventário, menus e registro.
- **Correções:** a área da casa do burgomestre sumia ao afastar a câmera; a grade não aparecia na pedra alta da entrada da catedral.

### 2026-12-26: exploração de Vallaki, luz de dentro das casas e todos os ícones
- **Nova campanha** pergunta em que mapa começar; Vallaki entra na lista.
- **Menu Cena:** teleporte de personagens, "Ver como" (jogadores, NPCs e monstros em listas separadas) e botão que acende ou apaga todas as luzes.
  Cada luz também acende e apaga com um clique.
- **Exploração:** clicar na seta da escada leva o personagem ao outro andar. Armário, estante, escrivaninha, barril e caixa abrem como o baú, com
  tranca e ferramentas de ladrão (`rust/src/moveis.rs`). O jogador não vê, em terceira pessoa, o cômodo que o personagem ainda não viu.
- **Painel de andares** com X para voltar à vista de fora; todas as caixas usam a mesma moldura.
- **Vallaki:** portas principais viradas para a rua, nada em cima das ruas, lampiões apagados de dia, bandeiras amarelas e o sol templário com
  rosto em todo lugar. Igreja por dentro refeita, com os vitrais sempre acesos. A noite padrão ganhou o visual da antiga masmorra.
- **Luz de dentro:** o sol não entra mais no cômodo aberto para ver por dentro, e a luz de uma casa não passa para a vizinha nem para a rua
  (`src/render/dentro.ts`). De dia, vela, lareira e tocha clareiam o interior.
- **Ícones:** entraram os 62 que faltavam (19 itens, 26 condições, 17 da interface). As etiquetas de condição mostram a arte maior.
- **Armas:** Língua Flamejante com modelo próprio (`modelos3d/forjar.py`) e fogo leve; Espada Solar com chama forte (`src/render/chama.ts`);
  Espada Longa, Adaga e Escudo +1 são a peça comum com runas verdes gravadas (`src/render/runas.ts`).
- **Corrigido:** piso listrado nas casas depois do quadrado 256 e linhas horizontais no chão com a câmera perto (sombra de contato).

### 2026-12-26: Vallaki em escala real e efeitos explicados no HUD
- **Mapa novo: Vallaki** inteira, do mapa de referência (as imagens de terceiros não entram no repositório). Dá para entrar em todas as
  construções; as maiores têm mais de um andar, sótão ou porão. O painel de andares (`Andares.tsx`) mostra ou visita cada um.
  Portas, janelas e escadas têm regra própria no Rust; janela deixa ver e atirar, não passar.
- **Desenho:** casas em enxaimel, pedra e tábua com quinas gastas e telhado irregular, varandas, placas de loja, feira, quintais, plantações e bosque.
  Dois níveis de detalhe por lote; interiores montados só quando a construção abre.
- **Catedral** gótica em toda a volta (torres, arcobotantes, rosáceas); por dentro, piso xadrez, medalhão da estrela, tapetes e altar branco.
- **Luz da cidade:** dia claro com lampiões apagados, entardecer âmbar com sombra violeta (estava todo vermelho) e noite de luar com
  lampiões que iluminam a rua.
- **HUD:** a etiqueta de cada condição abre a caixa de explicação, com os valores que o motor aplica. Imagens por vir: `cond_*.webp`.
- **`ICONES_PENDENTES.md`:** tudo o que ainda está sem imagem, com prompt: 19 itens, 26 condições e 17 ícones da interface.
- Conferidos os modelos 3D: todos os arquivos estão em uso, nenhum foi apagado.

### 2026-12-25: "Dar item" do inventário com as categorias do glossário
- A lista crua do navegador deu lugar às categorias do glossário do mestre, com ícone: um clique abre, outro fecha (`DarItem.tsx`). Tem busca,
  quantidade e dois cliques para dar na hora. Categorias, raridade e ordem dos itens ficam em `catalogo.ts`, para os dois lugares.
- As outras listas suspensas do jogo abrem com fundo escuro, não mais cinza.

### 2026-12-25: modelos 3D dos itens polidos, guarda de verdade e rosto do Strahd
- **55 modelos de item polidos** (`modelos3d/polir.py`, medidas em `polimento.json`): superfície lisa, laterais sem riscos, metal com brilho,
  cabos na grossura da mão. Punhos da Espada Solar e do Punhal bem menores, com a lâmina do mesmo tamanho.
- **Guarda** (`guard` em `strike.rs`, espelho em `hold.ts`): cabo em pé, lâmina para a frente e o fio na direção do golpe. As mãos das
  miniaturas de Baróvia se fecham no cabo (`fist.ts`). O escudo encosta no antebraço e fica em pé, virado para o inimigo; de quem cai, fica no chão.
- **Armas que brilham** (`radiant` em `materials.ts`): Espada Solar, Lâmina de Brasa, Lâmina do Cruzado e Fêmur da Santa Mártir mantêm a textura do
  modelo, e a luz sai do próprio desenho: as partes claras acendem, as escuras ficam metal. Força de cada uma em `BLADE_GLOW` (`builders.ts`).
- **Sintonia sem espera para as criaturas do mestre**: monstros e NPCs se sintonizam na hora, até em combate (o Strahd ficava preso esperando
  o descanso com a Espada Solar). Limite de 3, cópia única e pré-requisitos continuam iguais. Mesas salvas concluem a espera ao abrir.
  O menu de descanso ganhou o descanso curto só para o escolhido.
- **Rosto do Strahd** com relevo de verdade (testa, nariz, lábios, queixo e maxilar): de lado era plano.
- Casacos do Izek e do Urwin sem o braço que ficava pintado no tecido.
- **Modelos 3D compactados** (`modelos3d/compactar.mjs`): itens, armas próprias e as seis miniaturas dos jogadores, de 72 MB para 18 MB, sem diferença
  visível. Peças do mesmo material juntas (a guitarra tinha 504), menos triângulos, texturas até 2048 px em WebP, Meshopt e gzip.
- Testes: sintonia de jogadores e de criaturas do mestre, e a guarda igual no TS e no Rust com espada e escudo, besta e adaga, lança e cajado.

### 2026-12-24: arma e escudo trocados em combate e caminho para os modelos 3D dos itens
- **Arma equipada vira ataque na hora**, também nas criaturas do bestiário: o Strahd equipava uma espada no meio do combate e
  as Ações só mostravam os golpes da ficha dele. A arma na mão entra em primeiro; os golpes da ficha continuam (`stance.rs`).
- **Escudo na CA do bestiário**: equipar um escudo no Strahd (e em qualquer criatura da ficha) soma na CA; guardar o escudo que a
  ficha já conta (Guarda, Goblin, Cavaleiro da Morte) tira os 2 dele (`sheet_ac` em `stance.rs`). Escudo da Fé, Pele de Árvore e
  outras magias de CA também não valiam para essas criaturas: agora valem.
- **Modelos dos itens de mão**: um GLB em `src/assets/armas3d/<id>.glb` aparece na mão de quem equipa, sem mexer em código;
  sem arquivo, vale o desenho antigo. Tocha, lanterna, lâmpada e vela acesas vão na mão esquerda quando tiverem modelo.
- `modelos3d/`: pedido pronto para o GPT (`PROMPT.md`, `CONTEXTO.md`, 55 itens em `itens.json`). `gerar.py` roda o TripoSG local na
  qualidade máxima (várias sementes, fica a mais parecida com a imagem); `refinar.py` (Blender) acha a frente pela silhueta, pinta com
  a própria imagem (o TripoSG só gera a forma), reduz e põe a origem no punho; `conferir.mjs` (`npm run armas3d`) valida. As imagens
  vão só no `.zip` do dono, limpas da névoa invisível dos originais. `gerar.py` ainda não rodou no TripoSG de verdade.
- Bestas, alabarda, mangual, chicote e outras 19 armas não tinham formato e apareciam como espada: agora cada uma tem o seu.
  Funda, rede e chicote ficam de mão vazia até o modelo chegar.

### 2026-12-24: correções do relatório técnico
- Miniaturas de Baróvia: de 353 MB para 20 MB, sem diferença visível (o site inteiro caiu de 415 para 86 MB). Abrem todas em 1 s no teste, antes 8 s.
  Enquanto o arquivo baixa, ou se falhar, aparece o corpo procedural da ficha. Quem está fora da tela não é mais desenhado.
- Cada miniatura usa a ficha certa do bestiário (Strahd vampiro, Lobisomem, Bruxa da Noite, Izek veterano...). Peças já colocadas em
  mesas salvas mantêm a ficha antiga: para trocar, remova e coloque de novo.
- Segurança da sala: ficha, pedido ou pacote quebrado não derruba mais a mesa do mestre. Nível de 1 a 20 e atributos de 1 a 20 (limites no Rust),
  foto só embutida e pequena, chaves como `constructor` e `__proto__` recusadas.
- Mestre: a lista de criaturas abre na gaveta de quem está escolhido, mostra o nome, o ND e a atitude, e já baixa a miniatura. O editor do bestiário
  oferece as 41 miniaturas. Menu de contexto com os ícones redondos.
- Código: `engine.ts` dividido (`ataque.ts`: ataque com arma; `dmActions.ts`: pedidos do mestre), sem mudar regra; contas de atributo repetidas foram
  para `atributos.ts`.
- Testes novos (`tests/entrada.mjs`): 41 miniaturas, 576 fichas, 1.242 pedidos e 24 saves; pacotes quebrados na sala em `partida.mjs`.

### 2026-12-24: a mesa ainda travava (causa verdadeira)
- Causa: `beast_pose` (animação dos bichos de Baróvia) gravava 37 números na área de troca do Rust sem conferir o tamanho. Corvo, caveira
  flamejante e espectro leem menos e encolhiam a área; o bicho animado em seguida estourava e derrubava o núcleo inteiro. Bastavam dois
  bichos na mesa (ex.: corvo e lobo). Como a partida salva trazia os mesmos, a reabertura parava no carregamento.
- Correção: `reply()` em `board.rs` ajusta a área ao que a função devolve. Testes novos em `beast.rs` e `tests/actors.mjs` (vários bichos juntos).

### 2026-12-24: mesa travando e carregamento sem fim
- Problema real, mas não era a causa do travamento (ver acima): cada figura de Baróvia usava textura de 4096 px e até 620 mil triângulos, enviadas duas vezes à placa de vídeo (cena e
  retratos). Com 16 na mesa: 6,1 milhões de triângulos e 3,9 GB no processo de vídeo. A partida salva trazia as mesmas figuras, e
  a reabertura travava igual.
- Malha leve de 60 mil triângulos por figura dentro do `rig.gz` (formato `RIG2`: vértices do GLB que ficam e o índice) e textura de
  1024 px ao abrir. As mesmas 16: 960 mil triângulos e 1,1 GB (a mesa vazia usa 0,8). Os GLB originais não mudaram.
- Figuras abrem duas por vez; arquivo que falha espera antes de ser pedido de novo.
- Se o navegador derrubar o contexto de vídeo, a mesa é refeita sozinha, sem perder a partida (na terceira queda em 2 min, avisa).
  Um quadro com erro não prende mais a tela de carregamento.
- Strahd: os remendos lisos entre braço e casaco agora têm o tecido preto da capa, e a gola perdeu o rosto e o cabelo que vinham
  pintados na textura original (forro vermelho da própria capa).

### 2026-12-24: figuras de Baróvia com movimento e mãos livres
- As 41 figuras ganharam esqueleto e as animações padrão (parado, andar, atacar, conjurar, levar golpe, morrer). O esqueleto e
  os pesos ficavam em `src/assets/barovia/rig/*.rig.gz` (depois passaram para dentro de cada GLB).
- Lobos, corvo, rato, gárgula, caveira e espectro têm movimento próprio, calculado no Rust (`rust/src/beast.rs`).
- Saíram das mãos e viraram itens com a malha e o ícone deles: espada e escudo (Armadura e Esqueleto), pá (Milivoj), remo e rede
  (Bluto). Começam na bolsa; ao equipar, aparecem na mão. Malhas em `src/assets/barovia/itens/`.
- Cajados, bengala, boneco, soldadinho e orbe ficam na figura. Com essa mão ocupada, a arma equipada vai para a outra.
- Quem não tem arma na arte (Strahd, Izek, lobisomem, gárgula, zumbi...) ataca com arma natural, com o mesmo
  dado de dano da arma anterior. Exceções: Izek passou de 1d6 para 1d8 e Strahd de 1d8+1d6 para 1d12; os dois perdem o +2 do escudo
  enquanto ele estiver na bolsa.
- `loadGlb.ts`: os `.gz` não abriam no `npm run dev` (o Vite já entrega descompactado); agora valem os dois casos.
- Roupas coladas aos braços foram separadas. Aldeão, Aldeã, Bluto e Cultista tiveram o corte refeito: parede lisa entre braço e roupa,
  com o tecido da própria peça no lugar dos remendos lisos e dos borrões de mão que a textura original trazia no pano.

### 2026-12-24: visual "Ferro e Rubi" em toda a interface
- O dono escolheu entre três propostas (Ferro e Rubi, Grimório, Névoa). A interface inteira segue agora a moldura do HUD:
  bronze, pedra e rubi em painéis, janelas, menu, criador, bestiário, inventário, palco dos dados e carregamento.
  A ficha (aba Personagem) continua em pergaminho.
- Pele em `src/tema.css` (depois de `style.css`, que ficou com medidas e disposição); arte em `src/assets/tema/`.
- Fontes Alegreya e Alegreya Sans no lugar da fonte de terminal, com textos miúdos maiores.
- Símbolos de texto (⚔, ☠, ♛...) viraram desenhos do game-icons.net (`src/ui/glifos.tsx`); créditos em `CREDITOS.md`.
- Cantos das molduras: rubi em losango com garras de bronze (a primeira versão era um recorte quadrado e destoava).
- Iniciativa: a lista rola e "Próximo turno" fica sempre à vista, mesmo em 1280×640.
- Ajuda (`?`) virou tabela. Menu do botão direito não pula mais para o canto ao abrir duas vezes no mesmo ponto.

### 2026-12-24: 41 miniaturas de Baróvia
- Personagens e monstros de Baróvia no seletor do mestre, com escala própria de cada um, aplicada também às cenas salvas.
- Todos os GLB do projeto guardados com gzip (sem perda) e abertos no navegador; os de Baróvia só são baixados quando usados.
- As listas de criaturas (Baróvia e Bestiário) abrem e fecham, e a miniatura aparece assim que termina de baixar.

### 2026-12-23: magias, poderes e itens com efeito de verdade
- Das 361 magias, 313 mudam a mesa e 48 ficam com a narração do mestre (adivinhação, ilusão livre, viagem...). `tests/magias.mjs`
  conjura todas e falha se alguma deixar de agir.
- Áreas ficam no mapa e agem na hora certa do turno (`zonas.ts`, `area.ts`): Teia, Névoa, Escuridão, Raio Lunar, muralhas com direção.
  A mira dourada mostra as casas antes de conjurar.
- Invocações, Metamorfose e Forma Selvagem trocam o bloco e devolvem o corpo no fim (`invocar.ts`). Desejo imita outra magia.
- Metamagia, manobras, chi, Fúria, Inspiração, Expulsar, talentos e poderes de subclasse pela barra (`poderes.ts`, `usarPoder.ts`),
  com a aba Automáticas para ligar e desligar o que dispara sozinho.
- Bestiário: sopros com recarga, ações e resistências lendárias, Ataques Múltiplos e auras lidos do próprio texto (`dnd/bloco.ts`).
- Dons Sombrios, Reborn e Ser Simbiótico com mecânica. Itens: Sol de Platina, Ícone do Suplicante, Fêmur da Santa, Cajado da Árvore
  Sangrenta, Lâmina do Cruzado, Maça do Terror, Escudo Vigilante, Estatueta da Santa, Capa e Botas Élficas, Cinto Anão, virotes prateados;
  armas que brilham iluminam a cena.
- Revisão das regras: Metamorfose sobre Forma Selvagem, Banquete e descanso, golpe que desfaz a forma, Velocidade fora do combate,
  áreas em quem dorme ou está caído, escapar de Constrição, Palavra Matar contra Proteção contra a Morte, Lentidão sem reação,
  Conjuração Focada, Marés do Caos, petrificado resistente, Cura em Massa e Palavra Divina em vários alvos, área quadrada.
- Segurança: o host recusa pedidos malformados (`forged`), jogador não usa a chave do mestre e não recebe recursos gastos dos monstros.
- Grama voltou a aparecer (erro no shader). Código e CSS mortos removidos; `noUnusedLocals` ligado.
- Regras conferidas de memória e pelo SRD: os livros em `.md` não estavam neste PC.

### 2026-12-22: revisão geral de regras, batalha e desempenho
- Jogada de ataque única para arma e magia (`rollAttack`): vantagens e desvantagens somadas num lugar só, com condições
  (caído, cego, impedido, envenenado, paralisado...), luz e visão, Esquivar, flanco e linha de ataque. Decisões em `rust/src/stance.rs`.
- Condições valem no combate: quem não pode agir ou andar é barrado, levantar custa metade do movimento, imunidades do bloco respeitadas.
- Testes repetidos no fim ou no começo do turno (Imobilizar Pessoa e afins), Sono e hipnose acabam com dano, concentração acaba ao cair.
- Dano extra automático de Bruxaria, Marca do Caçador, Favor Divino e das destruições; resistência, imunidade e vulnerabilidade
  por tipo, incluindo "não mágico" e prata; Resistência à Magia.
- Raio Ardente e Rajada Mística: um ataque por raio, cada um com a própria animação. Magias em espaços maiores conferidas.
- Artes Marciais, Bordão Místico, Ataque Furtivo uma vez por turno, armas de recarga.
- Lista de alvos esconde quem a magia não afeta; magia de ataque ou de resistência não oferece o próprio conjurador.
- Desempenho: um personagem entrando travava ~8,5 s (medido no painel, RTX 3080) e agora fica abaixo de 20 ms; nenhum shader novo
  durante a partida nos testes. `preload.ts`, `lightpool.ts` e `showroom.ts` são novos.
- Fim do combate encerra o que durava rodadas (Escudo Arcano, Esquivar...); se quem conjurou saiu da iniciativa, o prazo segue o alvo.
- Aliado não é mais parede: atravessa como terreno difícil, sem parar na casa dele. Inimigo continua bloqueando.
- Caído ou sem ação não usa poção sozinho (o mestre usa por ele) nem furta. Manto e túnica deixam de contar como armadura.
- Voltar com a ficha em outro nível não troca mais classes e magias da peça: quem sobe de nível é o mestre.
- Jogador não recebe mais a CA secreta, notas, ouro e magias de monstros; modo streaming esconde PV na iniciativa, barras e rolagens secretas.
- Ficha com defeito não apaga a biblioteca; "salvar" e "exportar" usam o estado atual; "trazer os jogadores para cá" no menu Cena.
- Pintar o mapa refaz o chão no máximo 4× por segundo; trocar anel ou capa não refaz a figura; malhas de objetos e baús são liberadas.
- Foco do teclado não rola mais a mesa para fora da tela. Testes novos em `tests/regras.mjs`.
- Regras conferidas pelo SRD 5.1 e pelas regras de 2014: os livros em `.md` não estavam neste PC.

### 2026-12-20: vida e defesa escondidas no modo streaming
- Menu do botão direito do mestre: no modo streaming, monstro mostra "❤ ?" (sem os botões de ajuste de vida).
- Inventário (Vitalidade e Defesa) de monstro mostra "?" no modo streaming e para jogadores; CA revelada aparece.
- Fora do modo streaming, o mestre vê tudo normal.

### 2026-12-20: limpeza da ponte Rust e checagem do .wasm
- Removidas 7 declarações mortas em `src/rust/core.ts` e `spell_resource` do Rust; `main.tsx` checa o `.wasm` por `death_save`.
- Teste novo: o `.wasm` precisa exportar toda função obrigatória declarada na ponte (o CI já roda `test:rust`).
- Bloco de estatísticas mostra só o alcance normal; `longRange` dos monstros fica só como referência do livro.

### 2026-12-20: armazenamento cheio no menu e no bestiário, textos do alcance
- Entrar na mesa funciona com o armazenamento do navegador cheio (nome e última sala só não ficam lembrados).
- Bestiário: salvar, duplicar, apagar e importar só confirmam se gravou; sem espaço, o editor fica aberto e avisa.
- Esc com o detalhe grande aberto na barra de Ações volta um nível.
- Resumo da ficha não quebra com talento ou antecedente que não existe mais.
- Textos do alcance longo removidos (dica de "distância" e segundo número no editor de monstros).
- Editor de monstros: campos "Corpo" e "Visual pronto (opcional)". Espada colossal conta como montante.

### 2026-12-20: varredura em ficha, inventário e armazenamento
- Poupar os Moribundos estabiliza de verdade (`deathSaves.stable`): para de rolar salvaguardas; dano volta a rolar.
- Jogo abre mesmo com o armazenamento do navegador cheio ou bloqueado (chave do jogador só na memória).
- Ficha e inventário no modo streaming e para jogadores: monstro com PV e CA secreta como "?", sem botões do mestre.
- A janela da ficha só pega o foco ao abrir (não atrapalha o editor de monstro).
- Rótulo de rolagem da ficha cortado em 80 caracteres; cancelar "Largar" mantém o item selecionado.

### 2026-12-20: segunda revisão de código
- Magia de ataque com concentração que erra não derruba a concentração anterior (só troca ao acertar).
- Modo streaming mostra "?" na CA ainda não revelada.
- Ficha que não cabe no navegador: o criador fica aberto e avisa; preferências não quebram com armazenamento cheio.
- Salvaguardas contra a morte somem ao curar, reviver e no descanso longo (também no caminho Rust).
- Todos caídos e estáveis: a vez não é anunciada; o registro avisa e o mestre decide.
- Removido o resto do alcance longo (checagem morta, dica na barra de Ações e `long_shot_flanked` no Rust).
- Testes novos: concentração ao errar, salvaguardas ao curar, todos estáveis, Controlar Mortos-Vivos inválido, cena inválida.

### 2026-12-20: correções da revisão de código e movimento
- **Saque**: só na mesma cena; jogador só pega de baú aberto ("Abra primeiro." / "Está trancado.") e de corpo
  só com a regra de saquear corpos ligada. O mestre põe qualquer item direto no baú, mesmo fechado.
- **Ataque, furto e Controlar Mortos-Vivos**: alvo na mesma cena; não controla alvo já destruído.
- **Projeção por jogador** (`src/net/projection.ts`): cada jogador recebe só o que pode ver. Registro secreto
  alheio (inclusive `/rs`) vai sem texto, decisões não vão, baú fechado vai vazio, monstros com PV em quartos e
  sem atributos/ataques (CA só se já revelada), chaves dos outros jogadores mascaradas. O incremental também.
- **CA secreta** fora do evento do dado; `/r` limitado a 200 caracteres e 32 termos, sem estouro com dados enormes.
- Conexão online avisa queda e tenta reconectar; falhas ao salvar (save, fichas, bestiário) aparecem na tela;
  não abre mesa com código vazio; limites nos campos numéricos; cena nova valida ambiente e terreno.
- **Movimento**: o clique de andar decide pelo estado atual, não pela tela segurada durante os dados (a vez
  já chegou e o clique era recusado com "Aguarde seu turno"). "Liberar todos" inclui o que o jogador comanda,
  e quem entra depois de todos liberados já chega liberado.

### 2026-12-20: alcance à distância, salvaguardas contra a morte, modo streaming e travadas
- **Alcance**: ataque à distância só até o alcance da ficha (sem alcance longo) e só em alvo à vista dentro da
  visão clara (18 m por padrão); magias também exigem ver o alvo ou o lugar (`distantRefusal` em `engine.ts`).
  A lista de alvos da barra de Ações segue a mesma regra.
- **Entrar no combate**: atacado (ou alvo de magia hostil) fora da iniciativa rola e entra; quem atacou de fora também.
- **Salvaguardas contra a morte**: 0 PV deixa inconsciente com `deathSaves`; no turno rola d20 sozinho (10+ sucesso,
  1 = duas falhas, 20 levanta com 1 PV); 3 sucessos estabilizam, 3 falhas matam; dano caído = falha (crítico, duas);
  dano maciço mata. HUD mostra a contagem.
- **Espaço de magia**: magia de ataque que erra não gasta o espaço.
- **Modo streaming**: olho no canto superior direito; tela com a visão do grupo, sem PV dos inimigos.
- **Travadas no glossário**: as fotos do HUD feitas em segundo plano (`portrait.ts`) congelavam a tela; o cache
  agora descarta só as mais antigas (até 96) e a fila só roda com o mestre parado há 1,5 s.
- Testes novos em `tests/rust.mjs` para as regras acima (Rust e `?motor=ts`).

### 2026-12-20: detalhe grande em todo "?" das Ações
- Todo "?" da barra de Ações abre a versão grande (como a das magias): ícone grande (arma na mão, item, ícone da
  magia ou o símbolo da ação), título, resumo, descrição completa, voltar e "Usar". Vale para ataques, ação bônus,
  outras ações, poções e o "?" da escolha do alvo (`Detail`/`DetailCtx` em `src/ui/ActionBar.tsx`).
- Ajuda de controles: o clique direito não lista mais "atacar".

### 2026-12-20: CA secreta também para o mestre e crítico mais claro
- **CA secreta**: o mestre também vê "?" no escudo até o primeiro ataque alcançar a CA (antes só os jogadores).
- **Crítico (máximo + rolagem)**: o palco do dano mostra os dados cheios em dourado ("dados cheios · N") + a rolagem
  ("rolagem"), e a conta `dados cheios N + dados + mod = total`. Evento `dice` ganhou `top` (soma dos dados cheios).

### 2026-12-20: foto no retrato do HUD e cartão do furto para o mestre
- **Foto do HUD**: no criador de ficha (Detalhes), o jogador escolhe uma imagem dele (até 500 KB), arrasta e aproxima
  para enquadrar o círculo (`src/ui/criador/FotoHud.tsx`). Vira um webp de 256 px em `look.photo` (ficha e criatura);
  o HUD usa a foto no lugar do retrato do modelo 3D. Sem foto, fica o modelo.
- **Cartão do furto** também para o mestre quando um jogador furta, com o nome do ladrão; percebido = cartão vermelho
  (o mestre vê mesmo quando a regra esconde isso do ladrão).

### 2026-12-20: cartão do furto
- Resultado do furto aparece para o ladrão num cartão no meio da tela (`src/ui/StealCard.tsx`, evento `steal`):
  ícone do item (ou moeda), quantidade e nome ("Roubou 2× Odre de Cerveja de Lasca sem ser notado"), e também
  as falhas (ninguém percebeu / foi percebido: cartão vermelho; a reação fica com o mestre). Some sozinho em 4,5 s ou com um clique. Substitui o aviso pequeno.
- `CLAUDE.md`: saiu a regra de delegar o envio ao Haiku (pedido do dono); o envio volta a ser feito direto.

### 2026-12-20: ataques só em Ações, alvos ao alcance e à vista
- Menu de clique no personagem (jogador e mestre) não mostra mais ataques nem magias: só furto, saquear, abrir, ficha e
  as ferramentas do mestre. Atacar e conjurar ficam só em Ações.
- Lista de alvos de ataque e magia mostra só quem o atacante enxerga (linha de visão e luz), dentro do alcance
  (corpo a corpo 1,5 m, alcance da magia, alcance longo da arma) e sem a linha de tiro bloqueada; quem não dá não aparece.
- Tiro de longe em alvo flanqueado (dois ou mais adversários dele colados) rola sem a desvantagem do alcance longo;
  só essa desvantagem some. Regra em Rust (`long_shot_flanked` em `rust/src/combat.rs`), segue o liga/desliga do flanqueamento.
- `CLAUDE.md`: seção "Respostas" (mínimo de palavras, sem lembrar de commit/envio).

### 2026-12-20: envio feito pelo Haiku
- Regra nova no `CLAUDE.md`: quando o dono pede para enviar, o Opus manda o texto pronto do histórico e do commit para um
  subagente Haiku (esforço baixo), que roda o build, cola no `HISTORICO.md`, faz o commit e o push. Objetivo: gastar menos.

### 2026-12-20: crítico com dano máximo e PV temporários dourados
- **Crítico (20 natural)**: o padrão agora é **dano máximo + rolagem**: cada dado de dano conta o valor máximo e soma com
  uma rolagem normal dos mesmos dados (2d6 = 12 + 2d6); o modificador entra uma vez. Vale para todos os dados do golpe
  (arma, Destruição Divina, arma mágica, Bispo/Rainha, "+2d6 de fogo" dos monstros) e para os ataques de magia.
  Rolar os dados em dobro virou **regra da casa** (`crit: 'double'`). Mesas salvas com o padrão antigo (`doubleDice`) passam
  sozinhas para o novo. A regra fica no Rust (`dice_prepare` com o modo 2 em `rust/src/dice.rs`); o TS acompanha.
- **PV temporários discriminados**: parte dourada no fim de toda barra de vida (3D, HUD, ficha, inventário, janela do
  personagem) e "+N" dourado depois dos PV (`src/ui/HpFill.tsx`, `src/render/hpbar.ts`).
- Os PV temporários ficam ligados ao efeito que os deu (`tempBy`): somem com o dano ou quando o efeito acaba
  (fim da magia, Dissipar Magia, concentração, descanso longo).
- **Ajuda** agora dá +5 PV extras (temporários, +5 por nível acima do 2º) em vez de subir os PV máximos, a pedido do dono.
- Correção: na barra sobre o personagem no 3D o dourado caía para baixo e à esquerda (o `Renderer` mostrava a barra
  com `display: block`, que anulava o `flex`); agora fica no fim da barra.

### 2026-12-18: Controlar Mortos-Vivos
- **Controlar Mortos-Vivos** (Quebrador de Juramento, Canalizar Divindade): em Ações → Outras ações, uma opção para cada
  morto-vivo a até 9 m que o paladino vê. Gasta a ação e o Canalizar Divindade (o mesmo uso do Aspecto Terrível).
  O alvo testa Sabedoria contra a CD de magia. Quem tem ND igual ou maior que o nível de paladino é imune e o uso se gasta mesmo assim.
- Se falhar, o morto-vivo passa para o lado do paladino e obedece ao **jogador do paladino** (efeito `control`).
  Na vez dele, o jogo troca sozinho para ele: seleção, câmera e visão. Quando a vez passa, volta para o personagem do jogador.
  Dominar outro solta o anterior. O controle dura até o descanso longo (24 h); ao acabar, o morto-vivo volta ao lado original.
- O dono de cada criatura agora vem de `controllerKey` (`src/game/controle.ts`): motor, ponte do Rust e interface usam a mesma regra.
  A regra do alvo fica no Rust (`control_undead` e a ação `control` em `actions/ability.rs`).

### 2026-12-18: Medo segura a distância e conta do ataque do Black mais clara
- **Amedrontado** não anda para mais perto de quem o assustou (Aspecto Terrível, Forma do Pavor...).
  As casas mais perto da fonte do que a posição atual saem da área de movimento. O motor recusa o passo com o aviso
  "está amedrontado e não consegue se aproximar de X". Para longe ou de lado, anda normalmente.
  O medo do mestre (Teste de Medo) não tem fonte, então não trava o movimento. Regra no Rust (`fear_closer`, `fear_ring`).
- **Ataque do Black revisado**: a soma já estava certa: 2d6 da Espada Colossal + Força (+3) + 10 do golpe poderoso
  + 2d8 radiante da Destruição Divina, num único dano. O texto agora separa as partes
  ("2d6 = 10 +3 +10 golpe poderoso + 12 radiante [2d8, Destruição Divina 1º]"). O acerto aparece como "+5 −5 golpe poderoso", e não mais "+0".

### 2026-12-18: Aspecto Terrível, CA secreta e vida escondida
- **Aspecto Terrível** (Quebrador de Juramento, Canalizar Divindade): em Ações → Outras ações. Gasta a ação e o único uso
  de Canalizar Divindade (volta no descanso curto ou longo). Cada inimigo a até 9 m que vê o paladino testa Sabedoria contra a CD de magia.
  Quem falha fica amedrontado por 1 minuto. No fim de cada turno, quem está a mais de 9 m do paladino repete o teste.
  Animação: sombra na lâmina e o texto "Aspecto Terrível". As regras ficam no Rust (`channel_uses`, `dread_aspect`,
  `dread_aspect_retry` e a ação `aspect` em `actions/ability.rs`).
- **CA secreta**: nos ataques contra monstros, os jogadores veem "?" no escudo, sem barra nem margem. O primeiro ataque cujo
  total alcança a CA racha e parte o escudo: as metades voam, a CA aparece e fica revelada daquela criatura em diante.
  O registro mostra "CA ?" enquanto ela for secreta.
- **Vida**: os jogadores só veem a vida de personagens de jogadores (barra no mapa, iniciativa, lista de alvos). A dos monstros fica com o mestre.
- O botão "Fim do turno" saiu da moldura do HUD; continua no painel de iniciativa.
- Clique fora da janela de Ações/Magias só fecha a janela (não anda mais).
- Ataque com arma: a lista de alvos só mostra quem o atacante enxerga.

### 2026-12-18: −5 do Golpe poderoso visível na rolagem
- O −5 de acerto do Golpe poderoso (Mestre de Armas Grandes) já entrava no total, mas ficava escondido dentro do modificador.
  Agora a rolagem mostra primeiro o resultado normal (dado + modificador, sem o −5) e a barra contra a CA.
  Em seguida aparece "− 5 golpe poderoso": o número cai e a barra encolhe até o total real.
- O evento de dado ganhou `post` (ajustes mostrados depois da rolagem). O `present.ts` espera mais 1,9 s nessas rolagens.

### 2026-12-18: Aura de Ódio e desvantagem do ataque à distância
- Aura de Ódio (Quebrador de Juramento 7º+): o paladino e os mortos-vivos/corruptores a até 3 m dele (9 m no 18º)
  somam o mod. de Car do paladino ao dano corpo a corpo; vale a maior aura, e some se o paladino não puder agir.
- Ataque à distância: o inimigo vizinho só dá desvantagem se puder agir (antes contava até caído inconsciente).
- Regras em Rust (`hate_aura`, `ranged_crowded`); `tests/mesa.mjs` com 415 casos.

### 2026-12-18: Destruição Divina sem travar e na aba Magias
- O navegador travava no primeiro uso: a luz do brilho era criada na hora, e o three.js recompila todos os shaders
  quando o número de luzes muda. Agora lâmina, halo e luz são criados uma vez com a mesa (guardados apagados,
  sempre desenhados) e só vão para a arma no golpe.
- "Destruição Divina" aparece também na aba Magias do paladino (2º+), com a escolha do espaço; leva à mira do golpe.
- Sombra preta continua exclusiva do Quebrador de Juramento (pela subclasse, não pelo personagem).
- Fichas do Lord Black já salvas no navegador são atualizadas na leitura (Vingança → Quebrador de Juramento e
  +1 For/+1 Car → Mestre de Armas Grandes), e a peça na mesa passa a pegar subclasse e magias da ficha ao voltar.

### 2026-12-18: Destruição Divina e Mestre de Armas Grandes
- Destruição Divina (paladino 2º+): na mira do ataque corpo a corpo com arma aparece a escolha do espaço (1º, 2º...).
  Soma ao mesmo golpe: dano da arma + 2d8 radiante (+1d8 por nível acima do 1º, máx. 5d8; +1d8 contra mortos-vivos
  e corruptores; dados dobram no crítico). O espaço só é gasto se acertar. No 11º nível, +1d8 radiante em todo golpe.
- Mestre de Armas Grandes (talento): "Golpe poderoso" na mira com arma pesada (−5 no acerto, +10 no dano); crítico ou
  derrubar alguém no seu turno libera "Ataque bônus" em Ação bônus.
- Regras em Rust (`smite_dice`, `power_attack`, `cleave_bonus`, `cleave_turn`, `great_weapon_reroll`); `tests/mesa.mjs` com 293 casos.
- Estilo Combate com Armas Grandes: com arma corpo a corpo de duas mãos, dados de dano (inclusive os da Destruição Divina)
  que caem 1 ou 2 rolam de novo uma vez; o registro mostra "1→4". Arma versátil ainda não conta (a mesa não tem o uso
  com as duas mãos).
- Animação da Destruição Divina: a lâmina se cobre de luz ofuscante que ilumina em volta; no Quebrador de Juramento
  vira uma sombra preta que escurece em volta (evento `smite`, tocado junto do golpe).
- Nova subclasse do paladino: Quebrador de Juramento (magias de juramento, Canalizar Divindade, Aura de Ódio etc. como
  texto). Lord Black Sabaath (ficha pronta) passou de Vingança para Quebrador de Juramento.
- Ficha pronta de Lord Black: o incremento do 4º nível virou o talento Mestre de Armas Grandes (Força 17, Carisma 14).

- **2026-12-17** — Sabaath flexiona levemente os joelhos na guarda de combate com a Espada Colossal. A altura do corpo acompanha a flexão para manter as botas apoiadas.
- **2026-12-17** — Alinha a Espada Colossal à frente do personagem em guarda de combate, preservando a elevação, os golpes e o transporte no ombro. Teste com três direções de frente.
- **2026-12-17** — Corrige a abertura de campanhas com Sabaath equipado. As referências das manoplas são capturadas antes de transferir os braços para os controles de animação. O formato dos saves permanece igual.
- **2026-12-17** — Sabaath transporta a espada no ombro direito fora da iniciativa. Em combate firma os pés e segura o cabo com ambas as mãos. Manoplas articuladas no pulso, cabo mais fino e ponta facetada modelados no Blender. Os dois espaços de equipamento continuam reservados nas duas poses.
- **2026-12-17** — Adiciona Lord Black Sabaath, dhampir paladino de 4º nível, à biblioteca de fichas prontas. A miniatura tem esqueleto, empunha a Espada Colossal de 1,75 m com as duas mãos e começa com o escudo guardado. O inventário mostra a mão esquerda ocupada sem duplicar a espada. A lâmina e a empunhadura foram retrabalhadas no Blender com laterais paralelas, cabo curto, canal e aço escovado.

### 2026-12-17: HUD novo e botões desenhados
- Peças enviadas pelo dono recortadas em arquivos separados (`src/assets/hud/`): moldura vazia, abas em placa,
  X e seta de voltar pequenos e cinco ícones redondos (reservados para menus futuros).
- HUD refeito: abas Ações (ação bônus e outras ações), Ataque, Magias (só para quem conjura), Inventário e Itens,
  na borda de cima em dois grupos sem cobrir o cristal. As mãos saíram; no lugar ficam condições e efeitos com dica.
  "Fim do turno" fica ao lado direito da moldura.
- Todos os botões de fechar (janelas, ficha, bestiário, saque, item, painéis do mestre) e de voltar (magias,
  criador, menus de campanha) usam o X e a seta desenhados. Molduras antigas (`hud_jogador`/`hud_mestre`) removidas.
- Abas Ataque e Itens retiradas: atacar voltou para dentro de Ações, e as poções continuam em Ação bônus/Outras
  ações; a moldura só tem lugar para duas abas de cada lado do cristal.
- Nos menus, o voltar é só a seta (sem "início"/"campanhas" ao lado); o destino fica na dica do botão.

### 2026-12-17: visão em círculo, flanqueamento, adaga arremessada e volta à mesa
- Visão: dentro do alcance da ficha a tela fica nítida; fora, penumbra que escurece com a distância, com borda
  suave, acompanhando a figura ao andar (`uEye` em `post.ts`). Alcance decidido em Rust (`sight_radius`); a ficha
  mostra "Visão clara" e o mestre edita o alcance.
- Registro com uma linha separando cada entrada.
- Flanqueamento (`flanking` em `rust/src/combat.rs`): vantagem no ataque corpo a corpo de arma ou magia quando o alvo
  tem 2+ adversários em volta; regra da casa "Flanqueamento". A tela de regras mostra o padrão das regras que a
  campanha ainda não tinha.
- Arma arremessada (`thrown` em `rust/src/combat.rs`): acerto vai para o inventário do alvo, erro se perde; a mão
  saca a próxima igual da mochila (pilhas são divididas).
- Mestre retirando um personagem de jogador: registro avisa, e o jogador ganha o aviso "Fora da mesa" com
  Voltar à mesa (reenvia a entrada e recria a peça pela ficha) ou Sair. O jogador marca a entrada como aceita
  antes de montar a tela, para o prazo de resposta não fechar a conexão numa máquina lenta.
- Testes: `tests/mesa.mjs` compara TS e Rust em 113 casos; conferido no navegador (mestre + jogador).
- O botão "Fim do turno" some enquanto a lista de magias/ações, o menu de contexto, uma janela ou a ajuda
  estiver aberta na frente dele (só CSS, `.game:has(...)`).

### 2026-12-17: GIF no menu
- O GIF fornecido substitui o vídeo de fundo do menu e ocupa a janela em loop. O menu fica sem áudio. O vídeo de entrada continua na transição para a mesa.

### 2026-12-17: vídeos em tela cheia
- O menu e a entrada preenchem a janela com os MP4 originais, com corte nas bordas quando a proporção da tela difere. O botão de áudio foi removido.

### 2026-12-17: transição dos vídeos e preparo da mesa
- Os vídeos aparecem inteiros sobre fundo que preenche a janela. O menu permanece visível até o vídeo de entrada começar. O carregamento só cobre a entrada quando o vídeo termina e a cena ainda não está pronta.
- O preparo dos shaders cede tempo ao navegador entre lotes menores e limita a densidade de pixels da mesa em telas de alta resolução.

### 2026-12-17: vídeos de menu e entrada
- O menu usa o vídeo fornecido em repetição. A entrada e a troca de mapa exibem o segundo vídeo enquanto a mesa prepara a cena, seguido de carregamento quando necessário. O volume é reduzido.

### 2026-12-17: personagens, visão individual e masmorra do menu
- Os cinco GLBs receberam cores mais sólidas. A elfa tem botas e grevas articuladas independentes da capa e passada reduzida na animação Rust e TS. O pistoleiro tem aba de chapéu com UV própria.
- A visão acompanha a casa exibida do personagem ativo e respeita os sentidos da ficha, iluminação e obstáculos. Sem personagem vivo na cena a visão do jogador é vazia. O mestre mantém visão livre ou pode assumir uma perspectiva.
- O piso e a grama descartam áreas ocultas antes do acabamento. Baús, objetos e figuras somem fora de visão. No Chrome foram testados alcance, troca de personagem, passo, parede, cegueira e mestre.
- O menu desenha uma masmorra 3D independente com câmera fixa ao abrir e ao redimensionar. A campanha só entra no renderizador da mesa ao jogar.

### 2026-12-17: vegetação, abertura e troca de lugar
- A clareira usa 14 peças dos quatro pacotes em bosque.glb (683 KB). Árvores, coníferas e pedras recebem variações e plantas de cobertura conforme a posição. As peças compartilham malhas e materiais. Créditos em public/Creditos-3D.txt.
- Os menus de cada papel são módulos sob demanda.
- O carregamento cobre toda a janela até o primeiro quadro. A mesa espera modelos e texturas antes de montar a cena uma única vez.
- Conferidos no Chrome os menus, a prévia, a abertura direta da campanha de demonstração e a passagem da clareira para o templo.

### 2026-12-17: acabamento das miniaturas e entradas simultâneas
- Retirados o brilho de recorte e as fibras procedurais das cinco miniaturas pintadas. Reduzidos reflexos e realces já presentes nas texturas das capas.
- Abas do mesmo navegador procuram o mestre online por BroadcastChannel em um canal separado do modo Local. Outros dispositivos continuam usando PeerJS. O mestre atribui vagas diferentes a abas com a mesma ficha, com preferência pela vaga anterior ao voltar. Mantida a chave original da primeira ficha.
- Testados mestre e cinco jogadores em Chrome com sinalização local, inclusive fichas repetidas, nova tentativa após código inválido, reconexão e sala mista com WebRTC. Falta validar em redes externas.

### 2026-12-17: texturas e articulações das cinco miniaturas
- Os cinco GLBs agora levam texturas UV de frente e costas. O brilho próprio acompanha a cor do tecido e da pele. Foram mantidos a marca do bardo e os retalhos de pele do guerreiro.
- Mechas em 3D acompanham a cabeça do elfo, da elfa, do bardo e do pistoleiro. O guerreiro permanece encapuzado. O bardo usa coque, mecha clara e marca preta sobre o olho esquerdo.
- Ajustados ombros, cotovelos, dedos, caimento das capas e pesos dos ossos. Os 13 ossos mantêm os nomes usados pelo jogo. A pose de repouso aproxima os braços do corpo.
- Conferidas prévias em Three.js com os construtores do jogo em repouso e em poses de combate. Ainda pode haver estiramento em vistas laterais e nas mangas largas.

### 2026-12-17: grupo de teste com as miniaturas novas
- Substituídas as quatro fichas de teste por cinco do 4º nível, com os visuais coloridos e escolhas completas de classe, equipamento e magia. O Pistoleiro usa besta leve e o estilo Arquearia.
- A biblioteca arquiva somente as quatro fichas de teste antigas no navegador. Fichas pessoais e campanhas existentes ficam fora da migração.

### 2026-12-17: tela preta ao selecionar na visão do mestre
- Corrigido o painel do personagem para manter a assinatura do retrato ativa antes e depois da seleção. O mestre pode selecionar, trocar e desselecionar uma criatura sem derrubar a interface.

### 2026-12-17: cinco miniaturas coloridas
- O criador de personagem e o editor do bestiário agora têm a opção **Modelo 3D**. A escolha é salva na aparência e independe dos atributos e das regras de combate.
- Os GLBs em `src/assets/characters/` foram reconstruídos a partir de referências em T-pose, reduzidos no Blender e coloridos a partir das vistas de frente e de costas. Cada um tem um esqueleto para as animações atuais, com pontos para os itens das mãos.
- As roupas fazem parte do modelo. Armas e escudos seguem o equipamento da ficha. O modelo padrão cobre fichas sem seleção e falhas de carregamento.
- Conferidos no navegador o seletor, os cinco retratos e os cinco modelos no tabuleiro. A validação também exercitou a troca de visual da ficha, a caminhada, o golpe em Rust e os pontos de equipamento.

### 2026-12-16: migração do núcleo para Rust
- Migrados cálculos de trajetos, iniciativa, turnos, combate e magias para Rust/WASM, preservando o caminho TypeScript de compatibilidade.
- Testados movimentos, visão, ataques, sessões, 361 conjurações e 3.888 áreas de magia. Build de produção concluído.
- A migração do motor visual e das regras restantes continua pendente.

### 2026-12-03: fase 1 + polimento visual
- Criada a base: menu, saves, cenas, grade, iniciativa, inventário, baús, NPCs, roubo, regras da casa.
- Testado no navegador: turnos, ataque/erro, morte de NPC e saque, equipar/comer, troca de cena.
- Corrigido: dano do mestre (−PV) não matava NPC (agora usa `damage()`); turno avança se o
  combatente atual morre.
- Modelos refeitos: humanoides com armaduras por tipo (tecido, cota, placas, couro), capas,
  elmos/capuzes, armas e escudos detalhados; lobo e aranha novos; props novos (árvore morta,
  lápide, ossada, estandarte, braseiro, torre, ruína).
- Iluminação e cores dark fantasy; vinheta; criaturas destacadas no ASCII.
- Setas do mapa corrigidas; UI dark fantasy (tipografia serifada, painéis, botões vermelho-sangue).
- Criados `HISTORICO.md`, `CLAUDE.md` e hooks em `.claude/` (pull ao abrir, lembrete de commit/push).

### 2026-12-04: publicação no GitHub Pages
- `vite.config.ts` usa `base: '/mesa-ascii/'` no build; workflow publica a cada push.
- Testado no site publicado: menu carrega sem erros; mestre abriu sala Online e um jogador
  entrou por outra aba (PeerJS funcionando).
- Nova regra de envio: commit/push só quando o dono pedir ou encerrar a sessão. Removido o
  hook `Stop` que cobrava push; criado `UserPromptSubmit` (`end-of-day.mjs`) que reconhece
  frases como "vamos encerrar por hoje"; o hook de abertura agora avisa se ficou algo sem enviar.

### 2026-12-04: novo menu inicial (Mestre / Jogador)
- Menu refeito: início com dois papéis. Mestre navega campanhas → mapa da campanha (gerado em
  ASCII a partir do id da campanha, lugares como marcadores arrastáveis) → lugar (inimigos, NPCs,
  baús, planta baixa ASCII) → abrir a mesa; o fundo 3D mostra o lugar escolhido.
- Jogador: biblioteca de personagens no navegador, criar personagem, entrar numa mesa.
- Testado no navegador (Playwright): criar campanha, criar lugar, arrastar marcador, abrir a mesa
  no Templo e jogador entrar por outra aba com a ficha criada; sem erros no console.
- Conversado e adiado: modelos 3D do Tripo (GLB com auto-rig, trocar materiais por `lit()`),
  persistência (IndexedDB, migrações, cópias automáticas, ficha separada da peça na mesa) e
  save na nuvem com Neon (Data API + Neon Auth, sem senha no site).

### 2026-12-04: criador de personagem pelo Livro do Jogador
- `LDJ.md` e `GM.md` (D&D 5e 2014, PT-BR) na raiz como base de regras, fora do repositório.
- Dados em `src/game/dnd/`: classes com características 1–20, subclasses, conjuração, raças, antecedentes,
  talentos, magias e itens do livro (resumos próprios).
- `ficha.ts`: atributos finais, PV, proficiência, perícias, espaços de magia (inclusive tabela de
  multiclasse e Magia de Pacto separada), CD/ataque por classe, equipamento e conversão em criatura.
- Criador em etapas com pendências por etapa; ficha completa; fluxograma de progressão por classe.
- Nível inicial (−/+, XP pelo nível) e multiclasse (pré-requisitos, proficiências parciais, PV com dado
  cheio só no 1º nível da classe inicial, magias por classe, incrementos/talentos por nível).
- Ficha no jogo mostra raça, testes de resistência, CD/ataque de cada classe, espaços e pacto.
- Testado no navegador: Mago Alto Elfo 1, Guerreiro 2 / Mago 1, Clérigo 3, Bruxo 11 (Arcana Mística,
  Robusto), todas as raças e classes, entrar na mesa com a ficha; sem erros no console.

### 2026-12-05: bestiário do mestre e horror gótico
- `src/game/dnd/monstros.ts`: formato do bloco de estatísticas, tabela de ND do Guia do Mestre (XP,
  proficiência, CA/PV/ataque/dano/CD sugeridos), estimativa de ND e conversão em peça na mesa.
- 120 criaturas embutidas: humanoides e monstros do SRD 5.1, 37 criaturas góticas do Manual dos Monstros
  (banshee, ressurgido, cavaleiro da morte, senhor das múmias, demilich, bruxas, licantropos, golem de
  carne, espantalho, horror de elmo, pragas, enxames...) e as da campanha de demonstração.
- Criaturas antigas conferidas contra o `MM.md` (ataques, deslocamentos, imunidades corrigidos).
- Bestiário (menu do mestre e na mesa), editor, ficha com bloco de estatísticas e "editar esta criatura";
  menu de contexto com um ataque por arma/ataque natural.
- Testado: validação das 120 fichas, combate (imunidade ao fogo, veneno com teste e metade), navegador
  (editar, criar, filtrar gótico, pôr lobisomem na mesa); sem erros no console.
- Conversado: TripoSG local (com MCP) para o piloto de modelos 3D. Precisa rodar o Claude Code no PC
  com a GPU; cor por partes (materiais `lit()`) via script do Blender, não textura.

### 2026-12-06: câmera do jogador, luz e visão
- `src/game/vision.ts`: fontes de luz com os raios do livro, grade de luz com linha de visão (paredes
  bloqueiam), sentidos por criatura (ficha: raça; bestiário: bloco; modelos antigos: corpo), visão por
  quadrado, `canSee` e luzes disponíveis (itens, pacotes de equipamento, truques).
- Motor: vantagem/desvantagem por visão com motivo no registro; intent `light` (acender/apagar);
  `dm.setMoonlight`; furto com −5 na Percepção passiva em penumbra.
- Renderer: câmera que segue o personagem; névoa de guerra no passe ASCII; criaturas fora da visão somem;
  luz carregada só com fonte acesa. Itens novos: lanterna coberta, lâmpada, vela.
- HUD: luz no quadrado e sentidos na barra, botões de acender/apagar, iniciativa esconde quem não se vê,
  ajuda própria do jogador; painel do mestre com lua cheia e "ver pela visão do selecionado"; ficha com
  Sentidos (mestre ajusta a visão no escuro).
- Testado: motor (tocha, ataque no escuro com vantagem), navegador com mestre + jogador (névoa, tocha,
  câmera fixa e seguindo, lua cheia, visão no escuro editada, mestre vendo como o jogador); sem erros.

### 2026-12-06: travamentos, visão no modo 3D e grade no 3D
- Travamentos: a luz carregada de cada personagem existe sempre (intensidade 0 quando apagada) e
  criaturas escondidas só ocultam a malha; assim o Three.js não recompila os shaders quando muda o
  número de luzes. A névoa só é reenviada à GPU quando a visão muda de fato (chave em cache).
- Visão progressiva: calculada pelo quadrado que o boneco ocupa na animação, não pelo destino do
  clique; a névoa vai abrindo a cada passo.
- Modo 3D (Tab): mesma névoa de guerra, lembrança e penumbra do ASCII, por pixel (posição
  reconstruída pela profundidade); grade de 1,5 m no chão e marcas de alcance, caminho, alvo e
  casa sob o mouse.
- Testado no navegador (jogador e mestre, ASCII e 3D); sem recompilações durante a caminhada.

### 2026-12-06: câmera pelo mouse (jogador e mestre)
- Jogador: arrastar com o botão direito gira (de lado) e inclina (para cima/baixo) a câmera em volta
  do personagem, igual ao mestre; Q/E também giram. A câmera continua presa ao personagem. O ângulo escolhido não volta ao padrão ao trocar de
  personagem.
- Mestre: arrastar com o esquerdo anda pelo mapa (só depois de ~6 px, para não atrapalhar cliques;
  soltar após arrastar não conta como clique; a ferramenta Terreno continua pintando); arrastar com o
  direito gira (de lado) e inclina (para cima/baixo) a câmera.
- Ajuda (jogador e mestre) atualizada. Testado no navegador.

### 2026-12-07: personagens prontos para testar
- `src/game/dnd/prontos.ts`: três fichas de 3º nível que passam na validação do criador:
  Tomas Reiner (humano guerreiro campeão, sem visão no escuro, tochas), Hilda Pedraferro (anã da
  colina clériga da vida, visão no escuro 18 m, cura) e Pip Folhaseca (halfling pés-leves ladino ladrão,
  lanterna, furto).
- Entram sozinhas na biblioteca do jogador na primeira vez (flag `mesa-prontos-v1`); apagar não as traz
  de volta, mas há um link "repor personagens prontos de teste". O cartão mostra "pronto para testar".
- Testado no navegador: as três aparecem e a clériga entra na mesa com 27 PV e CA 15.

### 2026-12-08: combate mais lento e visual, tabela de iniciativa e painel do personagem
- Palco dos dados (`src/ui/DiceStage.tsx`, `src/ui/present.ts`): ataque, dano, iniciativa, poções e
  `/r` rolam num quadro no alto da tela, com o formato do dado (d4 a d20), número girando até parar,
  conta (d20 + bônus vs CA) e resultado (ACERTOU, ERROU, CRÍTICO!, FALHA CRÍTICA). O dado descartado da
  vantagem aparece riscado. Clique pula. ~4 s por ataque com acerto.
- Enquanto o dado rola, a tela mostra o estado de antes (`stage.frozen`): vida, morte, registro e ordem
  de iniciativa só mudam quando o dado para. Com dados, o anfitrião manda os eventos antes do estado.
- Motor: eventos de dado com as faces (`faces`, `mod`, `vs`, `outcome`), evento `turn` (aviso grande
  "SUA VEZ" / "Vez de X", seleciona e centraliza quem joga). `RollResult.dice` guarda cada dado.
- Tabela de iniciativa na direita, abaixo do registro: ordem, total, d20 + DES, empate mostra a
  Destreza, destaque de quem joga, ação/bônus/movimento restantes, fim do turno / próximo turno.
- Turnos corrigidos: remover ou matar quem está na vez (ou antes dele) não pula mais a vez errada;
  entrar no combate segue o desempate por Destreza; jogador fora da iniciativa não anda durante o
  combate; clicar num inimigo na tabela não troca o painel do jogador.
- Painel do personagem embaixo: PV, CA, deslocamento, mão direita/esquerda (arma com bônus e dano,
  escudo, tocha acesa), armadura, luz e ações do turno. Jogador vê só o próprio; mestre, o selecionado.
- Testado: motor (turnos com remoções e mortes) e navegador com mestre + jogador.

### 2026-12-08: clique do mestre num adversário abre as ações
- Com uma criatura selecionada, o clique do mestre num adversário dela (marcação "hostil" diferente)
  abre o menu de ações (atacar, furtar, ficha...) em vez de passar a controlar o alvo. Aliados continuam
  sendo selecionados no clique; "Selecionar / controlar" segue no menu. Testado no navegador.

### 2026-12-08: magias, ação bônus, mãos, ataque de oportunidade e painel do mestre em botões
- Barra de ações (`src/ui/ActionBar.tsx`) acima do painel do personagem: ⚔ Atacar, ✦ Truques, ✧ Magias,
  ⚡ Ação bônus, » Ações, 🎒 Itens, ✋ Mãos. Cada uma abre as opções (indisponíveis aparecem apagadas com o
  motivo) e depois a lista de alvos à vista com a distância; magias de vários alvos marcam até o máximo;
  botões 1º/2º conjuram com espaço maior. O clique direito numa criatura também lista as magias.
- Magias no motor (`src/game/magia.ts` + intent `cast`): ataque mágico vs CA, teste de resistência
  (metade quando a magia diz), cura + modificador, Mísseis Mágicos, áreas (esfera, cubo, cone, linha),
  truques escalam no 5/11/17, nível acima, espaços gastos, concentração (teste de Con ao levar dano),
  regra da magia de ação bônus. Efeitos: Escudo da Fé, Bênção, Ajuda, Armadura Arcana, Escudo Arcano,
  Raio Guiador (vantagem no próximo ataque), condições de magias como Imobilizar Pessoa, Luz.
- Ação bônus e ações (intent `act`): poção como ação bônus, ataque com a segunda arma leve, Retomar o
  Fôlego, Ação Ardilosa (Disparada/Desengajar/Esconder), Disparada, Desengajar, Esquivar, Esconder.
  Ataque Extra no 5º nível. Estilos de luta Defesa, Arquearia e Duelismo contam.
- Ataque de oportunidade: sair do alcance corpo a corpo de um inimigo que vê você gasta a reação dele
  e ele ataca antes de você sair; a reação volta no turno dele; cair no caminho para o movimento.
- Mãos: escolher mão direita/esquerda para cada arma, trocar de mão, guardar; escudo só na esquerda;
  em combate, trocar arma é livre no seu turno, escudo gasta a ação, armadura não dá.
- Painel do mestre virou botões (Ferramentas, Movimento, Combate, Cena, Descanso) com as opções ao
  lado; descanso curto/longo recupera PV, espaços e habilidades.
- Testado: motor (Hilda, Tomas e Pip contra lobos) e navegador com mestre + jogador.

### 2026-12-08: descrições nas opções e ataque de arremesso
- Cada opção da barra de ações (magias, truques, ataques, ações, ações bônus, itens) ganhou um botão
  **?** que abre a descrição dentro da própria caixa: texto da magia, nível maior, escola/tempo/alcance/
  componentes/duração; números do ataque e o que cada propriedade da arma faz; efeito extra dos ataques
  do bestiário; regra das ações; texto e números dos itens.
- Arremesso: adaga, machadinha ou lança na mão direita dão um segundo ataque à distância (6/18 m, mesmo
  atributo do corpo a corpo); a arma cai no chão ao lado do alvo. Aparece também no clique direito.
- Testado: motor (arremesso a 5 quadrados) e navegador com mestre + jogador.

### 2026-12-08: mestre segue a economia de ações, Ataques Múltiplos pela ficha e desselecionar
- Bug: o motor deixava o mestre ignorar "ação já usada", então um esqueleto controlado por ele atacou
  três vezes. Agora criatura na iniciativa só age na própria vez, com uma ação e uma ação bônus, mesmo
  controlada pelo mestre (ataque, magia, poção, furto, ações). O mestre ainda reposiciona e ajusta PV.
- Ataques Múltiplos lidos do texto do bloco (`multiattackCount` em `monstros.ts`): "Faz dois ataques" = 2,
  "três ataques" = 3, "Usa o Raio de Fogo duas vezes" = 2, "Usa o Olhar... e faz um ataque" = 1; sem o
  bloco, 1 ataque por ação. Conferido nos 47 monstros que têm. O menu Atacar mostra o texto e quantos restam.
- Mestre: um quadradinho vermelho ✕ no fim da barra de ações (depois de Mãos) e o Esc (com nada
  aberto) tiram a seleção.
- Testado: motor (esqueleto 1, troll 3, múmia 1 ataque por ação) e navegador.

### 2026-12-09: campanha de horror gótico (regras da mesa, Mestre do Tabuleiro, Ravenloft)
- `Curse_of_Strahd.md` (campanha e regras da mesa) fica na raiz junto com os livros e entrou no `.gitignore`.
- Mestre do Tabuleiro (`tabuleiro.ts`): Torre, Cavalo, Bispo e Rainha com especiais, Xeque-Mate, Salto do Rei
  e salto das peças pelo mapa (casas destacadas), pontos de feitiçaria na barra. PV temporários no motor.
- Linhagens Dhampir (mordida com +PV/+bônus), Hexblood (magias grátis), Reborn; bônus +2/+1 ou +1/+1/+1;
  tamanho Médio/Pequeno. 8 Dons Sombrios com efeito do 1 natural, Golpe Sombrio, Cacofonia, truques e
  magias grátis; Toque da Morte banido por regra da sala.
- Subclasses Colégio dos Espíritos (bardo) e O Morto-vivo (bruxo, Forma do Pavor na ação bônus).
- Antecedentes Assombrado (duas versões) e Investigador, características alternativas, tabelas de horror,
  Sementes de Medo, bugigangas góticas e de horror no criador; ficha mostra dom, medos e sabores.
- Itens: Espada Solar, Sol de Platina, Fêmur da Santa Mártir, Lança Sanguinária, armas prateadas, estaca,
  água benta e outros (bônus mágico, dano extra contra mortos-vivos, dano convertido).
- Motor: magia do domínio (falha/avisos), estresse como penalidade, exaustão com efeitos, névoa mortal
  (Con CD 20 por turno), Teste de Medo, maldições, leitura das cartas só para o mestre.
- Testado: motor por script (tabuleiro, mordida, sombra, toque banido, pavor, magias grátis, névoa,
  Espada Solar) e navegador (criador completo de um Dhampir bruxo e menu Horror do mestre).

### 2026-12-10: inventário Witcher, carga, fim do ASCII e mago de teste
- Inventário novo em tela cheia no estilo The Witcher 3 (`Inventario.tsx`): categorias, ordenação, grade com
  tamanho por tipo, cartão com comparação, arrastar e clique duplo para equipar, figura com os espaços.
- Carga (`carga.ts`): peso em kg, capacidade por Força e tamanho, Aspecto do Urso (marcar na bolsa), Força do
  Touro, regra da sala "Carga"; o deslocamento e a desvantagem seguem a carga. Lanterna e lâmpada com o peso do livro.
- `ICONES.md`: 169 prompts (em inglês) para gerar os ícones dos itens, com formato, proporção e estilo.
- Fim do ASCII: saíram `ascii.ts`, o atlas de glifos, o botão "ver ASCII/3D", a tecla Tab e a densidade.
  Acabamento novo em `post.ts` (bloom, ACES, grade adaptada à luz, gradação, névoa suave, chuva com respingos e
  relâmpagos, FXAA, vinheta e granulação). Chão com relevo, aspereza por piso e chão molhado; luz de contorno.
- Mago de teste pronto (Elandril Vasquen, alto elfo, Escola de Evocação, 3º nível, Sábio), com grimório de 10 magias.
- Testado: carga por script; inventário, os quatro climas, chuva, visão de um personagem e o mago numa mesa
  (17 PV, CA 13, CD 13, +5, espaços 4/2) no navegador; quem já tinha os prontos recebe só o mago.

### 2026-12-10: nome "Mesa Sombria" e mapas do menu sem ASCII
- O jogo passa a se chamar **Mesa Sombria** (logotipo no menu, barra de cima, título da aba). O endereço do
  site e o repositório continuam `mesa-ascii`, para não quebrar o link dos amigos.
- Mapa da campanha pintado em canvas (mar, costa, campos, matas, montanhas com sombra) e planta baixa do lugar
  com pisos coloridos, luzes, objetos e criaturas como marcadores, com legenda.
- Ponto de restauração antes dos assets 3D: commit `734d389` (voltar com `git revert` dos commits seguintes; etiqueta local `checkpoint-antes-assets`).

### 2026-12-10: efeitos 3D sombrios (texturas, grama, névoa, fogo, pedras)
- Chão e paredes com texturas fotográficas do Poly Haven (CC0): grama rala, lama com folhas, terra da
  floresta, calçamento com musgo, lajes de mosteiro, tábuas escuras e muro de pedra com musgo
  (`src/assets/tex/`, cor 1024 px + normal/rugosidade 512 px, em `textures.ts`). Grama misturada com lama.
- Grama 3D (`grass.ts`): milhares de folhas num InstancedMesh, vento no shader, seguindo a borda irregular
  das casas de grama.
- `particles.ts`: chama em shader (cartão virado para a câmera, forma de gota com ruído) no lugar dos cones;
  brasas subindo de cada fogo; poeira flutuando em volta da câmera, com cor por ambiente.
- Névoa rasteira no acabamento (`post.ts`): fiapos que se arrastam, mais densa à noite e na chuva,
  acesa perto das luzes. A grade fica mais discreta no escuro.
- Pedras com musgo escaneadas (`src/assets/models/`, 13 variações, ~430 KB), comprimidas com gltf-transform
  (meshopt + webp). Carregam em segundo plano; até chegarem, aparece a pedra procedural.
  Tentados e descartados: tronco morto "quiver" (claro demais), toco e tronco caído.
- Créditos: texturas e pedras são do Poly Haven (polyhaven.com), licença CC0.

### 2026-12-10: paredes de volta, luz conforme as regras, inventário menor e câmera fixa
- Paredes sumidas desde o envio anterior: o shader da textura das paredes não compilava (um trecho com
  `${...}` estava entre aspas simples). Corrigido em `materials.ts`; o templo tem paredes de novo.
- Luz e visão: as luzes 3D (tocha do cenário, braseiro, tocha/lanterna/Luz carregadas) agora alcançam o raio
  das regras (luz plena + penumbra). O acabamento (`post.ts`) clareia as sombras conforme o nível de visão de
  cada quadrado, com uma curva que preserva a textura: luz plena aparece, penumbra fica mais apagada e a visão
  no escuro mostra a escuridão em tons de cinza até o alcance (antes o mago via preto sem luz 3D por perto).
- Inventário: janela centralizada menor (até 980×640) com o jogo visível em volta; a figura ASCII deu lugar a
  uma "foto" do modelo 3D do personagem com o equipamento atual (`render/portrait.ts`).
- Câmera do jogador: inclinação fixa de novo; o botão direito (ou Q/E) só gira na horizontal, e a roda dá zoom.
  O mestre continua com câmera livre (gira, inclina e arrasta).
- Testado no navegador com o mago (Elandril) no Templo Submerso: antes/depois do truque Luz, visão do mestre,
  inventário e ângulos da câmera.

### 2026-12-10: ícones dos itens e câmera com inclinação limitada
- 166 ícones gerados pelo dono (fundo transparente) entraram no jogo: os PNGs originais (255 MB) foram para o branch
  `icones-originais`; na `main` ficam cópias em `.webp` (lado maior até 300 px, ~1,9 MB no total). Nomes conferidos
  com o `ICONES.md`: faltam só `mace`, `hand_crossbow` e `heavy_crossbow` (a IA recusou), que seguem com o glifo.
- Inventário aceita `.webp`/`.png`/`.jpg`; saiu a mistura "clarear" dos ícones (era para fundo preto).
- Câmera do jogador: inclina só ~10° para cima/baixo do ângulo padrão, e cada arrasto com o botão direito vale num
  eixo só (de lado gira, para cima/baixo inclina; nunca na diagonal). Mestre segue livre.

### 2026-12-10: inventário fluido, duas armas, proficiência e saquinho no chão
- Inventário: a lista não ficava em cache (o mestre altera o estado no lugar), então tirar o escudo já mostra o item;
  a descrição aparece colada ao item e nunca sai da tela; "Pernas" virou "Calças" e Torso/Mãos/Calças/Pés têm o
  mesmo tamanho; com ele aberto, uma camada cobre o mapa e os painéis e o teclado não mexe a câmera.
- Grevas Escuras (ícone de bota de placas) iam no espaço das pernas: agora vão nos pés; monstros e saves antigos
  foram ajustados.
- Armas: novo `game/armas.ts` com as categorias de cada arma; a peça guarda `weaponProfs` e `feats` da ficha.
  Sem proficiência, o ataque perde o bônus de proficiência. Ambidestro passou a valer. A descrição da arma da
  mão esquerda mostrava o dano com o atributo (só o texto estava errado).
- Escolha do alvo (magia ou ataque) ganhou o botão "?" com a descrição.
- Largar um item: o saco do chão virou um saquinho de moedas no canto da casa (antes ficava escondido sob o
  personagem), com moedas que brilham de leve.
- Mesas salvas: `game/migrar.ts` deduz as proficiências dos PJs antigos pela classe/raça ao abrir a mesa, e quando
  o jogador volta com a ficha a peça é atualizada (proficiências, talentos, estilos) sem perder PV, itens nem lugar.
- HUD do mestre e do personagem um pouco maiores (`zoom`), registro mais baixo e inventário maior.
- Testado no navegador: ladino com espada curta e adaga (ataque + ação bônus), montante sem proficiência, Raio
  de Fogo com "?", tirar/pôr escudo com a ficha aberta (mestre e jogador), clique fora bloqueado, saquinho e
  migração/volta do jogador.

### 2026-12-10: ícones em todas as telas e lista do que falta
- Os ícones só apareciam na grade do inventário; barra de ações (Itens, Mãos, poções), janela de saque, painel das
  mãos (inclusive a luz acesa) e o cartão do item mostravam o glifo. Agora todos usam a imagem (`ui/icones.tsx`).
- Moeda de ouro: o jogo usa `src/assets/itens/gold_coin.webp` quando existir (ouro, preços, saque); até lá, ◉.
- Revisão dos 166 ícones: Placas Sombrias saiu como um cavaleiro inteiro e Fantasia como uma pessoa; Ídolo de Ouro
  ficou em estilo asteca. Prompts novos, a moeda e as 3 armas que faltam (com prompts que evitam a recusa) estão no
  novo `ICONES_FALTANDO.md`.

### 2026-12-10: tela de carregamento, HUD maior, câmera e últimos ícones
- A aba do mestre parecia "feia" e a do jogador "bonita": era só o carregamento (a segunda aba usava o cache).
  Agora um véu escuro com "acendendo as tochas…" cobre o mapa até texturas e modelos chegarem (ou 20 s), e as
  texturas tentam de novo até 3 vezes se a rede falhar.
- Painel do mestre e painel do personagem maiores (`zoom` 1,3 e 1,22): o aumento anterior quase não aparecia.
- Câmera do jogador inclina bem mais: de ~32° (quase rente) a ~80° (quase de cima). Em ângulos baixos a parede da
  frente pode esconder o personagem.
- Últimos ícones entregues pelo dono (moeda de ouro, maça, besta de mão, besta pesada, garras, presas) e três
  refeitos (Placas Sombrias, Fantasia, Ídolo de Ouro). Comprimidos para `.webp`; originais em `icones-originais`.
  `ICONES_FALTANDO.md` agora só explica como pôr um ícone novo.

### 2026-12-10: carregamento sem travar, aba Horror, inventário e ficha A4
- Ao abrir o site, o menu, a mesa ou trocar de mapa a página parecia travada. Agora: tela "carregando…" no
  `index.html` enquanto o jogo baixa; o menu aparece na hora e a cena do fundo surge quando fica pronta; na mesa, o
  véu "acendendo as tochas…" é pintado antes de montar a cena; na troca de mapa, "preparando o mapa…" cobre a tela
  enquanto o mapa novo é montado. `Renderer.warm()` compila os shaders em paralelo e pausa os quadros até terminar.
- Aba Horror do mestre refeita: alvo em botões, cartão por personagem com marcadores de estresse e exaustão,
  ajustes lado a lado, Teste de Medo numa linha com atalhos de CD, névoa e maldições com formulário recolhível.
  Os menus do mestre param acima do painel do personagem (descontando o `zoom`) e rolam.
- Inventário: arrastar de uma mão para a outra (`swapHands`); guardar um item abre a aba da categoria dele com o
  item em destaque; botão X fecha a janela.
- Aba Personagem virou uma folha A4 de pergaminho (`ui/Ficha.tsx`), sem fonte de terminal nem símbolos ASCII.
  Novo `ICONES_INTERFACE.md` com os prompts dos 21 ícones de interface que faltam.

### 2026-12-10: Ferramentas do mestre com imagens
- O inventário voltou aos símbolos de antes (abas, vitalidade, defesa, peso), a pedido do dono.
- Nas Ferramentas do mestre saíram os caracteres ASCII: terreno mostra a textura real de cada piso; Objetos, Baú e
  Criaturas mostram miniaturas 3D feitas com os mesmos modelos do mapa (`propThumb`, `chestThumb` em `portrait.ts`);
  Selecionar e Apagar usam luvas e pé de cabra até ter ícone próprio; criaturas da lista com losangos por cor.
- Escolher Terreno, Objetos ou Criaturas abre as opções numa caixa separada ao lado das ferramentas.

### 2026-12-10: HUD na moldura nova
- O painel do personagem virou a moldura enviada pelo dono (`hud_mestre.webp` com o X, `hud_jogador.webp` sem;
  convertidos de `hudpersonagem.png` e `hudmestre.png`, que estavam com os nomes trocados). O vermelho da aba
  Ações, que vinha pintado na imagem, foi tirado: só a aba aberta fica vermelha.
- Abas: Ações (Atacar, Ação bônus, Outras ações, Mãos), Magias (Truques e Magias), Inventário (abre a ficha),
  Itens; X do mestre fecha o personagem selecionado. Acender/apagar luz foi para Outras ações.
- Retrato redondo 3D, nome (encolhe se for longo), nível ou ND, barra de vida vermelha com coração, linha com CA,
  deslocamento, luz e condições; mão direita e esquerda com ícone, nome e dano/CA (monstros mostram os ataques
  naturais). Sem barra de mana. Tudo escala com a largura da moldura (unidades `cqw`).

### 2026-12-10: itens mágicos com sintonização, menu de magias maior e prompts dos ícones de magias
- Espaços novos no inventário (anéis, capa, cinto) e 18 itens mágicos do SRD com textos próprios.
- Sintonização: começa ao vestir (ou pelo botão "✦ Sintonizar"), barra com "faltam N min" no espaço, no inventário e
  no HUD; o relógio do anfitrião conclui depois de 1 minuto real, e o descanso curto/longo do mestre conclui na
  hora. Combate interrompe; limite de 3; desfazer é outro descanso. Os efeitos só valem sintonizados: CA e
  resistências (`armorClass`, `saveBonus`), atributos (`abilityScore` usado no motor, carga e ficha), bônus e
  dano extra de armas.
- Menu de magias: Magias à esquerda e Truques à direita; as caixas da barra de ações ficaram 30% maiores.
  Quando só sobra espaço de nível maior, aparece o botão do nível que será gasto.
- Conferidos os espaços de magia (tabelas de conjurador completo, meio, um terço, bruxo e multiclasse; gasto,
  upcast, truques, pacto no descanso curto e tudo no longo): estavam certos.
- `ICONES_MAGIAS.md`: prompt de ícone para cada uma das 361 magias; `ICONES_FALTANDO.md`: prompts dos 18 itens mágicos.

### 2026-12-11: ícones das magias, página da magia e correções da HUD
- Ícones das 361 magias (feitos pelo dono no branch `icones-originais`) convertidos para webp de 256 px
  (`src/assets/magias/<id>.webp`, 6,3 MB no total) e ligados no menu Magias/Truques, na ficha (chips com ícone e
  nome) e na escolha de magias do criador; sem imagem, aparece ✦.
- O `?` de cada magia abre a página dela dentro da caixa: imagem grande, escola e nível, classes, conjuração,
  alcance, área, componentes, duração, ataque ou resistência com CD, dano/cura, descrição, nível maior, espaços
  restantes e avisos do domínio. Botões "← Voltar às magias" (ou Esc) e "Conjurar" (um por nível quando há escolha).
- HUD com ataque natural (Lich, Vampiro): mostra o ícone de desarmado e o nome inteiro em duas linhas, e a mão
  esquerda vazia quando só há um ataque; armas do bloco como "Espada Grande" acham o ícone da arma.
- Tirada a área "Mãos" do menu Ações.

### 2026-12-11: animação das magias, teleporte e teste das 361 magias
- Evento `spell` do motor (antes dos dados) e `Renderer.spellFx`: efeito por forma e cor; a fila de apresentação
  espera a animação antes de rolar o dado. Brilho das partículas cai a zero antes da borda e o bloom largo ganhou
  uma segunda passada (os halos apareciam quadrados).
- Teletransporte: Passo Nebuloso (9 m, casas que o personagem vê) e Porta Dimensional (150 m) escolhem a casa no
  mapa como o Salto do Rei; o motor valida espaço livre e alcance.
- Tabela `EFFECTS` com 67 magias que antes só iam para o registro; alvos mortos para Revivificar/Ressurreição;
  efeitos com resistência a tipos de dano; dano acorda do Sono.
- Script que conjura cada uma das 361 magias no motor: todas funcionam e tocam a animação. Corrigidos: Produzir
  Chama, Lâmina Flamejante e Toque Vampírico atacavam o próprio conjurador; Bruxaria, Marca do Caçador, Bordão
  Místico e Arma Elemental davam dano na hora; alcance "Visão/Ilimitado" nunca alcançava (Tsunami, Tempestade).
- As animações foram escritas por um agente com modelo menor a partir de uma especificação; regras e revisão aqui.

### 2026-12-11: Passo Nebuloso some e reaparece, HUD menor e câmera do jogador
- O evento `spell` usava o campo `to` para a casa de destino, e `to` é o campo que diz a quem o evento vai:
  com um objeto ali, ninguém recebia a animação. Renomeado para `src`/`dst`. Agora o Passo Nebuloso some numa
  nuvem de fumaça e reaparece na casa escolhida, sem andar até lá.
- Raio de Fogo: projétil maior e mais lento, explosão mais forte; o brilho das magias não é mais apagado pela
  visão no escuro (cinza) nas casas de penumbra.
- HUD do personagem menor (no máximo 800 px de largura, encolhe até 540 px em telas pequenas).
- Câmera do jogador: continua um eixo por vez, mas o eixo segue o movimento recente do mouse (troca sem soltar
  o botão); inclinação vai de quase rente ao chão até quase vista de cima.

### 2026-12-11: palco dos dados novo e ordem dados → golpe → dano
- Palco dos dados redesenhado: moldura dourada, dados maiores, escudo com a CA/CD do alvo, conta em etapas
  (dado + modificador = total vs CA), barra mostrando por quanto passou ou faltou, resultado em destaque;
  escudo treme quando a CA é superada; crítico com faíscas; dano com o tipo na cor do elemento.
- Tudo mais devagar (d20 ~3,8 s, dano ~2,9 s na tela; clique continua pulando).
- Ordem nova na fila de apresentação (`present.ts`): golpes e magias esperam os dados da ação; depois o golpe ou a
  magia toca, o acerto/erro e o dano aparecem quando o efeito atinge o alvo (`spellfx` informa o tempo), e só ~1 s
  depois a vida cai.
- Ajuste: o painel dos dados sai da tela e há uma pausa de 0,7 s antes do golpe/magia começar (antes o painel
  sumia junto com a animação e mal dava para ver); a vida cai 1,4 s depois do impacto.
- Ao conjurar num alvo, o personagem vira para ele, ergue o braço enquanto canaliza e avança ao soltar.
- `DADOS_ANIMACAO.md`: prompts para gerar vídeos de rolagem de cada dado (faces lisas, o jogo escreve o número);
  originais vão na pasta `dados-originais/` (fora do git).

### 2026-12-11: painel de dano mostra o que cada alvo levou
- O painel mostrava só o total rolado: num teste de resistência que passou (metade), com resistência ou
  imunidade, o número não batia com a vida perdida. Agora o evento de dado traz `applied` (quanto cada alvo levou
  e por quê) e o palco mostra "rolado" e, embaixo, uma linha por alvo ("passou no teste: metade → 2 de dano fogo").
- O bônus que não é dado entra na conta do painel (`mod`): dano de arma ("5 + 4 = 9") e de magias; Mísseis
  Mágicos mostra "(3 + 1) × 3 = 12".
- Script conferiu as 361 magias e 84 ataques com arma: dados + bônus sempre fecham com o total; nas armas, o dano
  final também bate com a vida perdida (nas magias, a única diferença foi dano maior que a vida do alvo).

### 2026-12-14 — Iluminação e miniaturas 3D
- A direção da luz, o contraste e a intensidade dos reflexos variam com o horário, a chuva e a masmorra. O céu HDR procedural dá reflexos aos metais e à água.
- Sombras de contato, feixes de luz na névoa, poças na chuva, ondulações no rio e variação na iluminação do capim.
- Novos detalhes nos rostos, cabelos, capas, armaduras, escudos, lâminas e cajados. As texturas acompanham o movimento das peças. Corrigida a seleção da cor das capas.
- O ponto de restauração anterior às mudanças é `dd654eb`. Para voltar apenas ao visual anterior, recupere desse commit os arquivos `Renderer.ts`, `post.ts`, `materials.ts`, `grass.ts` e `builders.ts` em `src/render/`.
- Verificados o build local com TypeScript e Vite, a geometria de 53 combinações e a compilação de 16 pares de shaders.

### 2026-12-15 — Movimento, água, iluminação e desempenho
- Ponto de retorno em `checkpoint/pre-animacoes-37fb4bc`, na versão `37fb4bc`.
- Curvas de movimento da Quaternius amostradas no ozz-animation e adaptadas ao esqueleto procedural. Passos guiados pela distância, cotovelos articulados, transições de repouso e corrida, gestos de ataque, conjuração e reação ao dano.
- Respingos ao caminhar no rio, ondas, impactos, arcos de golpes próximos e anéis de cura e magia com recursos do Effekseer. Os efeitos usam a profundidade da cena e o brilho HDR. A troca de mapa limpa os efeitos temporários.
- Névoa iluminada pelas chamas, feixes direcionais, luz nas margens e cáusticas em movimento. O mapa periódico de ruído e Voronoi substitui cálculos de ruído por pixel na névoa.
- Peças rígidas agrupadas por articulação e material, árvores agrupadas, capim dividido em setores visíveis. Os 13 modelos de rocha passam de 30.174 para 10.172 triângulos no nível distante e compartilham os vértices originais.
- Build de produção e renderização WebGL 2 por software em 640 × 360. No teste da clareira com as rochas procedurais, a primeira imagem passou de 1.462 para 733 chamadas de desenho. As 13 criaturas da campanha mantiveram 64.086 triângulos. Contagem de chamadas não mede FPS.
- Verificadas a iluminação noturna, chuva ao entardecer, água, impacto, cura e masmorra. Testado o ciclo dos efeitos das 361 magias, a visibilidade, o ajuste automático de resolução e a decodificação dos índices nos dois GLBs. Regras, rede e formato dos saves permanecem iguais.

### 2026-12-15 — Migração parcial para Rust e ataques à distância

- Partimos de `05812e6`. O núcleo Rust/WASM calcula caminhos, movimento, carga, luz, visão, dados e parte do combate, do editor, da sessão e das animações. O formato de save continua na versão 1.
- A barra de ações, o menu e o mestre aplicam a linha de visão individual aos ataques à distância. Uma criatura viva no trajeto impõe desvantagem. O bloqueio ocorre antes do gasto de recursos.
- A partida continua usando Three.js. O protótipo independente usa Rust, wgpu e WGSL. A comparação de cinco cenas com o mesmo renderizador preservou o visual. As medições de desempenho variaram com a carga.
- Para retomar em outro PC, use a branch `migracao-rust`, rode `npm ci` e `npm run dev`. O modo de desenvolvimento compila o núcleo localmente ou usa TypeScript. O protótipo separado exige npm run build:gpu. Consulte `MIGRACAO-RUST.md` para os testes e os limites desta etapa.

### 2026-12-16: glossário de itens do mestre, "?" na criação e regra do Rust

- Nova aba **Itens** no painel do mestre: glossário com todos os itens divididos em categorias (armas, armaduras e
  escudos, vestimentas, anéis e amuletos, poções, comida, munição, tesouros, diversos), cada uma com ícone e contagem.
  Busca sem acento por nome e descrição, filtro de mágicos, ficha do item (dano, CA, cura, bônus, poder, peso, valor)
  e ações com quantidade: dar para qualquer criatura da cena ou guardar em baú/recipiente.
- A quantidade é decidida no Rust (`gear.rs`): itens empilháveis (comida, poção, munição, tesouro, diversos) viram uma
  pilha; os demais viram cópias. Aceita de 1 a 99. Dar avisa no registro ("recebeu 3 × Poção de Cura"); guardar no baú
  não avisa, para o conteúdo continuar secreto. O caminho em TS acompanha o mesmo resultado; teste novo no Rust.
- Criação de personagem: o "?" em cada magia abre a mesma página da magia do jogo, com o botão de escolher ou tirar.
- HUD: as molduras são pré-carregadas e decodificadas ao abrir o jogo, e os retratos das criaturas da cena são
  preparados com a tela ociosa, para a imagem aparecer sem atraso no primeiro clique.
- `CLAUDE.md`: regra nova, tudo do jogo é feito em Rust; TypeScript fica só para interface, desenho, rede e a ponte do WASM.

### 2026-12-16: glossário em ficha grande, armas à distância e moedas padrão

- Glossário de itens: a ficha do item tem o ícone grande no topo e, embaixo, a descrição completa (dano, bônus para
  acertar, alcance, propriedades, CA, cura, resistências, prata, poder, peso e valor). Os botões de dar e guardar ficam
  fixos embaixo.
- "Armas" virou "Armas corpo a corpo" e "Armas à distância" (as de propriedade à distância; as de arremesso ficam em
  corpo a corpo). Cada categoria é agrupada por raridade, com título por grupo, e vai do mais fraco ao mais forte
  (dano médio, CA ou cura). A linha da lista mostra o dado, a CA ou a cura.
- Moedas padrão nos Tesouros: pc, pp, pe, po e pl, com ícones tirados da moeda de ouro. O mestre dá ou guarda até 9999;
  o valor convertido entra na bolsa em po (do personagem ou do baú). A conversão, o limite e o texto do registro
  ("recebeu 35 pp (3,5 po)") são decididos no Rust (`gear.rs`), com teste e paridade no `tests/gear.mjs`.
- A bolsa pode ter centavos e aparece com vírgula no inventário, na barra de ações e no saque.

### 2026-12-16: efeitos dos vídeos (impacto, golpe, baú, magias, relevo) e núcleo Rust ligado no navegador

- Correção grave: o `main.tsx` exigia a função `advance_turn`, que o núcleo não exporta mais (virou `combat_turn`),
  então o navegador sempre caía no motor TypeScript, inclusive no site publicado. Agora o núcleo Rust carrega.
- Sintonização não termina mais sozinha em 60 s: fica "⌛ aguardando descanso" e conclui no descanso curto ou longo.
- Impacto (`juice.rs`): tremor de câmera, pausa curta e clarão em cada golpe, mais fortes no crítico; respeita
  "reduzir movimento" do sistema.
- Golpe com o braço (`strike.rs`, `swipe.rs`): preparação, corte, acompanhamento e volta por quadros-chave, com
  movimento por arma (corte lateral, de cima para baixo, estocada, duas mãos). O rastro em faixa sai da ponta real da
  arma; o crítico tem dois cortes (o segundo dourado). O impacto espera a lâmina chegar no alvo.
- Reação a dano: recuo para longe de quem bateu, tronco e cabeça para trás, volta ao quadrado; crítico cambaleia com
  estrelinhas (`stun.ts`); erro vira esquiva; golpe fatal desaba.
- Baú (`chestfx.rs`): treme, estica, a tampa bate, luz em raios, anel, estrelas e poeira; ouro dentro; cadeado que cai,
  quica e fica no chão. Saco largado ou que recebe itens amassa, estica, abre a boca e solta brilho.
- Magias (`earthfx.rs`, `spellhit.rs`): a base da magia de terra (rachadura, pilares, arremesso, entulho, crítico que
  irrompe) serve 29 magias com 16 materiais, incluindo colunas do céu (Coluna de Chamas, Raio Lunar, Convocar
  Relâmpagos), granizo e meteoros, e muralhas que ocupam a linha toda. As demais magias de dano ganham impacto por
  elemento e marca no chão por alguns segundos. Números de dano pulam e quicam com cor do tipo, "CRÍTICO!" grande e
  dourado, e cura em verde (evento `heal`).
- Relevo de verdade (`relief.rs`, `relief.ts`): parallax occlusion mapping com sombra própria em paredes, chão,
  pilares, torre, ruínas e escadas; contorno recortado nas bordas livres, pedras saltadas no topo dos muros, pilares
  redondos sem emenda. Qualidade 0–3 automática (baixa também em máquina muito lenta); `__relief(n)` no console.
- Testado com renderização por software (sem placa de vídeo): com o ajuste automático fica tão leve quanto antes do
  relevo.

### 2026-12-16: carregamento sem travar, vida no clique direito e baú que segura o jogador

- Carregamento: o menu e a mesa usam o mesmo renderizador, então shaders, texturas e relevo preparados no menu servem
  para a mesa (abrir a mesa com o menu pronto compila 0 shaders; antes 84). O preparo é feito em pedaços (até 3
  shaders por vez) e as texturas e alturas do relevo são geradas num Web Worker (`texWorker.ts`, com o WASM do Rust).
  Tela de carregamento com barra e etapas ("baixando texturas", "esculpindo o relevo", "acendendo as tochas · N
  shaders", "montando o mapa"); no menu, um indicador discreto no canto. Código dividido em pedaços (JS inicial de
  2,2 MB para 1,16 MB) e a mesa baixa em segundo plano.
- Clique direito do mestre numa criatura: ❤ PV no topo com −5, −1, +1, +5 e "cheio" (a caixa não fecha ao clicar).
  A caixa nunca sai da tela: encosta na borda e rola por dentro (antes as opções de vida ficavam fora da tela).
- Abrir um baú fechado trava quem abriu (cliques e atalhos) até a animação terminar; só então aparece o saque. O
  tempo vem do Rust (`chestfx::REVEAL`) no evento `openLoot.wait`, com teste.

## Ainda não testado
- Modo Online entre PCs/redes diferentes (testado só com duas abas no mesmo PC, pelo site publicado).
  Internet de celular e provedores com CGNAT podem bloquear o P2P direto.
- Chuva, editor de mapa e formulário de regras da casa após o polimento visual.
- Visual 3D numa placa de vídeo de verdade (testes com renderização por software) e o desempenho do bloom em PCs fracos.
- Efeitos novos (golpe com o braço, reação, magias, baú, relevo) numa placa de vídeo de verdade: ritmo e custo do relevo.
- Marcas de alcance/caminho/alvo durante um combate com o acabamento novo.
- Mestre do Tabuleiro, mordida, Forma do Pavor e Golpe Sombrio pela barra de ações numa partida real.

## Próximos passos
- [ ] Continuar a divisão de `engine.ts`: magias (`castSpell`) e inventário são os próximos blocos grandes.
- [ ] Janela de roubo lista os itens de qualquer alvo a qualquer distância: decidir se limita ao alcance da mão.
- [ ] Só em texto: Explorador de Cavernas, Mente Afiada, Poliglota, Combatente Montado, Conjurador de Ritual, Sorrateiro,
      Livro de Segredos Antigos, Moldar o Rio Corrente, chi extra para subir o nível da magia, Agenda Simbiótica, Mudança Involuntária,
      Sessão Espiritual, Projeção Espiritual; contar o limite de 4 Dons Sombrios na mesa.
- [ ] Conferir numa partida real o movimento logo depois das rolagens dos inimigos e com companheiros liberados.
- [ ] Modo Local num PC lento: o prazo de 2,5 s para o mestre responder pode vencer; aumentar se acontecer.
- [ ] Conferir numa partida real o alcance limitado pela visão clara (arco de 24 m atira até 18 m sem visão maior).
- [ ] Modo streaming: testar com jogadores na cena e decidir se esconde também o painel do mestre.
- [ ] Conferir num PC real se o glossário de itens ainda trava.
- [ ] Controlar Mortos-Vivos: se o paladino morrer, o morto-vivo volta para o mestre, mas continua do lado dos jogadores até o descanso longo.
- [ ] Conferir em partida real o raio padrão da visão clara (18 m) e o quanto escurece fora dele.
- [ ] Flanqueamento de criaturas grandes (hoje conta só as casas vizinhas da posição da criatura).
- [ ] Completar regras, persistência e sessão em Rust e validar todas as ações e magias em partidas reais.
- [ ] Integrar o renderizador wgpu após comparar materiais, efeitos, névoa, seleção e personagens com o jogo atual.
- [ ] Ampliar as medições com e sem chuva na resolução de jogo, incluindo memória, inventário e sessões prolongadas.
- [ ] Testar o modo Online com amigos e tratar reconexão/queda do host.
- [ ] Classe personalizável (um jogador pensou em homebrew).
- [ ] Se alguém não conseguir conectar: configurar servidor TURN (retransmissão) no PeerJS.
- [ ] Ficha pronta do mago sem roupa no torso (aparece na foto do inventário): vestir um manto?
- [ ] Conferir a visão no escuro num corredor sem nenhuma tocha.
- [ ] Mais modelos prontos CC0 (barris, caixotes, baú, estátua gótica, fogueira de pedra) com o mesmo
      carregador de `models.ts`; o baú precisa da tampa separada para abrir.
- [ ] Revisar as deformações das capas e as proporções das miniaturas em uma sessão com os jogadores.
- [ ] Largar um item num quadrado vizinho (hoje vai para o quadrado do personagem).
- [ ] Vallaki: conferir a fluidez num PC real; se engasgar ao atravessar a cidade depressa, montar os lotes em segundo plano.
- [ ] Conferir num PC de verdade se a moldura e o retrato do HUD aparecem sem atraso no primeiro clique.
- [ ] Se o dono quiser: bolsa com cada tipo de moeda separado (pc, pp, pe, po, pl), como na ficha do livro.
- [ ] Gerar os vídeos de `DADOS_ANIMACAO.md` e ligar no palco dos dados (converter para WebM com transparência).
- [ ] Conferir num PC real o ritmo dos dados e do golpe (tempos em `present.ts`).
- [ ] Conferir num PC real a câmera do jogador (troca de eixo no arrasto) e o Raio de Fogo.
- [ ] Câmera baixa do jogador: a parede da frente pode esconder o personagem (deixar paredes próximas
      transparentes ou baixas, como em jogos isométricos?).
- [ ] Pacotes (Explorador, Aventureiro...) se abrirem nos itens de dentro (tochas, rações, corda)?
- [ ] Avaliar controles manuais de sombras e brilho para PCs que continuarem lentos com a resolução automática.
- [ ] Muralha de Fogo com labaredas mais altas.
- [ ] Sombra projetada das paredes seguir o contorno do relevo; silhueta no arco (toro) e conferir topo da torre.
- [ ] Golpe: mão esquerda nas armas de duas mãos às vezes entra no tronco; clarão vermelho esconde o começo da reação.
- [ ] Som nos efeitos (golpe, impacto, baú, magias).
- [ ] Porta com gatilho de proximidade ("aperte E"), do vídeo guardado para depois.
- [ ] Conferir num PC fraco o tempo da tela de carregamento e a fluidez depois das 12 luzes fixas.
- [ ] Testar as animações das magias numa placa de vídeo de verdade (os testes usam renderização por software).
- [ ] Luz e visão: guardar o mapa explorado no save, tochas que se apagam com o tempo, árvores e névoa
      como áreas de escuridão leve.
- [ ] Gerar os ícones dos 18 itens mágicos (`ICONES_FALTANDO.md`).
- [ ] Capa e itens mágicos aparecerem no modelo 3D.
- [ ] HUD: testar numa tela pequena (notebook) e num combate real (fim do turno, ação gasta, condições).
- [ ] Conferir o ângulo inicial e a distância da câmera do jogador com os vídeos de referência.
- [ ] Sons ambientes e de dados.
- [ ] Aviso quando o navegador desenha sem placa de vídeo e um modo leve para PCs fracos.
- [ ] Editor de itens personalizados pela UI.
- [ ] Subir de nível em jogo: o mestre escolhe no fim da sessão quem sobe; o jogador faz as escolhas
      do nível novo (PV, incremento, magias) na ficha.
- [ ] Conferir as magias e classes com os livros em `.md` num PC que os tenha.
- [ ] Persistência: IndexedDB, `migrate()`, cópias automáticas; ficha separada da peça na mesa,
      aprovação do mestre na entrada e código do personagem para trocar de PC.
- [ ] Save na nuvem com Neon (Data API + Neon Auth com RLS; SQL em `db/schema.sql`).
- [ ] Fazer um objeto de cenário pelo mesmo caminho dos modelos de itens.
- [ ] Conferir numa placa de vídeo de verdade o brilho das lâminas mágicas.
- [ ] Os PNGs originais dos ícones (1024 px ou mais) não têm mais branch: `icones-originais` foi apagado e o último commit é `9a42e98`,
      que o GitHub pode descartar. Guardar uma cópia fora do repositório.