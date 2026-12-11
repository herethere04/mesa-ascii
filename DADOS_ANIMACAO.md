# Animação dos dados: prompts para gerar os vídeos

Prompts para uma IA de vídeo (Kling, Runway, Veo, Hailuo etc.) e de imagem, um conjunto para cada tipo de dado
do jogo: **d4, d6, d8, d10, d12, d20 e d100**. Hoje o palco dos dados desenha polígonos em SVG; com estes vídeos,
o dado gira de verdade na tela.

## Como funciona no jogo (por que os prompts pedem isso)
- **O número quem escreve é o jogo.** O resultado vem do motor, então a IA não pode mostrar números: as faces ficam
  **lisas, sem números** (só ornamentos nas bordas). Quando o dado para, o jogo escreve o valor na face de cima.
- Por isso cada dado tem **3 arquivos**:
  1. `dX_rolar.mp4`: o dado girando no lugar, **em loop perfeito** (o jogo repete enquanto "rola");
  2. `dX_pousar.mp4`: o dado desacelera, quica e **para com uma face lisa virada para a câmera**;
  3. `dX_face.png`: imagem parada igual ao **último quadro** do `pousar` (o jogo escreve o número em cima).
- E 2 efeitos comuns a todos: `critico.mp4` (20 natural) e `falha.mp4` (1 natural).
- **Câmera parada, dado no centro**, ocupando ~60% do quadro. Sem movimento de câmera, sem mão, sem mesa,
  sem sombra no fundo: o jogo põe o dado em cima do painel.

## Formato
- Vídeo **quadrado 1:1** (1024×1024 ou o maior que a IA der), 24 ou 30 fps.
  - `rolar`: **1 s** (loop).
  - `pousar`: **1 a 1,5 s**.
  - Efeitos: **1 a 1,5 s**.
