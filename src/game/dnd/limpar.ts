import { core } from '../../rust/core';
import type { Ability } from '../types';
import type { AsiPick, CharacterSheet, ClassEntry } from './ficha';

// A ficha chega pela rede ou de um arquivo: pode vir com campo faltando, de tipo errado ou com valor absurdo.
// Aqui ela ganha a forma que o resto do jogo espera; os limites de nível e de atributo são do Rust.

const ABILITIES: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
/** Foto do HUD: webp de 256 px fica bem abaixo disto. */
const PHOTO_MAX = 100_000;
const NAME_MAX = 60;

const dict = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {});
/** Texto que não é nome de método de objeto ("constructor"): serve de chave nas tabelas. */
const text = (v: unknown): v is string => typeof v === 'string' && !(v in {});
const texts = (v: unknown) => (Array.isArray(v) ? v.filter(text) : []);
const ability = (v: unknown): v is Ability => ABILITIES.includes(v as Ability);
const table = <T,>(v: unknown, read: (x: unknown) => T | undefined): Record<string, T> =>
  Object.fromEntries(Object.entries(dict(v)).filter(([k]) => text(k)).map(([k, x]) => [k, read(x)]).filter(([, x]) => x !== undefined)) as Record<string, T>;

/** Nível que uma classe pode ter com `used` níveis já gastos nas outras (0 = não cabe). */
function classLevel(level: number, used: number) {
  if (core) return core.class_level(level, used);
  return used >= 20 ? 0 : Math.min(20 - used, Math.max(1, Math.floor(Number.isFinite(level) ? level : 1)));
}
/** Atributo antes dos bônus: de 1 a 20; 10 se não for número. */
function baseScore(v: number) {
  if (core) return core.base_score(v);
  return Number.isFinite(v) ? Math.min(20, Math.max(1, Math.floor(v))) : 10;
}
const number = (v: unknown) => (typeof v === 'number' ? v : NaN);

const TEXTS = ['race', 'background', 'alignment'] as const;
const LISTS = ['skills', 'expertise', 'arcanum', 'languages'] as const;
const OPTIONAL = ['subrace', 'feat', 'raceCantrip', 'darkGift', 'bgFeature'] as const;
const OPTIONAL_ABILITY = ['featAbility', 'giftAbility', 'lineageAbility'] as const;

/** Devolve a ficha com todos os campos na forma certa; `undefined` se não sobrar classe nenhuma. */
export function cleanSheet(raw: Record<string, unknown>): CharacterSheet | undefined {
  const s: Record<string, unknown> = { ...raw };
  let used = 0;
  const classes: ClassEntry[] = [];
  for (const e of (Array.isArray(raw.classes) ? raw.classes : []).map(dict)) {
    if (!text(e.classId)) continue;
    const level = classLevel(number(e.level), used);
    if (!level) break;
    used += level;
    classes.push({ ...e, classId: e.classId, level, ...('subclass' in e ? { subclass: text(e.subclass) ? e.subclass : undefined } : {}) });
  }
  if (!classes.length) return undefined;
  s.classes = classes;
  s.id = text(raw.id) ? raw.id.slice(0, NAME_MAX) : 'ch-' + crypto.randomUUID().slice(0, 12);
  s.name = typeof raw.name === 'string' ? raw.name.slice(0, NAME_MAX) : '';
  for (const k of TEXTS) s[k] = text(raw[k]) ? raw[k] : '';
  for (const k of LISTS) s[k] = texts(raw[k]);
  for (const k of OPTIONAL) if (k in raw && !text(raw[k])) delete s[k];
  for (const k of OPTIONAL_ABILITY) if (k in raw && !ability(raw[k])) delete s[k];
  if ('fearSeeds' in raw) s.fearSeeds = texts(raw.fearSeeds);
  const base = dict(raw.base);
  s.base = Object.fromEntries(ABILITIES.map((a) => [a, baseScore(number(base[a]))]));
  s.asiPicks = texts(raw.asiPicks).filter(ability);
  s.equipPicks = (Array.isArray(raw.equipPicks) ? raw.equipPicks : []).map((n) => (Number.isInteger(n) && n >= 0 ? n : 0));
  s.asis = table<AsiPick>(raw.asis, (v) => {
    const p = dict(v), out: AsiPick = {};
    if (Array.isArray(p.plus)) out.plus = p.plus.filter(ability);
    if (text(p.feat)) out.feat = p.feat;
    if (ability(p.featAbility)) out.featAbility = p.featAbility;
    return out;
  });
  for (const k of ['choices', 'cantrips', 'spells'] as const) s[k] = table(raw[k], (v) => (Array.isArray(v) ? texts(v) : undefined));
  for (const k of ['wildcards', 'flavor'] as const) if (k === 'wildcards' || k in raw) s[k] = table(raw[k], (v) => (text(v) ? v : undefined));
  const look = dict(raw.look), photo = look.photo;
  s.look = {
    ...look,
    skin: text(look.skin) ? look.skin : '#c8a27e',
    hair: text(look.hair) ? look.hair : '#2b1d14',
  };
  // só imagem embutida: um endereço faria o navegador de cada jogador buscar a foto fora da mesa (e mostrar o IP dele)
  if ('photo' in look && !(typeof photo === 'string' && photo.length <= PHOTO_MAX && /^data:image\/(png|jpeg|webp|gif);base64,/.test(photo))) delete (s.look as Record<string, unknown>).photo;
  return s as unknown as CharacterSheet;
}
