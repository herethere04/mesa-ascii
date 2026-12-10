# Ícones dos itens: prompts para gerar as imagens

Lista de todos os 169 itens do jogo com o prompt pronto para outra IA de imagem. Cada prompt já traz o estilo
(dark fantasy gótico, limpo para ler pequeno), o formato e a proporção certos para o tamanho do item na grade do inventário.

## Como gerar e onde colocar
- **Um arquivo por item**, PNG, com o nome exato indicado (`id.png`), por exemplo `longsword.png`.
- No jogo ficam versões **comprimidas em `.webp`** em `src/assets/itens/<id>.webp` (lado maior até 300 px, ~10 KB cada).
  Os PNGs originais (grandes) não entram na `main`: ficam no branch `icones-originais`. O jogo usa a imagem quando o
  arquivo existe; sem ela, continua o glifo ASCII.
- **Fundo transparente** (PNG com alfa). Os 166 atuais vieram assim; fundo preto apareceria como um quadrado preto.
- **Faltam 3** (a IA recusou): `mace.png`, `hand_crossbow.png`, `heavy_crossbow.png`. Prompts novos, a moeda de ouro
  e os ícones a refazer estão em `ICONES_FALTANDO.md`.
- **Proporção**: use a indicada em cada item. Se a IA não tiver 1:2 ou 1:3, gere em retrato (2:3 ou 9:16) com o objeto
  de pé no centro: a imagem é encaixada sem cortar.
- Gere todos com a **mesma IA e o mesmo estilo**, de preferência na mesma sessão, para o conjunto ficar coerente.
  Se a IA aceitar imagem de referência, use o primeiro ícone aprovado como referência de estilo dos outros.
- Itens mágicos já pedem um brilho leve na cor da raridade (verde incomum, azul raro, violeta muito raro, dourado lendário).

## Tamanho de cada tipo na grade (célula = quadrado)
| Tipo | Células (largura × altura) | Proporção da imagem |
| --- | --- | --- |
| Arma de uma mão | 1×2 | 1:2 |
| Arma de duas mãos, pesada ou comprida (arcos, armas de haste, lanças, cajados) | 1×3 | 1:3 |
| Munição (aljava, estojo de virotes) | 1×2 | 1:2 |
| Armadura de torso, escudo, roupas, pacotes e objetos grandes | 2×2 | 1:1 |
| Botas e proteção das pernas | 1×2 | 1:2 |
| Elmo, capuz, luvas, amuleto, anel | 1×1 | 1:1 |
| Poção, comida, frasco, joia, carta, chave, bugiganga, item pequeno | 1×1 | 1:1 |

