//! Rastro do golpe corpo a corpo ("sword swipe"), nos cinco passos do tutorial:
//! 1. seguir a ponta da lâmina pelo golpe inteiro;
//! 2. fazer um arco em volta de quem ataca, quase até o fim do movimento;
//! 3. preencher o arco com uma malha em faixa (do cabo até a ponta), onde vai a textura;
//! 4. apagar a cauda (alfa 0 no começo da faixa, entrando aos poucos);
//! 5. listras de corte repetidas ao longo da faixa vezes uma máscara que corre por ela.
//!
//! Aqui fica toda a conta: o formato do arco por arma, o lado do golpe (alterna direita/esquerda),
//! os vértices e UVs da faixa e as curvas de tempo da máscara. O Three.js só copia os vértices para
//! uma malha já alocada e o shader desenha as listras com os números de `swipe_frame`.
//! O golpe com o braço (`strike.rs`) usa as cores, o brilho e as listras daqui; este arco calculado
//! sozinho fica para quem não tem a cinemática do braço (sem marcas da arma, núcleo antigo).

use crate::board::buffer;
use std::cell::Cell;

thread_local! {
    /// Quantos golpes já começaram: decide o lado (alterna) e uma pequena variação de inclinação.
    static COUNT: Cell<u32> = const { Cell::new(0) };
}

/// Números no começo do buffer, antes dos vértices.
pub const HEADER: usize = 10;
/// Números por vértice: posição x, y, z (relativa a quem ataca) e UV (u ao longo, v através).
pub const STRIDE: usize = 5;

/// Forma do golpe de cada arma.
#[derive(Clone, Copy)]
pub(crate) struct Weapon {
    /// Distância do ombro ao cabo, em alturas da figura.
    hilt: f64,
    /// Comprimento visual da lâmina (m), já exagerado para ler de longe.
    blade: f64,
    /// Ângulo varrido (rad).
    sweep: f64,
    /// Inclinação do plano do golpe (rad): 0 é horizontal, perto de PI/2 é de cima para baixo.
    tilt: f64,
    /// Duração total do rastro (s).
    duration: f64,
    /// Brilho base.
    pub(crate) glow: f64,
    /// Densidade das listras através da faixa.
    pub(crate) stripes: f64,
}

// Códigos de arma recebidos do TypeScript (ordem de `WEAPONS` em src/render/swipe.ts).
pub(crate) const NONE: u32 = 0;
pub(crate) const DAGGER: u32 = 1;
pub(crate) const SWORD: u32 = 2;
pub(crate) const LONGSWORD: u32 = 3;
pub(crate) const GREATSWORD: u32 = 4;
pub(crate) const AXE: u32 = 5;
pub(crate) const GREATAXE: u32 = 6;
pub(crate) const MACE: u32 = 7;
pub(crate) const SPEAR: u32 = 8;
pub(crate) const STAFF: u32 = 9;

pub(crate) fn weapon(kind: u32) -> Weapon {
    let w = |hilt, blade, sweep, tilt, duration, glow, stripes| Weapon {
        hilt,
        blade,
        sweep,
        tilt,
        duration,
        glow,
        stripes,
    };
    match kind {
        // garras e punhos: curto, rápido e fino
        NONE => w(0.2, 0.42, 2.3, 0.62, 0.34, 0.8, 30.),
        DAGGER => w(0.21, 0.5, 2.45, 0.5, 0.36, 0.85, 30.),
        SWORD => w(0.22, 0.78, 3.0, 0.42, 0.42, 1., 24.),
        LONGSWORD => w(0.22, 0.92, 3.1, 0.42, 0.44, 1.05, 22.),
        GREATSWORD => w(0.23, 1.18, 3.3, 0.5, 0.5, 1.2, 18.),
        AXE => w(0.22, 0.74, 2.8, 0.78, 0.42, 1.05, 20.),
        GREATAXE => w(0.23, 1.2, 3.0, 1.05, 0.5, 1.25, 16.),
        MACE => w(0.22, 0.7, 2.7, 0.88, 0.42, 1., 18.),
        // lança: estocada, quase sem arco
        SPEAR => w(0.24, 1.25, 1.1, 0.25, 0.36, 0.95, 26.),
        STAFF => w(0.22, 1.0, 2.9, 0.62, 0.44, 0.95, 20.),
        _ => w(0.22, 0.78, 3.0, 0.42, 0.42, 1., 24.),
    }
}

