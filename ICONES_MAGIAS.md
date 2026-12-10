# Ícones das magias e truques: prompts para gerar as imagens

Um ícone para cada uma das **361 magias** do jogo (truques e magias de 1º a 9º nível), com o prompt pronto
para outra IA de imagem. Cada prompt já traz o estilo comum, a cor da escola de magia e o elemento do dano.

## Como gerar e onde colocar
- **Um arquivo por magia**, PNG quadrado (1:1, 1024×1024), com o nome exato indicado (`id.png`), ex.: `fireball.png`.
- Diferente dos itens, aqui o **fundo é pintado** (escuro, preenchendo o quadrado): fica como os ícones de habilidade
  dos RPGs de ação. Não precisa de transparência.
- Suba os PNGs no branch `icones-originais` (pasta `magias/`) e peça para o Claude comprimir para
  `src/assets/magias/<id>.webp`. Sem a imagem, o jogo continua mostrando o símbolo ✦/✧.
- Gere todos com a **mesma IA e o mesmo estilo**, de preferência na mesma sessão; se a IA aceitar imagem de referência,
  use o primeiro ícone aprovado como referência dos outros.
- O nome em inglês entre aspas é o da magia no D&D: as IAs costumam conhecer e acertam melhor o desenho.
- Se a IA recusar algum (magias de morte, dor, controle da mente), troque as palavras fortes por símbolos
  (ex.: "a cracked skull silhouette" em vez de "death").

## Cores por escola (já inclusas nos prompts)
| Escola | Cor e motivo |
| --- | --- |
| Abjuração | protective silver-blue wards, shields and glowing defensive glyphs |
| Adivinhação | pale silver and moonlit blue light, eye and star motifs |
| Conjuração | warm gold and amber summoning circles and portals |
| Encantamento | soft rose and magenta swirls, mesmerizing patterns |
| Evocação | raw crimson and orange elemental energy |
| Ilusão | shifting violet and teal mirages, translucent doubles |
| Necromancia | sickly green and bone-black, skulls, bones and ghostly wisps |
| Transmutação | emerald and amber alchemical transformation, morphing shapes |

## Estilo comum (já incluso em cada prompt)
```
Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

## Truques (27)

### Amizade · `friends.png`
Truque · Encantamento
```
Icon depicting the spell "Friends" (Amizade), a classic D&D cantrip of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Ataque Certeiro · `true_strike.png`
Truque · Adivinhação
```
Icon depicting the spell "True Strike" (Ataque Certeiro), a classic D&D cantrip of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Bordão Místico · `shillelagh.png`
Truque · Transmutação · contundente
```
Icon depicting the spell "Shillelagh" (Bordão Místico), a classic D&D cantrip of the school of transmutation: emerald and amber alchemical transformation, morphing shapes, featuring a crushing heavy impact. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Chama Sagrada · `sacred_flame.png`
Truque · Evocação · radiante
```
Icon depicting the spell "Sacred Flame" (Chama Sagrada), a classic D&D cantrip of the school of evocation: raw crimson and orange elemental energy, featuring blinding golden holy light. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Chicote de Espinhos · `thorn_whip.png`
Truque · Transmutação · perfurante
```
Icon depicting the spell "Thorn Whip" (Chicote de Espinhos), a classic D&D cantrip of the school of transmutation: emerald and amber alchemical transformation, morphing shapes, featuring piercing spikes and thorns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Consertar · `mending.png`
Truque · Transmutação
```
Icon depicting the spell "Mending" (Consertar), a classic D&D cantrip of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Criar Chamas · `produce_flame.png`
Truque · Conjuração · fogo
```
Icon depicting the spell "Produce Flame" (Criar Chamas), a classic D&D cantrip of the school of conjuration: warm gold and amber summoning circles and portals, featuring roaring flames and embers. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Druidismo · `druidcraft.png`
Truque · Transmutação
```
Icon depicting the spell "Druidcraft" (Druidismo), a classic D&D cantrip of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Espirro Ácido · `acid_splash.png`
Truque · Conjuração · ácido
```
Icon depicting the spell "Acid Splash" (Espirro Ácido), a classic D&D cantrip of the school of conjuration: warm gold and amber summoning circles and portals, featuring bubbling green acid. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Estabilizar · `spare_the_dying.png`
Truque · Necromancia
```
Icon depicting the spell "Spare the Dying" (Estabilizar), a classic D&D cantrip of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Globos de Luz · `dancing_lights.png`
Truque · Evocação
```
Icon depicting the spell "Dancing Lights" (Globos de Luz), a classic D&D cantrip of the school of evocation: raw crimson and orange elemental energy. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Ilusão Menor · `minor_illusion.png`
Truque · Ilusão
```
Icon depicting the spell "Minor Illusion" (Ilusão Menor), a classic D&D cantrip of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Luz · `light.png`
Truque · Evocação
```
Icon depicting the spell "Light" (Luz), a classic D&D cantrip of the school of evocation: raw crimson and orange elemental energy. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Mãos Mágicas · `mage_hand.png`
Truque · Conjuração
```
Icon depicting the spell "Mage Hand" (Mãos Mágicas), a classic D&D cantrip of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Mensagem · `message.png`
Truque · Transmutação
```
Icon depicting the spell "Message" (Mensagem), a classic D&D cantrip of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Orientação · `guidance.png`
Truque · Adivinhação
```
Icon depicting the spell "Guidance" (Orientação), a classic D&D cantrip of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Prestidigitação · `prestidigitation.png`
Truque · Transmutação
```
Icon depicting the spell "Prestidigitation" (Prestidigitação), a classic D&D cantrip of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Proteção contra Lâminas · `blade_ward.png`
Truque · Abjuração
```
Icon depicting the spell "Blade Ward" (Proteção contra Lâminas), a classic D&D cantrip of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Raio de Fogo · `fire_bolt.png`
Truque · Evocação · fogo
```
Icon depicting the spell "Fire Bolt" (Raio de Fogo), a classic D&D cantrip of the school of evocation: raw crimson and orange elemental energy, featuring roaring flames and embers. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Raio de Gelo · `ray_of_frost.png`
Truque · Evocação · frio
```
Icon depicting the spell "Ray of Frost" (Raio de Gelo), a classic D&D cantrip of the school of evocation: raw crimson and orange elemental energy, featuring jagged ice shards and frost. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Rajada de Veneno · `poison_spray.png`
Truque · Conjuração · veneno
```
Icon depicting the spell "Poison Spray" (Rajada de Veneno), a classic D&D cantrip of the school of conjuration: warm gold and amber summoning circles and portals, featuring toxic green poison mist. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Rajada Mística · `eldritch_blast.png`
Truque · Evocação · energia
```
Icon depicting the spell "Eldritch Blast" (Rajada Mística), a classic D&D cantrip of the school of evocation: raw crimson and orange elemental energy, featuring glowing violet arcane force bolts. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Resistência · `resistance.png`
Truque · Abjuração
```
Icon depicting the spell "Resistance" (Resistência), a classic D&D cantrip of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Taumaturgia · `thaumaturgy.png`
Truque · Transmutação
```
Icon depicting the spell "Thaumaturgy" (Taumaturgia), a classic D&D cantrip of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Toque Arrepiante · `chill_touch.png`
Truque · Necromancia · necrótico
```
Icon depicting the spell "Chill Touch" (Toque Arrepiante), a classic D&D cantrip of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps, featuring black-green necrotic smoke. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Toque Chocante · `shocking_grasp.png`
Truque · Evocação · elétrico
```
Icon depicting the spell "Shocking Grasp" (Toque Chocante), a classic D&D cantrip of the school of evocation: raw crimson and orange elemental energy, featuring crackling blue-white lightning. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Zombaria Viciosa · `vicious_mockery.png`
Truque · Encantamento · psíquico
```
Icon depicting the spell "Vicious Mockery" (Zombaria Viciosa), a classic D&D cantrip of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns, featuring violet psychic waves around a stylized mind. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

## 1º nível (62)