## Estilo comum (já incluso em cada prompt)
```
Dark fantasy gothic RPG inventory icon. Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

## Armas

### Adaga · `dagger.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a slender steel dagger with a dark leather-wrapped grip, small cross-guard and a pointed double-edged blade. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Espada Curta · `shortsword.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a short sword with a straight steel blade, simple iron cross-guard and a worn brown leather grip with a round pommel. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Espada Longa · `longsword.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a knightly longsword with a long straight steel blade, cruciform guard, leather-wrapped hilt and a disc pommel. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Montante · `greatsword.png`
Grade 1×3 · proporção 1:3 (512×1536)
```
Dark fantasy gothic RPG inventory icon of a massive two-handed greatsword with a broad long blade, wide cross-guard with ricasso and a long leather grip. Tall vertical composition, the object standing upright along the vertical axis (blade, head or tip pointing up), filling about 90% of the height. Aspect ratio 1:3 (512×1536). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Maça · `mace.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a flanged iron mace with a wooden haft bound in leather and six sharp flanges on the head. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Machadinha · `handaxe.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a small throwing hand axe with a curved iron head and a short ash-wood handle wrapped with cord. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Machado Grande · `greataxe.png`
Grade 1×3 · proporção 1:3 (512×1536)
```
Dark fantasy gothic RPG inventory icon of a huge two-handed double-bladed great axe with a long dark wooden haft reinforced with iron bands. Tall vertical composition, the object standing upright along the vertical axis (blade, head or tip pointing up), filling about 90% of the height. Aspect ratio 1:3 (512×1536). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Lança · `spear.png`
Grade 1×3 · proporção 1:3 (512×1536)
```
Dark fantasy gothic RPG inventory icon of a hunting spear with a long ash shaft, leaf-shaped iron spearhead and leather binding below the head. Tall vertical composition, the object standing upright along the vertical axis (blade, head or tip pointing up), filling about 90% of the height. Aspect ratio 1:3 (512×1536). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Bordão · `quarterstaff.png`
Grade 1×3 · proporção 1:3 (512×1536)
```
Dark fantasy gothic RPG inventory icon of a long plain quarterstaff of dark hardwood with iron caps on both ends and leather grip wraps. Tall vertical composition, the object standing upright along the vertical axis (blade, head or tip pointing up), filling about 90% of the height. Aspect ratio 1:3 (512×1536). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Arco Curto · `shortbow.png`
Grade 1×3 · proporção 1:3 (512×1536)
```
Dark fantasy gothic RPG inventory icon of a curved wooden shortbow with a taut string and a leather grip, shown upright. Tall vertical composition, the object standing upright along the vertical axis (blade, head or tip pointing up), filling about 90% of the height. Aspect ratio 1:3 (512×1536). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Arco Longo · `longbow.png`
Grade 1×3 · proporção 1:3 (512×1536)
```
Dark fantasy gothic RPG inventory icon of a tall yew longbow with a taut string, leather-wrapped grip and carved horn tips, shown upright. Tall vertical composition, the object standing upright along the vertical axis (blade, head or tip pointing up), filling about 90% of the height. Aspect ratio 1:3 (512×1536). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Lâmina de Brasa · `ember_blade.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a longsword whose blade glows like smoldering embers, cracked dark steel with orange fire veins, blackened hilt. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Clava · `club.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a crude wooden club, thick knotted oak branch with a leather grip strap. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Clava Grande · `greatclub.png`
Grade 1×3 · proporção 1:3 (512×1536)
```
Dark fantasy gothic RPG inventory icon of a heavy two-handed greatclub, a huge gnarled log reinforced with iron studs and rings. Tall vertical composition, the object standing upright along the vertical axis (blade, head or tip pointing up), filling about 90% of the height. Aspect ratio 1:3 (512×1536). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Azagaia · `javelin.png`
Grade 1×3 · proporção 1:3 (512×1536)
```
Dark fantasy gothic RPG inventory icon of a light throwing javelin with a thin wooden shaft and a narrow iron head, upright. Tall vertical composition, the object standing upright along the vertical axis (blade, head or tip pointing up), filling about 90% of the height. Aspect ratio 1:3 (512×1536). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Martelo Leve · `light_hammer.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a small light throwing hammer with a square iron head and short wooden handle. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Foice Curta · `sickle.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a farmer's sickle with a crescent iron blade and a short wooden handle. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Besta Leve · `light_crossbow.png`
Grade 1×3 · proporção 1:3 (512×1536)
```
Dark fantasy gothic RPG inventory icon of a light crossbow of dark wood and iron with a cocked string, shown upright with the bow at the top. Tall vertical composition, the object standing upright along the vertical axis (blade, head or tip pointing up), filling about 90% of the height. Aspect ratio 1:3 (512×1536). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Dardo · `dart.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a few small throwing darts with iron tips and dark feather fletching, grouped together. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Funda · `sling.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a leather sling with long braided cords and a small pouch holding a smooth stone. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Machado de Batalha · `battleaxe.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a single-bladed battle axe with a bearded iron head and a wooden haft wrapped in leather. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Mangual · `flail.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a flail with a wooden handle, short iron chain and a spiked iron ball. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Glaive · `glaive.png`
Grade 1×3 · proporção 1:3 (512×1536)
```
Dark fantasy gothic RPG inventory icon of a glaive polearm with a long wooden shaft and a large single-edged curved blade at the top. Tall vertical composition, the object standing upright along the vertical axis (blade, head or tip pointing up), filling about 90% of the height. Aspect ratio 1:3 (512×1536). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Alabarda · `halberd.png`
Grade 1×3 · proporção 1:3 (512×1536)
```
Dark fantasy gothic RPG inventory icon of a halberd polearm with a long shaft topped by an axe blade, a back hook and a spear point. Tall vertical composition, the object standing upright along the vertical axis (blade, head or tip pointing up), filling about 90% of the height. Aspect ratio 1:3 (512×1536). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Lança de Montaria · `lance.png`
Grade 1×3 · proporção 1:3 (512×1536)
```
Dark fantasy gothic RPG inventory icon of a knight's jousting lance with a long tapered wooden shaft, iron tip and a round hand guard. Tall vertical composition, the object standing upright along the vertical axis (blade, head or tip pointing up), filling about 90% of the height. Aspect ratio 1:3 (512×1536). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Malho · `maul.png`
Grade 1×3 · proporção 1:3 (512×1536)
```
Dark fantasy gothic RPG inventory icon of a heavy two-handed maul with a massive rectangular iron hammer head on a long wooden haft. Tall vertical composition, the object standing upright along the vertical axis (blade, head or tip pointing up), filling about 90% of the height. Aspect ratio 1:3 (512×1536). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Maça Estrela · `morningstar.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a morningstar with a wooden handle and a round iron head covered in sharp spikes. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Pique · `pike.png`
Grade 1×3 · proporção 1:3 (512×1536)
```
Dark fantasy gothic RPG inventory icon of a very long infantry pike with a thin wooden shaft and a small iron spearhead. Tall vertical composition, the object standing upright along the vertical axis (blade, head or tip pointing up), filling about 90% of the height. Aspect ratio 1:3 (512×1536). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Rapieira · `rapier.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of an elegant rapier with a thin straight blade and an ornate swept-hilt basket guard. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Cimitarra · `scimitar.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a curved scimitar with a single-edged blade, simple guard and a dark grip. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Tridente · `trident.png`
Grade 1×3 · proporção 1:3 (512×1536)
```
Dark fantasy gothic RPG inventory icon of a three-pronged iron trident on a long wooden shaft. Tall vertical composition, the object standing upright along the vertical axis (blade, head or tip pointing up), filling about 90% of the height. Aspect ratio 1:3 (512×1536). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Picareta de Guerra · `war_pick.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a war pick with a long spike head of iron and a wooden haft. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Martelo de Guerra · `warhammer.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a warhammer with a flat iron hammer face, a back spike and a wooden haft wrapped in leather. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Chicote · `whip.png`
Grade 1×3 · proporção 1:3 (512×1536)
```
Dark fantasy gothic RPG inventory icon of a coiled braided leather whip with a wooden handle. Tall vertical composition, the object standing upright along the vertical axis (blade, head or tip pointing up), filling about 90% of the height. Aspect ratio 1:3 (512×1536). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Zarabatana · `blowgun.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a long slender bamboo blowgun with a few tiny darts beside it. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Besta de Mão · `hand_crossbow.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a small one-handed crossbow of dark wood and blackened iron, compact and elegant. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Besta Pesada · `heavy_crossbow.png`
Grade 1×3 · proporção 1:3 (512×1536)
```
Dark fantasy gothic RPG inventory icon of a heavy crossbow with a thick steel bow, iron stirrup and winding crank, shown upright. Tall vertical composition, the object standing upright along the vertical axis (blade, head or tip pointing up), filling about 90% of the height. Aspect ratio 1:3 (512×1536). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Rede · `net.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a folded fishing-style combat net of thick rope with small iron weights at the edges. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Estaca de Madeira · `wooden_stake.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a sharpened wooden stake for slaying vampires, rough-hewn ash wood with a carved point. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Espada Curta Prateada · `silvered_shortsword.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a short sword whose blade is coated in polished silver with a pale sheen, dark leather grip. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Espada Longa Prateada · `silvered_longsword.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a longsword with a silver-coated blade gleaming pale and cold, engraved cross-guard. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Adaga Prateada · `silvered_dagger.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a dagger with a polished silver-coated blade and a black grip with silver pommel. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Espada Solar · `sun_blade.png`
Grade 1×2 · proporção 1:2 (512×1024) · lendária
```
Dark fantasy gothic RPG inventory icon of a sword hilt of gold and platinum from which a blade of pure bright sunlight extends, radiant beam of light as the blade. The object emits a soft golden-orange holy glow, subtle and elegant, not overpowering. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Fêmur da Santa Mártir · `martyr_femur.png`
Grade 1×2 · proporção 1:2 (512×1024) · rara
```
Dark fantasy gothic RPG inventory icon of an ancient human femur bone used as a holy club, wrapped in faded prayer cloth with small silver reliquary bands. The object emits a faint sapphire-blue magical glow, subtle and elegant, not overpowering. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Lança Sanguinária · `blood_spear.png`
Grade 1×3 · proporção 1:3 (512×1536) · incomum
```
Dark fantasy gothic RPG inventory icon of a primitive spear with a dark wooden shaft and a jagged blood-red stone spearhead, dried blood and feathers tied below the head. The object emits a faint emerald-green magical glow, subtle and elegant, not overpowering. Tall vertical composition, the object standing upright along the vertical axis (blade, head or tip pointing up), filling about 90% of the height. Aspect ratio 1:3 (512×1536). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Cajado da Árvore Sangrenta · `vampiric_staff.png`
Grade 1×3 · proporção 1:3 (512×1536) · rara
```
Dark fantasy gothic RPG inventory icon of a gnarled wooden staff made from a blood-red twisted tree root, dark sap dripping, thorny knots at the top. The object emits a faint sapphire-blue magical glow, subtle and elegant, not overpowering. Tall vertical composition, the object standing upright along the vertical axis (blade, head or tip pointing up), filling about 90% of the height. Aspect ratio 1:3 (512×1536). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Lâmina do Cruzado · `crusader_blade.png`
Grade 1×2 · proporção 1:2 (512×1024) · rara
```
Dark fantasy gothic RPG inventory icon of a short holy sword with a silver blade engraved with a sun motif and a gilded cross-guard. The object emits a faint sapphire-blue magical glow, subtle and elegant, not overpowering. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Maça do Terror · `mace_of_terror.png`
Grade 1×2 · proporção 1:2 (512×1024) · rara
```
Dark fantasy gothic RPG inventory icon of a black iron mace with a head shaped like screaming skulls, dark smoke curling around it. The object emits a faint sapphire-blue magical glow, subtle and elegant, not overpowering. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

## Munição

### Flechas (20) · `arrows.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a leather quiver full of arrows with grey feather fletching, upright. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Virotes (20) · `crossbow_bolts.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a leather bolt case holding short crossbow bolts with iron heads, upright. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Virotes Prateados (20) · `silver_bolts.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a leather bolt case with crossbow bolts tipped with gleaming silver heads, upright. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

