/** Troca os identificadores criados durante a cena (contador global) por números de ordem, para comparar os dois motores. */
export function tidy(value, stamp = Date.now()) {
  const seen = new Map(), re = new RegExp(`[a-z]+${stamp.toString(36)}[0-9a-z]+`, 'g');
  const name = (x) => x.replace(re, (id) => seen.get(id) ?? (seen.set(id, `#${seen.size}`), seen.get(id)));
  const walk = (v) => typeof v === 'string' ? name(v) : Array.isArray(v) ? v.map(walk)
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [name(k), walk(x)])) : v;
  return walk(value);
}
