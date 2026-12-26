# Ícones pendentes

Tudo o que ainda aparece no jogo **sem imagem própria** (2026-12-26): **19 itens**, **26 condições e efeitos** e
**17 ícones da interface**, 62 no total. As 361 magias e os outros 186 itens já têm ícone.

## Como entregar
- PNG com **fundo transparente** e o nome exato indicado. Gere todos na mesma IA, de preferência na mesma sessão.
- Suba no branch `icones-originais` (ou mande na conversa) e peça para o Claude comprimir para `.webp`:
  itens em `src/assets/itens/`, condições e interface em `src/assets/interface/`.
- O jogo usa a imagem assim que o arquivo existe. Até lá: item mostra um caractere, condição mostra um desenho simples.
- Se a IA recusar uma arma, troque "weapon" por "antique museum replica".

## Lista rápida

**Itens**
- [ ] `goodberry.png`: Fruto Mágico
- [ ] `ring_protection.png`: Anel de Proteção
- [ ] `ring_fire_res.png`: Anel de Resistência ao Fogo
- [ ] `ring_cold_res.png`: Anel de Resistência ao Frio
- [ ] `ring_necro_res.png`: Anel de Resistência Necrótica
- [ ] `ring_feather_fall.png`: Anel de Queda Suave
- [ ] `cloak_protection.png`: Capa de Proteção
- [ ] `cloak_elvenkind.png`: Capa Élfica
- [ ] `belt_hill_giant.png`: Cinto de Força do Gigante da Colina
- [ ] `belt_dwarvenkind.png`: Cinto Anão
- [ ] `amulet_health.png`: Amuleto da Saúde
- [ ] `periapt_wisdom.png`: Pingente da Sabedoria
- [ ] `headband_intellect.png`: Tiara do Intelecto
- [ ] `gauntlets_ogre.png`: Manoplas de Poder do Ogro
- [ ] `boots_elvenkind.png`: Botas Élficas
- [ ] `longsword_plus1.png`: Espada Longa +1
- [ ] `dagger_plus1.png`: Adaga +1
- [ ] `flame_tongue.png`: Língua Flamejante
- [ ] `shield_plus1.png`: Escudo +1

**Condições e efeitos** (etiquetas do HUD e caixa de explicação)
- [ ] `cond_medo.png`: Amedrontado (medo)
- [ ] `cond_aterrorizado.png`: Aterrorizado
- [ ] `cond_estresse.png`: Estresse
- [ ] `cond_exaustao.png`: Exaustão
- [ ] `cond_envenenado.png`: Envenenado
- [ ] `cond_caido.png`: Caído
- [ ] `cond_agarrado.png`: Agarrado
- [ ] `cond_impedido.png`: Impedido
- [ ] `cond_cego.png`: Cego
- [ ] `cond_surdo.png`: Surdo
- [ ] `cond_enfeiticado.png`: Enfeitiçado
- [ ] `cond_atordoado.png`: Atordoado
- [ ] `cond_paralisado.png`: Paralisado
- [ ] `cond_inconsciente.png`: Inconsciente
- [ ] `cond_incapacitado.png`: Incapacitado
- [ ] `cond_invisivel.png`: Invisível
- [ ] `cond_petrificado.png`: Petrificado
- [ ] `cond_esquivando.png`: Esquivando
- [ ] `cond_lento.png`: Lento
- [ ] `cond_concentracao.png`: Concentração
- [ ] `cond_sintonia.png`: Sintonização
- [ ] `cond_nevoa.png`: Névoa mortal
- [ ] `cond_maldicao.png`: Maldição
- [ ] `cond_morrendo.png`: À beira da morte
- [ ] `cond_morto.png`: Morto
- [ ] `cond_efeito.png`: Efeito mágico

**Interface**
- [ ] `hp.png`: Pontos de Vida
- [ ] `ac.png`: Classe de Armadura
- [ ] `speed.png`: Deslocamento
- [ ] `initiative.png`: Iniciativa
- [ ] `perception.png`: Percepção passiva
- [ ] `attr_str.png`: Força
- [ ] `attr_dex.png`: Destreza
- [ ] `attr_con.png`: Constituição
- [ ] `attr_int.png`: Inteligência
- [ ] `attr_wis.png`: Sabedoria
- [ ] `attr_cha.png`: Carisma
- [ ] `attack.png`: Ataques
- [ ] `unarmed.png`: Desarmado
- [ ] `gear.png`: Equipamento
- [ ] `spells.png`: Magia
- [ ] `tool_select.png`: Ferramenta Selecionar
- [ ] `tool_erase.png`: Ferramenta Apagar

---

# 1. Condições e efeitos

