# Ícones da interface (ficha e ferramentas do mestre)

Complemento do `ICONES.md`. Estes ícones não são itens: aparecem na **ficha do personagem** (folha A4) e nas
**Ferramentas do mestre**. Todos são pequenos na tela (24 a 34 px): a silhueta precisa ser simples.

Nas Ferramentas, o terreno já usa uma amostra da textura real de cada piso, e Objetos, Baú e Criaturas usam uma
miniatura do próprio modelo 3D do jogo; só **Selecionar** e **Apagar** precisam de ícone desenhado (por enquanto usam as luvas e o pé de cabra).

## Como entregar
- PNG com **fundo transparente**, proporção 1:1 (512×512), nome exato indicado (ex.: `attr_str.png`).
- Suba no branch `icones-originais` e peça para o Claude comprimir para `.webp` em `src/assets/interface/` (até 160 px).
- Assim que o arquivo existe, o jogo usa a imagem sozinho. Enquanto não existe, alguns usam o ícone de um item parecido
  (coluna **Provisório**) e os outros ficam sem ícone, só com o texto.

## Lista

| Arquivo | Onde aparece | Provisório |
| --- | --- | --- |
| `hp.png` | Pontos de Vida: faixa de números da ficha | ícone do item `potion_heal` |
| `ac.png` | Classe de Armadura: faixa de números da ficha | ícone do item `shield` |
| `speed.png` | Deslocamento: faixa de números da ficha | ícone do item `boots` |
| `initiative.png` | Iniciativa: faixa de números da ficha (clique rola) | nenhum (só texto) |
| `perception.png` | Percepção passiva: faixa de números da ficha | nenhum (só texto) |
| `attr_str.png` | Força: linha de Força | nenhum (só texto) |
| `attr_dex.png` | Destreza: linha de Destreza | nenhum (só texto) |
| `attr_con.png` | Constituição: linha de Constituição | nenhum (só texto) |
| `attr_int.png` | Inteligência: linha de Inteligência | nenhum (só texto) |
| `attr_wis.png` | Sabedoria: linha de Sabedoria | nenhum (só texto) |
| `attr_cha.png` | Carisma: linha de Carisma | nenhum (só texto) |
| `attack.png` | Ataques: título da seção Ataques | ícone do item `longsword` |
| `unarmed.png` | Desarmado: ataque sem arma | ícone do item `gauntlets` |
| `gear.png` | Equipamento: título da seção Equipamento | ícone do item `explorers_pack` |
| `spells.png` | Magia: título da seção Magia | ícone do item `spellbook` |
| `tool_select.png` | Ferramenta Selecionar: botão Selecionar nas Ferramentas do mestre | ícone do item `gloves` |
| `tool_erase.png` | Ferramenta Apagar: botão Apagar nas Ferramentas do mestre | ícone do item `crowbar` |

## Ficha: números principais

### Pontos de Vida · `hp.png`
Faixa de números da ficha · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of an anatomical dark-red heart wrapped in a thin thorny iron band, a single blood drop at its tip. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Classe de Armadura · `ac.png`
Faixa de números da ficha · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a heater-shaped iron shield emblem with a riveted bronze rim and a small crimson cross, seen straight on. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Deslocamento · `speed.png`
Faixa de números da ficha · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a single worn leather boot with a small dark raven wing on its heel, suggesting speed. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Iniciativa · `initiative.png`
Faixa de números da ficha (clique rola) · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of an old bronze hourglass with dark wooden ends, the red sand half run down. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Percepção passiva · `perception.png`
Faixa de números da ficha · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a single watchful open eye carved in bone with a crimson iris, framed by a thin bronze ring. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

## Ficha: atributos

### Força · `attr_str.png`
Linha de Força · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a clenched iron gauntlet fist, heavy and battle-worn. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Destreza · `attr_dex.png`
Linha de Destreza · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a single long black raven feather with a slight curve. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Constituição · `attr_con.png`
Linha de Constituição · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a stone heart bound with riveted iron bands. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Inteligência · `attr_int.png`
Linha de Inteligência · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a small human skull with a lit candle stub on top, wax dripping. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Sabedoria · `attr_wis.png`
Linha de Sabedoria · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of the head of a pale barn owl with dark calm eyes, seen from the front. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Carisma · `attr_cha.png`
Linha de Carisma · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a single dark red rose with long thorny stem. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

## Ficha: seções

### Ataques · `attack.png`
Título da seção Ataques · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of two crossed swords with dark leather grips, blades pointing up. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Desarmado · `unarmed.png`
Ataque sem arma · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a bare clenched fist wrapped in old cloth strips, like a pit fighter. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Equipamento · `gear.png`
Título da seção Equipamento · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a worn leather adventurer's backpack with a rolled blanket strapped on top. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Magia · `spells.png`
Título da seção Magia · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a closed grimoire with a faint violet glowing sigil on its dark leather cover. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

## Ferramentas do mestre

### Ferramenta Selecionar · `tool_select.png`
Botão Selecionar nas Ferramentas do mestre · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of an armored iron gauntlet with the index finger pointing forward, as if choosing something. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Ferramenta Apagar · `tool_erase.png`
Botão Apagar nas Ferramentas do mestre · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a worn wooden-handled iron scraper and a small cloud of ash and dust, as if wiping something away. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```