/// Uma pequena variação determinística (0..1) para cada golpe.
fn jitter(n: u32) -> f64 {
    let x = (n as f64 * 12.9898 + 4.1414).sin() * 43758.5453;
    x - x.floor()
}

/// Ponto do arco no ângulo `theta` (0 = em frente), raio `r` e lado `side` (+1 golpe da direita,
/// -1 da esquerda), já girado pela direção `facing` de quem ataca. O plano do golpe é o
/// horizontal inclinado por `tilt` em volta do eixo da frente: começa alto e termina baixo.
fn arc_point(facing: f64, theta: f64, r: f64, tilt: f64, side: f64, center: [f64; 3]) -> [f64; 3] {
    let (fx, fz) = (facing.sin(), facing.cos());
    // braço direito no lado -x local: "direita" da figura em coordenadas do mundo
    let (rx, rz) = (-fz, fx);
    let across = theta.sin() * r * side;
    let ahead = theta.cos() * r;
    let flat = across * tilt.cos();
    [
        center[0] + fx * ahead + rx * flat,
        center[1] + across * side * tilt.sin(),
        center[2] + fz * ahead + rz * flat,
    ]
}

/// Passo 1: a ponta da lâmina na fração `u` (0..1) do golpe. A borda externa da faixa é
/// exatamente essa trajetória; ela abre um pouco no fim (o braço estica no golpe).
fn tip(facing: f64, mid: [f64; 3], reach: f64, (start, end): (f64, f64), tilt: f64, side: f64, u: f64) -> [f64; 3] {
    arc_point(facing, start + (end - start) * u, reach * (0.92 + 0.08 * u), tilt, side, mid)
}

/// Começo e fim do arco (rad, 0 = em frente). O golpe comum começa ao lado/atrás do braço da
/// arma e termina do outro lado, um pouco antes de fechar a volta. O segundo corte do crítico é
/// mais curto, centrado no alvo e mais inclinado: cruza o primeiro em X.
fn angles(sweep: f64, critical: bool) -> (f64, f64) {
    let start = sweep * if critical { 0.5 } else { 0.56 };
    (start, start - sweep)
}

/// Centro do arco: no peito, um passo à frente (acompanha o avanço da animação).
fn center(facing: f64, height: f64) -> [f64; 3] {
    let ahead = 0.16;
    [facing.sin() * ahead, height * 0.6, facing.cos() * ahead]
}

/// Começa um golpe. `weapon` é o código da arma, `fire` pinta de brasa (lâmina flamejante),
/// `critical` deixa mais forte (e o segundo golpe do crítico já nasce no meio do movimento),
/// `side` força o lado (+1/-1) ou 0 para alternar.
///
/// Escreve no buffer o cabeçalho `[duração, idade inicial, r, g, b, brilho, listras, lado,
/// raio interno, raio externo]` e depois `(segments+1)*2` vértices `[x, y, z, u, v]`
/// (pares interno/externo ao longo do arco). Devolve o número de vértices.
#[no_mangle]
pub extern "C" fn swipe_start(
    facing: f64,
    height: f64,
    kind: u32,
    fire: bool,
    critical: bool,
    side: f64,
    segments: usize,
) -> usize {
    let n = COUNT.with(|c| {
        let n = c.get();
        c.set(n.wrapping_add(1));
        n
    });
    let side = if side > 0. {
        1.
    } else if side < 0. {
        -1.
    } else if n % 2 == 0 {
        1.
    } else {
        -1.
    };
    let segments = segments.max(2);
    let mut count = 0;
    buffer(|b| {
        if b.len() < HEADER + (segments + 1) * 2 * STRIDE {
            return;
        }
        count = build(b, facing, height, kind, fire, critical, side, segments, jitter(n));
    });
    count
}

