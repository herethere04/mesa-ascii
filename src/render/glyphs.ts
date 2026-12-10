// Ids de material: cada superfície escreve o seu no gInfo (canal a).
// Hoje servem para distinguir o chão (grama, terra, água...) e para efeitos futuros.

export const MAT = {
  none: 0,
  default: 1,
  grass: 2,
  stone: 3,
  floor: 4,
  water: 5,
  wood: 6,
  foliage: 7,
  skin: 8,
  cloth: 9,
  chain: 10,
  plate: 11,
  leather: 12,
  bone: 13,
  fire: 14,
  dirt: 15,
  fur: 16,
  gold: 17,
  hair: 18,
  ring: 19,
  moss: 20,
  web: 21,
} as const;