### Alarme · `alarm.png`
1º nível · Abjuração
```
Icon depicting the spell "Alarm" (Alarme), a classic D&D level 1 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Amizade Animal · `animal_friendship.png`
1º nível · Encantamento
```
Icon depicting the spell "Animal Friendship" (Amizade Animal), a classic D&D level 1 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Área Escorregadia · `grease.png`
1º nível · Conjuração
```
Icon depicting the spell "Grease" (Área Escorregadia), a classic D&D level 1 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Armadura Arcana · `mage_armor.png`
1º nível · Abjuração
```
Icon depicting the spell "Mage Armor" (Armadura Arcana), a classic D&D level 1 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Armadura de Agathys · `armor_of_agathys.png`
1º nível · Abjuração · frio
```
Icon depicting the spell "Armor of Agathys" (Armadura de Agathys), a classic D&D level 1 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs, featuring jagged ice shards and frost. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Auxílio Divino · `divine_favor.png`
1º nível · Evocação · radiante
```
Icon depicting the spell "Divine Favor" (Auxílio Divino), a classic D&D level 1 spell of the school of evocation: raw crimson and orange elemental energy, featuring blinding golden holy light. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Bênção · `bless.png`
1º nível · Encantamento
```
Icon depicting the spell "Bless" (Bênção), a classic D&D level 1 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Bom Fruto · `goodberry.png`
1º nível · Transmutação
```
Icon depicting the spell "Goodberry" (Bom Fruto), a classic D&D level 1 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Braços de Hadar · `arms_of_hadar.png`
1º nível · Conjuração · necrótico
```
Icon depicting the spell "Arms of Hadar" (Braços de Hadar), a classic D&D level 1 spell of the school of conjuration: warm gold and amber summoning circles and portals, featuring black-green necrotic smoke. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Bruxaria · `hex.png`
1º nível · Encantamento · necrótico
```
Icon depicting the spell "Hex" (Bruxaria), a classic D&D level 1 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns, featuring black-green necrotic smoke. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Comando · `command.png`
1º nível · Encantamento
```
Icon depicting the spell "Command" (Comando), a classic D&D level 1 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Compreender Idiomas · `comprehend_languages.png`
1º nível · Adivinhação
```
Icon depicting the spell "Comprehend Languages" (Compreender Idiomas), a classic D&D level 1 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Constrição · `entangle.png`
1º nível · Conjuração
```
Icon depicting the spell "Entangle" (Constrição), a classic D&D level 1 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Convocar Familiar · `find_familiar.png`
1º nível · Conjuração
```
Icon depicting the spell "Find Familiar" (Convocar Familiar), a classic D&D level 1 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Criar ou Destruir Água · `create_or_destroy_water.png`
1º nível · Transmutação
```
Icon depicting the spell "Create or Destroy Water" (Criar ou Destruir Água), a classic D&D level 1 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Curar Ferimentos · `cure_wounds.png`
1º nível · Evocação · cura
```
Icon depicting the spell "Cure Wounds" (Curar Ferimentos), a classic D&D level 1 spell of the school of evocation: raw crimson and orange elemental energy, with warm healing light and a sense of life restored. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Destruição Colérica · `wrathful_smite.png`
1º nível · Evocação · psíquico
```
Icon depicting the spell "Wrathful Smite" (Destruição Colérica), a classic D&D level 1 spell of the school of evocation: raw crimson and orange elemental energy, featuring violet psychic waves around a stylized mind. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Destruição Lancinante · `searing_smite.png`
1º nível · Evocação · fogo
```
Icon depicting the spell "Searing Smite" (Destruição Lancinante), a classic D&D level 1 spell of the school of evocation: raw crimson and orange elemental energy, featuring roaring flames and embers. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Destruição Trovejante · `thunderous_smite.png`
1º nível · Evocação · trovejante
```
Icon depicting the spell "Thunderous Smite" (Destruição Trovejante), a classic D&D level 1 spell of the school of evocation: raw crimson and orange elemental energy, featuring a rippling shockwave of thunder. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Detectar Magia · `detect_magic.png`
1º nível · Adivinhação
```
Icon depicting the spell "Detect Magic" (Detectar Magia), a classic D&D level 1 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Detectar o Bem e Mal · `detect_evil_and_good.png`
1º nível · Adivinhação
```
Icon depicting the spell "Detect Evil and Good" (Detectar o Bem e Mal), a classic D&D level 1 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Detectar Veneno e Doença · `detect_poison_and_disease.png`
1º nível · Adivinhação
```
Icon depicting the spell "Detect Poison and Disease" (Detectar Veneno e Doença), a classic D&D level 1 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Disco Flutuante de Tenser · `tensers_floating_disk.png`
1º nível · Conjuração
```
Icon depicting the spell "Tenser's Floating Disk" (Disco Flutuante de Tenser), a classic D&D level 1 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Disfarçar-se · `disguise_self.png`
1º nível · Ilusão
```
Icon depicting the spell "Disguise Self" (Disfarçar-se), a classic D&D level 1 spell of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Duelo Compelido · `compelled_duel.png`
1º nível · Encantamento
```
Icon depicting the spell "Compelled Duel" (Duelo Compelido), a classic D&D level 1 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Enfeitiçar Pessoa · `charm_person.png`
1º nível · Encantamento
```
Icon depicting the spell "Charm Person" (Enfeitiçar Pessoa), a classic D&D level 1 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Escrita Ilusória · `illusory_script.png`
1º nível · Ilusão
```
Icon depicting the spell "Illusory Script" (Escrita Ilusória), a classic D&D level 1 spell of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Escudo Arcano · `shield.png`
1º nível · Abjuração
```
Icon depicting the spell "Shield" (Escudo Arcano), a classic D&D level 1 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Escudo da Fé · `shield_of_faith.png`
1º nível · Abjuração
```
Icon depicting the spell "Shield of Faith" (Escudo da Fé), a classic D&D level 1 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Falar com Animais · `speak_with_animals.png`
1º nível · Adivinhação
```
Icon depicting the spell "Speak with Animals" (Falar com Animais), a classic D&D level 1 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Fogo das Fadas · `faerie_fire.png`
1º nível · Evocação
```
Icon depicting the spell "Faerie Fire" (Fogo das Fadas), a classic D&D level 1 spell of the school of evocation: raw crimson and orange elemental energy. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Golpe Constritor · `ensnaring_strike.png`
1º nível · Conjuração · perfurante
```
Icon depicting the spell "Ensnaring Strike" (Golpe Constritor), a classic D&D level 1 spell of the school of conjuration: warm gold and amber summoning circles and portals, featuring piercing spikes and thorns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Heroísmo · `heroism.png`
1º nível · Encantamento
```
Icon depicting the spell "Heroism" (Heroísmo), a classic D&D level 1 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Identificação · `identify.png`
1º nível · Adivinhação
```
Icon depicting the spell "Identify" (Identificação), a classic D&D level 1 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Imagem Silenciosa · `silent_image.png`
1º nível · Ilusão
```
Icon depicting the spell "Silent Image" (Imagem Silenciosa), a classic D&D level 1 spell of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Infligir Ferimentos · `inflict_wounds.png`
1º nível · Necromancia · necrótico
```
Icon depicting the spell "Inflict Wounds" (Infligir Ferimentos), a classic D&D level 1 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps, featuring black-green necrotic smoke. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Leque Cromático · `color_spray.png`
1º nível · Ilusão
```
Icon depicting the spell "Color Spray" (Leque Cromático), a classic D&D level 1 spell of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Mãos Flamejantes · `burning_hands.png`
1º nível · Evocação · fogo
```
Icon depicting the spell "Burning Hands" (Mãos Flamejantes), a classic D&D level 1 spell of the school of evocation: raw crimson and orange elemental energy, featuring roaring flames and embers. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Marca do Caçador · `hunters_mark.png`
1º nível · Adivinhação
```
Icon depicting the spell "Hunter's Mark" (Marca do Caçador), a classic D&D level 1 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Mísseis Mágicos · `magic_missile.png`
1º nível · Evocação · energia
```
Icon depicting the spell "Magic Missile" (Mísseis Mágicos), a classic D&D level 1 spell of the school of evocation: raw crimson and orange elemental energy, featuring glowing violet arcane force bolts. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Névoa Obscurecente · `fog_cloud.png`
1º nível · Conjuração
```
Icon depicting the spell "Fog Cloud" (Névoa Obscurecente), a classic D&D level 1 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Onda Trovejante · `thunderwave.png`
1º nível · Evocação · trovejante
```
Icon depicting the spell "Thunderwave" (Onda Trovejante), a classic D&D level 1 spell of the school of evocation: raw crimson and orange elemental energy, featuring a rippling shockwave of thunder. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Orbe Cromática · `chromatic_orb.png`
1º nível · Evocação · fogo
```
Icon depicting the spell "Chromatic Orb" (Orbe Cromática), a classic D&D level 1 spell of the school of evocation: raw crimson and orange elemental energy, featuring roaring flames and embers. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Palavra Curativa · `healing_word.png`
1º nível · Evocação · cura
```
Icon depicting the spell "Healing Word" (Palavra Curativa), a classic D&D level 1 spell of the school of evocation: raw crimson and orange elemental energy, with warm healing light and a sense of life restored. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Passos Longos · `longstrider.png`
1º nível · Transmutação
```
Icon depicting the spell "Longstrider" (Passos Longos), a classic D&D level 1 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Perdição · `bane.png`
1º nível · Encantamento
```
Icon depicting the spell "Bane" (Perdição), a classic D&D level 1 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Proteção contra o Bem e Mal · `protection_from_evil_and_good.png`
1º nível · Abjuração
```
Icon depicting the spell "Protection from Evil and Good" (Proteção contra o Bem e Mal), a classic D&D level 1 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Purificar Alimentos · `purify_food_and_drink.png`
1º nível · Transmutação
```
Icon depicting the spell "Purify Food and Drink" (Purificar Alimentos), a classic D&D level 1 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Queda Suave · `feather_fall.png`
1º nível · Transmutação
```
Icon depicting the spell "Feather Fall" (Queda Suave), a classic D&D level 1 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Raio Adoecente · `ray_of_sickness.png`
1º nível · Necromancia · veneno
```
Icon depicting the spell "Ray of Sickness" (Raio Adoecente), a classic D&D level 1 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps, featuring toxic green poison mist. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Raio de Bruxa · `witch_bolt.png`
1º nível · Evocação · elétrico
```
Icon depicting the spell "Witch Bolt" (Raio de Bruxa), a classic D&D level 1 spell of the school of evocation: raw crimson and orange elemental energy, featuring crackling blue-white lightning. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Raio Guiador · `guiding_bolt.png`
1º nível · Evocação · radiante
```
Icon depicting the spell "Guiding Bolt" (Raio Guiador), a classic D&D level 1 spell of the school of evocation: raw crimson and orange elemental energy, featuring blinding golden holy light. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Recuo Acelerado · `expeditious_retreat.png`
1º nível · Transmutação
```
Icon depicting the spell "Expeditious Retreat" (Recuo Acelerado), a classic D&D level 1 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Repreensão Infernal · `hellish_rebuke.png`
1º nível · Evocação · fogo
```
Icon depicting the spell "Hellish Rebuke" (Repreensão Infernal), a classic D&D level 1 spell of the school of evocation: raw crimson and orange elemental energy, featuring roaring flames and embers. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Riso Histérico de Tasha · `tashas_hideous_laughter.png`
1º nível · Encantamento
```
Icon depicting the spell "Tasha's Hideous Laughter" (Riso Histérico de Tasha), a classic D&D level 1 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Salto · `jump.png`
1º nível · Transmutação
```
Icon depicting the spell "Jump" (Salto), a classic D&D level 1 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Santuário · `sanctuary.png`
1º nível · Abjuração
```
Icon depicting the spell "Sanctuary" (Santuário), a classic D&D level 1 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Saraivada de Espinhos · `hail_of_thorns.png`
1º nível · Conjuração · perfurante
```
Icon depicting the spell "Hail of Thorns" (Saraivada de Espinhos), a classic D&D level 1 spell of the school of conjuration: warm gold and amber summoning circles and portals, featuring piercing spikes and thorns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Servo Invisível · `unseen_servant.png`
1º nível · Conjuração
```
Icon depicting the spell "Unseen Servant" (Servo Invisível), a classic D&D level 1 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Sono · `sleep.png`
1º nível · Encantamento
```
Icon depicting the spell "Sleep" (Sono), a classic D&D level 1 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Sussurros Dissonantes · `dissonant_whispers.png`
1º nível · Encantamento · psíquico
```
Icon depicting the spell "Dissonant Whispers" (Sussurros Dissonantes), a classic D&D level 1 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns, featuring violet psychic waves around a stylized mind. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Vida Falsa · `false_life.png`
1º nível · Necromancia
```
Icon depicting the spell "False Life" (Vida Falsa), a classic D&D level 1 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