#[allow(clippy::too_many_arguments)]
fn build(
    b: &mut [f64],
    facing: f64,
    height: f64,
    kind: u32,
    fire: bool,
    critical: bool,
    side: f64,
    segments: usize,
    jit: f64,
) -> usize {
    let w = weapon(kind);
    let height = height.clamp(0.5, 3.5);
    let size = if critical { 1.05 } else { 1. };
    let outer = (w.hilt * height + w.blade) * size;
    // passo 3: a faixa vai do cabo (quase) até a ponta
    let inner = w.hilt * height * 0.9 + w.blade * 0.12;
    let tilt = w.tilt + (jit - 0.5) * 0.24 + if critical { 0.45 } else { 0. };
    let arc = angles(w.sweep * if critical { 0.72 } else { 1. }, critical);
    let (start, end) = arc;
    let mid = center(facing, height);
    // lâmina comum: azul gelado com núcleo branco; brasa: laranja; crítico: dourado e mais forte
    let (r, g, bl) = if fire {
        (1.0, 0.42, 0.12)
    } else if critical {
        (0.95, 0.5, 0.16)
    } else {
        (0.16, 0.48, 1.0)
    };
    let glow = w.glow * if critical { 1.25 } else { 1. };
    b[0] = w.duration * if critical { 1.15 } else { 1. };
    // o segundo golpe do crítico nasce no meio (a pausa do impacto congela ele assim)
    b[1] = if critical { w.duration * 0.2 } else { 0. };
    b[2] = r;
    b[3] = g;
    b[4] = bl;
    b[5] = glow;
    b[6] = w.stripes;
    b[7] = side;
    b[8] = inner;
    b[9] = outer;
    let verts = &mut b[HEADER..];
    for i in 0..=segments {
        let u = i as f64 / segments as f64;
        let theta = start + (end - start) * u;
        // passos 2 e 3: a borda externa segue a ponta; a interna fica perto do cabo
        let edges = [
            arc_point(facing, theta, inner, tilt, side, mid),
            tip(facing, mid, outer, arc, tilt, side, u),
        ];
        for (j, p) in edges.into_iter().enumerate() {
            let at = (i * 2 + j) * STRIDE;
            verts[at..at + 3].copy_from_slice(&p);
            verts[at + 3] = u;
            verts[at + 4] = j as f64;
        }
    }
    (segments + 1) * 2
}

fn smooth(a: f64, b: f64, x: f64) -> f64 {
    let t = ((x - a) / (b - a)).clamp(0., 1.);
    t * t * (3. - 2. * t)
}

/// Curvas de tempo (passos 4 e 5) na idade `age` (s) de um golpe de `duration` s.
/// Escreve `[cabeça, cauda, alfa, clarão]`: a máscara mostra a faixa entre a cauda e a cabeça
/// (frações de 0 a 1 ao longo do arco); alfa some no fim; clarão acende a cabeça no começo.
#[no_mangle]
pub extern "C" fn swipe_frame(age: f64, duration: f64) {
    let f = frame(age, duration);
    buffer(|b| {
        if b.len() >= 4 {
            b[..4].copy_from_slice(&f);
        }
    });
}