## Armaduras

### Gibão Acolchoado · `padded.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a quilted padded gambeson jacket of thick cloth with stitched diamond pattern. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Armadura de Couro · `leather.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a boiled leather armor cuirass with shoulder pieces, straps and buckles. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Couro Batido · `studded.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a studded leather armor jerkin covered with rows of small iron rivets. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Camisão de Malha · `chain_shirt.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a chain mail shirt with short sleeves, interlocking steel rings. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Cota de Malha · `chain_mail.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a full chain mail hauberk with long sleeves and a padded collar. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Armadura de Placas · `plate.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a full plate armor breastplate with pauldrons and articulated steel plates, knightly. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Placas Sombrias · `dark_plate.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a blackened full plate armor with sharp angular plates, red-tinted edges and gothic spikes on the shoulders. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Manto de Viajante · `robe.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a hooded traveler's cloak-robe of dark grey wool, folded with a simple rope belt. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Túnica Arcana · `mage_robe.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of an arcane wizard robe of deep midnight blue with silver embroidered runes and a high collar. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Gibão de Peles · `hide.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a crude hide armor vest made from stitched furs and thick animal pelts. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Brunea · `scale_mail.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a scale mail coat made of overlapping small steel scales over leather. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Peitoral · `breastplate.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a fitted steel breastplate cuirass with leather straps. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Meia-Armadura · `half_plate.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a half plate armor: steel breastplate with pauldrons and tassets over chain mail. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Cota de Anéis · `ring_mail.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a ring mail coat of leather with heavy iron rings sewn onto it. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Cota de Talas · `splint.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a splint armor coat made of vertical metal strips riveted onto leather, with chain mail at the joints. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Armadura de Placas +2 · `plate_plus2.png`
Grade 2×2 · proporção 1:1 (1024×1024) · muito rara
```
Dark fantasy gothic RPG inventory icon of an ornate suit of full plate armor (breastplate with pauldrons) of dark polished steel engraved with silver filigree. The object emits a faint violet magical glow, subtle and elegant, not overpowering. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

## Escudos

### Escudo · `shield.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a round wooden shield with an iron rim and a central iron boss, painted dark red and worn. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Escudo de Aço · `steel_shield.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a heater-shaped steel shield with riveted edges and a simple engraved cross. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Escudo Vigilante · `vigilant_shield.png`
Grade 2×2 · proporção 1:1 (1024×1024) · rara
```
Dark fantasy gothic RPG inventory icon of a round steel shield with a large stylized open eye emblem embossed in silver at its center. The object emits a faint sapphire-blue magical glow, subtle and elegant, not overpowering. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

