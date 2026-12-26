# Ícones pendentes

**Nada pendente** (2026-12-26): os 205 itens, as 361 magias, as 26 condições e efeitos e os 17 ícones da interface têm imagem.

## Quando surgir um novo
- PNG com **fundo transparente** e o id como nome: item em `src/assets/itens/<id>.webp`; condição em `src/assets/interface/cond_<nome>.webp`;
  interface em `src/assets/interface/<nome>.webp`. O jogo usa a imagem assim que o arquivo existe.
- Tamanho final: 160×160 no quadrado; 150×300 em espada, adaga, capa e bota.
- Mande pela pasta "icones" do Drive ou na conversa (o chat só aceita 20 imagens por vez): o Claude limpa a borda e comprime.
- Se a IA recusar uma arma, troque "weapon" por "antique museum replica".

Prompt de exemplo, para manter o estilo (troque só a descrição do objeto e a proporção):
```
Dark fantasy gothic RPG inventory icon of a tarnished silver ring with a small shield-shaped sigil engraved on the band, with a faint blue magical glow (rare item). Square composition, the object filling about 80% of the frame. Aspect ratio 1:1 (1024×1024). Single isolated object, centered and fully visible with a small margin. Refined semi-realistic digital painting like premium action-RPG inventory art: crisp clean silhouette readable at 64 px, subtle wear, aged metal, old leather, bone and dark wood, muted desaturated palette (iron grey, aged bronze, bone white, deep crimson accents), soft rim light from the upper left, gentle shading on the object only, slight three-quarter view. Transparent background (PNG with alpha channel); if transparency is impossible, flat pure black #000000 background. No text, no letters, no frame, no border, no UI elements, no hands, no people, no scenery, no ground shadow.
```