fn frame(age: f64, duration: f64) -> [f64; 4] {
    let duration = duration.max(0.05);
    let n = age / duration;
    if !(0. ..1.).contains(&n) {
        return [0., 0., 0., 0.];
    }
    // a cabeça acompanha a lâmina: sai logo depois do impulso, corre no meio e freia no fim
    let h = ((n - 0.05) / 0.5).clamp(0., 1.);
    let head = 1. - (1. - h).powf(2.4);
    // a cauda sai atrasada e alcança a cabeça perto do fim: a faixa encolhe até sumir
    let tail = smooth(0.16, 0.92, n).min(head);
    let alpha = smooth(0.03, 0.1, n) * (1. - smooth(0.55, 0.97, n));
    let flare = (1. - smooth(0.1, 0.5, n)) * smooth(0.04, 0.1, n);
    [head, tail, alpha, flare]
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::board::reserve;
    use std::f64::consts::PI;

    fn start(facing: f64, kind: u32, critical: bool, side: f64) -> Vec<f64> {
        let seg = 24;
        reserve(HEADER + (seg + 1) * 2 * STRIDE);
        let n = swipe_start(facing, 1.8, kind, false, critical, side, seg);
        assert_eq!(n, (seg + 1) * 2);
        let mut out = vec![];
        buffer(|b| out = b.to_vec());
        out
    }

    fn vert(b: &[f64], i: usize) -> &[f64] {
        &b[HEADER + i * STRIDE..HEADER + (i + 1) * STRIDE]
    }

    #[test]
    fn faixa_tem_uv_e_raios_certos() {
        let b = start(0., SWORD, false, 1.);
        let (inner, outer) = (b[8], b[9]);
        assert!(inner > 0.2 && inner < outer * 0.5, "{inner} {outer}");
        let c = center(0., 1.8);
        for i in 0..50 {
            let v = vert(&b, i);
            assert_eq!(v[3], (i / 2) as f64 / 24.);
            assert_eq!(v[4], (i % 2) as f64);
            let d = ((v[0] - c[0]).powi(2) + (v[1] - c[1]).powi(2) + (v[2] - c[2]).powi(2)).sqrt();
            if i % 2 == 0 {
                assert!((d - inner).abs() < 1e-9);
            } else {
                assert!(d > inner && d <= outer + 1e-9);
            }
        }
    }

    #[test]
    fn golpe_da_direita_cruza_para_a_esquerda_e_desce() {
        // olhando para +z, a direita da figura é -x
        let b = start(0., SWORD, false, 1.);
        let first = vert(&b, 1);
        let last = vert(&b, 49);
        assert!(first[0] < -0.5, "começa à direita: {first:?}");
        assert!(last[0] > 0.3, "termina à esquerda: {last:?}");
        assert!(first[1] > last[1], "desce: {first:?} {last:?}");
        // passa pela frente no meio do golpe
        let mid = (0..25).map(|i| vert(&b, i * 2 + 1)[2]).fold(f64::MIN, f64::max);
        assert!(mid > 1.0);
        // espelhado do outro lado
        let b = start(0., SWORD, false, -1.);
        assert!(vert(&b, 1)[0] > 0.5 && vert(&b, 49)[0] < -0.3);
        assert_eq!(b[7], -1.);
    }

    #[test]
    fn segue_a_direcao_de_quem_ataca() {
        // virado para +x: o golpe passa pela frente em +x
        let b = start(PI / 2., SWORD, false, 1.);
        let front = (0..25).map(|i| vert(&b, i * 2 + 1)[0]).fold(f64::MIN, f64::max);
        assert!(front > 1.0);
        let w = weapon(SWORD);
        let tip0 = tip(PI / 2., center(PI / 2., 1.8), 1.2, angles(w.sweep, false), w.tilt, 1., 0.);
        // começa do lado direito (para quem olha para +x, a direita é +z)
        assert!(tip0[2] > 0.5, "{tip0:?}");
    }

    #[test]
    fn alterna_os_lados() {
        let a = start(0., SWORD, false, 0.)[7];
        let b = start(0., SWORD, false, 0.)[7];
        assert_eq!(a, -b);
    }

    #[test]
    fn armas_e_critico_mudam_o_tamanho() {
        let dagger = start(0., DAGGER, false, 1.);
        let great = start(0., GREATSWORD, false, 1.);
        let crit = start(0., SWORD, true, 1.);
        let sword = start(0., SWORD, false, 1.);
        assert!(dagger[9] < sword[9] && sword[9] < great[9]);
        assert!(crit[9] > sword[9] && crit[5] > sword[5] && crit[1] > 0.);
        assert_eq!(sword[1], 0.);
        // machado grande desce mais na vertical que a espada
        assert!(weapon(GREATAXE).tilt > weapon(SWORD).tilt);
    }

    #[test]
    fn buffer_pequeno_nao_escreve() {
        reserve(4);
        assert_eq!(swipe_start(0., 1.8, SWORD, false, false, 1., 24), 0);
    }

    #[test]
    fn mascara_corre_e_cauda_some() {
        let d = 0.42;
        assert_eq!(frame(-0.01, d), [0.; 4]);
        assert_eq!(frame(d, d), [0.; 4]);
        let mut last = [0.; 4];
        for i in 0..100 {
            let f = frame(d * i as f64 / 100., d);
            assert!(f[0] >= last[0] && f[1] >= last[1], "a máscara só avança");
            assert!(f[1] <= f[0], "a cauda não passa da cabeça");
            assert!((0. ..=1.).contains(&f[2]));
            last = f;
        }
        assert_eq!(frame(0., d)[2], 0.);
        assert!(frame(d * 0.3, d)[2] > 0.99);
        assert!(frame(d * 0.7, d)[0] > 0.99);
        assert!(frame(d * 0.99, d)[2] < 0.01);
        assert!(frame(d * 0.05, d)[3] > frame(d * 0.5, d)[3]);
    }
}
