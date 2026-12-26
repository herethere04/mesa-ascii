//! Relevo das texturas (parallax occlusion mapping).
//!
//! Tudo o que a CPU decide para o relevo fica aqui:
//! - o mapa de altura de cada camada, gerado na carga a partir do mapa de normais
//!   (integrado no domínio da frequência) e da luminância da cor (juntas escuras = fundas);
//! - a profundidade de cada camada;
//! - a qualidade (passos ao longo do raio, passos da sombra) e o ajuste automático dela;
//! - quais luzes da cena podem lançar a sombra própria das pedras.
//!
//! O shader (src/render/relief.ts) só percorre o raio com esses números.

use crate::board::buffer;
use std::cell::RefCell;

thread_local! {
    static PIXELS: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
}

/// Área de bytes para as texturas: `[normal n*n*4 | cor c*c*4]` (RGBA de 8 bits).
#[no_mangle]
pub extern "C" fn relief_bytes(len: usize) -> *mut u8 {
    PIXELS.with(|p| {
        let mut p = p.borrow_mut();
        p.resize(len, 0);
        p.as_mut_ptr()
    })
}

/// Receita do mapa de altura de uma camada.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Recipe {
    /// Peso do relevo integrado das normais (forma das pedras).
    pub normal: f32,
    /// Peso da luminância (juntas e frestas escuras afundam).
    pub light: f32,
    /// Escala (em texels) acima da qual a variação é descartada: tira a "barriga" larga.
    pub broad: f32,
    /// Borrão final (texels): o raio não chia em grãos soltos.
    pub soften: f32,
    /// Curva da altura: < 1 alarga os topos das pedras e estreita as juntas.
    pub gamma: f32,
    /// Profundidade máxima do relevo, em unidades do mundo (1 = um quadrado).
    pub depth: f64,
}

/// Primeira camada da cidade: as normais dela já chegam na convenção GL (verde = para cima).
const CITY: usize = 7;
/// As sete primeiras na mesma ordem de `LAYERS` em src/render/textures.ts; depois, as de Vallaki.
pub const RECIPES: [Recipe; 21] = [
    // grama rala: raso, só tufos
    Recipe { normal: 0.5, light: 0.5, broad: 24., soften: 1.0, gamma: 1.0, depth: 0.028 },
    // lama com folhas
    Recipe { normal: 0.5, light: 0.5, broad: 24., soften: 1.0, gamma: 0.95, depth: 0.032 },
    // terra batida com pedrinhas
    Recipe { normal: 0.5, light: 0.5, broad: 24., soften: 0.9, gamma: 1.0, depth: 0.03 },
    // calçamento: paralelepípedos com rejunte fundo
    Recipe { normal: 0.5, light: 0.5, broad: 32., soften: 1.0, gamma: 0.75, depth: 0.06 },
    // lajes de pedra irregulares: frestas fundas
    Recipe { normal: 0.7, light: 0.3, broad: 48., soften: 1.0, gamma: 0.7, depth: 0.055 },
    // tábuas: frestas entre elas
    Recipe { normal: 0.35, light: 0.65, broad: 48., soften: 0.8, gamma: 0.8, depth: 0.03 },
    // parede de pedra: pedras salientes, argamassa funda (~12 cm no vídeo de referência)
    Recipe { normal: 0.5, light: 0.5, broad: 32., soften: 1.2, gamma: 0.7, depth: 0.085 },
    // ---- Vallaki: receita própria de cada material (mesma ordem de `LAYERS` em src/render/town/material.ts)
    // reboco: placas inteiras altas, falhas até a alvenaria
    Recipe { normal: 0.45, light: 0.55, broad: 64., soften: 1.0, gamma: 0.55, depth: 0.045 },
    // tábuas gastas: frestas fundas, veio raso
    Recipe { normal: 0.35, light: 0.65, broad: 40., soften: 0.7, gamma: 0.6, depth: 0.05 },
    // muro de lascas: a argamassa é CLARA e funda (luminância ao contrário)
    Recipe { normal: 0.75, light: -0.4, broad: 26., soften: 0.9, gamma: 0.7, depth: 0.12 },
    // telhas de madeira: cada fiada monta na de baixo
    Recipe { normal: 0.35, light: 0.65, broad: 20., soften: 0.7, gamma: 0.7, depth: 0.045 },
    // ardósia
    Recipe { normal: 0.8, light: 0.2, broad: 22., soften: 0.8, gamma: 0.75, depth: 0.07 },
    // palha: feixes
    Recipe { normal: 0.4, light: 0.6, broad: 40., soften: 1.0, gamma: 0.9, depth: 0.14 },
    // pedra aparelhada: blocos salientes, junta seca
    Recipe { normal: 0.7, light: 0.3, broad: 40., soften: 1.1, gamma: 0.62, depth: 0.13 },
    // telha de barro: canal fundo entre as capas
    Recipe { normal: 0.7, light: 0.3, broad: 36., soften: 1.0, gamma: 0.8, depth: 0.13 },
    // tábuas do piso e lajes de dentro
    Recipe { normal: 0.35, light: 0.65, broad: 48., soften: 0.8, gamma: 0.8, depth: 0.035 },
    Recipe { normal: 0.7, light: 0.3, broad: 48., soften: 1.0, gamma: 0.7, depth: 0.06 },
    // calçamento da rua: pedra roliça, areia funda
    Recipe { normal: 0.75, light: 0.25, broad: 40., soften: 1.1, gamma: 0.62, depth: 0.11 },
    // lama revolvida
    Recipe { normal: 0.85, light: 0.15, broad: 70., soften: 1.4, gamma: 1.0, depth: 0.12 },
    // terra com pedrisco
    Recipe { normal: 0.6, light: 0.4, broad: 30., soften: 0.8, gamma: 0.9, depth: 0.045 },
    // grama com raízes e gravetos
    Recipe { normal: 0.6, light: 0.4, broad: 30., soften: 0.8, gamma: 0.9, depth: 0.07 },
];