## 2º nível (59)

### Acalmar Emoções · `calm_emotions.png`
2º nível · Encantamento
```
Icon depicting the spell "Calm Emotions" (Acalmar Emoções), a classic D&D level 2 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Ajuda · `aid.png`
2º nível · Abjuração
```
Icon depicting the spell "Aid" (Ajuda), a classic D&D level 2 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Alterar-se · `alter_self.png`
2º nível · Transmutação
```
Icon depicting the spell "Alter Self" (Alterar-se), a classic D&D level 2 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Aprimorar Habilidade · `enhance_ability.png`
2º nível · Transmutação
```
Icon depicting the spell "Enhance Ability" (Aprimorar Habilidade), a classic D&D level 2 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Arma Espiritual · `spiritual_weapon.png`
2º nível · Evocação · energia
```
Icon depicting the spell "Spiritual Weapon" (Arma Espiritual), a classic D&D level 2 spell of the school of evocation: raw crimson and orange elemental energy, featuring glowing violet arcane force bolts. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Arma Mágica · `magic_weapon.png`
2º nível · Transmutação
```
Icon depicting the spell "Magic Weapon" (Arma Mágica), a classic D&D level 2 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Arrombar · `knock.png`
2º nível · Transmutação
```
Icon depicting the spell "Knock" (Arrombar), a classic D&D level 2 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Augúrio · `augury.png`
2º nível · Adivinhação
```
Icon depicting the spell "Augury" (Augúrio), a classic D&D level 2 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Aumentar/Reduzir · `enlarge_reduce.png`
2º nível · Transmutação
```
Icon depicting the spell "Enlarge/Reduce" (Aumentar/Reduzir), a classic D&D level 2 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Aura Mágica de Nystul · `nystuls_magic_aura.png`
2º nível · Ilusão
```
Icon depicting the spell "Nystul's Magic Aura" (Aura Mágica de Nystul), a classic D&D level 2 spell of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Boca Encantada · `magic_mouth.png`
2º nível · Ilusão
```
Icon depicting the spell "Magic Mouth" (Boca Encantada), a classic D&D level 2 spell of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Cativar · `enthrall.png`
2º nível · Encantamento
```
Icon depicting the spell "Enthrall" (Cativar), a classic D&D level 2 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Cegueira/Surdez · `blindness_deafness.png`
2º nível · Necromancia
```
Icon depicting the spell "Blindness/Deafness" (Cegueira/Surdez), a classic D&D level 2 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Chama Contínua · `continual_flame.png`
2º nível · Evocação
```
Icon depicting the spell "Continual Flame" (Chama Contínua), a classic D&D level 2 spell of the school of evocation: raw crimson and orange elemental energy. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Convocar Montaria · `find_steed.png`
2º nível · Conjuração
```
Icon depicting the spell "Find Steed" (Convocar Montaria), a classic D&D level 2 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Cordão de Flechas · `cordon_of_arrows.png`
2º nível · Transmutação · perfurante
```
Icon depicting the spell "Cordon of Arrows" (Cordão de Flechas), a classic D&D level 2 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes, featuring piercing spikes and thorns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Coroa da Loucura · `crown_of_madness.png`
2º nível · Encantamento
```
Icon depicting the spell "Crown of Madness" (Coroa da Loucura), a classic D&D level 2 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Crescer Espinhos · `spike_growth.png`
2º nível · Transmutação · perfurante
```
Icon depicting the spell "Spike Growth" (Crescer Espinhos), a classic D&D level 2 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes, featuring piercing spikes and thorns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Despedaçar · `shatter.png`
2º nível · Evocação · trovejante
```
Icon depicting the spell "Shatter" (Despedaçar), a classic D&D level 2 spell of the school of evocation: raw crimson and orange elemental energy, featuring a rippling shockwave of thunder. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Detectar Pensamentos · `detect_thoughts.png`
2º nível · Adivinhação
```
Icon depicting the spell "Detect Thoughts" (Detectar Pensamentos), a classic D&D level 2 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Encontrar Armadilhas · `find_traps.png`
2º nível · Adivinhação
```
Icon depicting the spell "Find Traps" (Encontrar Armadilhas), a classic D&D level 2 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Escuridão · `darkness.png`
2º nível · Evocação
```
Icon depicting the spell "Darkness" (Escuridão), a classic D&D level 2 spell of the school of evocation: raw crimson and orange elemental energy. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Esfera Flamejante · `flaming_sphere.png`
2º nível · Conjuração · fogo
```
Icon depicting the spell "Flaming Sphere" (Esfera Flamejante), a classic D&D level 2 spell of the school of conjuration: warm gold and amber summoning circles and portals, featuring roaring flames and embers. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Esquentar Metal · `heat_metal.png`
2º nível · Transmutação · fogo
```
Icon depicting the spell "Heat Metal" (Esquentar Metal), a classic D&D level 2 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes, featuring roaring flames and embers. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Flecha Ácida de Melf · `melfs_acid_arrow.png`
2º nível · Evocação · ácido
```
Icon depicting the spell "Melf's Acid Arrow" (Flecha Ácida de Melf), a classic D&D level 2 spell of the school of evocation: raw crimson and orange elemental energy, featuring bubbling green acid. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Força Fantasmagórica · `phantasmal_force.png`
2º nível · Ilusão · psíquico
```
Icon depicting the spell "Phantasmal Force" (Força Fantasmagórica), a classic D&D level 2 spell of the school of illusion: shifting violet and teal mirages, translucent doubles, featuring violet psychic waves around a stylized mind. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Imobilizar Pessoa · `hold_person.png`
2º nível · Encantamento
```
Icon depicting the spell "Hold Person" (Imobilizar Pessoa), a classic D&D level 2 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Invisibilidade · `invisibility.png`
2º nível · Ilusão
```
Icon depicting the spell "Invisibility" (Invisibilidade), a classic D&D level 2 spell of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Lâmina Flamejante · `flame_blade.png`
2º nível · Evocação · fogo
```
Icon depicting the spell "Flame Blade" (Lâmina Flamejante), a classic D&D level 2 spell of the school of evocation: raw crimson and orange elemental energy, featuring roaring flames and embers. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Levitação · `levitate.png`
2º nível · Transmutação
```
Icon depicting the spell "Levitate" (Levitação), a classic D&D level 2 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Localizar Animais ou Plantas · `locate_animals_or_plants.png`
2º nível · Adivinhação
```
Icon depicting the spell "Locate Animals or Plants" (Localizar Animais ou Plantas), a classic D&D level 2 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Localizar Objeto · `locate_object.png`
2º nível · Adivinhação
```
Icon depicting the spell "Locate Object" (Localizar Objeto), a classic D&D level 2 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Lufada de Vento · `gust_of_wind.png`
2º nível · Evocação
```
Icon depicting the spell "Gust of Wind" (Lufada de Vento), a classic D&D level 2 spell of the school of evocation: raw crimson and orange elemental energy. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Marca da Punição · `branding_smite.png`
2º nível · Evocação · radiante
```
Icon depicting the spell "Branding Smite" (Marca da Punição), a classic D&D level 2 spell of the school of evocation: raw crimson and orange elemental energy, featuring blinding golden holy light. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Mensageiro Animal · `animal_messenger.png`
2º nível · Encantamento
```
Icon depicting the spell "Animal Messenger" (Mensageiro Animal), a classic D&D level 2 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Nublar · `blur.png`
2º nível · Ilusão
```
Icon depicting the spell "Blur" (Nublar), a classic D&D level 2 spell of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Nuvem de Adagas · `cloud_of_daggers.png`
2º nível · Conjuração · cortante
```
Icon depicting the spell "Cloud of Daggers" (Nuvem de Adagas), a classic D&D level 2 spell of the school of conjuration: warm gold and amber summoning circles and portals, featuring whirling spectral blades. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Oração Curativa · `prayer_of_healing.png`
2º nível · Evocação · cura
```
Icon depicting the spell "Prayer of Healing" (Oração Curativa), a classic D&D level 2 spell of the school of evocation: raw crimson and orange elemental energy, with warm healing light and a sense of life restored. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Passo Nebuloso · `misty_step.png`
2º nível · Conjuração
```
Icon depicting the spell "Misty Step" (Passo Nebuloso), a classic D&D level 2 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Passos sem Pegadas · `pass_without_trace.png`
2º nível · Abjuração
```
Icon depicting the spell "Pass Without Trace" (Passos sem Pegadas), a classic D&D level 2 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Patas de Aranha · `spider_climb.png`
2º nível · Transmutação
```
Icon depicting the spell "Spider Climb" (Patas de Aranha), a classic D&D level 2 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Pele de Árvore · `barkskin.png`
2º nível · Transmutação
```
Icon depicting the spell "Barkskin" (Pele de Árvore), a classic D&D level 2 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Proteção contra Veneno · `protection_from_poison.png`
2º nível · Abjuração
```
Icon depicting the spell "Protection from Poison" (Proteção contra Veneno), a classic D&D level 2 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Raio Ardente · `scorching_ray.png`
2º nível · Evocação · fogo
```
Icon depicting the spell "Scorching Ray" (Raio Ardente), a classic D&D level 2 spell of the school of evocation: raw crimson and orange elemental energy, featuring roaring flames and embers. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Raio do Enfraquecimento · `ray_of_enfeeblement.png`
2º nível · Necromancia
```
Icon depicting the spell "Ray of Enfeeblement" (Raio do Enfraquecimento), a classic D&D level 2 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Raio Lunar · `moonbeam.png`
2º nível · Evocação · radiante
```
Icon depicting the spell "Moonbeam" (Raio Lunar), a classic D&D level 2 spell of the school of evocation: raw crimson and orange elemental energy, featuring blinding golden holy light. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Reflexos · `mirror_image.png`
2º nível · Ilusão
```
Icon depicting the spell "Mirror Image" (Reflexos), a classic D&D level 2 spell of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Repouso Tranquilo · `gentle_repose.png`
2º nível · Necromancia
```
Icon depicting the spell "Gentle Repose" (Repouso Tranquilo), a classic D&D level 2 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Restauração Menor · `lesser_restoration.png`
2º nível · Abjuração
```
Icon depicting the spell "Lesser Restoration" (Restauração Menor), a classic D&D level 2 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Sentido Bestial · `beast_sense.png`
2º nível · Adivinhação
```
Icon depicting the spell "Beast Sense" (Sentido Bestial), a classic D&D level 2 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Silêncio · `silence.png`
2º nível · Ilusão
```
Icon depicting the spell "Silence" (Silêncio), a classic D&D level 2 spell of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Sugestão · `suggestion.png`
2º nível · Encantamento
```
Icon depicting the spell "Suggestion" (Sugestão), a classic D&D level 2 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Teia · `web.png`
2º nível · Conjuração
```
Icon depicting the spell "Web" (Teia), a classic D&D level 2 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Tranca Arcana · `arcane_lock.png`
2º nível · Abjuração
```
Icon depicting the spell "Arcane Lock" (Tranca Arcana), a classic D&D level 2 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Truque de Corda · `rope_trick.png`
2º nível · Transmutação
```
Icon depicting the spell "Rope Trick" (Truque de Corda), a classic D&D level 2 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Ver o Invisível · `see_invisibility.png`
2º nível · Adivinhação
```
Icon depicting the spell "See Invisibility" (Ver o Invisível), a classic D&D level 2 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Vínculo Protetor · `warding_bond.png`
2º nível · Abjuração
```
Icon depicting the spell "Warding Bond" (Vínculo Protetor), a classic D&D level 2 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Visão no Escuro · `darkvision.png`
2º nível · Transmutação
```
Icon depicting the spell "Darkvision" (Visão no Escuro), a classic D&D level 2 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Zona da Verdade · `zone_of_truth.png`
2º nível · Encantamento
```
Icon depicting the spell "Zone of Truth" (Zona da Verdade), a classic D&D level 2 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

## 3º nível (50)

### Ampliar Plantas · `plant_growth.png`
3º nível · Transmutação
```
Icon depicting the spell "Plant Growth" (Ampliar Plantas), a classic D&D level 3 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Andar na Água · `water_walk.png`
3º nível · Transmutação
```
Icon depicting the spell "Water Walk" (Andar na Água), a classic D&D level 3 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Animar Mortos · `animate_dead.png`
3º nível · Necromancia
```
Icon depicting the spell "Animate Dead" (Animar Mortos), a classic D&D level 3 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Arma Elemental · `elemental_weapon.png`
3º nível · Transmutação
```
Icon depicting the spell "Elemental Weapon" (Arma Elemental), a classic D&D level 3 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Aura de Vitalidade · `aura_of_vitality.png`
3º nível · Evocação · cura
```
Icon depicting the spell "Aura of Vitality" (Aura de Vitalidade), a classic D&D level 3 spell of the school of evocation: raw crimson and orange elemental energy, with warm healing light and a sense of life restored. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Bola de Fogo · `fireball.png`
3º nível · Evocação · fogo
```
Icon depicting the spell "Fireball" (Bola de Fogo), a classic D&D level 3 spell of the school of evocation: raw crimson and orange elemental energy, featuring roaring flames and embers. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Círculo Mágico · `magic_circle.png`
3º nível · Abjuração
```
Icon depicting the spell "Magic Circle" (Círculo Mágico), a classic D&D level 3 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Clarividência · `clairvoyance.png`
3º nível · Adivinhação
```
Icon depicting the spell "Clairvoyance" (Clarividência), a classic D&D level 3 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Conjurar Animais · `conjure_animals.png`
3º nível · Conjuração
```
Icon depicting the spell "Conjure Animals" (Conjurar Animais), a classic D&D level 3 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Conjurar Rajada · `conjure_barrage.png`
3º nível · Conjuração · da arma
```
Icon depicting the spell "Conjure Barrage" (Conjurar Rajada), a classic D&D level 3 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Contramágica · `counterspell.png`
3º nível · Abjuração
```
Icon depicting the spell "Counterspell" (Contramágica), a classic D&D level 3 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Convocar Relâmpagos · `call_lightning.png`
3º nível · Conjuração · elétrico
```
Icon depicting the spell "Call Lightning" (Convocar Relâmpagos), a classic D&D level 3 spell of the school of conjuration: warm gold and amber summoning circles and portals, featuring crackling blue-white lightning. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Criar Alimentos · `create_food_and_water.png`
3º nível · Conjuração
```
Icon depicting the spell "Create Food and Water" (Criar Alimentos), a classic D&D level 3 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Destruição Cegante · `blinding_smite.png`
3º nível · Evocação · radiante
```
Icon depicting the spell "Blinding Smite" (Destruição Cegante), a classic D&D level 3 spell of the school of evocation: raw crimson and orange elemental energy, featuring blinding golden holy light. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Dificultar Detecção · `nondetection.png`
3º nível · Abjuração
```
Icon depicting the spell "Nondetection" (Dificultar Detecção), a classic D&D level 3 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Dissipar Magia · `dispel_magic.png`
3º nível · Abjuração
```
Icon depicting the spell "Dispel Magic" (Dissipar Magia), a classic D&D level 3 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Enviar Mensagem · `sending.png`
3º nível · Evocação
```
Icon depicting the spell "Sending" (Enviar Mensagem), a classic D&D level 3 spell of the school of evocation: raw crimson and orange elemental energy. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Falar com os Mortos · `speak_with_dead.png`
3º nível · Necromancia
```
Icon depicting the spell "Speak with Dead" (Falar com os Mortos), a classic D&D level 3 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Falar com Plantas · `speak_with_plants.png`
3º nível · Transmutação
```
Icon depicting the spell "Speak with Plants" (Falar com Plantas), a classic D&D level 3 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Flecha Relampejante · `lightning_arrow.png`
3º nível · Transmutação · elétrico
```
Icon depicting the spell "Lightning Arrow" (Flecha Relampejante), a classic D&D level 3 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes, featuring crackling blue-white lightning. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Fome de Hadar · `hunger_of_hadar.png`
3º nível · Conjuração · frio
```
Icon depicting the spell "Hunger of Hadar" (Fome de Hadar), a classic D&D level 3 spell of the school of conjuration: warm gold and amber summoning circles and portals, featuring jagged ice shards and frost. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Forjar Morte · `feign_death.png`
3º nível · Necromancia
```
Icon depicting the spell "Feign Death" (Forjar Morte), a classic D&D level 3 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Forma Gasosa · `gaseous_form.png`
3º nível · Transmutação
```
Icon depicting the spell "Gaseous Form" (Forma Gasosa), a classic D&D level 3 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Glifo de Vigilância · `glyph_of_warding.png`
3º nível · Abjuração
```
Icon depicting the spell "Glyph of Warding" (Glifo de Vigilância), a classic D&D level 3 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Guardiões Espirituais · `spirit_guardians.png`
3º nível · Conjuração · radiante
```
Icon depicting the spell "Spirit Guardians" (Guardiões Espirituais), a classic D&D level 3 spell of the school of conjuration: warm gold and amber summoning circles and portals, featuring blinding golden holy light. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Idiomas · `tongues.png`
3º nível · Adivinhação
```
Icon depicting the spell "Tongues" (Idiomas), a classic D&D level 3 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Imagem Maior · `major_image.png`
3º nível · Ilusão
```
Icon depicting the spell "Major Image" (Imagem Maior), a classic D&D level 3 spell of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Lentidão · `slow.png`
3º nível · Transmutação
```
Icon depicting the spell "Slow" (Lentidão), a classic D&D level 3 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Luz do Dia · `daylight.png`
3º nível · Evocação
```
Icon depicting the spell "Daylight" (Luz do Dia), a classic D&D level 3 spell of the school of evocation: raw crimson and orange elemental energy. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Manto do Cruzado · `crusaders_mantle.png`
3º nível · Evocação · radiante
```
Icon depicting the spell "Crusader's Mantle" (Manto do Cruzado), a classic D&D level 3 spell of the school of evocation: raw crimson and orange elemental energy, featuring blinding golden holy light. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Medo · `fear.png`
3º nível · Ilusão
```
Icon depicting the spell "Fear" (Medo), a classic D&D level 3 spell of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Mesclar-se às Rochas · `meld_into_stone.png`
3º nível · Transmutação
```
Icon depicting the spell "Meld into Stone" (Mesclar-se às Rochas), a classic D&D level 3 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Montaria Fantasmagórica · `phantom_steed.png`
3º nível · Ilusão
```
Icon depicting the spell "Phantom Steed" (Montaria Fantasmagórica), a classic D&D level 3 spell of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Muralha de Vento · `wind_wall.png`
3º nível · Evocação · contundente
```
Icon depicting the spell "Wind Wall" (Muralha de Vento), a classic D&D level 3 spell of the school of evocation: raw crimson and orange elemental energy, featuring a crushing heavy impact. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Nevasca · `sleet_storm.png`
3º nível · Conjuração
```
Icon depicting the spell "Sleet Storm" (Nevasca), a classic D&D level 3 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Névoa Fétida · `stinking_cloud.png`
3º nível · Conjuração
```
Icon depicting the spell "Stinking Cloud" (Névoa Fétida), a classic D&D level 3 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Padrão Hipnótico · `hypnotic_pattern.png`
3º nível · Ilusão
```
Icon depicting the spell "Hypnotic Pattern" (Padrão Hipnótico), a classic D&D level 3 spell of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Palavra Curativa em Massa · `mass_healing_word.png`
3º nível · Evocação · cura
```
Icon depicting the spell "Mass Healing Word" (Palavra Curativa em Massa), a classic D&D level 3 spell of the school of evocation: raw crimson and orange elemental energy, with warm healing light and a sense of life restored. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Pequena Cabana de Leomund · `leomunds_tiny_hut.png`
3º nível · Evocação
```
Icon depicting the spell "Leomund's Tiny Hut" (Pequena Cabana de Leomund), a classic D&D level 3 spell of the school of evocation: raw crimson and orange elemental energy. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Piscar · `blink.png`
3º nível · Transmutação
```
Icon depicting the spell "Blink" (Piscar), a classic D&D level 3 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Proteção contra Energia · `protection_from_energy.png`
3º nível · Abjuração
```
Icon depicting the spell "Protection from Energy" (Proteção contra Energia), a classic D&D level 3 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Relâmpago · `lightning_bolt.png`
3º nível · Evocação · elétrico
```
Icon depicting the spell "Lightning Bolt" (Relâmpago), a classic D&D level 3 spell of the school of evocation: raw crimson and orange elemental energy, featuring crackling blue-white lightning. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Remover Maldição · `remove_curse.png`
3º nível · Abjuração
```
Icon depicting the spell "Remove Curse" (Remover Maldição), a classic D&D level 3 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Respirar na Água · `water_breathing.png`
3º nível · Transmutação
```
Icon depicting the spell "Water Breathing" (Respirar na Água), a classic D&D level 3 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Revivificar · `revivify.png`
3º nível · Necromancia · cura
```
Icon depicting the spell "Revivify" (Revivificar), a classic D&D level 3 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps, with warm healing light and a sense of life restored. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Rogar Maldição · `bestow_curse.png`
3º nível · Necromancia
```
Icon depicting the spell "Bestow Curse" (Rogar Maldição), a classic D&D level 3 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Sinal de Esperança · `beacon_of_hope.png`
3º nível · Abjuração
```
Icon depicting the spell "Beacon of Hope" (Sinal de Esperança), a classic D&D level 3 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Toque Vampírico · `vampiric_touch.png`
3º nível · Necromancia · necrótico
```
Icon depicting the spell "Vampiric Touch" (Toque Vampírico), a classic D&D level 3 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps, featuring black-green necrotic smoke. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Velocidade · `haste.png`
3º nível · Transmutação
```
Icon depicting the spell "Haste" (Velocidade), a classic D&D level 3 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Voo · `fly.png`
3º nível · Transmutação
```
Icon depicting the spell "Fly" (Voo), a classic D&D level 3 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

## 4º nível (35)

### Adivinhação · `divination.png`
4º nível · Adivinhação
```
Icon depicting the spell "Divination" (Adivinhação), a classic D&D level 4 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Arca Secreta de Leomund · `leomunds_secret_chest.png`
4º nível · Conjuração
```
Icon depicting the spell "Leomund's Secret Chest" (Arca Secreta de Leomund), a classic D&D level 4 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Assassino Fantasmagórico · `phantasmal_killer.png`
4º nível · Ilusão · psíquico
```
Icon depicting the spell "Phantasmal Killer" (Assassino Fantasmagórico), a classic D&D level 4 spell of the school of illusion: shifting violet and teal mirages, translucent doubles, featuring violet psychic waves around a stylized mind. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Aura de Pureza · `aura_of_purity.png`
4º nível · Abjuração
```
Icon depicting the spell "Aura of Purity" (Aura de Pureza), a classic D&D level 4 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Aura de Vida · `aura_of_life.png`
4º nível · Abjuração
```
Icon depicting the spell "Aura of Life" (Aura de Vida), a classic D&D level 4 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Banimento · `banishment.png`
4º nível · Abjuração
```
Icon depicting the spell "Banishment" (Banimento), a classic D&D level 4 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Cão Fiel de Mordenkainen · `mordenkainens_faithful_hound.png`
4º nível · Conjuração · perfurante
```
Icon depicting the spell "Mordenkainen's Faithful Hound" (Cão Fiel de Mordenkainen), a classic D&D level 4 spell of the school of conjuration: warm gold and amber summoning circles and portals, featuring piercing spikes and thorns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Compulsão · `compulsion.png`
4º nível · Encantamento
```
Icon depicting the spell "Compulsion" (Compulsão), a classic D&D level 4 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Confusão · `confusion.png`
4º nível · Encantamento
```
Icon depicting the spell "Confusion" (Confusão), a classic D&D level 4 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Conjurar Elementais Menores · `conjure_minor_elementals.png`
4º nível · Conjuração
```
Icon depicting the spell "Conjure Minor Elementals" (Conjurar Elementais Menores), a classic D&D level 4 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Conjurar Seres da Floresta · `conjure_woodland_beings.png`
4º nível · Conjuração
```
Icon depicting the spell "Conjure Woodland Beings" (Conjurar Seres da Floresta), a classic D&D level 4 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Construir · `fabricate.png`
4º nível · Transmutação
```
Icon depicting the spell "Fabricate" (Construir), a classic D&D level 4 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Controlar a Água · `control_water.png`
4º nível · Transmutação
```
Icon depicting the spell "Control Water" (Controlar a Água), a classic D&D level 4 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Destruição Estonteante · `staggering_smite.png`
4º nível · Evocação · psíquico
```
Icon depicting the spell "Staggering Smite" (Destruição Estonteante), a classic D&D level 4 spell of the school of evocation: raw crimson and orange elemental energy, featuring violet psychic waves around a stylized mind. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Dominar Besta · `dominate_beast.png`
4º nível · Encantamento
```
Icon depicting the spell "Dominate Beast" (Dominar Besta), a classic D&D level 4 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Escudo de Fogo · `fire_shield.png`
4º nível · Evocação · fogo ou frio
```
Icon depicting the spell "Fire Shield" (Escudo de Fogo), a classic D&D level 4 spell of the school of evocation: raw crimson and orange elemental energy, featuring roaring flames and embers and jagged ice shards and frost. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Esfera Resiliente de Otiluke · `otilukes_resilient_sphere.png`
4º nível · Evocação
```
Icon depicting the spell "Otiluke's Resilient Sphere" (Esfera Resiliente de Otiluke), a classic D&D level 4 spell of the school of evocation: raw crimson and orange elemental energy. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Guardião da Fé · `guardian_of_faith.png`
4º nível · Conjuração · radiante
```
Icon depicting the spell "Guardian of Faith" (Guardião da Fé), a classic D&D level 4 spell of the school of conjuration: warm gold and amber summoning circles and portals, featuring blinding golden holy light. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Inseto Gigante · `giant_insect.png`
4º nível · Transmutação
```
Icon depicting the spell "Giant Insect" (Inseto Gigante), a classic D&D level 4 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Invisibilidade Maior · `greater_invisibility.png`
4º nível · Ilusão
```
Icon depicting the spell "Greater Invisibility" (Invisibilidade Maior), a classic D&D level 4 spell of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Localizar Criatura · `locate_creature.png`
4º nível · Adivinhação
```
Icon depicting the spell "Locate Creature" (Localizar Criatura), a classic D&D level 4 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Malogro · `blight.png`
4º nível · Necromancia · necrótico
```
Icon depicting the spell "Blight" (Malogro), a classic D&D level 4 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps, featuring black-green necrotic smoke. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Metamorfose · `polymorph.png`
4º nível · Transmutação
```
Icon depicting the spell "Polymorph" (Metamorfose), a classic D&D level 4 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Moldar Rochas · `stone_shape.png`
4º nível · Transmutação
```
Icon depicting the spell "Stone Shape" (Moldar Rochas), a classic D&D level 4 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Movimentação Livre · `freedom_of_movement.png`
4º nível · Abjuração
```
Icon depicting the spell "Freedom of Movement" (Movimentação Livre), a classic D&D level 4 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Muralha de Fogo · `wall_of_fire.png`
4º nível · Evocação · fogo
```
Icon depicting the spell "Wall of Fire" (Muralha de Fogo), a classic D&D level 4 spell of the school of evocation: raw crimson and orange elemental energy, featuring roaring flames and embers. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Olho Arcano · `arcane_eye.png`
4º nível · Adivinhação
```
Icon depicting the spell "Arcane Eye" (Olho Arcano), a classic D&D level 4 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Pele de Pedra · `stoneskin.png`
4º nível · Abjuração
```
Icon depicting the spell "Stoneskin" (Pele de Pedra), a classic D&D level 4 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Porta Dimensional · `dimension_door.png`
4º nível · Conjuração
```
Icon depicting the spell "Dimension Door" (Porta Dimensional), a classic D&D level 4 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Proteção contra a Morte · `death_ward.png`
4º nível · Abjuração
```
Icon depicting the spell "Death Ward" (Proteção contra a Morte), a classic D&D level 4 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Santuário Particular de Mordenkainen · `mordenkainens_private_sanctum.png`
4º nível · Abjuração
```
Icon depicting the spell "Mordenkainen's Private Sanctum" (Santuário Particular de Mordenkainen), a classic D&D level 4 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Tempestade de Gelo · `ice_storm.png`
4º nível · Evocação · contundente + frio
```
Icon depicting the spell "Ice Storm" (Tempestade de Gelo), a classic D&D level 4 spell of the school of evocation: raw crimson and orange elemental energy, featuring jagged ice shards and frost and a crushing heavy impact. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Tentáculos Negros de Evard · `evards_black_tentacles.png`
4º nível · Conjuração · contundente
```
Icon depicting the spell "Evard's Black Tentacles" (Tentáculos Negros de Evard), a classic D&D level 4 spell of the school of conjuration: warm gold and amber summoning circles and portals, featuring a crushing heavy impact. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Terreno Alucinógeno · `hallucinatory_terrain.png`
4º nível · Ilusão
```
Icon depicting the spell "Hallucinatory Terrain" (Terreno Alucinógeno), a classic D&D level 4 spell of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Vinha Esmagadora · `grasping_vine.png`
4º nível · Conjuração
```
Icon depicting the spell "Grasping Vine" (Vinha Esmagadora), a classic D&D level 4 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

