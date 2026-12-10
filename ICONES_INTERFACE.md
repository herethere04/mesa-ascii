# Ícones da interface (ficha e inventário)

Complemento do `ICONES.md`. Estes ícones não são itens: aparecem na **ficha do personagem** (folha A4) e no **inventário**
(abas de categoria, peso, vitalidade, defesa). Todos são pequenos na tela (24 a 34 px): a silhueta precisa ser simples.

## Como entregar
- PNG com **fundo transparente**, proporção 1:1 (512×512), nome exato indicado (ex.: `attr_str.png`).
- Suba no branch `icones-originais` e peça para o Claude comprimir para `.webp` em `src/assets/interface/` (até 160 px).
- Assim que o arquivo existe, o jogo usa a imagem sozinho. Enquanto não existe, alguns usam o ícone de um item parecido
  (coluna **Provisório**) e os outros ficam sem ícone, só com o texto.

## Lista

| Arquivo | Onde aparece | Provisório |
| --- | --- | --- |
| `hp.png` | Pontos de Vida: faixa de números da ficha e quadro Vitalidade do inventário | ícone do item `potion_heal` |
| `ac.png` | Classe de Armadura: faixa de números e quadro Defesa do inventário | ícone do item `shield` |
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
| `weight.png` | Peso carregado: ao lado de "37,9 kg / 60 kg" | nenhum (só texto) |
| `cat_all.png` | Aba Tudo: primeira aba das categorias | ícone do item `explorers_pack` |
| `cat_weapons.png` | Aba Armas: aba de armas | ícone do item `longsword` |
| `cat_armor.png` | Aba Armaduras: aba de armaduras | ícone do item `breastplate` |
| `cat_use.png` | Aba Consumíveis: aba de poções e comida | ícone do item `potion_heal` |
| `cat_misc.png` | Aba Tesouros e diversos: aba de tesouros e diversos | ícone do item `ruby` |

## Ficha: números principais

### Pontos de Vida · `hp.png`
Faixa de números da ficha e quadro Vitalidade do inventário · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of an anatomical dark-red heart wrapped in a thin thorny iron band, a single blood drop at its tip. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Classe de Armadura · `ac.png`
Faixa de números e quadro Defesa do inventário · proporção 1:1 (512×512)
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

## Inventário

### Peso carregado · `weight.png`
Ao lado de "37,9 kg / 60 kg" · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of an old bronze balance scale with two small pans, slightly unbalanced. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Aba Tudo · `cat_all.png`
Primeira aba das categorias · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of an open leather satchel with assorted items peeking out. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Aba Armas · `cat_weapons.png`
Aba de armas · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of two crossed weapons, a sword and an axe, seen straight on. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Aba Armaduras · `cat_armor.png`
Aba de armaduras · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a dark steel breastplate seen from the front. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Aba Consumíveis · `cat_use.png`
Aba de poções e comida · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a round red potion flask next to a small loaf of bread. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Aba Tesouros e diversos · `cat_misc.png`
Aba de tesouros e diversos · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a small open iron-bound chest with gold coins and a red gem. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```