- **Fundo verde-croma liso (#00FF00)**, sem sombra nem reflexo verde no dado: o Claude recorta o verde e converte
  para WebM com transparência (cada um fica com ~100 a 300 KB). Se a IA gerar com fundo transparente, melhor ainda.
- `face.png`: 1024×1024, **fundo transparente** (ou o mesmo verde).
- Gere todos **com a mesma IA e o mesmo estilo**. Faça primeiro o d20; se a IA aceitar imagem de referência, use o
  `d20_face.png` aprovado como referência de todos os outros (e o primeiro quadro de cada `pousar` como referência do `rolar`).

## Onde colocar
- Ponha os arquivos na pasta **`dados-originais/`** na raiz do projeto (ela está no `.gitignore`, não sobe para o
  GitHub) com os nomes exatos abaixo, e peça para o Claude converter e ligar no palco dos dados
  (vão para `src/assets/dados/`). Enquanto um dado não tiver vídeo, o jogo continua com o desenho atual.

## Estilo comum (já incluso em cada prompt)
```
Dark fantasy gothic RPG dice, premium game asset. The die is carved from polished black obsidian with blackened-bronze edges inlaid with thin antique-gold filigree, tiny engraved runes along the edges, and a faint ember glow inside the grooves. The faces are smooth and completely blank: no numbers, no pips, no letters, no symbols on the faces. Semi-realistic, cinematic lighting from above with a warm candle-like rim light, crisp silhouette, high detail. Fixed camera, the die stays centered and fills about 60% of the square frame, no camera movement, no hands, no table, no other objects. Solid flat chroma-key green background (#00FF00), evenly lit, no shadow or green reflection on the background. No text, no watermark.
```

Cada dado tem um **brilho interno** de cor própria, para o jogador reconhecer o dado de longe
(o resto do material é igual em todos):

| Dado | Brilho interno | Onde o jogo usa |
| --- | --- | --- |
| d4 | âmbar pálido | dano de adaga, Mísseis Mágicos |
| d6 | laranja-brasa | dano de espada curta, Bola de Fogo, ataque furtivo |
| d8 | verde-veneno | dano de espada longa, cura |
| d10 | azul-gelo | dano de alabarda, Raio de Fogo |
| d12 | violeta | dano de machado grande |
| d20 | vermelho-sangue | ataques, testes de resistência, perícias, iniciativa |
| d100 | prata-lunar | tabelas do mestre (porcentagem) |

---

## d4 · tetraedro

### `d4_rolar.mp4`
```
Seamless looping animation, 1 second: a four-sided tetrahedron die (d4) tumbling in place in mid-air, spinning smoothly on several axes with a slight floating bob, motion blur on the edges, small ember sparks trailing off the corners. The last frame matches the first frame exactly so the loop is invisible. Pale amber glow inside the grooves. Dark fantasy gothic RPG dice, premium game asset. The die is carved from polished black obsidian with blackened-bronze edges inlaid with thin antique-gold filigree, tiny engraved runes along the edges, and a faint ember glow inside the grooves. The faces are smooth and completely blank: no numbers, no pips, no letters, no symbols on the faces. Semi-realistic, cinematic lighting from above with a warm candle-like rim light, crisp silhouette, high detail. Fixed camera, the die stays centered and fills about 60% of the square frame, no camera movement, no hands, no table, no other objects. Solid flat chroma-key green background (#00FF00), evenly lit, no shadow or green reflection on the background. No text, no watermark.
```

### `d4_pousar.mp4`
```
Animation, 1.2 seconds: a four-sided tetrahedron die (d4) spinning fast in mid-air, then decelerating, dropping slightly, bouncing once with a small burst of ember sparks and dust, wobbling, and coming to a complete stop resting on one face, with one blank triangular face turned squarely toward the camera. Hold the final pose perfectly still for the last 0.3 seconds. Pale amber glow inside the grooves pulses once at the moment it stops. Dark fantasy gothic RPG dice, premium game asset. The die is carved from polished black obsidian with blackened-bronze edges inlaid with thin antique-gold filigree, tiny engraved runes along the edges, and a faint ember glow inside the grooves. The faces are smooth and completely blank: no numbers, no pips, no letters, no symbols on the faces. Semi-realistic, cinematic lighting from above with a warm candle-like rim light, crisp silhouette, high detail. Fixed camera, the die stays centered and fills about 60% of the square frame, no camera movement, no hands, no table, no other objects. Solid flat chroma-key green background (#00FF00), evenly lit, no shadow or green reflection on the background. No text, no watermark.
```

### `d4_face.png`
```
Still image: a four-sided tetrahedron die (d4) at rest, seen from the front, with one blank triangular face turned squarely toward the viewer and centered, so a number can be written on it later. Pale amber glow inside the grooves. Dark fantasy gothic RPG dice, premium game asset. The die is carved from polished black obsidian with blackened-bronze edges inlaid with thin antique-gold filigree, tiny engraved runes along the edges, and a faint ember glow inside the grooves. The faces are smooth and completely blank: no numbers, no pips, no letters, no symbols on the faces. Semi-realistic, cinematic lighting from above with a warm candle-like rim light, crisp silhouette, high detail. The die is centered and fills about 60% of the square 1:1 image. Transparent background (or solid flat chroma-key green #00FF00), no shadow. No text, no watermark.
```

## d6 · cubo

### `d6_rolar.mp4`
```
Seamless looping animation, 1 second: a six-sided cube die (d6) with slightly rounded corners tumbling in place in mid-air, spinning smoothly on several axes with a slight floating bob, motion blur on the edges, small ember sparks trailing off the corners. The last frame matches the first frame exactly so the loop is invisible. Ember-orange glow inside the grooves. Dark fantasy gothic RPG dice, premium game asset. The die is carved from polished black obsidian with blackened-bronze edges inlaid with thin antique-gold filigree, tiny engraved runes along the edges, and a faint ember glow inside the grooves. The faces are smooth and completely blank: no numbers, no pips, no letters, no symbols on the faces. Semi-realistic, cinematic lighting from above with a warm candle-like rim light, crisp silhouette, high detail. Fixed camera, the die stays centered and fills about 60% of the square frame, no camera movement, no hands, no table, no other objects. Solid flat chroma-key green background (#00FF00), evenly lit, no shadow or green reflection on the background. No text, no watermark.
```

### `d6_pousar.mp4`
```
Animation, 1.2 seconds: a six-sided cube die (d6) with slightly rounded corners spinning fast in mid-air, then decelerating, dropping slightly, bouncing once with a small burst of ember sparks and dust, wobbling, and coming to a complete stop with one blank square face turned squarely toward the camera. Hold the final pose perfectly still for the last 0.3 seconds. Ember-orange glow inside the grooves pulses once at the moment it stops. Dark fantasy gothic RPG dice, premium game asset. The die is carved from polished black obsidian with blackened-bronze edges inlaid with thin antique-gold filigree, tiny engraved runes along the edges, and a faint ember glow inside the grooves. The faces are smooth and completely blank: no numbers, no pips, no letters, no symbols on the faces. Semi-realistic, cinematic lighting from above with a warm candle-like rim light, crisp silhouette, high detail. Fixed camera, the die stays centered and fills about 60% of the square frame, no camera movement, no hands, no table, no other objects. Solid flat chroma-key green background (#00FF00), evenly lit, no shadow or green reflection on the background. No text, no watermark.
```

### `d6_face.png`
```
Still image: a six-sided cube die (d6) with slightly rounded corners at rest, seen from the front and slightly above, with one blank square face turned squarely toward the viewer and centered, so a number can be written on it later. Ember-orange glow inside the grooves. Dark fantasy gothic RPG dice, premium game asset. The die is carved from polished black obsidian with blackened-bronze edges inlaid with thin antique-gold filigree, tiny engraved runes along the edges, and a faint ember glow inside the grooves. The faces are smooth and completely blank: no numbers, no pips, no letters, no symbols on the faces. Semi-realistic, cinematic lighting from above with a warm candle-like rim light, crisp silhouette, high detail. The die is centered and fills about 60% of the square 1:1 image. Transparent background (or solid flat chroma-key green #00FF00), no shadow. No text, no watermark.
```

## d8 · octaedro

### `d8_rolar.mp4`
```
Seamless looping animation, 1 second: an eight-sided octahedron die (d8) tumbling in place in mid-air, spinning smoothly on several axes with a slight floating bob, motion blur on the edges, small ember sparks trailing off the corners. The last frame matches the first frame exactly so the loop is invisible. Poison-green glow inside the grooves. Dark fantasy gothic RPG dice, premium game asset. The die is carved from polished black obsidian with blackened-bronze edges inlaid with thin antique-gold filigree, tiny engraved runes along the edges, and a faint ember glow inside the grooves. The faces are smooth and completely blank: no numbers, no pips, no letters, no symbols on the faces. Semi-realistic, cinematic lighting from above with a warm candle-like rim light, crisp silhouette, high detail. Fixed camera, the die stays centered and fills about 60% of the square frame, no camera movement, no hands, no table, no other objects. Solid flat chroma-key green background (#00FF00), evenly lit, no shadow or green reflection on the background. No text, no watermark.
```

### `d8_pousar.mp4`
```
Animation, 1.2 seconds: an eight-sided octahedron die (d8) spinning fast in mid-air, then decelerating, dropping slightly, bouncing once with a small burst of ember sparks and dust, wobbling, and coming to a complete stop with one blank triangular face turned squarely toward the camera. Hold the final pose perfectly still for the last 0.3 seconds. Poison-green glow inside the grooves pulses once at the moment it stops. Dark fantasy gothic RPG dice, premium game asset. The die is carved from polished black obsidian with blackened-bronze edges inlaid with thin antique-gold filigree, tiny engraved runes along the edges, and a faint ember glow inside the grooves. The faces are smooth and completely blank: no numbers, no pips, no letters, no symbols on the faces. Semi-realistic, cinematic lighting from above with a warm candle-like rim light, crisp silhouette, high detail. Fixed camera, the die stays centered and fills about 60% of the square frame, no camera movement, no hands, no table, no other objects. Solid flat chroma-key green background (#00FF00), evenly lit, no shadow or green reflection on the background. No text, no watermark.
```

### `d8_face.png`
```
Still image: an eight-sided octahedron die (d8) at rest, seen from the front, with one blank triangular face turned squarely toward the viewer and centered, so a number can be written on it later. Poison-green glow inside the grooves. Dark fantasy gothic RPG dice, premium game asset. The die is carved from polished black obsidian with blackened-bronze edges inlaid with thin antique-gold filigree, tiny engraved runes along the edges, and a faint ember glow inside the grooves. The faces are smooth and completely blank: no numbers, no pips, no letters, no symbols on the faces. Semi-realistic, cinematic lighting from above with a warm candle-like rim light, crisp silhouette, high detail. The die is centered and fills about 60% of the square 1:1 image. Transparent background (or solid flat chroma-key green #00FF00), no shadow. No text, no watermark.
```

## d10 · trapezoedro

### `d10_rolar.mp4`
```
Seamless looping animation, 1 second: a ten-sided pentagonal trapezohedron die (d10, kite-shaped faces) tumbling in place in mid-air, spinning smoothly on several axes with a slight floating bob, motion blur on the edges, small ember sparks trailing off the corners. The last frame matches the first frame exactly so the loop is invisible. Ice-blue glow inside the grooves. Dark fantasy gothic RPG dice, premium game asset. The die is carved from polished black obsidian with blackened-bronze edges inlaid with thin antique-gold filigree, tiny engraved runes along the edges, and a faint ember glow inside the grooves. The faces are smooth and completely blank: no numbers, no pips, no letters, no symbols on the faces. Semi-realistic, cinematic lighting from above with a warm candle-like rim light, crisp silhouette, high detail. Fixed camera, the die stays centered and fills about 60% of the square frame, no camera movement, no hands, no table, no other objects. Solid flat chroma-key green background (#00FF00), evenly lit, no shadow or green reflection on the background. No text, no watermark.
```

### `d10_pousar.mp4`
```
Animation, 1.2 seconds: a ten-sided pentagonal trapezohedron die (d10, kite-shaped faces) spinning fast in mid-air, then decelerating, dropping slightly, bouncing once with a small burst of ember sparks and dust, wobbling, and coming to a complete stop with one blank kite-shaped face turned squarely toward the camera. Hold the final pose perfectly still for the last 0.3 seconds. Ice-blue glow inside the grooves pulses once at the moment it stops. Dark fantasy gothic RPG dice, premium game asset. The die is carved from polished black obsidian with blackened-bronze edges inlaid with thin antique-gold filigree, tiny engraved runes along the edges, and a faint ember glow inside the grooves. The faces are smooth and completely blank: no numbers, no pips, no letters, no symbols on the faces. Semi-realistic, cinematic lighting from above with a warm candle-like rim light, crisp silhouette, high detail. Fixed camera, the die stays centered and fills about 60% of the square frame, no camera movement, no hands, no table, no other objects. Solid flat chroma-key green background (#00FF00), evenly lit, no shadow or green reflection on the background. No text, no watermark.
```

### `d10_face.png`
```
Still image: a ten-sided pentagonal trapezohedron die (d10, kite-shaped faces) at rest, seen from the front, with one blank kite-shaped face turned squarely toward the viewer and centered, so a number can be written on it later. Ice-blue glow inside the grooves. Dark fantasy gothic RPG dice, premium game asset. The die is carved from polished black obsidian with blackened-bronze edges inlaid with thin antique-gold filigree, tiny engraved runes along the edges, and a faint ember glow inside the grooves. The faces are smooth and completely blank: no numbers, no pips, no letters, no symbols on the faces. Semi-realistic, cinematic lighting from above with a warm candle-like rim light, crisp silhouette, high detail. The die is centered and fills about 60% of the square 1:1 image. Transparent background (or solid flat chroma-key green #00FF00), no shadow. No text, no watermark.
```

## d12 · dodecaedro

### `d12_rolar.mp4`
```
Seamless looping animation, 1 second: a twelve-sided dodecahedron die (d12, pentagonal faces) tumbling in place in mid-air, spinning smoothly on several axes with a slight floating bob, motion blur on the edges, small ember sparks trailing off the corners. The last frame matches the first frame exactly so the loop is invisible. Violet glow inside the grooves. Dark fantasy gothic RPG dice, premium game asset. The die is carved from polished black obsidian with blackened-bronze edges inlaid with thin antique-gold filigree, tiny engraved runes along the edges, and a faint ember glow inside the grooves. The faces are smooth and completely blank: no numbers, no pips, no letters, no symbols on the faces. Semi-realistic, cinematic lighting from above with a warm candle-like rim light, crisp silhouette, high detail. Fixed camera, the die stays centered and fills about 60% of the square frame, no camera movement, no hands, no table, no other objects. Solid flat chroma-key green background (#00FF00), evenly lit, no shadow or green reflection on the background. No text, no watermark.
```

### `d12_pousar.mp4`
```
Animation, 1.2 seconds: a twelve-sided dodecahedron die (d12, pentagonal faces) spinning fast in mid-air, then decelerating, dropping slightly, bouncing once with a small burst of ember sparks and dust, wobbling, and coming to a complete stop with one blank pentagonal face turned squarely toward the camera. Hold the final pose perfectly still for the last 0.3 seconds. Violet glow inside the grooves pulses once at the moment it stops. Dark fantasy gothic RPG dice, premium game asset. The die is carved from polished black obsidian with blackened-bronze edges inlaid with thin antique-gold filigree, tiny engraved runes along the edges, and a faint ember glow inside the grooves. The faces are smooth and completely blank: no numbers, no pips, no letters, no symbols on the faces. Semi-realistic, cinematic lighting from above with a warm candle-like rim light, crisp silhouette, high detail. Fixed camera, the die stays centered and fills about 60% of the square frame, no camera movement, no hands, no table, no other objects. Solid flat chroma-key green background (#00FF00), evenly lit, no shadow or green reflection on the background. No text, no watermark.
```

### `d12_face.png`
```
Still image: a twelve-sided dodecahedron die (d12, pentagonal faces) at rest, seen from the front, with one blank pentagonal face turned squarely toward the viewer and centered, so a number can be written on it later. Violet glow inside the grooves. Dark fantasy gothic RPG dice, premium game asset. The die is carved from polished black obsidian with blackened-bronze edges inlaid with thin antique-gold filigree, tiny engraved runes along the edges, and a faint ember glow inside the grooves. The faces are smooth and completely blank: no numbers, no pips, no letters, no symbols on the faces. Semi-realistic, cinematic lighting from above with a warm candle-like rim light, crisp silhouette, high detail. The die is centered and fills about 60% of the square 1:1 image. Transparent background (or solid flat chroma-key green #00FF00), no shadow. No text, no watermark.
```

## d20 · icosaedro (faça este primeiro)

### `d20_rolar.mp4`
```
Seamless looping animation, 1 second: a twenty-sided icosahedron die (d20, triangular faces) tumbling in place in mid-air, spinning smoothly on several axes with a slight floating bob, motion blur on the edges, small ember sparks trailing off the corners. The last frame matches the first frame exactly so the loop is invisible. Blood-red glow inside the grooves. Dark fantasy gothic RPG dice, premium game asset. The die is carved from polished black obsidian with blackened-bronze edges inlaid with thin antique-gold filigree, tiny engraved runes along the edges, and a faint ember glow inside the grooves. The faces are smooth and completely blank: no numbers, no pips, no letters, no symbols on the faces. Semi-realistic, cinematic lighting from above with a warm candle-like rim light, crisp silhouette, high detail. Fixed camera, the die stays centered and fills about 60% of the square frame, no camera movement, no hands, no table, no other objects. Solid flat chroma-key green background (#00FF00), evenly lit, no shadow or green reflection on the background. No text, no watermark.
```

### `d20_pousar.mp4`
```
Animation, 1.5 seconds: a twenty-sided icosahedron die (d20, triangular faces) spinning fast in mid-air, then decelerating dramatically, dropping slightly, bouncing once with a small burst of ember sparks and dust, wobbling, and coming to a complete stop with one blank triangular face turned squarely toward the camera, point up. Hold the final pose perfectly still for the last 0.3 seconds. Blood-red glow inside the grooves pulses once at the moment it stops. Dark fantasy gothic RPG dice, premium game asset. The die is carved from polished black obsidian with blackened-bronze edges inlaid with thin antique-gold filigree, tiny engraved runes along the edges, and a faint ember glow inside the grooves. The faces are smooth and completely blank: no numbers, no pips, no letters, no symbols on the faces. Semi-realistic, cinematic lighting from above with a warm candle-like rim light, crisp silhouette, high detail. Fixed camera, the die stays centered and fills about 60% of the square frame, no camera movement, no hands, no table, no other objects. Solid flat chroma-key green background (#00FF00), evenly lit, no shadow or green reflection on the background. No text, no watermark.
```

### `d20_face.png`
```
Still image: a twenty-sided icosahedron die (d20, triangular faces) at rest, seen from the front, with one blank triangular face, point up, turned squarely toward the viewer and centered, so a number can be written on it later. Blood-red glow inside the grooves. Dark fantasy gothic RPG dice, premium game asset. The die is carved from polished black obsidian with blackened-bronze edges inlaid with thin antique-gold filigree, tiny engraved runes along the edges, and a faint ember glow inside the grooves. The faces are smooth and completely blank: no numbers, no pips, no letters, no symbols on the faces. Semi-realistic, cinematic lighting from above with a warm candle-like rim light, crisp silhouette, high detail. The die is centered and fills about 60% of the square 1:1 image. Transparent background (or solid flat chroma-key green #00FF00), no shadow. No text, no watermark.
```

## d100 · dado de porcentagem

No jogo, o d100 aparece como um d10 diferente (o das dezenas): mesmo formato, outro material, para não confundir.

### `d100_rolar.mp4`
```
Seamless looping animation, 1 second: a ten-sided pentagonal trapezohedron percentile die (d100 "tens" die, kite-shaped faces) carved from aged yellowed bone with tarnished silver edges, tumbling in place in mid-air, spinning smoothly on several axes with a slight floating bob, motion blur on the edges, small pale sparks trailing off the corners. The last frame matches the first frame exactly so the loop is invisible. Moon-silver glow inside the grooves. Dark fantasy gothic RPG dice, premium game asset, tiny engraved runes along the edges. The faces are smooth and completely blank: no numbers, no pips, no letters, no symbols on the faces. Semi-realistic, cinematic lighting from above with a cold moonlight rim light, crisp silhouette, high detail. Fixed camera, the die stays centered and fills about 60% of the square frame, no camera movement, no hands, no table, no other objects. Solid flat chroma-key green background (#00FF00), evenly lit, no shadow or green reflection on the background. No text, no watermark.
```

### `d100_pousar.mp4`
```
Animation, 1.2 seconds: a ten-sided pentagonal trapezohedron percentile die (d100 "tens" die, kite-shaped faces) carved from aged yellowed bone with tarnished silver edges, spinning fast in mid-air, then decelerating, dropping slightly, bouncing once with a small burst of pale sparks and dust, wobbling, and coming to a complete stop with one blank kite-shaped face turned squarely toward the camera. Hold the final pose perfectly still for the last 0.3 seconds. Moon-silver glow inside the grooves pulses once at the moment it stops. Dark fantasy gothic RPG dice, premium game asset, tiny engraved runes along the edges. The faces are smooth and completely blank: no numbers, no pips, no letters, no symbols on the faces. Semi-realistic, cinematic lighting from above with a cold moonlight rim light, crisp silhouette, high detail. Fixed camera, the die stays centered and fills about 60% of the square frame, no camera movement, no hands, no table, no other objects. Solid flat chroma-key green background (#00FF00), evenly lit, no shadow or green reflection on the background. No text, no watermark.
```

### `d100_face.png`
```
Still image: a ten-sided pentagonal trapezohedron percentile die (d100 "tens" die, kite-shaped faces) carved from aged yellowed bone with tarnished silver edges, at rest, seen from the front, with one blank kite-shaped face turned squarely toward the viewer and centered, so a number can be written on it later. Moon-silver glow inside the grooves. Dark fantasy gothic RPG dice, premium game asset, tiny engraved runes along the edges. The faces are smooth and completely blank: no numbers, no pips, no letters, no symbols on the faces. Semi-realistic, cinematic lighting from above with a cold moonlight rim light, crisp silhouette, high detail. The die is centered and fills about 60% of the square 1:1 image. Transparent background (or solid flat chroma-key green #00FF00), no shadow. No text, no watermark.
```

---

## Efeitos (por cima do dado parado)

Sem dado no vídeo: só o efeito, centrado, para o jogo tocar por cima do d20 quando sai 20 ou 1 natural.

### `critico.mp4` · 20 natural
```
Visual effect animation, 1.2 seconds, no object in the center: a burst of golden holy fire and light erupts from the exact center of the frame, a ring shockwave of gold sparks expands outward, radiant light rays flare and fade, glowing embers drift upward and dissipate. Dark fantasy gothic RPG, premium game VFX, warm gold and amber colors, intense bloom. The center of the effect stays at the exact center of the square frame. Fixed camera, no camera movement. Solid flat chroma-key green background (#00FF00), no shadow. No text, no watermark.
```

### `falha.mp4` · 1 natural
```
Visual effect animation, 1.2 seconds, no object in the center: a cursed burst at the exact center of the frame, jagged blood-red cracks of light spread outward like shattered glass, a puff of black smoke with dim crimson embers rises and dissipates, a brief dark pulse. Dark fantasy gothic RPG, premium game VFX, deep red and black colors, ominous mood. The center of the effect stays at the exact center of the square frame. Fixed camera, no camera movement. Solid flat chroma-key green background (#00FF00), no shadow. No text, no watermark.
```

---

## Se a IA errar
- **Apareceram números nas faces:** repita reforçando "blank faces, no numbers" no começo do prompt; se insistir,
  gere só o `face.png` numa IA de imagem e use-o como primeiro e último quadro (*start/end frame*) no vídeo.
- **O loop "pula":** use a mesma imagem como primeiro e último quadro, ou gere 2 s e peça para o Claude cortar o trecho que fecha melhor.
- **A câmera se mexe ou o dado sai do centro:** acrescente "locked-off static camera, the die never leaves the center".
- **Sombra ou reflexo verde no dado:** o recorte fica com borda; troque o fundo para azul-croma (#0000FF) e avise o Claude.