## 5º nível (42)

### Aljava Veloz · `swift_quiver.png`
5º nível · Transmutação
```
Icon depicting the spell "Swift Quiver" (Aljava Veloz), a classic D&D level 5 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Âncora Planar · `planar_binding.png`
5º nível · Abjuração
```
Icon depicting the spell "Planar Binding" (Âncora Planar), a classic D&D level 5 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Animar Objetos · `animate_objects.png`
5º nível · Transmutação
```
Icon depicting the spell "Animate Objects" (Animar Objetos), a classic D&D level 5 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Caminhar em Árvores · `tree_stride.png`
5º nível · Conjuração
```
Icon depicting the spell "Tree Stride" (Caminhar em Árvores), a classic D&D level 5 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Círculo de Poder · `circle_of_power.png`
5º nível · Abjuração
```
Icon depicting the spell "Circle of Power" (Círculo de Poder), a classic D&D level 5 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Círculo de Teletransporte · `teleportation_circle.png`
5º nível · Conjuração
```
Icon depicting the spell "Teleportation Circle" (Círculo de Teletransporte), a classic D&D level 5 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Coluna de Chamas · `flame_strike.png`
5º nível · Evocação · fogo + radiante
```
Icon depicting the spell "Flame Strike" (Coluna de Chamas), a classic D&D level 5 spell of the school of evocation: raw crimson and orange elemental energy, featuring roaring flames and embers and blinding golden holy light. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Comunhão · `commune.png`
5º nível · Adivinhação
```
Icon depicting the spell "Commune" (Comunhão), a classic D&D level 5 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Comunhão com a Natureza · `commune_with_nature.png`
5º nível · Adivinhação
```
Icon depicting the spell "Commune with Nature" (Comunhão com a Natureza), a classic D&D level 5 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Cone de Frio · `cone_of_cold.png`
5º nível · Evocação · frio
```
Icon depicting the spell "Cone of Cold" (Cone de Frio), a classic D&D level 5 spell of the school of evocation: raw crimson and orange elemental energy, featuring jagged ice shards and frost. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Conhecimento Lendário · `legend_lore.png`
5º nível · Adivinhação
```
Icon depicting the spell "Legend Lore" (Conhecimento Lendário), a classic D&D level 5 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Conjurar Elemental · `conjure_elemental.png`
5º nível · Conjuração
```
Icon depicting the spell "Conjure Elemental" (Conjurar Elemental), a classic D&D level 5 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Conjurar Saraivada · `conjure_volley.png`
5º nível · Conjuração · da arma
```
Icon depicting the spell "Conjure Volley" (Conjurar Saraivada), a classic D&D level 5 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Consagrar · `hallow.png`
5º nível · Evocação
```
Icon depicting the spell "Hallow" (Consagrar), a classic D&D level 5 spell of the school of evocation: raw crimson and orange elemental energy. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Contato Extraplanar · `contact_other_plane.png`
5º nível · Adivinhação · psíquico
```
Icon depicting the spell "Contact Other Plane" (Contato Extraplanar), a classic D&D level 5 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs, featuring violet psychic waves around a stylized mind. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Criação · `creation.png`
5º nível · Ilusão
```
Icon depicting the spell "Creation" (Criação), a classic D&D level 5 spell of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Criar Passagem · `passwall.png`
5º nível · Transmutação
```
Icon depicting the spell "Passwall" (Criar Passagem), a classic D&D level 5 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Cúpula Antivida · `antilife_shell.png`
5º nível · Abjuração
```
Icon depicting the spell "Antilife Shell" (Cúpula Antivida), a classic D&D level 5 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Curar Ferimentos em Massa · `mass_cure_wounds.png`
5º nível · Evocação · cura
```
Icon depicting the spell "Mass Cure Wounds" (Curar Ferimentos em Massa), a classic D&D level 5 spell of the school of evocation: raw crimson and orange elemental energy, with warm healing light and a sense of life restored. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Despertar · `awaken.png`
5º nível · Transmutação
```
Icon depicting the spell "Awaken" (Despertar), a classic D&D level 5 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Despistar · `mislead.png`
5º nível · Ilusão
```
Icon depicting the spell "Mislead" (Despistar), a classic D&D level 5 spell of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Destruição Banidora · `banishing_smite.png`
5º nível · Abjuração · energia
```
Icon depicting the spell "Banishing Smite" (Destruição Banidora), a classic D&D level 5 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs, featuring glowing violet arcane force bolts. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Dissipar o Bem e Mal · `dispel_evil_and_good.png`
5º nível · Abjuração
```
Icon depicting the spell "Dispel Evil and Good" (Dissipar o Bem e Mal), a classic D&D level 5 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Dominar Pessoa · `dominate_person.png`
5º nível · Encantamento
```
Icon depicting the spell "Dominate Person" (Dominar Pessoa), a classic D&D level 5 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Imobilizar Monstro · `hold_monster.png`
5º nível · Encantamento
```
Icon depicting the spell "Hold Monster" (Imobilizar Monstro), a classic D&D level 5 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Ligação Telepática de Rary · `rarys_telepathic_bond.png`
5º nível · Adivinhação
```
Icon depicting the spell "Rary's Telepathic Bond" (Ligação Telepática de Rary), a classic D&D level 5 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Mão de Bigby · `bigbys_hand.png`
5º nível · Evocação · energia
```
Icon depicting the spell "Bigby's Hand" (Mão de Bigby), a classic D&D level 5 spell of the school of evocation: raw crimson and orange elemental energy, featuring glowing violet arcane force bolts. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Missão · `geas.png`
5º nível · Encantamento · psíquico
```
Icon depicting the spell "Geas" (Missão), a classic D&D level 5 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns, featuring violet psychic waves around a stylized mind. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Modificar Memória · `modify_memory.png`
5º nível · Encantamento
```
Icon depicting the spell "Modify Memory" (Modificar Memória), a classic D&D level 5 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Muralha de Energia · `wall_of_force.png`
5º nível · Evocação
```
Icon depicting the spell "Wall of Force" (Muralha de Energia), a classic D&D level 5 spell of the school of evocation: raw crimson and orange elemental energy. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Muralha de Pedra · `wall_of_stone.png`
5º nível · Evocação
```
Icon depicting the spell "Wall of Stone" (Muralha de Pedra), a classic D&D level 5 spell of the school of evocation: raw crimson and orange elemental energy. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Névoa Mortal · `cloudkill.png`
5º nível · Conjuração · veneno
```
Icon depicting the spell "Cloudkill" (Névoa Mortal), a classic D&D level 5 spell of the school of conjuration: warm gold and amber summoning circles and portals, featuring toxic green poison mist. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Onda Destrutiva · `destructive_wave.png`
5º nível · Evocação · trovejante + radiante
```
Icon depicting the spell "Destructive Wave" (Onda Destrutiva), a classic D&D level 5 spell of the school of evocation: raw crimson and orange elemental energy, featuring blinding golden holy light and a rippling shockwave of thunder. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Praga · `contagion.png`
5º nível · Necromancia
```
Icon depicting the spell "Contagion" (Praga), a classic D&D level 5 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Praga de Insetos · `insect_plague.png`
5º nível · Conjuração · perfurante
```
Icon depicting the spell "Insect Plague" (Praga de Insetos), a classic D&D level 5 spell of the school of conjuration: warm gold and amber summoning circles and portals, featuring piercing spikes and thorns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Reencarnação · `reincarnate.png`
5º nível · Transmutação
```
Icon depicting the spell "Reincarnate" (Reencarnação), a classic D&D level 5 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Restauração Maior · `greater_restoration.png`
5º nível · Abjuração
```
Icon depicting the spell "Greater Restoration" (Restauração Maior), a classic D&D level 5 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Reviver os Mortos · `raise_dead.png`
5º nível · Necromancia · cura
```
Icon depicting the spell "Raise Dead" (Reviver os Mortos), a classic D&D level 5 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps, with warm healing light and a sense of life restored. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Similaridade · `seeming.png`
5º nível · Ilusão
```
Icon depicting the spell "Seeming" (Similaridade), a classic D&D level 5 spell of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Sonho · `dream.png`
5º nível · Ilusão · psíquico
```
Icon depicting the spell "Dream" (Sonho), a classic D&D level 5 spell of the school of illusion: shifting violet and teal mirages, translucent doubles, featuring violet psychic waves around a stylized mind. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Telecinésia · `telekinesis.png`
5º nível · Transmutação
```
Icon depicting the spell "Telekinesis" (Telecinésia), a classic D&D level 5 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Vidência · `scrying.png`
5º nível · Adivinhação
```
Icon depicting the spell "Scrying" (Vidência), a classic D&D level 5 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