/// Profundidade (unidades do mundo) do relevo de uma camada.
#[no_mangle]
pub extern "C" fn relief_depth(layer: usize) -> f64 {
    RECIPES.get(layer).map_or(0., |r| r.depth)
}

/// Gera a altura da camada no alfa do mapa de normais (que estava livre) e reescreve
/// as normais na convenção das coordenadas de textura (R = +u, G = +v), já com o sinal
/// conferido contra a cor. Devolve os sinais detectados (bit 0: x invertido, bit 1: y invertido).
#[no_mangle]
pub extern "C" fn relief_height(layer: usize, n: usize, c: usize) -> u32 {
    let recipe = RECIPES.get(layer).copied().unwrap_or(RECIPES[2]);
    PIXELS.with(|p| {
        let mut p = p.borrow_mut();
        if !n.is_power_of_two() || c < n || c % n != 0 || p.len() < n * n * 4 + c * c * 4 {
            return 0;
        }
        let (normal, color) = p.split_at_mut(n * n * 4);
        height_map(normal, &color[..c * c * 4], n, c, &recipe, layer >= CITY)
    })
}

// ------------------------------------------------------------------ FFT 2D (raiz 2)

#[derive(Clone, Copy, Default, Debug, PartialEq)]
struct Cx {
    re: f32,
    im: f32,
}
impl Cx {
    fn new(re: f32, im: f32) -> Self {
        Cx { re, im }
    }
    fn mul(self, o: Cx) -> Cx {
        Cx::new(self.re * o.re - self.im * o.im, self.re * o.im + self.im * o.re)
    }
    fn conj(self) -> Cx {
        Cx::new(self.re, -self.im)
    }
    fn scale(self, k: f32) -> Cx {
        Cx::new(self.re * k, self.im * k)
    }
    fn add(self, o: Cx) -> Cx {
        Cx::new(self.re + o.re, self.im + o.im)
    }
    fn sub(self, o: Cx) -> Cx {
        Cx::new(self.re - o.re, self.im - o.im)
    }
}

struct Fft {
    n: usize,
    twiddle: Vec<Cx>,
    rev: Vec<usize>,
}
impl Fft {
    fn new(n: usize) -> Self {
        let bits = n.trailing_zeros();
        let rev = (0..n)
            .map(|i| if bits == 0 { 0 } else { i.reverse_bits() >> (usize::BITS - bits) })
            .collect();
        let twiddle = (0..n / 2)
            .map(|k| {
                let a = -2. * std::f64::consts::PI * k as f64 / n as f64;
                Cx::new(a.cos() as f32, a.sin() as f32)
            })
            .collect();
        Fft { n, twiddle, rev }
    }
    /// Transformada direta, no lugar.
    fn run(&self, x: &mut [Cx]) {
        let n = self.n;
        for i in 0..n {
            let j = self.rev[i];
            if j > i {
                x.swap(i, j);
            }
        }
        let mut len = 2;
        while len <= n {
            let step = n / len;
            for start in (0..n).step_by(len) {
                for k in 0..len / 2 {
                    let w = self.twiddle[k * step];
                    let a = x[start + k];
                    let b = x[start + k + len / 2].mul(w);
                    x[start + k] = a.add(b);
                    x[start + k + len / 2] = a.sub(b);
                }
            }
            len <<= 1;
        }
    }
    /// Transformada 2D (linhas e depois colunas) de uma imagem n×n.
    fn run2(&self, img: &mut [Cx], inverse: bool) {
        let n = self.n;
        if inverse {
            img.iter_mut().for_each(|v| *v = v.conj());
        }
        for row in img.chunks_mut(n) {
            self.run(row);
        }
        let mut col = vec![Cx::default(); n];
        for x in 0..n {
            for y in 0..n {
                col[y] = img[y * n + x];
            }
            self.run(&mut col);
            for y in 0..n {
                img[y * n + x] = col[y];
            }
        }
        if inverse {
            let k = 1. / (n * n) as f32;
            img.iter_mut().for_each(|v| *v = v.conj().scale(k));
        }
    }
}

/// Frequência angular do índice `i` (convenção do numpy.fft.fftfreq).
fn freq(i: usize, n: usize) -> f32 {
    let f = if i < n / 2 { i as f32 } else { i as f32 - n as f32 };
    2. * std::f32::consts::PI * f / n as f32
}

// ------------------------------------------------------------------ mapa de altura

