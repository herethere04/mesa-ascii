# Ícones que faltam ou precisam ser refeitos

Complemento do `ICONES.md` (que traz o estilo, os tamanhos da grade e os prompts dos 169 itens originais).
Aqui está **tudo o que ainda falta** depois da revisão de 2026-12-10, com o prompt pronto.

## Situação atual
- O jogo tem **171 itens**; **166 já têm ícone** em `src/assets/itens/<id>.webp`.
- **Tocha** (`torch_item`) e **Ração de Viagem** (`ration`) já têm ícone. Antes eles só apareciam no inventário;
  na barra de ações (menu Itens, Mãos, poções), na janela de saque e no painel das mãos aparecia o símbolo de texto.
  Isso foi corrigido: agora as imagens aparecem em todo lugar.
- Os pacotes (Pacote de Explorador, Pacote de Aventureiro...) são **um item só** no jogo. Tochas, rações e corda
  dentro deles não viram itens separados (a tocha do pacote acende pelo botão "acender tocha").

## Como entregar
- PNG com **fundo transparente**, nome exato indicado (ex.: `gold_coin.png`).
- Coloque em `src/assets/itens/` e peça para o Claude comprimir em `.webp` (lado maior até 300 px) e guardar o PNG
  no branch `icones-originais`, como foi feito com os outros.
- Se a IA recusar uma arma, troque "weapon" por "antique museum replica" ou "ornamental display piece" e tire as
  palavras de violência; o resultado no inventário é o mesmo.

## 1. Interface (não é item, mas aparece na tela)

### Moeda de Ouro · `gold_coin.png`
Ícone pequeno ao lado do ouro ("15 po"), no saque e no preço dos itens · proporção 1:1 (512×512)
Pequeno na tela (cerca de 20 px): silhueta simples, sem detalhes finos demais.
```
Dark fantasy gothic RPG inventory icon of a single thick old gold coin, slightly worn, stamped with a crowned skull and a crescent moon, seen at a slight three-quarter angle so its edge is visible, with a faint warm glint. Square composition, the coin centered, filling about 85% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

## 2. Itens sem ícone

### Maça · `mace.png`
Grade 1×2 · proporção 1:2 (512×1024)
A IA recusou com o prompt antigo; este fala de réplica de museu.
```
Dark fantasy gothic RPG inventory icon of an antique flanged mace displayed as a museum replica: a short dark wooden haft wrapped in worn leather, an iron head with six flat flanges, a small iron pommel ring. Vertical composition, the object standing upright, filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Besta de Mão · `hand_crossbow.png`
Grade 1×2 · proporção 1:2 (512×1024)
Também recusada antes: sem flecha carregada e como peça de exposição.
```
Dark fantasy gothic RPG inventory icon of an antique hand crossbow shown as an ornamental display piece: small dark wooden stock with a pistol grip, short recurved iron prod at the top, waxed string, brass fittings, no bolt loaded. Vertical composition, the object standing upright, filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Besta Pesada · `heavy_crossbow.png`
Grade 1×3 · proporção 1:3 (512×1536)
```
Dark fantasy gothic RPG inventory icon of an antique heavy crossbow shown as an ornamental display piece standing upright: long dark wooden stock, wide steel prod at the top, crank winch (cranequin) on the side, iron stirrup at the front, no bolt loaded. Vertical composition, the object standing upright, filling about 85% of the height. Aspect ratio 1:3 (512×1536). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Opcionais: armas naturais dos monstros
Só aparecem na ficha de monstros (o jogador não as carrega). Se quiser:

### Garras · `claws.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a set of three long curved dark claws, bone-white tips stained crimson, arranged like a fan, as a trophy object. Vertical composition, the object standing upright, filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Presas Venenosas · `bite.png`
Grade 1×1 · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG inventory icon of a pair of long curved serpent fangs, ivory with a faint sickly green venom drop at the tips, as a trophy object. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

## 3. Ícones para refazer (revisão de 2026-12-10)
Revisei os 166 ícones lado a lado com o nome e o espaço de cada item. Estes ficaram errados:

| Item | Problema | O que muda no prompt |
| --- | --- | --- |
| Placas Sombrias (`dark_plate`) | Saiu um cavaleiro inteiro (pernas, elmo, corpo) e pequeno no quadro, mas o item vai só no Torso. | Pedir só o peitoral com ombreiras, como a Armadura de Placas. |
| Fantasia (`costume`) | Saiu uma pessoa (bobo da corte com rosto). | Roupa dobrada com a máscara por cima, sem corpo. |
| Ídolo de Ouro (`gold_idol`) | Estilo asteca, foge do gótico; não está errado, é opcional. | Ídolo gótico de uma divindade sombria. |

Sobre a "calça com pé": era a **Grevas Escuras** (`greaves`), uma bota de placas que o jogo colocava no espaço
das pernas. O ícone está certo para uma bota; o item passou para o espaço **Pés**. A **Calças de Lã** (`trousers`)
não tem pé.

### Placas Sombrias · `dark_plate.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a blackened plate armor cuirass only (breastplate with shoulder pauldrons and a short skirt of plates), sharp angular gothic plates with red-tinted edges and small spikes on the shoulders, displayed without any body, helmet, arms or legs. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Fantasia · `costume.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a folded theatrical jester costume in faded crimson and bone-white diamonds, with a cracked porcelain carnival mask and a small belled cap resting on top of the folded fabric, no body and no face. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Ídolo de Ouro · `gold_idol.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a small tarnished golden idol of a hooded gothic saint-like dark deity with ruby eyes, standing on a little octagonal pedestal with engraved runes. Vertical composition, the object standing upright, filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

