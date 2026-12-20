/**
 * Larguras (em %) da barra de vida: a parte normal e a dourada dos PV temporários, logo depois dela.
 * Se a vida mais os PV extras passa do máximo, a barra inteira vira essa soma (o dourado cabe no fim).
 */
export function hpParts(hp: number, max: number, temp = 0): [number, number] {
  const now = Math.max(0, hp), extra = Math.max(0, temp);
  const total = Math.max(max, now + extra, 1);
  return [(now / total) * 100, (extra / total) * 100];
}