fn height_map(normal: &mut [u8], color: &[u8], n: usize, c: usize, r: &Recipe, gl: bool) -> u32 {
    let nn = n * n;
    let fft = Fft::new(n);
    // Inclinações a partir das normais (convenção GL da imagem: verde = para cima,
    // e as linhas da imagem descem): dh/dcoluna = -nx/nz, dh/dlinha = +ny/nz.
    // As duas inclinações (reais) vão juntas numa só transformada complexa.
    let mut slope = vec![Cx::default(); nn];
    for (i, s) in slope.iter_mut().enumerate() {
        let nx = normal[i * 4] as f32 / 127.5 - 1.;
        let ny = normal[i * 4 + 1] as f32 / 127.5 - 1.;
        let nz = (normal[i * 4 + 2] as f32 / 127.5 - 1.).max(0.2);
        *s = Cx::new(-nx / nz, ny / nz);
    }
    // luminância média do bloco da cor que cai em cada texel do mapa de normais
    let k = c / n;
    let mut lum = vec![Cx::default(); nn];
    for y in 0..n {
        for x in 0..n {
            let mut sum = 0.;
            for dy in 0..k {
                for dx in 0..k {
                    let o = ((y * k + dy) * c + x * k + dx) * 4;
                    sum += 0.2126 * color[o] as f32 + 0.7152 * color[o + 1] as f32 + 0.0722 * color[o + 2] as f32;
                }
            }
            lum[y * n + x] = Cx::new(sum / (k * k) as f32 / 255., 0.);
        }
    }
    fft.run2(&mut slope, false);
    fft.run2(&mut lum, false);

    // Separa as duas inclinações, integra (Frankot-Chellappa) e filtra.
    let mut hx = vec![Cx::default(); nn];
    let mut hy = vec![Cx::default(); nn];
    let (mut cx, mut cy) = (0f64, 0f64);
    let broad = r.broad * r.broad / 2.;
    let soft = r.soften * r.soften / 2.;
    for y in 0..n {
        let ky = freq(y, n);
        for x in 0..n {
            let i = y * n + x;
            let kx = freq(x, n);
            let k2 = kx * kx + ky * ky;
            if i == 0 {
                lum[0] = Cx::default();
                continue;
            }
            let j = ((n - y) % n) * n + (n - x) % n;
            let a = slope[i];
            let b = slope[j].conj();
            let gx = a.add(b).scale(0.5);
            let d = a.sub(b).scale(0.5); // = i·Gy
            let gy = Cx::new(d.im, -d.re);
            // H = -i·k·G / |k|²
            let filt = (1. - (-k2 * broad).exp()) * (-k2 * soft).exp();
            hx[i] = Cx::new(kx * gx.im, -kx * gx.re).scale(filt / k2);
            hy[i] = Cx::new(ky * gy.im, -ky * gy.re).scale(filt / k2);
            lum[i] = lum[i].scale(filt);
            // correlação com a luminância (Parseval): pedra clara = alta
            cx += (hx[i].re * lum[i].re + hx[i].im * lum[i].im) as f64;
            cy += (hy[i].re * lum[i].re + hy[i].im * lum[i].im) as f64;
        }
    }
    let sx = if !gl && cx < 0. { -1. } else { 1. };
    let sy = if !gl && cy < 0. { -1. } else { 1. };
    // padroniza as duas fontes (variância pelo espectro) e mistura
    let (mut vn, mut vl) = (0f64, 0f64);
    for i in 1..nn {
        hx[i] = hx[i].scale(sx).add(hy[i].scale(sy));
        vn += (hx[i].re * hx[i].re + hx[i].im * hx[i].im) as f64;
        vl += (lum[i].re * lum[i].re + lum[i].im * lum[i].im) as f64;
    }
    let wn = if vn > 0. { r.normal / vn.sqrt() as f32 } else { 0. };
    let wl = if vl > 0. { r.light / vl.sqrt() as f32 } else { 0. };
    for i in 0..nn {
        hx[i] = hx[i].scale(wn).add(lum[i].scale(wl));
    }
    fft.run2(&mut hx, true);
    let mut h: Vec<f32> = hx.iter().map(|v| v.re).collect();

    // 1% a 99% viram 0..1; a curva alarga os topos
    let mut sorted = h.clone();
    let lo_i = nn / 100;
    let hi_i = nn - 1 - nn / 100;
    let lo = *sorted.select_nth_unstable_by(lo_i, f32::total_cmp).1;
    let hi = *sorted.select_nth_unstable_by(hi_i, f32::total_cmp).1;
    let span = (hi - lo).max(1e-6);
    for v in h.iter_mut() {
        *v = ((*v - lo) / span).clamp(0., 1.).powf(r.gamma);
    }

    // Normais na convenção das coordenadas de textura (u = coluna, v = linha):
    // n = (-dh/du, -dh/dv, 1). Com os sinais medidos: R' = sx·R, G' = -sy·G.
    for i in 0..nn {
        let o = i * 4;
        if sx < 0. {
            normal[o] = 255 - normal[o];
        }
        if sy > 0. {
            normal[o + 1] = 255 - normal[o + 1];
        }
        normal[o + 3] = (h[i] * 255. + 0.5) as u8;
    }
    (sx < 0.) as u32 | ((sy < 0.) as u32) << 1
}

// ------------------------------------------------------------------ qualidade

/// Níveis de qualidade: 0 = só normal map, 3 = máximo (32 passos + sombra de 16).
pub const LEVELS: usize = 4;

/// Parâmetros de um nível no buffer: [ligado, passos mín, passos máx, passos da sombra,
/// passos de bisseção, pixels de deslocamento abaixo dos quais o relevo some].
#[no_mangle]
pub extern "C" fn relief_settings(level: usize) {
    buffer(|b| b[..6].copy_from_slice(&settings(level)));
}

pub fn settings(level: usize) -> [f64; 6] {
    match level.min(LEVELS - 1) {
        0 => [0., 0., 0., 0., 0., 1e9],
        1 => [1., 4., 12., 0., 2., 1.5],
        2 => [1., 6., 20., 8., 3., 1.0],
        _ => [1., 8., 32., 16., 4., 0.6],
    }
}

/// Ajuste automático: a resolução cai primeiro (no Renderer); só com ela no mínimo
/// o relevo perde qualidade. Na folga, o relevo volta antes da resolução.
#[no_mangle]
pub extern "C" fn relief_adapt(fps: f64, scale: f64, level: usize, fast: usize) -> usize {
    let level = level.min(LEVELS - 1);
    if fps < 24. && level > 1 {
        // muito lento: não espera a resolução
        return level - 1;
    }
    if fps < 42. {
        return if scale <= 0.71 { level.saturating_sub(1) } else { level };
    }
    if fps > 56. && fast >= 3 && level < LEVELS - 1 {
        return level + 1;
    }
    level
}

/// Quadro acima disso fica fora da média do Renderer (Renderer.adapt): conta como lento aqui.
pub const SLOW_FRAME: f64 = 0.24;
/// Quadro acima disso é parada (máquina suspensa, depurador): não conta. Soluços de carga e de
/// compilação contam, mas são quadros isolados e a sequência exige 5 quadros lentos seguidos.
pub const STALL: f64 = 30.0;

thread_local! {
    /// Quadros lentos seguidos: (quantos, tempo somado).
    static SLOW: RefCell<(u32, f64)> = const { RefCell::new((0, 0.)) };
}

