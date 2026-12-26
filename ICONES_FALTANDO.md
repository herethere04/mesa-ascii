# Ícones que faltam ou precisam ser refeitos

**Lista completa e atual do que falta: `ICONES_PENDENTES.md`.**

Complemento do `ICONES.md` (que traz o estilo, os tamanhos da grade e os prompts dos itens).

## Situação atual (2026-12-10)
- **Faltam os 18 itens mágicos novos** (anéis, capas, cintos, amuletos, armas +1): prompts no fim deste arquivo.
- Os **171 itens** anteriores do jogo têm ícone em `src/assets/itens/<id>.webp`, e a **moeda de ouro**
  (`gold_coin.webp`) aparece no ouro, nos preços e no saque.
- Entraram na última leva: `gold_coin`, `mace`, `hand_crossbow`, `heavy_crossbow`, `claws` e `bite`.
- Refeitos depois da revisão: `dark_plate` (só a couraça, sem o cavaleiro), `costume` (roupa dobrada com a máscara,
  sem pessoa) e `gold_idol` (estatueta gótica no lugar do estilo asteca).
- Os PNGs originais de todos ficam no branch `icones-originais`.

## Item novo no futuro
1. Gere o PNG com **fundo transparente**, nome igual ao id do item (ex.: `war_pick.png`), no estilo e na proporção
   do `ICONES.md` (a tabela de tamanhos da grade está lá).
2. Suba no branch `icones-originais` e peça para o Claude comprimir para `.webp` em `src/assets/itens/`
   (lado maior até 300 px, menor até 160 px).
3. Se a IA recusar uma arma, troque "weapon" por "antique museum replica" ou "ornamental display piece" e tire as
   palavras de violência; o resultado no inventário é o mesmo.

Sem o arquivo, o jogo mostra o glifo do item no lugar: nada quebra.

## Itens mágicos novos (2026-12-10): faltam os ícones
Sem a imagem, aparecem com o glifo. Mesmo estilo do `ICONES.md`; suba os PNGs no branch `icones-originais`.

### Anel de Proteção · `ring_protection.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a tarnished silver ring with a small shield-shaped sigil engraved on the band, with a faint blue magical glow (rare item). Square composition, the object filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Anel de Resistência ao Fogo · `ring_fire_res.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a copper ring set with a deep red faceted garnet, tiny ember-like sparks inside the stone, with a faint blue magical glow (rare item). Square composition, the object filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Anel de Resistência ao Frio · `ring_cold_res.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a pale silver ring set with a milky white pearl, thin frost crystals on the band, with a faint blue magical glow (rare item). Square composition, the object filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Anel de Resistência Necrótica · `ring_necro_res.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a black jet ring with a tiny engraved open eye, faint wisps of grey smoke, with a faint blue magical glow (rare item). Square composition, the object filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Anel de Queda Suave · `ring_feather_fall.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a thin silver ring with a delicate feather engraved around the band, with a faint blue magical glow (rare item). Square composition, the object filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Capa de Proteção · `cloak_protection.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a dark wool cloak hanging from a bronze clasp, edges trimmed with silver thread, folds draping down, with a faint green magical glow (uncommon item). Vertical composition, the object standing upright (hanging from the collar clasp), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Capa Élfica · `cloak_elvenkind.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a hooded grey-green elven cloak with a leaf-shaped silver clasp, the fabric fading into shadow at the edges, with a faint green magical glow (uncommon item). Vertical composition, the object standing upright (hanging from the collar clasp), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Cinto de Força do Gigante da Colina · `belt_hill_giant.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a thick rolled leather belt with a heavy carved stone buckle shaped like a giant face, with a faint blue magical glow (rare item). Square composition, the object filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Cinto Anão · `belt_dwarvenkind.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a coiled belt of fine steel chain mail links with a square iron buckle engraved with dwarven runes, with a faint blue magical glow (rare item). Square composition, the object filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Amuleto da Saúde · `amulet_health.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a gold amulet on a short chain holding a heart-shaped ruby that glows faintly red from within, with a faint blue magical glow (rare item). Square composition, the object filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Pingente da Sabedoria · `periapt_wisdom.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a cloudy blue sapphire pendant set in silver on a worn leather cord, with a faint green magical glow (uncommon item). Square composition, the object filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Tiara do Intelecto · `headband_intellect.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a slim gold circlet with a single violet gem set at the front, with a faint green magical glow (uncommon item). Square composition, the object filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Manoplas de Poder do Ogro · `gauntlets_ogre.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a pair of heavy leather gauntlets reinforced with thick iron plates and studs, crossed, with a faint green magical glow (uncommon item). Square composition, the object filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Botas Élficas · `boots_elvenkind.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a pair of soft seamless grey-green leather boots, slim and tall, with a faint green magical glow (uncommon item). Vertical composition, the object standing upright , filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Espada Longa +1 · `longsword_plus1.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a steel longsword with fine glowing runes along the fuller, dark leather grip and simple cross-guard, with a faint green magical glow (uncommon item). Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Adaga +1 · `dagger_plus1.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a slender steel dagger with a thin line of glowing runes on the blade and a dark wrapped grip, with a faint green magical glow (uncommon item). Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Língua Flamejante · `flame_tongue.png`
Grade 1×2 · proporção 1:2 (512×1024)
```
Dark fantasy gothic RPG inventory icon of a longsword whose blade is wreathed in flickering orange flames, blackened steel guard and grip, with a faint blue magical glow (rare item). Vertical composition, the object standing upright (blade, head or tip pointing up), filling about 85% of the height. Aspect ratio 1:2 (512×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Escudo +1 · `shield_plus1.png`
Grade 2×2 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a round steel-rimmed wooden shield with a faded heraldic emblem that faintly glows, with a faint green magical glow (uncommon item). Square composition, the object filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```