## Cabeça

### Elmo de Ferro · `helm.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of an iron helmet with a nasal guard and riveted bands. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Coifa de Malha · `coif.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a chain mail coif hood of interlocking steel rings. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Capuz · `hood.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a dark wool hood with a short mantle, folded. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Coroa de Brasas · `crown_embers.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a crown of blackened iron whose points glow like smoldering embers, small fire gems. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

## Mãos

### Luvas de Couro · `gloves.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a pair of brown leather gloves with stitched cuffs. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Manoplas · `gauntlets.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a pair of articulated steel gauntlets with leather palms. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

## Pernas e pés

### Botas de Viagem · `boots.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a pair of worn brown leather traveling boots, knee-high with buckles. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Grevas Escuras · `greaves.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a pair of dark iron greaves (leg armor plates) with leather straps. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

## Amuletos

### Amuleto de Prata · `amulet.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a silver amulet pendant with a round engraved medallion on a fine chain. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Símbolo Sagrado (amuleto) · `holy_symbol.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a holy symbol amulet: an engraved silver sun medallion on a leather cord. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Sol de Platina · `sun_symbol.png`
Grade 1×1 · proporção 1:1 (1024×1024) · lendária
```
Dark fantasy gothic RPG inventory icon of a holy symbol amulet: a platinum sun disc with radiating rays around a glowing golden gem, on a fine chain. The object emits a soft golden-orange holy glow, subtle and elegant, not overpowering. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

## Poções

### Poção de Cura · `potion_heal.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a round glass potion flask with a cork, filled with glowing crimson red liquid. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Poção de Cura Maior · `potion_greater.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a tall glass potion bottle with a wax-sealed cork, filled with bright glowing red liquid with golden sparkles. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Poção de Cura Superior · `potion_superior.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of an ornate crystal potion bottle with silver filigree, filled with deep luminous ruby liquid. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

