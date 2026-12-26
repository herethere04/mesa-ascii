// O sol templário da Baróvia: disco com rosto e raios que se alternam, retos e ondulados. É um desenho só,
// em triângulos planos, usado em todo lugar onde o sol aparece (vitrais, mosaico, bandeiras, escudo e ícone).

export type P2 = readonly [number, number];
/** Partes do desenho: metade clara e escura do raio, aro, disco, relevo do rosto e traço. */
export type SunPart = 'ray' | 'dark' | 'rim' | 'disc' | 'cheek' | 'line';

/**
 * Entrega os triângulos de um sol de raio `R` centrado na origem (x para a direita, y para cima, sentido
 * anti-horário). `layer` cresce do fundo para a frente. `detail`: 0 de longe, 1 comum, 2 de perto.
 */
export function templarSun(put: (a: P2, b: P2, c: P2, part: SunPart, layer: number) => void, R: number, detail: 0 | 1 | 2 = 2) {
  const at = (a: number, r: number, side = 0): P2 => [Math.sin(a) * r * R + Math.cos(a) * side * R, Math.cos(a) * r * R - Math.sin(a) * side * R];
  const quad = (a: P2, b: P2, c: P2, d: P2, part: SunPart, layer: number) => { put(a, b, c, part, layer); put(a, c, d, part, layer); };
  const n = detail ? 16 : 12, step = Math.PI * 2 / n, D = 0.5;
  for (let i = 0; i < n; i++) {
    const a = i * step, w = D * Math.tan(step / 2) * 1.02;
    if (i % 2 && detail) { // raio ondulado, que afina até a ponta
      const k = detail > 1 ? 7 : 4, mid = (t: number) => Math.sin(t * Math.PI * 1.9) * 0.05 * (0.35 + t), half = (t: number) => w * 0.8 * (1 - t) ** 0.8;
      for (let j = 0; j < k; j++) {
        const t0 = j / k, t1 = (j + 1) / k, r0 = D + t0 * 0.4, r1 = D + t1 * 0.4, m0 = at(a, r0, mid(t0)), m1 = at(a, r1, mid(t1));
        const l0 = at(a, r0, mid(t0) - half(t0)), l1 = at(a, r1, mid(t1) - half(t1)), q0 = at(a, r0, mid(t0) + half(t0)), q1 = at(a, r1, mid(t1) + half(t1));
        if (j < k - 1) { quad(l0, m0, m1, l1, 'ray', 0); quad(m0, q0, q1, m1, 'dark', 0); } else { put(l0, m0, m1, 'ray', 0); put(m0, q0, m1, 'dark', 0); }
      }
    } else { const tip = at(a, 1), base = at(a, D); put(at(a, D, -w), base, tip, 'ray', 0); put(base, at(a, D, w), tip, 'dark', 0); }
  }
  const e = detail > 1 ? 24 : 12;
  for (let i = 0; i < e; i++) { const a = i / e * Math.PI * 2, b = (i + 1) / e * Math.PI * 2; put([0, 0], at(b, D * 1.04), at(a, D * 1.04), 'rim', 1); put([0, 0], at(b, D * 0.9), at(a, D * 0.9), 'disc', 2); }

  // rosto sereno, de frente
  const s = R * D, p = (x: number, y: number): P2 => [x * s, y * s];
  const stroke = (pts: readonly P2[], w: number, layer = 4) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], l = Math.hypot(bx - ax, by - ay) || 1, ox = -(by - ay) / l * w / 2, oy = (bx - ax) / l * w / 2;
      quad(p(ax - ox, ay - oy), p(bx - ox, by - oy), p(bx + ox, by + oy), p(ax + ox, ay + oy), 'line', layer);
    }
  };
  /** Amêndoa: arco de cima e de baixo entre dois cantos. */
  const lens = (x: number, y: number, w: number, up: number, down: number, part: SunPart, layer: number) => {
    const k = detail > 1 ? 6 : 3, h = (i: number, d: number) => Math.sin(i / k * Math.PI) * d;
    for (let i = 0; i < k; i++) { const a = x - w + 2 * w * i / k, b = x - w + 2 * w * (i + 1) / k; quad(p(a, y - h(i, down)), p(b, y - h(i + 1, down)), p(b, y + h(i + 1, up)), p(a, y + h(i, up)), part, layer); }
  };
  if (!detail) { for (const q of [-1, 1]) lens(q * 0.36, 0.2, 0.17, 0.1, 0.1, 'line', 4); lens(0, -0.4, 0.3, 0, 0.14, 'line', 4); return; }
  for (const q of [-1, 1]) {
    if (detail > 1) for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, b = (i + 1) / 8 * Math.PI * 2, c = (t: number): P2 => p(q * 0.45 + Math.cos(t) * 0.17, -0.2 + Math.sin(t) * 0.15); put(p(q * 0.45, -0.2), c(a), c(b), 'cheek', 3); }
    lens(q * 0.36, 0.13, 0.19, 0.09, 0.09, 'line', 4); // olho
    if (detail > 1) { lens(q * 0.36, 0.125, 0.14, 0.055, 0.055, 'rim', 5); lens(q * 0.36, 0.125, 0.05, 0.055, 0.055, 'line', 6); }
  }
  // sobrancelhas que descem para o nariz, num traço só
  stroke([[-0.62, 0.3], [-0.4, 0.42], [-0.17, 0.35], [-0.09, 0.12], [-0.13, -0.18]], 0.055); stroke([[0.62, 0.3], [0.4, 0.42], [0.17, 0.35], [0.09, 0.12]], 0.055);
  stroke([[-0.13, -0.18], [0, -0.25], [0.13, -0.18]], 0.055);
  // boca e queixo
  lens(0, -0.47, 0.25, 0.05, 0.1, 'line', 4);
  if (detail > 1) { stroke([[-0.22, -0.47], [0, -0.445], [0.22, -0.47]], 0.03, 5); stroke([[-0.12, -0.67], [0, -0.7], [0.12, -0.67]], 0.035); stroke([[-0.2, 0.62], [0, 0.68], [0.2, 0.62]], 0.03); }
}

/** O mesmo sol como contorno de ícone (viewBox 0 0 512 512): silhueta com o rosto vazado. */
export function sunIcon(): string {
  const out: string[] = [], f = (v: number) => Math.round(v * 10) / 10;
  templarSun((a, b, c, part, layer) => {
    if (part === 'cheek' || layer === 2 || layer > 4) return;
    // o rosto gira ao contrário da silhueta: vira furo na regra "nonzero"
    const t = part === 'line' ? [a, c, b] : [a, b, c];
    out.push(`M${t.map(([x, y]) => `${f(256 + x)} ${f(256 - y)}`).join('L')}z`);
  }, 250, 1);
  return out.join('');
}
