# Ícones que faltam ou precisam ser refeitos

Complemento do `ICONES.md` (que traz o estilo, os tamanhos da grade e os prompts dos itens).

## Situação atual (2026-12-10)
- **Nada faltando.** Os **171 itens** do jogo têm ícone em `src/assets/itens/<id>.webp`, e a **moeda de ouro**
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