## 6º nível (32)

### Aliado Planar · `planar_ally.png`
6º nível · Conjuração
```
Icon depicting the spell "Planar Ally" (Aliado Planar), a classic D&D level 6 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Ataque Visual · `eyebite.png`
6º nível · Necromancia
```
Icon depicting the spell "Eyebite" (Ataque Visual), a classic D&D level 6 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Banquete de Heróis · `heroes_feast.png`
6º nível · Conjuração
```
Icon depicting the spell "Heroes' Feast" (Banquete de Heróis), a classic D&D level 6 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Barreira de Lâminas · `blade_barrier.png`
6º nível · Evocação · cortante
```
Icon depicting the spell "Blade Barrier" (Barreira de Lâminas), a classic D&D level 6 spell of the school of evocation: raw crimson and orange elemental energy, featuring whirling spectral blades. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Caminhar no Vento · `wind_walk.png`
6º nível · Transmutação
```
Icon depicting the spell "Wind Walk" (Caminhar no Vento), a classic D&D level 6 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Carne para Pedra · `flesh_to_stone.png`
6º nível · Transmutação
```
Icon depicting the spell "Flesh to Stone" (Carne para Pedra), a classic D&D level 6 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Círculo da Morte · `circle_of_death.png`
6º nível · Necromancia · necrótico
```
Icon depicting the spell "Circle of Death" (Círculo da Morte), a classic D&D level 6 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps, featuring black-green necrotic smoke. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Conjurar Fada · `conjure_fey.png`
6º nível · Conjuração
```
Icon depicting the spell "Conjure Fey" (Conjurar Fada), a classic D&D level 6 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Contingência · `contingency.png`
6º nível · Evocação
```
Icon depicting the spell "Contingency" (Contingência), a classic D&D level 6 spell of the school of evocation: raw crimson and orange elemental energy. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Corrente de Relâmpagos · `chain_lightning.png`
6º nível · Evocação · elétrico
```
Icon depicting the spell "Chain Lightning" (Corrente de Relâmpagos), a classic D&D level 6 spell of the school of evocation: raw crimson and orange elemental energy, featuring crackling blue-white lightning. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Criar Mortos-Vivos · `create_undead.png`
6º nível · Necromancia
```
Icon depicting the spell "Create Undead" (Criar Mortos-Vivos), a classic D&D level 6 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Cura Completa · `heal.png`
6º nível · Evocação · cura
```
Icon depicting the spell "Heal" (Cura Completa), a classic D&D level 6 spell of the school of evocation: raw crimson and orange elemental energy, with warm healing light and a sense of life restored. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Dança Irresistível de Otto · `ottos_irresistible_dance.png`
6º nível · Encantamento
```
Icon depicting the spell "Otto's Irresistible Dance" (Dança Irresistível de Otto), a classic D&D level 6 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Desintegrar · `disintegrate.png`
6º nível · Transmutação · energia
```
Icon depicting the spell "Disintegrate" (Desintegrar), a classic D&D level 6 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes, featuring glowing violet arcane force bolts. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Doença Plena · `harm.png`
6º nível · Necromancia · necrótico
```
Icon depicting the spell "Harm" (Doença Plena), a classic D&D level 6 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps, featuring black-green necrotic smoke. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Encontrar o Caminho · `find_the_path.png`
6º nível · Adivinhação
```
Icon depicting the spell "Find the Path" (Encontrar o Caminho), a classic D&D level 6 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Esfera Congelante de Otiluke · `otilukes_freezing_sphere.png`
6º nível · Evocação · frio
```
Icon depicting the spell "Otiluke's Freezing Sphere" (Esfera Congelante de Otiluke), a classic D&D level 6 spell of the school of evocation: raw crimson and orange elemental energy, featuring jagged ice shards and frost. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Globo de Invulnerabilidade · `globe_of_invulnerability.png`
6º nível · Abjuração
```
Icon depicting the spell "Globe of Invulnerability" (Globo de Invulnerabilidade), a classic D&D level 6 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Ilusão Programada · `programmed_illusion.png`
6º nível · Ilusão
```
Icon depicting the spell "Programmed Illusion" (Ilusão Programada), a classic D&D level 6 spell of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Invocação Instantânea de Drawmij · `drawmijs_instant_summons.png`
6º nível · Conjuração
```
Icon depicting the spell "Drawmij's Instant Summons" (Invocação Instantânea de Drawmij), a classic D&D level 6 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Mover Terra · `move_earth.png`
6º nível · Transmutação
```
Icon depicting the spell "Move Earth" (Mover Terra), a classic D&D level 6 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Muralha de Espinhos · `wall_of_thorns.png`
6º nível · Conjuração · perfurante
```
Icon depicting the spell "Wall of Thorns" (Muralha de Espinhos), a classic D&D level 6 spell of the school of conjuration: warm gold and amber summoning circles and portals, featuring piercing spikes and thorns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Muralha de Gelo · `wall_of_ice.png`
6º nível · Evocação · frio
```
Icon depicting the spell "Wall of Ice" (Muralha de Gelo), a classic D&D level 6 spell of the school of evocation: raw crimson and orange elemental energy, featuring jagged ice shards and frost. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Palavra de Recordação · `word_of_recall.png`
6º nível · Conjuração
```
Icon depicting the spell "Word of Recall" (Palavra de Recordação), a classic D&D level 6 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Portal Arcano · `arcane_gate.png`
6º nível · Conjuração
```
Icon depicting the spell "Arcane Gate" (Portal Arcano), a classic D&D level 6 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Proibição · `forbiddance.png`
6º nível · Abjuração · radiante ou necrótico
```
Icon depicting the spell "Forbiddance" (Proibição), a classic D&D level 6 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs, featuring black-green necrotic smoke and blinding golden holy light. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Proteger Fortaleza · `guards_and_wards.png`
6º nível · Abjuração
```
Icon depicting the spell "Guards and Wards" (Proteger Fortaleza), a classic D&D level 6 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Raio Solar · `sunbeam.png`
6º nível · Evocação · radiante
```
Icon depicting the spell "Sunbeam" (Raio Solar), a classic D&D level 6 spell of the school of evocation: raw crimson and orange elemental energy, featuring blinding golden holy light. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Recipiente Arcano · `magic_jar.png`
6º nível · Necromancia
```
Icon depicting the spell "Magic Jar" (Recipiente Arcano), a classic D&D level 6 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Sugestão em Massa · `mass_suggestion.png`
6º nível · Encantamento
```
Icon depicting the spell "Mass Suggestion" (Sugestão em Massa), a classic D&D level 6 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Teletransporte por Árvores · `transport_via_plants.png`
6º nível · Conjuração
```
Icon depicting the spell "Transport Via Plants" (Teletransporte por Árvores), a classic D&D level 6 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Visão da Verdade · `true_seeing.png`
6º nível · Adivinhação
```
Icon depicting the spell "True Seeing" (Visão da Verdade), a classic D&D level 6 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

