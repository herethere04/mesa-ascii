# Contexto para quem vai fazer os modelos

## O jogo
**Mesa ASCII** é uma mesa de RPG (D&D 5e) por turnos, no navegador, em 3D (o nome vem da primeira versão, que era em ASCII). Estilo **dark fantasy gótico**: ferro escurecido, couro gasto, latão velho, tecido vermelho-rubi rasgado, osso. As peças aparecem na mão de miniaturas vistas de cima e de perto, então a **silhueta** importa mais que o detalhe miúdo.

Feito em React, Three.js e Rust (WASM). Site: https://herethere04.github.io/mesa-ascii/

## O que já foi feito
- **10/12/2026**: o jogo largou o ASCII e virou 3D. Ficou decidido que os modelos definitivos viriam do Tripo.
- **Ícones**: cada item ganhou uma ilustração em alta resolução. São as imagens deste pacote, já sem fundo, centralizadas e com a ponta para cima.
- **Personagens**: já têm modelo 3D próprio, com esqueleto e animação, inclusive as 41 figuras de Baróvia. Elas ficam de mãos livres: a arma só aparece quando é equipada no inventário.
- **Cinco miniaturas** de personagem já foram feitas com o TripoSG local e o Blender: é o mesmo caminho daqui.
- **Armas**: quase todas ainda são desenhadas por código, com formas simples. É isso que estes modelos vão substituir.
- **Já têm modelo e não estão no pedido**: Espada Colossal, Espada Sombria, Escudo Sombrio, Espada Enferrujada, Escudo Lascado, Pá de Coveiro, Remo e Rede de Pesca.
- **Versões +1** (espada longa, adaga e escudo) usam sozinhas o modelo da comum.
- **Língua Flamejante** ainda não tem imagem e fica para depois.

## O que o código espera
O lugar já está pronto: um GLB em `src/assets/armas3d/<id>.glb` aparece na mão de quem equipar o item, sem mexer em código. Enquanto o arquivo não existe, vale o desenho antigo, então dá para entregar aos poucos.

| Regra | Valor |
|---|---|
| Formato | GLB com a textura dentro; **sem Draco**, sem animação, sem luz e sem câmera |
| Eixos no GLB | ponta em **+Y**, frente em **+Z** |
| Eixos no Blender | ponta em **+Z**, frente em **−Y** (o exportador converte) |
| Frente | o fio do machado, a face do martelo, a madeira do arco, a face do escudo; na besta, a parte de baixo |
| Origem | onde a mão direita segura; no escudo, o centro das costas |
| Itens que pendem (rede, funda) | origem no topo e o corpo indo para +Y: o jogo vira para baixo |
| Tamanho | `comprimento` do `itens.json` (um personagem tem 1,28) |
| Triângulos | `triangulos` do `itens.json` (até 50% acima é aceito) |
| Textura | até 1024 px, WebP, PNG ou JPEG |
| Arquivo | até 1,5 MB |

O `refinar.py` cuida de tudo isso, e o `conferir.mjs` diz se ficou certo.

## Como a cor chega na peça
O TripoSG gera **só a forma**, sem cor. O `refinar.py` compara a silhueta da malha com a imagem para achar a frente e projeta a própria imagem na frente e nas costas. Se o GLB já vier com textura, ele mantém a que veio.

## Cuidados de arte
- Siga a imagem. Não acrescente símbolos, textos nem enfeites.
- Lâminas retas e simétricas. Peças finas (rapieira, pique, azagaia, corda do arco) precisam de espessura para não sumirem de longe.
- Fogo, brilho e luz são do jogo: nada de chama, halo ou fumaça na malha.
- Tiras de pano podem ser placas finas com espessura; não deixe pedaços soltos no ar.
- Não pinte sombra nem reflexo forte na textura: a iluminação é em tempo real.

## Pastas
`imagens/` referência · `geracao.json` semente e semelhança de cada item · `tripo/` o que sai do Tripo · `pronto/` GLB final · `previas/` fotos de conferência

## Para colocar no jogo
Copie `pronto/*.glb` para `src/assets/armas3d/` (dentro do repositório, o `refinar.py` já copia) e rode `npm run armas3d` e `npm run build`.