### Amedrontado (medo) · `cond_medo.png`
Falhou no Teste de Medo · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a pale screaming ghost-like face with hollow wide eyes and an open mouth, emerging from violet-black smoke, cold sweat highlights, sickly violet glow. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Aterrorizado · `cond_aterrorizado.png`
Medo causado por uma criatura, magia ou item: não consegue se aproximar de quem o assustou · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a cracked human skull screaming with wide jaws, two clawed shadow hands gripping it from behind, deep crimson light burning in the eye sockets, much more violent and dramatic than a simple fear icon. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Estresse · `cond_estresse.png`
Pontos de estresse: tira dos ataques e resistências · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a human head in profile made of cracked porcelain, jagged fissures spreading from the temple with thin red light leaking out, a tight thorn wire wrapped around the forehead. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Exaustão · `cond_exaustao.png`
Níveis 1 a 6 · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a nearly burnt-out candle melted and slumped over an iron holder, a tiny dying flame and a thin ribbon of smoke. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Envenenado · `cond_envenenado.png`
Condição · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a dripping green venom drop with a tiny skull shape inside it, toxic green glow. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Caído · `cond_caido.png`
Condição · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a fallen armored knight figurine lying flat, sword beside it, with a downward bronze arrow above. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Agarrado · `cond_agarrado.png`
Condição · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a rusted iron gauntlet tightly gripping a leather-wrapped forearm bracer. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Impedido · `cond_impedido.png`
Condição · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of heavy crossed iron chains locked with a rusty padlock in the center. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Cego · `cond_cego.png`
Condição · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a single eye covered by a dirty bloodstained cloth bandage. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Surdo · `cond_surdo.png`
Condição · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a carved bone ear pierced by a large iron nail, with broken sound rings around it. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Enfeitiçado · `cond_enfeiticado.png`
Condição · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a dark crimson heart wrapped by a glowing magenta ribbon of magic with two puppet strings. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Atordoado · `cond_atordoado.png`
Condição · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a dented iron helmet with small golden stars and a spiral of light circling above it. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Paralisado · `cond_paralisado.png`
Condição · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a rigid stiff hand with spread fingers, pale blue lightning frozen around it. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Inconsciente · `cond_inconsciente.png`
Condição · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a closed eye with long lashes under a thin crescent moon, dim blue glow. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Incapacitado · `cond_incapacitado.png`
Condição · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a broken sword snapped in two pieces crossed over a cracked shield. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Invisível · `cond_invisivel.png`
Condição · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of an empty hooded cloak with no one inside, half transparent and fading into mist. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Petrificado · `cond_petrificado.png`
Condição · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a grey stone statue bust with cracks and moss, its face frozen in shock. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Esquivando · `cond_esquivando.png`
Ação Esquivar · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a light leather boot leaving a curved trail of silver wind behind it. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Lento · `cond_lento.png`
Magia de lentidão · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a snail shell made of rusted clockwork gears. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Concentração · `cond_concentracao.png`
Mantendo uma magia · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of an open eye inside a thin blue arcane ring, a small steady flame as the pupil. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Sintonização · `cond_sintonia.png`
Criando vínculo com item mágico · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a gold ring and a blood-red gem linked by a thin thread of amber light. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Névoa mortal · `cond_nevoa.png`
Dentro da névoa de Baróvia · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of coiling pale grey fog with a faint skeletal face forming in the middle. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Maldição · `cond_maldicao.png`
Maldições dadas pelo mestre · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a black wax seal with an occult raven sigil, cracked and leaking dark purple smoke. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### À beira da morte · `cond_morrendo.png`
0 PV, salvaguardas contra a morte · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a cracked dark red heart with a single last drop of blood and a faint fading glow. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Morto · `cond_morto.png`
Personagem morto · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a weathered gothic tombstone with a small skull carved on it and withered roses at the base. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

### Efeito mágico · `cond_efeito.png`
Qualquer outro efeito de magia ou poder sem ícone próprio · proporção 1:1 (512×512)
```
Dark fantasy gothic RPG interface icon of a four-pointed star of golden arcane light over a small bronze rune disc. Square composition, the object centered, filling about 80% of the frame. Aspect ratio 1:1 (512×512). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: very bold, simple silhouette readable at 24 px (it is shown small), few fine details, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no numbers, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

---

# 2. Itens

### Fruto Mágico · `goodberry.png`
Grade 1×1 · proporção 1:1 (1024×1024)
```
Dark fantasy gothic RPG inventory icon of a small sprig with three plump dark red berries, two serrated green leaves and a soft golden-green magical glow inside the fruit. Square composition, the object filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```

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

---

# 3. Interface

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