## 7º nível (20)

### Bola de Fogo Controlável · `delayed_blast_fireball.png`
7º nível · Evocação · fogo
```
Icon depicting the spell "Delayed Blast Fireball" (Bola de Fogo Controlável), a classic D&D level 7 spell of the school of evocation: raw crimson and orange elemental energy, featuring roaring flames and embers. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Conjurar Celestial · `conjure_celestial.png`
7º nível · Conjuração
```
Icon depicting the spell "Conjure Celestial" (Conjurar Celestial), a classic D&D level 7 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Dedo da Morte · `finger_of_death.png`
7º nível · Necromancia · necrótico
```
Icon depicting the spell "Finger of Death" (Dedo da Morte), a classic D&D level 7 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps, featuring black-green necrotic smoke. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Espada de Mordenkainen · `mordenkainens_sword.png`
7º nível · Evocação · energia
```
Icon depicting the spell "Mordenkainen's Sword" (Espada de Mordenkainen), a classic D&D level 7 spell of the school of evocation: raw crimson and orange elemental energy, featuring glowing violet arcane force bolts. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Forma Etérea · `etherealness.png`
7º nível · Transmutação
```
Icon depicting the spell "Etherealness" (Forma Etérea), a classic D&D level 7 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Inverter a Gravidade · `reverse_gravity.png`
7º nível · Transmutação
```
Icon depicting the spell "Reverse Gravity" (Inverter a Gravidade), a classic D&D level 7 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Isolamento · `sequester.png`
7º nível · Transmutação
```
Icon depicting the spell "Sequester" (Isolamento), a classic D&D level 7 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Mansão Magnífica de Mordenkainen · `mordenkainens_magnificent_mansion.png`
7º nível · Conjuração
```
Icon depicting the spell "Mordenkainen's Magnificent Mansion" (Mansão Magnífica de Mordenkainen), a classic D&D level 7 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Miragem · `mirage_arcane.png`
7º nível · Ilusão
```
Icon depicting the spell "Mirage Arcane" (Miragem), a classic D&D level 7 spell of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Palavra Divina · `divine_word.png`
7º nível · Evocação
```
Icon depicting the spell "Divine Word" (Palavra Divina), a classic D&D level 7 spell of the school of evocation: raw crimson and orange elemental energy. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Prisão de Energia · `forcecage.png`
7º nível · Evocação
```
Icon depicting the spell "Forcecage" (Prisão de Energia), a classic D&D level 7 spell of the school of evocation: raw crimson and orange elemental energy. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Projetar Imagem · `project_image.png`
7º nível · Ilusão
```
Icon depicting the spell "Project Image" (Projetar Imagem), a classic D&D level 7 spell of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Rajada Prismática · `prismatic_spray.png`
7º nível · Evocação · variável
```
Icon depicting the spell "Prismatic Spray" (Rajada Prismática), a classic D&D level 7 spell of the school of evocation: raw crimson and orange elemental energy. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Regeneração · `regenerate.png`
7º nível · Transmutação · cura
```
Icon depicting the spell "Regenerate" (Regeneração), a classic D&D level 7 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes, with warm healing light and a sense of life restored. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Ressurreição · `resurrection.png`
7º nível · Necromancia
```
Icon depicting the spell "Resurrection" (Ressurreição), a classic D&D level 7 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Símbolo · `symbol.png`
7º nível · Abjuração
```
Icon depicting the spell "Symbol" (Símbolo), a classic D&D level 7 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Simulacro · `simulacrum.png`
7º nível · Ilusão
```
Icon depicting the spell "Simulacrum" (Simulacro), a classic D&D level 7 spell of the school of illusion: shifting violet and teal mirages, translucent doubles. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Teletransporte · `teleport.png`
7º nível · Conjuração
```
Icon depicting the spell "Teleport" (Teletransporte), a classic D&D level 7 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Tempestade de Fogo · `fire_storm.png`
7º nível · Evocação · fogo
```
Icon depicting the spell "Fire Storm" (Tempestade de Fogo), a classic D&D level 7 spell of the school of evocation: raw crimson and orange elemental energy, featuring roaring flames and embers. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Viagem Planar · `plane_shift.png`
7º nível · Conjuração
```
Icon depicting the spell "Plane Shift" (Viagem Planar), a classic D&D level 7 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