/// Máquina lenta demais para a janela normal do ajuste: quadros acima de 0,24 s nunca entram
/// na média do Renderer, então sem isto o relevo nunca baixaria. Chamado a cada quadro;
/// devolve o nível novo (um nível a menos depois de uma sequência lenta sustentada).
#[no_mangle]
pub extern "C" fn relief_slow(dt: f64, level: usize) -> usize {
    SLOW.with(|s| slow_step(&mut s.borrow_mut(), dt, level))
}

pub fn slow_step(state: &mut (u32, f64), dt: f64, level: usize) -> usize {
    let level = level.min(LEVELS - 1);
    if !(dt > SLOW_FRAME) {
        // quadro normal: a média do Renderer cuida; a sequência lenta acabou
        *state = (0, 0.);
        return level;
    }
    if dt > STALL {
        return level;
    }
    state.0 += 1;
    state.1 += dt;
    // 5 quadros seguidos e 3 s de lentidão: um soluço de carga não basta
    if state.0 >= 5 && state.1 >= 3. && level > 0 {
        *state = (0, 0.);
        return level - 1;
    }
    level
}

// ------------------------------------------------------------------ contorno (silhueta)

/// Coordenadas de textura por unidade do mundo (a mesma escala do GLSL em materials.ts).
pub const UV_PER_WORLD: f64 = 0.6;
/// Bits das faces livres de uma caixa (as que dão para o ar): +x, −x, +y, −y, +z, −z.
pub const FACE_BITS: [u32; 6] = [1, 2, 4, 8, 16, 32];
/// Marca de peça redonda (mapeamento cilíndrico; o contorno segue o raio).
pub const ROUND: u32 = 64;

/// Faces livres de caixas encostadas (paredes da grade, blocos de ruína, escadas).
///
/// Entrada no buffer: `count` caixas `[cx, cy, cz, hx, hy, hz]` (centro e meia medida, no mesmo
/// referencial). Saída: a máscara de cada caixa em `b[0..count]`. Uma face é livre a menos que
/// outra caixa a cubra (90% da área ou mais) atravessando o plano dela, ou que seja o fundo
/// apoiado no chão (`floor_y`). Na face livre o shader recorta o contorno pelo relevo; na
/// coberta o raio segue para o bloco vizinho (emendas e quinas internas nunca abrem buraco).
#[no_mangle]
pub extern "C" fn relief_box_faces(count: usize, floor_y: f64) {
    buffer(|b| {
        let boxes: Vec<[f64; 6]> = (0..count).map(|i| b[i * 6..i * 6 + 6].try_into().unwrap()).collect();
        let masks = box_faces(&boxes, floor_y);
        for (i, m) in masks.iter().enumerate() {
            b[i] = *m as f64;
        }
    });
}

pub fn box_faces(boxes: &[[f64; 6]], floor_y: f64) -> Vec<u32> {
    const TOL: f64 = 0.02;
    // grade de busca: paredes de uma masmorra são centenas de caixas
    let mut grid: std::collections::HashMap<(i64, i64), Vec<usize>> = std::collections::HashMap::new();
    let key = |x: f64, z: f64| ((x / 2.).floor() as i64, (z / 2.).floor() as i64);
    for (i, bx) in boxes.iter().enumerate() {
        let (x0, x1) = key(bx[0] - bx[3] - TOL, bx[2] - bx[5] - TOL);
        let (x2, x3) = key(bx[0] + bx[3] + TOL, bx[2] + bx[5] + TOL);
        for gx in x0..=x2 {
            for gz in x1..=x3 {
                grid.entry((gx, gz)).or_default().push(i);
            }
        }
    }
    boxes
        .iter()
        .enumerate()
        .map(|(i, bx)| {
            let (lo, hi) = ([bx[0] - bx[3], bx[1] - bx[4], bx[2] - bx[5]], [bx[0] + bx[3], bx[1] + bx[4], bx[2] + bx[5]]);
            let mut near: Vec<usize> = Vec::new();
            let (x0, z0) = key(lo[0] - TOL, lo[2] - TOL);
            let (x1, z1) = key(hi[0] + TOL, hi[2] + TOL);
            for gx in x0..=x1 {
                for gz in z0..=z1 {
                    if let Some(v) = grid.get(&(gx, gz)) {
                        near.extend(v.iter().copied().filter(|&j| j != i));
                    }
                }
            }
            near.sort_unstable();
            near.dedup();
            let mut mask = 0;
            for f in 0..6 {
                let (a, plus) = (f / 2, f % 2 == 0);
                let plane = if plus { hi[a] } else { lo[a] };
                if a == 1 && !plus && plane <= floor_y + 0.01 {
                    continue; // apoiada no chão
                }
                let (u, v) = ((a + 1) % 3, (a + 2) % 3);
                let area = (hi[u] - lo[u]) * (hi[v] - lo[v]);
                let mut cover = 0.;
                for &j in &near {
                    let o = &boxes[j];
                    let (olo, ohi) = ([o[0] - o[3], o[1] - o[4], o[2] - o[5]], [o[0] + o[3], o[1] + o[4], o[2] + o[5]]);
                    let crosses = if plus {
                        olo[a] <= plane + 1e-3 && ohi[a] >= plane + TOL
                    } else {
                        ohi[a] >= plane - 1e-3 && olo[a] <= plane - TOL
                    };
                    if !crosses {
                        continue;
                    }
                    let du = (hi[u].min(ohi[u]) - lo[u].max(olo[u])).max(0.);
                    let dv = (hi[v].min(ohi[v]) - lo[v].max(olo[v])).max(0.);
                    cover += du * dv;
                }
                if cover < area * 0.9 {
                    mask |= FACE_BITS[f];
                }
            }
            mask
        })
        .collect()
}