## Comida

### Ração de Viagem · `ration.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a bundle of travel rations wrapped in cloth and twine: dried meat, hard biscuit and dried fruit. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Pão de Centeio · `bread.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a round loaf of dark rye bread with a cracked crust. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Maçã · `apple.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a single red apple with a small leaf. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Ensopado Quente · `stew.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a small wooden bowl of hot meat stew with steam rising. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Queijo Curado · `cheese.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a wedge of aged yellow cheese with a dark rind. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Odre de Cerveja · `ale.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a leather wineskin full of ale, tied with cord, with a wooden stopper. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Réstia de Alho · `garlic.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a braided string of white garlic bulbs. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

## Tesouros

### Bolsa de Moedas · `coin_purse.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a small leather coin purse tied with a drawstring, a few gold coins spilling out. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Rubi · `ruby.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a single cut ruby gemstone, deep red and faceted. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Anel de Prata · `silver_ring.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a plain silver ring with a small engraved pattern. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Ídolo de Ouro · `gold_idol.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a small golden idol of a squat ancient deity with gem eyes. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Seda de Aranha · `spider_silk.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a bundle of shimmering white spider silk wound around a small stick. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Troféu de Animal · `animal_trophy.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of an animal trophy: a wolf fang and claw tied on a leather cord. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Anel de Sinete · `signet_ring.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a heavy gold signet ring with a family crest engraved on the seal. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Troféu de Inimigo · `enemy_trophy.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a battle trophy: a broken enemy insignia and a severed braid tied with cord. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Estatueta Dourada da Santa · `saint_statuette.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a small golden statuette of a serene robed female saint with a halo, on a small base. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