## 8º nível (18)

### Antipatia/Simpatia · `antipathy_sympathy.png`
8º nível · Encantamento
```
Icon depicting the spell "Antipathy Sympathy" (Antipatia/Simpatia), a classic D&D level 8 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Aura Sagrada · `holy_aura.png`
8º nível · Abjuração
```
Icon depicting the spell "Holy Aura" (Aura Sagrada), a classic D&D level 8 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Campo Antimagia · `antimagic_field.png`
8º nível · Abjuração
```
Icon depicting the spell "Antimagic Field" (Campo Antimagia), a classic D&D level 8 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Clone · `clone.png`
8º nível · Necromancia
```
Icon depicting the spell "Clone" (Clone), a classic D&D level 8 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Controlar o Clima · `control_weather.png`
8º nível · Transmutação
```
Icon depicting the spell "Control Weather" (Controlar o Clima), a classic D&D level 8 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Dominar Monstro · `dominate_monster.png`
8º nível · Encantamento
```
Icon depicting the spell "Dominate Monster" (Dominar Monstro), a classic D&D level 8 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Enfraquecer o Intelecto · `feeblemind.png`
8º nível · Encantamento · psíquico
```
Icon depicting the spell "Feeblemind" (Enfraquecer o Intelecto), a classic D&D level 8 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns, featuring violet psychic waves around a stylized mind. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Explosão Solar · `sunburst.png`
8º nível · Evocação · radiante
```
Icon depicting the spell "Sunburst" (Explosão Solar), a classic D&D level 8 spell of the school of evocation: raw crimson and orange elemental energy, featuring blinding golden holy light. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Formas Animais · `animal_shapes.png`
8º nível · Transmutação
```
Icon depicting the spell "Animal Shapes" (Formas Animais), a classic D&D level 8 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Labirinto · `maze.png`
8º nível · Conjuração
```
Icon depicting the spell "Maze" (Labirinto), a classic D&D level 8 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Limpar a Mente · `mind_blank.png`
8º nível · Abjuração
```
Icon depicting the spell "Mind Blank" (Limpar a Mente), a classic D&D level 8 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Loquacidade · `glibness.png`
8º nível · Transmutação
```
Icon depicting the spell "Glibness" (Loquacidade), a classic D&D level 8 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Nuvem Incendiária · `incendiary_cloud.png`
8º nível · Conjuração · fogo
```
Icon depicting the spell "Incendiary Cloud" (Nuvem Incendiária), a classic D&D level 8 spell of the school of conjuration: warm gold and amber summoning circles and portals, featuring roaring flames and embers. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Palavra de Poder Atordoar · `power_word_stun.png`
8º nível · Encantamento
```
Icon depicting the spell "Power Word Stun" (Palavra de Poder Atordoar), a classic D&D level 8 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Semiplano · `demiplane.png`
8º nível · Conjuração
```
Icon depicting the spell "Demiplane" (Semiplano), a classic D&D level 8 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Telepatia · `telepathy.png`
8º nível · Evocação
```
Icon depicting the spell "Telepathy" (Telepatia), a classic D&D level 8 spell of the school of evocation: raw crimson and orange elemental energy. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Terremoto · `earthquake.png`
8º nível · Evocação
```
Icon depicting the spell "Earthquake" (Terremoto), a classic D&D level 8 spell of the school of evocation: raw crimson and orange elemental energy. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Tsunami · `tsunami.png`
8º nível · Conjuração · contundente
```
Icon depicting the spell "Tsunami" (Tsunami), a classic D&D level 8 spell of the school of conjuration: warm gold and amber summoning circles and portals, featuring a crushing heavy impact. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