/// Pedras saltadas no topo das paredes: o contorno de cima deixa de ser uma régua.
///
/// Entrada no buffer: `count` paredes `[x, z, faces livres]` (canto do quadrado e a máscara de
/// `relief_box_faces`); `height` = altura das paredes. Ao longo de cada borda livre do topo,
/// pedras de tamanhos sorteados (sempre as mesmas para a mesma parede), umas mais altas, outras
/// faltando, um pouco para fora da face. Saída: as pedras `[cx, cy, cz, hx, hy, hz, giro y]`
/// (centro, meia medida antes do giro); devolve quantas.
#[no_mangle]
pub extern "C" fn relief_crown(count: usize, height: f64) -> usize {
    let mut cells = Vec::with_capacity(count);
    buffer(|b| {
        for i in 0..count {
            cells.push((b[i * 3], b[i * 3 + 1], b[i * 3 + 2] as u32));
        }
    });
    let stones = crown(&cells, height);
    crate::board::reserve((stones.len() * 7).max(count * 3));
    buffer(|b| {
        for (i, st) in stones.iter().enumerate() {
            b[i * 7..i * 7 + 7].copy_from_slice(st);
        }
    });
    stones.len()
}

/// Sorteio determinístico em 0..1 (posição da parede, lado, pedra, qual número).
fn hash(x: f64, z: f64, a: u32, b: u32) -> f64 {
    let mut h = (x as i64 as u64).wrapping_mul(0x9E37_79B9_7F4A_7C15)
        ^ (z as i64 as u64).wrapping_mul(0xC2B2_AE3D_27D4_EB4F)
        ^ ((a as u64) << 32 | b as u64).wrapping_mul(0x1656_67B1_9E37_79F9);
    h ^= h >> 31;
    h = h.wrapping_mul(0xBF58_476D_1CE4_E5B9);
    h ^= h >> 29;
    (h >> 11) as f64 / (1u64 << 53) as f64
}

pub fn crown(cells: &[(f64, f64, u32)], height: f64) -> Vec<[f64; 7]> {
    let mut out = Vec::new();
    for &(x, z, mask) in cells {
        if mask & FACE_BITS[2] == 0 {
            continue;
        }
        // lados: +x, −x, +z, −z (bits 0, 1, 4, 5)
        for (side, &face) in [0usize, 1, 4, 5].iter().enumerate() {
            if mask & FACE_BITS[face] == 0 {
                continue;
            }
            let along_x = face >= 4; // borda de ±z corre ao longo de x
            let sign = if face % 2 == 0 { 1. } else { -1. };
            let mut s = 0.;
            let mut k = 0u32;
            while s < 0.98 {
                let r = |n: u32| hash(x, z, side as u32 * 64 + k, n);
                let mut len = (0.22 + 0.26 * r(0)).min(1. - s);
                if 1. - s - len < 0.14 {
                    len = 1. - s;
                }
                // poucas faltando; saltos baixos (o relevo de cada pedra faz o resto do contorno)
                if r(1) < 0.9 {
                    let width = len - 0.03;
                    let depth = 0.2 + 0.16 * r(2);
                    let rise = 0.006 + 0.045 * r(3);
                    let out_ = 0.004 + 0.018 * r(4);
                    let tall = rise + 0.07 + 0.05 * r(5);
                    // posição ao longo da borda e através dela (a face fica em 0 ou 1 do quadrado)
                    let a = s + len / 2.;
                    let face_at = if sign > 0. { 1. } else { 0. };
                    let c = face_at + sign * (out_ - depth / 2.);
                    let (cx, cz, hx, hz) = if along_x {
                        (x + a, z + c, width / 2., depth / 2.)
                    } else {
                        (x + c, z + a, depth / 2., width / 2.)
                    };
                    out.push([cx, height + rise - tall / 2., cz, hx, tall / 2., hz, (r(6) - 0.5) * 0.14]);
                }
                s += len;
                k += 1;
            }
        }
    }
    out
}

/// Peça redonda (pilar, torre): escreve no buffer o atributo `[k, topo y, raio do topo, máscara]`.
/// `k` = coordenadas de textura por radiano, arredondado para a volta fechar num número inteiro
/// de ladrilhos (sem costura onde o ângulo dá a volta). O topo só recorta o contorno se for livre.
#[no_mangle]
pub extern "C" fn relief_round(radius: f64, top_y: f64, top_r: f64, top_free: u32) {
    buffer(|b| b[..4].copy_from_slice(&round_attr(radius, top_y, top_r, top_free != 0)));
}

pub fn round_attr(radius: f64, top_y: f64, top_r: f64, top_free: bool) -> [f64; 4] {
    let tau = std::f64::consts::TAU;
    let tiles = (tau * radius.max(0.) * UV_PER_WORLD).round().max(1.);
    [tiles / tau, top_y, top_r, (ROUND | if top_free { FACE_BITS[2] } else { 0 }) as f64]
}

// ------------------------------------------------------------------ luzes

/// Escolhe as luzes que lançam a sombra própria do relevo.
///
/// Entrada no buffer: `count` luzes pontuais `[x, y, z, intensidade, alcance]`,
/// depois o sol/lua `[dx, dy, dz, intensidade]` (direção para a luz) e o foco da câmera
/// `[x, y, z]`. Saída no começo do buffer: 4 vagas `[x, y, z, força]` (força 0 = vazia)
/// e o sol `[dx, dy, dz, força]`. O shader escolhe, em cada pixel, a vaga que mais ilumina.
#[no_mangle]
pub extern "C" fn relief_lights(count: usize) {
    buffer(|b| pick_lights(b, count));
}