## Diversos

### Calças de Lã · `trousers.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a pair of folded grey wool trousers with a rope drawstring. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Chave Enferrujada · `key_rusty.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of an old rusty iron key with an ornate bow. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Carta Lacrada · `letter.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a folded letter sealed with dark red wax. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Pedaço de Mapa · `map_scrap.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a torn scrap of old parchment map with faded ink lines. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Tocha · `torch_item.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a wooden torch with an oil-soaked cloth head, unlit, upright. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Lanterna Coberta · `lantern.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a hooded iron lantern with glass panes and a hinged metal hood, carrying ring on top. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Lâmpada · `lamp.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a small brass oil lamp with a curved handle and a spout. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Vela · `candle.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a short white wax candle with drips, unlit. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Corda de Cânhamo (15 m) · `rope.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a coil of thick hemp rope. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Ferramentas de Ladrão · `thieves_tools.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a small leather roll of lockpicks, tension wrenches and a tiny mirror, opened. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Dados de Osso · `bone_dice.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a pair of carved bone dice with dark pips. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Pacote de Assaltante · `burglars_pack.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a dark backpack with a crowbar, coil of rope, small lantern and ball bearings strapped to it. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Pacote de Diplomata · `diplomats_pack.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of an elegant chest-like leather case with sealing wax, scroll case and a bottle of perfume. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Pacote de Aventureiro · `dungeoneers_pack.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a sturdy backpack with a crowbar, hammer, pitons, torches and rope strapped to it. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Pacote de Artista · `entertainers_pack.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a backpack with a costume, candles and a small stage mask hanging from it. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Pacote de Explorador · `explorers_pack.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a traveler backpack with bedroll, waterskin, torches and rope strapped to it. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Pacote de Sacerdote · `priests_pack.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a backpack with a blanket, candles, incense and a small holy censer hanging from it. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Pacote de Estudioso · `scholars_pack.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a satchel full of books, scrolls, ink bottle and quills. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Foco Arcano (cristal) · `arcane_focus.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of an arcane focus: a clear pointed crystal shard glowing faintly blue. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Foco Druídico (ramo de visco) · `druidic_focus.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a druidic focus: a sprig of mistletoe with white berries tied with twine. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Bolsa de Componentes · `component_pouch.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a small leather spell component pouch with many little compartments, herbs and feathers peeking out. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Grimório · `spellbook.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a thick leather-bound spellbook with iron corners, a clasp and an arcane sigil on the cover. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Instrumento Musical (alaúde) · `musical_instrument.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a wooden lute with a rounded body, carved rosette and long neck, upright. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Trajes Comuns · `common_clothes.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a folded set of plain peasant clothes: linen shirt, wool tunic and a simple belt. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Trajes Finos · `fine_clothes.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a folded set of fine noble clothes: velvet doublet with gold buttons and a lace collar. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Trajes de Viajante · `travelers_clothes.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a folded set of travelers clothes: hooded cloak, sturdy tunic and leather belt. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Fantasia · `costume.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a theatrical costume: a jester-like colorful outfit with a mask on top. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Vestes · `vestments.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of folded priestly vestments: a white and gold embroidered robe with a stole. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Algibeira · `belt_pouch.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a small leather belt pouch with a buckle flap. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Livro de Orações · `prayer_book.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a small prayer book with a worn leather cover and a holy sun symbol on it. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Vareta de Incenso · `incense.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a few sticks of incense in a small brass holder with a thin wisp of smoke. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Tinta e Pena · `ink_and_pen.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a glass ink bottle with a black feather quill pen. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Faca Pequena · `small_knife.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a small utility knife with a wooden handle. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Bugiganga · `trinket.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a curious small trinket: an odd little carved figurine. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Ferramentas de Artesão · `artisans_tools.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a set of artisan tools: chisel, small hammer and file tied in a leather wrap. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Carta de Apresentação da Guilda · `guild_letter.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a rolled letter of introduction with a guild wax seal and ribbon. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Kit de Disfarce · `disguise_kit.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of an open wooden disguise kit box with makeup pots, a fake mustache and brushes. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Kit de Falsificação · `forgery_kit.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of an open forgery kit case with inks, seals, fine pens and blank parchment. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Ferramentas de Trapaça · `con_tools.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a con artist's tools: weighted dice, marked cards and a fake signet ring. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Pé de Cabra · `crowbar.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of an iron crowbar with a curved end, upright. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Kit de Herbalismo · `herbalism_kit.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of an herbalism kit: leather case with dried herbs, small jars, mortar and pestle. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Estojo com Anotações · `scroll_case_notes.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a leather scroll case with rolled notes sticking out. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Cobertor de Inverno · `winter_blanket.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a folded thick wool winter blanket with a fur trim. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Armadilha de Caça · `hunting_trap.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of an iron steel-jaw hunting trap, open, with a chain. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Pá · `shovel.png`
Grade 1×3 · proporção 1:3 (512×1536)
```
Dark fantasy gothic RPG inventory icon of a digging shovel with an iron blade and a long wooden handle, upright. Tall vertical composition, the object standing upright along the vertical axis (blade, head or tip pointing up), filling about 90% of the height. Aspect ratio 1:3 (512×1536). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Panela de Ferro · `iron_pot.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a black cast iron cooking pot with a handle. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Corda de Seda (15 m) · `silk_rope.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a coil of fine silk rope, smooth and pale. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Amuleto da Sorte · `lucky_charm.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a lucky charm: a rabbit foot on a cord with small beads. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Pergaminho de Linhagem · `pedigree_scroll.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a rolled pedigree scroll of noble lineage with a ribbon and wax seal. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Mapa da Cidade · `city_map.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a folded map of a city drawn on parchment. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Camundongo de Estimação · `pet_mouse.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a small grey pet mouse sitting upright, cute but realistic. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Lembrança dos Pais · `parents_token.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a keepsake from parents: a small wooden locket with a lock of hair. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Insígnia de Patente · `rank_insignia.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a military rank insignia: a bronze badge with crossed swords. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Presente de um Admirador · `admirer_favor.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a token from an admirer: a silk handkerchief with a pressed dried rose. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Carta de um Colega Falecido · `colleague_letter.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of an old weathered letter from a dead colleague, stained and folded, black wax seal. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Kit de Caçador de Monstros · `monster_hunters_pack.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a monster hunter's chest: iron-bound wooden box with stakes, holy water vial, garlic, a mirror and a mallet. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Água Benta (frasco) · `holy_water.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a small glass flask of holy water with a silver cap stamped with a sun symbol, faintly glowing clear liquid. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Espelho de Aço · `steel_mirror.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a small polished steel hand mirror. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Algemas · `manacles.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a pair of heavy iron manacles joined by a short chain. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Frasco de Óleo · `oil_flask.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a clay flask of lamp oil sealed with a cork and wax. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Isqueiro · `tinderbox.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a small tinderbox: a metal box with flint, steel striker and tinder. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Martelo · `hammer.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a carpenter hammer with an iron head and wooden handle, upright. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Lupa · `magnifying_glass.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a magnifying glass with a brass rim and a dark wooden handle. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Prova de um Caso Antigo · `case_evidence.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of evidence from an old case: a bloodstained scrap of cloth and a torn note in a small bundle. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Bugiganga de Horror · `horror_trinket.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a creepy little trinket: a porcelain doll head with a cracked face. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Bugiganga Gótica · `gothic_trinket.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a gothic trinket: a tarnished silver locket shaped like a coffin. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Planador de Asas · `wing_glider.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a folding wing glider made of bat-like leather wings stretched on a wooden frame. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Ícone de Prata do Suplicante · `supplicant_icon.png`
Grade 1×2 · proporção 1:2 (512×1024) · lendária
```
Dark fantasy gothic RPG inventory icon of a 30 cm silver statuette of a kneeling robed figure praying, on a small pedestal. The object emits a soft golden-orange holy glow, subtle and elegant, not overpowering. Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Diário do Senhor Vampiro · `vampire_diary.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of an old leather-bound diary with a blood-red cover, iron clasp and a wax seal shaped like a bat. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```