## 9º nível (16)

### Alterar Forma · `shapechange.png`
9º nível · Transmutação
```
Icon depicting the spell "Shapechange" (Alterar Forma), a classic D&D level 9 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Aprisionamento · `imprisonment.png`
9º nível · Abjuração
```
Icon depicting the spell "Imprisonment" (Aprisionamento), a classic D&D level 9 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Chuva de Meteoros · `meteor_swarm.png`
9º nível · Evocação · fogo + contundente
```
Icon depicting the spell "Meteor Swarm" (Chuva de Meteoros), a classic D&D level 9 spell of the school of evocation: raw crimson and orange elemental energy, featuring roaring flames and embers and a crushing heavy impact. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Cura Completa em Massa · `mass_heal.png`
9º nível · Evocação · cura
```
Icon depicting the spell "Mass Heal" (Cura Completa em Massa), a classic D&D level 9 spell of the school of evocation: raw crimson and orange elemental energy, with warm healing light and a sense of life restored. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Desejo · `wish.png`
9º nível · Conjuração
```
Icon depicting the spell "Wish" (Desejo), a classic D&D level 9 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Encarnação Fantasmagórica · `weird.png`
9º nível · Ilusão · psíquico
```
Icon depicting the spell "Weird" (Encarnação Fantasmagórica), a classic D&D level 9 spell of the school of illusion: shifting violet and teal mirages, translucent doubles, featuring violet psychic waves around a stylized mind. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Metamorfose Verdadeira · `true_polymorph.png`
9º nível · Transmutação
```
Icon depicting the spell "True Polymorph" (Metamorfose Verdadeira), a classic D&D level 9 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Muralha Prismática · `prismatic_wall.png`
9º nível · Abjuração
```
Icon depicting the spell "Prismatic Wall" (Muralha Prismática), a classic D&D level 9 spell of the school of abjuration: protective silver-blue wards, shields and glowing defensive glyphs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Palavra de Poder Curar · `power_word_heal.png`
9º nível · Evocação · cura
```
Icon depicting the spell "Power Word Heal" (Palavra de Poder Curar), a classic D&D level 9 spell of the school of evocation: raw crimson and orange elemental energy, with warm healing light and a sense of life restored. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Palavra de Poder Matar · `power_word_kill.png`
9º nível · Encantamento
```
Icon depicting the spell "Power Word Kill" (Palavra de Poder Matar), a classic D&D level 9 spell of the school of enchantment: soft rose and magenta swirls, mesmerizing patterns. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Parar o Tempo · `time_stop.png`
9º nível · Transmutação
```
Icon depicting the spell "Time Stop" (Parar o Tempo), a classic D&D level 9 spell of the school of transmutation: emerald and amber alchemical transformation, morphing shapes. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Portal · `gate.png`
9º nível · Conjuração
```
Icon depicting the spell "Gate" (Portal), a classic D&D level 9 spell of the school of conjuration: warm gold and amber summoning circles and portals. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Projeção Astral · `astral_projection.png`
9º nível · Necromancia
```
Icon depicting the spell "Astral Projection" (Projeção Astral), a classic D&D level 9 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Ressurreição Verdadeira · `true_resurrection.png`
9º nível · Necromancia
```
Icon depicting the spell "True Resurrection" (Ressurreição Verdadeira), a classic D&D level 9 spell of the school of necromancy: sickly green and bone-black, skulls, bones and ghostly wisps. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Sexto Sentido · `foresight.png`
9º nível · Adivinhação
```
Icon depicting the spell "Foresight" (Sexto Sentido), a classic D&D level 9 spell of the school of divination: pale silver and moonlit blue light, eye and star motifs. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```

### Tempestade da Vingança · `storm_of_vengeance.png`
9º nível · Conjuração · trovejante
```
Icon depicting the spell "Storm of Vengeance" (Tempestade da Vingança), a classic D&D level 9 spell of the school of conjuration: warm gold and amber summoning circles and portals, featuring a rippling shockwave of thunder. Show the spell's effect as one clear symbolic image. Square 1:1 spell icon (1024×1024) for a dark fantasy gothic RPG, in the style of premium action-RPG skill icons: a single bold, centered symbolic illustration that fills the whole square edge to edge, readable at 48 px, strong silhouette and high contrast against a dark painted background, glowing magical light as the main accent, semi-realistic digital painting, slightly worn and grim mood. No text, no letters, no numbers, no frame, no border, no UI elements, no watermark.
```