fn pick_lights(b: &mut [f64], count: usize) {
    let sun_at = count * 5;
    let sun = [b[sun_at], b[sun_at + 1], b[sun_at + 2], b[sun_at + 3]];
    let focus = [b[sun_at + 4], b[sun_at + 5], b[sun_at + 6]];
    let mut best: [(f64, [f64; 4]); 4] = [(0., [0.; 4]); 4];
    for i in 0..count {
        let l = &b[i * 5..i * 5 + 5];
        let (power, reach) = (l[3], l[4]);
        if !(power > 0.) {
            continue;
        }
        let d2 = (l[0] - focus[0]).powi(2) + (l[2] - focus[2]).powi(2);
        // longe do que a câmera olha (além do alcance + meia tela) não interessa
        let reach = if reach > 0. { reach } else { 12. };
        if d2.sqrt() > reach + 10. {
            continue;
        }
        let score = power / (1. + d2 * 0.08);
        let low = (0..4).min_by(|&a, &c| best[a].0.total_cmp(&best[c].0)).unwrap();
        if score > best[low].0 {
            best[low] = (score, [l[0], l[1], l[2], power]);
        }
    }
    best.sort_by(|a, c| c.0.total_cmp(&a.0));
    for (i, (_, slot)) in best.iter().enumerate() {
        b[i * 4..i * 4 + 4].copy_from_slice(slot);
    }
    let len = (sun[0] * sun[0] + sun[1] * sun[1] + sun[2] * sun[2]).sqrt();
    // sol abaixo do horizonte ou apagado: sem sombra própria por ele
    if len > 0. && sun[3] > 0. && sun[1] / len > 0.02 {
        b[16..20].copy_from_slice(&[sun[0] / len, sun[1] / len, sun[2] / len, sun[3]]);
    } else {
        b[16..20].fill(0.);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Relevo de teste: cúpulas periódicas (tileável), em 0..1.
    fn domes(n: usize) -> Vec<f32> {
        let mut h = vec![0f32; n * n];
        for y in 0..n {
            for x in 0..n {
                let a = 2. * std::f32::consts::PI * x as f32 / n as f32 * 4.;
                let b = 2. * std::f32::consts::PI * y as f32 / n as f32 * 3.;
                h[y * n + x] = 0.5 + 0.25 * a.sin() + 0.25 * (b.cos() * (a * 0.5).cos());
            }
        }
        h
    }

    /// Codifica normais (convenção GL da imagem) e cor (clara onde é alto) a partir de h.
    fn encode(h: &[f32], n: usize, strength: f32, flip: (bool, bool)) -> (Vec<u8>, Vec<u8>) {
        let mut normal = vec![0u8; n * n * 4];
        let mut color = vec![0u8; n * n * 4];
        let at = |x: usize, y: usize| h[(y % n) * n + (x % n)];
        for y in 0..n {
            for x in 0..n {
                let dx = (at(x + 1, y) - at(x + n - 1, y)) * 0.5 * strength;
                let dy = (at(x, y + 1) - at(x, y + n - 1)) * 0.5 * strength;
                // dh/dcoluna = -nx/nz, dh/dlinha = +ny/nz
                let (mut nx, mut ny, nz) = (-dx, dy, 1f32);
                if flip.0 {
                    nx = -nx;
                }
                if flip.1 {
                    ny = -ny;
                }
                let l = (nx * nx + ny * ny + nz * nz).sqrt();
                let o = (y * n + x) * 4;
                let enc = |v: f32| ((v / l * 0.5 + 0.5) * 255.).round() as u8;
                normal[o..o + 4].copy_from_slice(&[enc(nx), enc(ny), enc(nz), 255]);
                let g = (h[y * n + x] * 200. + 20.) as u8;
                color[o..o + 4].copy_from_slice(&[g, g, g, 255]);
            }
        }
        (normal, color)
    }

    fn corr(a: &[f32], b: &[f32]) -> f32 {
        let n = a.len() as f32;
        let (ma, mb) = (a.iter().sum::<f32>() / n, b.iter().sum::<f32>() / n);
        let (mut ab, mut aa, mut bb) = (0., 0., 0.);
        for i in 0..a.len() {
            ab += (a[i] - ma) * (b[i] - mb);
            aa += (a[i] - ma).powi(2);
            bb += (b[i] - mb).powi(2);
        }
        ab / (aa * bb).sqrt()
    }

    const FLAT: Recipe = Recipe { normal: 1., light: 0., broad: 1000., soften: 0., gamma: 1., depth: 0.05 };

    #[test]
    fn fft_ida_e_volta() {
        let n = 16;
        let fft = Fft::new(n);
        let orig: Vec<Cx> = (0..n * n).map(|i| Cx::new((i as f32 * 0.37).sin(), (i as f32 * 0.11).cos())).collect();
        let mut x = orig.clone();
        fft.run2(&mut x, false);
        // componente contínua = soma
        let sum = orig.iter().fold(Cx::default(), |a, &b| a.add(b));
        assert!((x[0].re - sum.re).abs() < 1e-3 && (x[0].im - sum.im).abs() < 1e-3);
        fft.run2(&mut x, true);
        for (a, b) in x.iter().zip(&orig) {
            assert!((a.re - b.re).abs() < 1e-4 && (a.im - b.im).abs() < 1e-4);
        }
    }

    #[test]
    fn integra_normais_e_recupera_a_altura() {
        let n = 64;
        let h = domes(n);
        let (mut normal, color) = encode(&h, n, 20., (false, false));
        let signs = height_map(&mut normal, &color, n, n, &FLAT, false);
        assert_eq!(signs, 0);
        let got: Vec<f32> = (0..n * n).map(|i| normal[i * 4 + 3] as f32 / 255.).collect();
        assert!(corr(&got, &h) > 0.97, "correlação {}", corr(&got, &h));
        let (lo, hi) = got.iter().fold((1f32, 0f32), |a, &v| (a.0.min(v), a.1.max(v)));
        assert!(lo < 0.02 && hi > 0.98);
    }

    #[test]
    fn detecta_normais_invertidas_pela_cor() {
        let n = 64;
        let h = domes(n);
        for flip in [(true, true), (true, false), (false, true)] {
            let (mut normal, color) = encode(&h, n, 20., flip);
            let signs = height_map(&mut normal, &color, n, n, &FLAT, false);
            assert_eq!(signs, flip.0 as u32 | (flip.1 as u32) << 1, "{flip:?}");
            let got: Vec<f32> = (0..n * n).map(|i| normal[i * 4 + 3] as f32 / 255.).collect();
            assert!(corr(&got, &h) > 0.97, "{flip:?}: {}", corr(&got, &h));
        }
    }

    #[test]
    fn normais_saem_na_convencao_das_coordenadas() {
        // rampa suave subindo em +u (coluna): a normal tem que apontar para -u (R < 128)
        // e, subindo em +v (linha), para -v (G < 128)
        let n = 32;
        let mut h = vec![0f32; n * n];
        for y in 0..n {
            for x in 0..n {
                let a = 2. * std::f32::consts::PI * x as f32 / n as f32;
                let b = 2. * std::f32::consts::PI * y as f32 / n as f32;
                h[y * n + x] = 0.5 + 0.2 * a.sin() + 0.2 * b.sin();
            }
        }
        let (mut normal, color) = encode(&h, n, 10., (true, true));
        height_map(&mut normal, &color, n, n, &FLAT, false);
        // em x = 0 a rampa em u é máxima (seno sobe); em y = 0 também em v
        let o = 0;
        assert!(normal[o] < 110, "R = {}", normal[o]);
        assert!(normal[o + 1] < 110, "G = {}", normal[o + 1]);
    }

    #[test]
    fn juntas_escuras_afundam_pela_luminancia() {
        // sem normais (planas): só a cor decide; argamassa escura = baixa
        let n = 32;
        let mut normal = vec![0u8; n * n * 4];
        let mut color = vec![0u8; 4 * n * n * 4];
        for i in 0..n * n {
            normal[i * 4..i * 4 + 4].copy_from_slice(&[128, 128, 255, 255]);
        }
        let c = 2 * n;
        for y in 0..c {
            for x in 0..c {
                let joint = x % 16 < 2 || y % 16 < 2;
                let g = if joint { 30 } else { 190 };
                color[(y * c + x) * 4..(y * c + x) * 4 + 4].copy_from_slice(&[g, g, g, 255]);
            }
        }
        let r = Recipe { normal: 0.5, light: 0.5, broad: 1000., soften: 0., gamma: 1., depth: 0.05 };
        height_map(&mut normal, &color, n, c, &r, false);
        let joint = normal[(0 * n + 0) * 4 + 3];
        let stone = normal[(4 * n + 4) * 4 + 3];
        assert!(stone > joint + 100, "pedra {stone} junta {joint}");
    }

    #[test]
    fn profundidades_por_camada() {
        // pedra mais funda que terra; tudo raso (o contorno continua reto)
        assert!(relief_depth(6) > relief_depth(3));
        assert!(relief_depth(3) > relief_depth(2));
        assert!(relief_depth(4) > relief_depth(0));
        assert!((0..7).all(|l| relief_depth(l) > 0. && relief_depth(l) < 0.12));
        assert_eq!(relief_depth(99), 0.);
        // a cidade tem as próprias receitas: 14 camadas depois das da masmorra, todas com relevo raso
        assert_eq!(RECIPES.len(), CITY + 14);
        assert!((CITY..RECIPES.len()).all(|l| relief_depth(l) > 0. && relief_depth(l) < 0.15));
        // telha é mais funda que reboco; calçamento, mais que grama
        assert!(relief_depth(CITY + 7) > relief_depth(CITY));
        assert!(relief_depth(CITY + 10) > relief_depth(CITY + 13));
    }

    #[test]
    fn niveis_de_qualidade() {
        assert_eq!(settings(0)[0], 0.);
        let top = settings(3);
        assert_eq!((top[1], top[2], top[3], top[4]), (8., 32., 16., 4.));
        for l in 1..LEVELS {
            let (a, b) = (settings(l - 1), settings(l));
            assert!(b[2] >= a[2] && b[3] >= a[3]);
        }
        assert_eq!(settings(9), settings(3));
    }

    #[test]
    fn ajuste_automatico() {
        // lento com resolução ainda alta: a resolução cai antes
        assert_eq!(relief_adapt(35., 1.0, 3, 0), 3);
        // lento com resolução no mínimo: o relevo perde um nível
        assert_eq!(relief_adapt(35., 0.7, 3, 0), 2);
        assert_eq!(relief_adapt(35., 0.7, 0, 0), 0);
        // muito lento: cai já
        assert_eq!(relief_adapt(15., 1.0, 3, 0), 2);
        // folga sustentada: volta
        assert_eq!(relief_adapt(60., 0.7, 1, 3), 2);
        assert_eq!(relief_adapt(60., 1.0, 3, 9), 3);
        assert_eq!(relief_adapt(50., 1.0, 2, 9), 2);
    }

    #[test]
    fn escolhe_luzes_perto_do_foco() {
        // 6 luzes; foco em (10, 0, 10)
        let lights = [
            [10., 1.5, 11., 5., 9.],  // perto e forte
            [40., 1.5, 40., 9., 9.],  // longe demais
            [12., 1.5, 10., 2., 9.],  // perto, fraca
            [10., 1.5, 14., 4., 9.],  // média
            [8., 1.5, 8., 0., 9.],    // apagada
            [16., 2.1, 10., 3., 7.],  // mais longe
        ];
        let mut b = vec![0f64; 6 * 5 + 7];
        for (i, l) in lights.iter().enumerate() {
            b[i * 5..i * 5 + 5].copy_from_slice(l);
        }
        b[30..37].copy_from_slice(&[0., -1., 0., 2., 10., 0., 10.]);
        pick_lights(&mut b, 6);
        assert_eq!(&b[0..4], &[10., 1.5, 11., 5.]);
        let xs: Vec<f64> = (0..4).map(|i| b[i * 4]).collect();
        assert!(!xs.contains(&40.) && !xs.contains(&8.));
        assert_eq!(b[3..16].iter().step_by(4).filter(|&&w| w > 0.).count(), 4);
        // sol abaixo do horizonte: vazio
        assert_eq!(&b[16..20], &[0., 0., 0., 0.]);
        // lua alta
        let mut b = vec![0f64; 7];
        b[..7].copy_from_slice(&[0., 3., 4., 1.8, 0., 0., 0.]);
        b.resize(20, 0.);
        pick_lights(&mut b, 0);
        assert!((b[17] - 0.6).abs() < 1e-9 && (b[18] - 0.8).abs() < 1e-9 && b[19] == 1.8);
    }

    #[test]
    fn maquina_muito_lenta_baixa_o_relevo() {
        let mut s = (0, 0.);
        // um soluço de carga não basta
        let mut l = 3;
        for _ in 0..3 {
            l = slow_step(&mut s, 0.9, l);
        }
        assert_eq!(l, 3);
        l = slow_step(&mut s, 0.016, l);
        assert_eq!((l, s), (3, (0, 0.)));
        // parada (máquina suspensa): não conta
        assert_eq!(slow_step(&mut s, 60., 3), 3);
        assert_eq!(s.0, 0);
        // desenho por software no nível máximo (~5 s por quadro): também cai
        let mut l = 3;
        for _ in 0..5 {
            l = slow_step(&mut s, 5., l);
        }
        assert_eq!(l, 2);
        s = (0, 0.);
        // ~1 fps sustentado: cai um nível a cada sequência, até o 0
        let mut l = 3;
        let mut frames = 0;
        while l > 0 && frames < 100 {
            l = slow_step(&mut s, 0.8, l);
            frames += 1;
        }
        assert_eq!(l, 0);
        assert!(frames >= 15 && frames <= 18, "{frames}");
        assert_eq!(slow_step(&mut s, 0.8, 0), 0);
    }

    #[test]
    fn faces_livres_das_paredes() {
        // L: (0,0) (1,0) (0,1), altura 1.9, apoiadas no chão
        let cell = |x: f64, z: f64| [x + 0.5, 0.95, z + 0.5, 0.5, 0.95, 0.5];
        let m = box_faces(&[cell(0., 0.), cell(1., 0.), cell(0., 1.)], 0.);
        let [px, nx, py, ny, pz, nz] = FACE_BITS;
        // (0,0): vizinho em +x e em +z; fundo no chão
        assert_eq!(m[0], nx | py | nz);
        // (1,0): vizinho em −x
        assert_eq!(m[1], px | py | pz | nz);
        // (0,1): vizinho em −z
        assert_eq!(m[2], px | nx | py | pz);
        // vizinho só na diagonal não cobre nada
        let m = box_faces(&[cell(0., 0.), cell(1., 1.)], 0.);
        assert_eq!(m[0], px | nx | py | pz | nz);
        assert_eq!(m[0] & ny, 0);
    }

    #[test]
    fn cobertura_parcial_deixa_a_face_livre() {
        // pilar alto com um bloco baixo encostado: a face do pilar continua livre (só cobre
        // a parte de baixo); o bloco tem a face dele inteira coberta pelo pilar
        let pillar = [-0.65, 0.95, 0., 0.275, 0.95, 0.225];
        let block = [0., 0.3, 0., 0.375, 0.3, 0.225];
        let m = box_faces(&[pillar, block], 0.);
        assert_ne!(m[0] & FACE_BITS[0], 0);
        assert_eq!(m[1] & FACE_BITS[1], 0);
        // ameia em cima da torre: o fundo encosta no topo (floor_y)
        let m = box_faces(&[[1., 5.6, 0., 0.2, 0.2, 0.16]], 5.4);
        assert_eq!(m[0] & FACE_BITS[3], 0);
        assert_eq!(m[0] & FACE_BITS[2], FACE_BITS[2]);
    }

    #[test]
    fn volta_cilindrica_sem_costura() {
        for r in [0.05, 0.25, 0.36, 1.24, 1.5, 3.3] {
            let [k, ..] = round_attr(r, 0., 0., false);
            // uma volta inteira = número inteiro de ladrilhos, perto da escala do mundo
            let tiles = k * std::f64::consts::TAU;
            assert!((tiles - tiles.round()).abs() < 1e-9 && tiles >= 1.);
            if r > 0.2 {
                assert!((k / (r * UV_PER_WORLD) - 1.).abs() < 0.35, "r {r}: k {k}");
            }
        }
        let a = round_attr(1.3, 5.4, 1.24, true);
        assert_eq!((a[1], a[2], a[3]), (5.4, 1.24, (ROUND | FACE_BITS[2]) as f64));
        assert_eq!(round_attr(0.3, 0.2, 0.3, false)[3], ROUND as f64);
    }

    #[test]
    fn pedras_do_topo_nas_bordas_livres() {
        let [px, _, py, _, pz, nz] = FACE_BITS;
        let h = 1.9;
        // parede com só a face +z livre (e o topo)
        let st = crown(&[(3., 5., py | pz)], h);
        assert!(st.len() >= 2 && st.len() <= 5, "{}", st.len());
        for p in &st {
            // ao longo de x, dentro do quadrado; saltando um pouco da face z = 6
            assert!(p[0] - p[3] >= 3. - 1e-9 && p[0] + p[3] <= 4. + 1e-9);
            assert!(p[2] + p[5] > 6. && p[2] + p[5] < 6.025, "{p:?}");
            // topo acima da parede, base enterrada nela
            assert!(p[1] + p[4] > h && p[1] + p[4] < h + 0.055);
            assert!(p[1] - p[4] < h - 0.065);
            assert!(p[6].abs() <= 0.07);
        }
        // sempre as mesmas pedras; topo coberto: nenhuma
        assert_eq!(crown(&[(3., 5., py | pz)], h), st);
        assert!(crown(&[(3., 5., pz | px)], h).is_empty());
        // dois lados livres: pedras nos dois
        let two = crown(&[(0., 0., py | px | nz)], h);
        assert!(two.iter().any(|p| p[0] + p[3] > 1.) && two.iter().any(|p| p[2] - p[5] < 0.));
        // pela ponte do buffer
        crate::board::reserve(6);
        buffer(|b| b[..6].copy_from_slice(&[3., 5., (py | pz) as f64, 0., 0., (py | px) as f64]));
        let n = relief_crown(2, h);
        assert!(n >= st.len() + 2);
        buffer(|b| assert_eq!(&b[..7], &st[0]));
    }
}
