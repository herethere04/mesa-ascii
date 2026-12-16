//! Abertura "suculenta" de baú: antecipação (balanço e amassada), esticada, tampa batendo,
//! luz de dentro com raios girando, onda de luz no chão, estrelas que estouram e pó mágico subindo.
//! Tudo é função pura do tempo desde o início e de uma semente: o Three.js só aplica o quadro.
//!
//! Buffer escrito por `chest_frame` (tamanho em `chest_size`), coordenadas locais do baú
//! (origem no chão, no centro; y para cima; +z é a frente, onde fica a fechadura):
//! - cabeça (`HEAD` números): escala x/y/z do corpo, inclinação z e x, elevação, ângulo da tampa,
//!   brilho do ouro, escala/opacidade/giro dos raios, raio/opacidade da onda, clarão e tremor do
//!   batente (só no quadro em que a tampa bate), 1 quando a sequência terminou e o deslocamento
//!   x/z do corpo (o balanço gira sobre a quina que fica no chão, não sobre o centro);
//! - `STARS` estrelas com `STAR` números: x, y, z, tamanho (m), opacidade, giro, contorno (0..1);
//! - `DUST` faíscas com `MOTE` números: x, y, z, tamanho (m), opacidade;
//! - no fim (`LOCK_AT`), o cadeado com `LOCK` números: x, y, z, giro x/y/z, escala x/y/z e a
//!   abertura da alça (0..1). Antes da batida ele acompanha o corpo (balança, sacode, a alça abre);
//!   depois cai girando, quica duas vezes no chão e fica deitado de frente para cima.
//!
//! O saquinho tem o seu: `bag_frame` (ver mais abaixo).

use crate::board::buffer;
use std::f64::consts::TAU;

pub const HEAD: usize = 18;
pub const STARS: usize = 9;
pub const STAR: usize = 7;
pub const DUST: usize = 42;
pub const MOTE: usize = 5;
pub const LOCK: usize = 10;
const LOCK_AT: usize = HEAD + STARS * STAR + DUST * MOTE;
const SIZE: usize = LOCK_AT + LOCK;

/// Fim do balanço (passo 1) e da amassada.
const WOBBLE: f64 = 0.46;
const SQUASH: f64 = 0.62;
/// Pico da esticada: a tampa explode aberta aqui (passo 3).
pub const SLAM: f64 = 0.78;
/// Tempo da tampa para ir de fechada até o batente.
const SWING: f64 = 0.085;
/// Ângulo da tampa aberta em repouso (rad; negativo abre para trás).
pub const LID_OPEN: f64 = -1.9;
/// Quanto dura a sequência inteira (o pó e os raios somem antes disso).
pub const END: f64 = SLAM + 4.0;
/// Raios: crescem, ficam e somem devagar.
const RAYS_FADE: f64 = 2.4;
const RAYS_GONE: f64 = 3.4;
/// Quando a janela de saque aparece depois de abrir um baú fechado (s): a tampa já bateu, o
/// cadeado caiu e os raios sumiram. Até lá quem abriu fica parado vendo a animação.
pub const REVEAL: f64 = RAYS_GONE;
/// Onda de luz no chão.
const RING_LIFE: f64 = 0.6;
const RING_FROM: f64 = 0.38;
const RING_TO: f64 = 1.25;
/// Pó mágico: por quanto tempo nascem faíscas novas.
const DUST_SPAN: f64 = 1.8;
/// Gravidade leve das estrelas (flutuam um pouco antes de cair).
const GRAVITY: f64 = 3.0;

/// Número pseudoaleatório em [0, 1) a partir da semente, do índice e do canal (sem estado).
fn rand(seed: f64, i: usize, k: usize) -> f64 {
    let mut x = seed.to_bits() ^ ((i as u64) << 32 | k as u64).wrapping_mul(0x9E37_79B9_7F4A_7C15);
    x = (x ^ (x >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
    x = (x ^ (x >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
    x ^= x >> 31;
    (x >> 11) as f64 / (1u64 << 53) as f64
}

fn smooth(a: f64, b: f64, x: f64) -> f64 {
    let t = ((x - a) / (b - a)).clamp(0., 1.);
    t * t * (3. - 2. * t)
}

/// Sai passando do alvo e volta (easeOutBack).
fn back_out(x: f64) -> f64 {
    let x = x.clamp(0., 1.);
    let c = 2.2;
    1. + (c + 1.) * (x - 1.).powi(3) + c * (x - 1.).powi(2)
}

/// Mola amortecida: 1 em τ = 0, oscilando até 0.
fn spring(tau: f64, freq: f64, damp: f64) -> f64 {
    (-damp * tau).exp() * (TAU * freq * tau).cos()
}

/// Meia largura e meia profundidade da base do baú (m): as quinas onde o balanço apoia.
const HALF_W: f64 = 0.35;
const HALF_D: f64 = 0.225;

/// Corpo e tampa: (escala x, escala y, escala z, inclinação z, inclinação x, elevação, tampa,
/// deslocamento x, deslocamento z).
fn body(t: f64) -> [f64; 9] {
    let sy: f64;
    let (mut roll, mut pitch, mut lift, mut lid) = (0., 0., 0., 0.);
    if t < WOBBLE {
        // balança cada vez mais rápido e mais forte; a tampa chacoalha
        let u = t / WOBBLE;
        let phase = TAU * (6. * t + 9. * t * t);
        let amp = 0.025 + 0.075 * u * u;
        roll = amp * phase.sin();
        pitch = amp * 0.35 * (phase * 0.5 + 1.1).sin();
        sy = 1. - 0.035 * u * (phase * 2.).sin().abs();
        lid = -0.09 * u * (phase * 2.).sin().max(0.);
    } else if t < SQUASH {
        // amassa: guarda a energia
        let u = smooth(WOBBLE, SQUASH, t);
        let back = 1. - smooth(WOBBLE, WOBBLE + 0.06, t);
        roll = 0.1 * back * ((t - WOBBLE) * 60.).sin();
        sy = 1. - 0.3 * u;
    } else if t < SLAM {
        // estica para cima, alto
        let u = (t - SQUASH) / (SLAM - SQUASH);
        let e = 1. - (1. - u).powi(3);
        sy = 0.7 + 0.66 * e;
        lift = 0.1 * e;
    } else {
        // volta com quique de mola
        let tau = t - SLAM;
        sy = 1. + 0.36 * spring(tau, 3.1, 6.5);
        lift = (0.1 - 6.75 * tau * tau).max(0.);
    }
    // volume quase constante: quem encolhe na altura alarga
    let sx = 1. / sy.max(0.2).sqrt();
    if t >= SLAM {
        lid = lid_angle(t - SLAM);
    }
    // gira em torno da quina que desce, para o baú tombar sobre ela em vez de afundar no chão
    let px = -roll.signum() * HALF_W * sx;
    let pz = pitch.signum() * HALF_D * sx;
    let tx = px * (1. - roll.cos());
    let tz = pz * (1. - pitch.cos());
    let ty = HALF_W * sx * roll.sin().abs() + HALF_D * sx * pitch.sin().abs();
    [sx, sy, sx, roll, pitch, lift + ty, lid, tx, tz]
}

/// A tampa acelera até o batente, bate, quica para perto de fechar e cai de novo no batente.
fn lid_angle(tau: f64) -> f64 {
    if tau < SWING {
        let u = tau / SWING;
        return LID_OPEN * u * u;
    }
    let s = tau - SWING;
    LID_OPEN + 0.42 * (-5.5 * s).exp() * (TAU * 2.6 * s).sin().abs()
}

fn head(out: &mut [f64], t: f64, prev: f64, rich: bool) {
    let b = body(t);
    out[..7].copy_from_slice(&b[..7]);
    out[16] = b[7];
    out[17] = b[8];
    let tau = t - SLAM;
    let after = tau >= 0.;
    // ouro aceso por dentro: vaza pela fresta enquanto a tampa chacoalha, explode no batente e assenta
    out[7] = if after {
        1. + 0.9 * (-3.2 * tau).exp() * smooth(0., 0.05, tau)
    } else {
        1. - out[6] * 6.
    };
    let on = if rich { 1. } else { 0. };
    // raios: nascem com sobra, giram devagar e somem
    out[8] = if after {
        back_out((tau - 0.02) / 0.34)
    } else {
        0.
    };
    out[9] = if after {
        on * smooth(0., 0.08, tau) * (1. - smooth(RAYS_FADE, RAYS_GONE, tau))
    } else {
        0.
    };
    out[10] = if after {
        0.32 * tau + 0.9 * (1. - (-4. * tau).exp())
    } else {
        0.
    };
    // onda de luz no chão
    if after && tau < RING_LIFE {
        let u = tau / RING_LIFE;
        out[11] = RING_FROM + (RING_TO - RING_FROM) * (1. - (1. - u).powi(3));
        out[12] = (1. - u).powf(1.6) * smooth(0., 0.03, tau);
    } else {
        out[11] = 0.;
        out[12] = 0.;
    }
    // impacto só no quadro em que a tampa bate
    let hit = prev < SLAM + SWING && t >= SLAM + SWING;
    out[13] = if hit { 0.32 } else { 0. };
    out[14] = if hit { 0.24 } else { 0. };
    out[15] = if t >= END { 1. } else { 0. };
}

/// Estrelas grandes: saltam da boca do baú, giram, caem um pouco e estouram como bolhas.
fn stars(out: &mut [f64], t: f64, seed: f64, rich: bool) {
    for (i, s) in out.chunks_exact_mut(STAR).enumerate() {
        s.fill(0.);
        let born = SLAM + 0.04 + i as f64 * 0.03;
        let life = 0.85 + 0.45 * rand(seed, i, 0);
        let age = t - born;
        if !rich || age < 0. || age > life {
            continue;
        }
        // leque para cima e para os lados, mais para a frente e para trás do que para dentro da tampa
        let around = (i as f64 / STARS as f64 + 0.3 * rand(seed, i, 1)) * TAU;
        let out_speed = 0.9 + 0.7 * rand(seed, i, 2);
        let up = 1.6 + 0.7 * rand(seed, i, 3);
        let (vx, vz) = (
            around.cos() * out_speed * 1.2,
            around.sin() * out_speed * 0.8 + 0.25,
        );
        let drag = (1. - (-2.2 * age).exp()) / 2.2;
        s[0] = vx * drag;
        s[1] = 0.42 + up * age - 0.5 * GRAVITY * age * age;
        s[2] = vz * drag;
        let pop = smooth(life - 0.2, life, age);
        let size = 0.075 + 0.04 * rand(seed, i, 4);
        s[3] = size * back_out(age / 0.16) * (1. + 0.7 * pop);
        s[4] = (1. - pop) * smooth(0., 0.04, age);
        s[5] = (rand(seed, i, 5) - 0.5) * 1.2 + (rand(seed, i, 6) - 0.5) * 6. * age;
        s[6] = smooth(life - 0.3, life - 0.08, age);
    }
}

/// Pó mágico: faíscas pequenas que sobem flutuando, balançam e piscam.
fn dust(out: &mut [f64], t: f64, seed: f64, rich: bool) {
    for (i, m) in out.chunks_exact_mut(MOTE).enumerate() {
        m.fill(0.);
        let k = i as f64 / DUST as f64;
        // a primeira leva sai junto com o batente; as outras vão nascendo
        let burst = i % 3 == 0 && k < 0.5;
        let born = SLAM
            + if burst {
                0.03 + 0.1 * rand(seed, i, 0)
            } else {
                0.1 + k * DUST_SPAN + 0.2 * rand(seed, i, 0)
            };
        let life = 1.2 + 0.7 * rand(seed, i, 1);
        let age = t - born;
        if age < 0. || age > life {
            continue;
        }
        let x0 = (rand(seed, i, 2) - 0.5) * 0.56;
        let z0 = (rand(seed, i, 3) - 0.5) * 0.3;
        let rise = if burst {
            1.0 + 0.6 * rand(seed, i, 4)
        } else {
            0.35 + 0.35 * rand(seed, i, 4)
        };
        let slow = (1. - (-1.6 * age).exp()) / 1.6;
        let sway = rand(seed, i, 5) * TAU;
        m[0] = x0 * (1. + 0.9 * age) + 0.09 * (age * 2.3 + sway).sin();
        m[1] = 0.4 + rise * if burst { slow } else { age } + 0.12 * age;
        m[2] = z0 * (1. + 0.7 * age) + 0.07 * (age * 1.9 + sway * 1.7).cos();
        m[3] = 0.022 + 0.026 * rand(seed, i, 6);
        let twinkle = 0.6 + 0.4 * (age * (11. + 9. * rand(seed, i, 7)) + sway).sin();
        let fade = smooth(0., 0.12, age) * (1. - smooth(life * 0.55, life, age));
        m[4] = fade * twinkle * if rich { 1. } else { 0.45 };
    }
}

/// Onde o cadeado fica pendurado no baú fechado (x, y, z; o centro do corpo dele).
const LOCK_REST: [f64; 3] = [0., 0.27, 0.275];
/// Altura do centro do cadeado deitado no chão.
const LOCK_FLOOR: f64 = 0.022;
/// Tempo em que o giro da queda termina (o cadeado já está de frente para cima).
const LOCK_SPIN: f64 = 0.62;

/// Posição, giro (x, y, z), escala (x, y, z) e abertura da alça do cadeado em `t` (coordenadas do baú).
/// `t < 0` devolve o baú fechado e parado.
fn lock(t: f64) -> [f64; 10] {
    if t < 0. {
        return [LOCK_REST[0], LOCK_REST[1], LOCK_REST[2], 0., 0., 0., 1., 1., 1., 0.];
    }
    // acompanha o corpo (escala, depois giro z, depois x, depois deslocamento) até soltar
    let follow = |tt: f64| -> [f64; 10] {
        let b = body(tt.min(SLAM));
        let (sx, sy, sz, roll, pitch) = (b[0], b[1], b[2], b[3], b[4]);
        let (x, y, z) = (LOCK_REST[0] * sx, LOCK_REST[1] * sy, LOCK_REST[2] * sz);
        let (x1, y1) = (x * roll.cos() - y * roll.sin(), x * roll.sin() + y * roll.cos());
        let (y2, z2) = (y1 * pitch.cos() - z * pitch.sin(), y1 * pitch.sin() + z * pitch.cos());
        // pendurado na argola: balança mais que a tampa enquanto o baú chacoalha
        let u = (tt / WOBBLE).min(1.);
        let swing = 0.4 * u * (TAU * (9. * tt + 11. * tt * tt)).sin() * (1. - smooth(SQUASH, SLAM, tt));
        let open = smooth(SLAM - 0.2, SLAM - 0.03, tt);
        [x1 + b[7], y2 + b[5], z2 + b[8], pitch + swing, 0., roll, sx, sy, sz, open]
    };
    if t < SLAM {
        return follow(t);
    }
    let a = follow(SLAM);
    let tau = t - SLAM;
    // voa para frente e para cima, desacelerando no ar
    let drag = (1. - (-2.5 * tau).exp()) / 2.5;
    let x = a[0] + 0.12 * drag;
    let z = a[2] + 0.42 * drag;
    // altura: queda livre com quique (cada quique perde boa parte da energia)
    let (mut t0, mut y0, mut vy) = (0., a[1], 1.7);
    let mut y = LOCK_FLOOR;
    for _ in 0..5 {
        let air = (vy + (vy * vy + 19.6 * (y0 - LOCK_FLOOR)).sqrt()) / 9.8;
        if tau < t0 + air {
            let s = tau - t0;
            y = y0 + vy * s - 4.9 * s * s;
            break;
        }
        vy = (vy - 9.8 * air) * -0.36;
        t0 += air;
        y0 = LOCK_FLOOR;
        if vy < 0.25 {
            break;
        }
    }
    // gira para frente até cair de frente para cima (de costas para o chão), e se acomoda de lado
    let k = smooth(0., LOCK_SPIN, tau);
    let rx = a[3] + (1.5 * std::f64::consts::PI - a[3]) * k;
    let rz = a[5] + (0.55 - a[5]) * k;
    let shrink = (-18. * tau).exp();
    let sc = |v: f64| 1. + (v - 1.) * shrink;
    [x, y, z, rx, 0., rz, sc(a[6]), sc(a[7]), sc(a[8]), 1.]
}

/// Quadro da abertura em `t` segundos desde o início (`prev` é o tempo do quadro anterior,
/// para o impacto da batida sair uma única vez). `rich`: há tesouro dentro (sem ele, não há
/// raios nem estrelas). Escreve o buffer descrito no topo; devolve 1 quando acabou.
#[no_mangle]
pub extern "C" fn chest_frame(t: f64, prev: f64, seed: f64, rich: bool) -> usize {
    let mut done = 0;
    buffer(|b| {
        if b.len() < SIZE {
            return;
        }
        let (h, rest) = b.split_at_mut(HEAD);
        let (s, d) = rest.split_at_mut(STARS * STAR);
        head(h, t, prev, rich);
        stars(s, t, seed, rich);
        let (d, l) = d.split_at_mut(DUST * MOTE);
        dust(d, t, seed, rich);
        l[..LOCK].copy_from_slice(&lock(t));
        done = h[15] as usize;
    });
    done
}

/// Tamanho do buffer de `chest_frame` e as contagens: [total, cabeça, estrelas, números por
/// estrela, faíscas, números por faísca, ângulo da tampa aberta, duração, início do cadeado].
#[no_mangle]
pub extern "C" fn chest_layout() {
    buffer(|b| {
        let layout = [
            SIZE as f64,
            HEAD as f64,
            STARS as f64,
            STAR as f64,
            DUST as f64,
            MOTE as f64,
            LID_OPEN,
            END,
            LOCK_AT as f64,
        ];
        let n = layout.len().min(b.len());
        b[..n].copy_from_slice(&layout[..n]);
    });
}

// ---------------------------------------------------------------------------------------------
// Saquinho: versão menor do efeito. Amassa, estica, a boca se abre (o cordão afrouxa e desce),
// sai brilho, poeira e estrelinhas menores que as do baú (mais, se houver tesouro dentro).
//
// Buffer de `bag_frame` (tamanho em `bag_layout`), coordenadas locais do saquinho (origem no
// chão, no centro; y para cima):
// - cabeça (`BAG_HEAD`): escala x/y/z do corpo, elevação, escala radial e em y da boca, escala do
//   cordão, descida do cordão (m), clarão da boca (0..1), 1 quando a sequência terminou;
// - `BAG_STARS` estrelas (`STAR` números) e `BAG_DUST` faíscas (`MOTE` números), como no baú.

pub const BAG_HEAD: usize = 8;
pub const BAG_STARS: usize = 4;
pub const BAG_DUST: usize = 18;
const BAG_SIZE: usize = BAG_HEAD + BAG_STARS * STAR + BAG_DUST * MOTE;
/// Fim da amassada e momento em que a boca estoura.
const BAG_SQUASH: f64 = 0.14;
const BAG_POP: f64 = 0.3;
pub const BAG_END: f64 = BAG_POP + 2.9;
/// Boca e cordão com o saquinho aberto em repouso: (raio, altura, cordão, descida do cordão).
const BAG_OPEN: [f64; 4] = [1.35, 0.9, 1.45, 0.03];
/// Altura da boca (m) de onde saem as partículas.
const BAG_MOUTH_Y: f64 = 0.27;

fn bag_head(out: &mut [f64], t: f64, open_rest: bool) {
    let (sy, lift, k);
    if t < 0. {
        // parado: fechado (ou aberto em repouso, se `open_rest`)
        (sy, lift, k) = (1., 0., if open_rest { 1. } else { 0. });
    } else if t < BAG_SQUASH {
        sy = 1. - 0.24 * smooth(0., BAG_SQUASH, t);
        lift = 0.;
        k = 0.;
    } else if t < BAG_POP {
        let u = (t - BAG_SQUASH) / (BAG_POP - BAG_SQUASH);
        let e = 1. - (1. - u).powi(3);
        sy = 0.76 + 0.48 * e;
        lift = 0.06 * e;
        k = smooth(0., 1., u) * 0.8;
    } else {
        let tau = t - BAG_POP;
        sy = 1. + 0.24 * spring(tau, 3.4, 7.);
        lift = (0.06 - 5. * tau * tau).max(0.);
        // a boca passa do ponto e assenta
        k = 1. + 0.28 * spring(tau, 3., 5.) - 0.2 * (1. - smooth(0., 0.15, tau));
    }
    let sx = 1. / sy.max(0.3).sqrt();
    out[0] = sx;
    out[1] = sy;
    out[2] = sx;
    out[3] = lift;
    out[4] = 1. + (BAG_OPEN[0] - 1.) * k;
    out[5] = 1. + (BAG_OPEN[1] - 1.) * k;
    out[6] = 1. + (BAG_OPEN[2] - 1.) * k;
    out[7] = BAG_OPEN[3] * k;
}

fn bag_stars(out: &mut [f64], t: f64, seed: f64, rich: bool) {
    for (i, s) in out.chunks_exact_mut(STAR).enumerate() {
        s.fill(0.);
        let born = BAG_POP + 0.02 + i as f64 * 0.045;
        let life = 0.55 + 0.3 * rand(seed, i, 0);
        let age = t - born;
        if !rich || age < 0. || age > life {
            continue;
        }
        let around = (i as f64 / BAG_STARS as f64 + 0.25 * rand(seed, i, 1)) * TAU;
        let out_speed = 0.28 + 0.22 * rand(seed, i, 2);
        let up = 0.95 + 0.4 * rand(seed, i, 3);
        let drag = (1. - (-2.4 * age).exp()) / 2.4;
        s[0] = around.cos() * out_speed * drag;
        s[1] = BAG_MOUTH_Y + up * age - 0.5 * 2.6 * age * age;
        s[2] = around.sin() * out_speed * drag;
        let pop = smooth(life - 0.15, life, age);
        let size = 0.03 + 0.016 * rand(seed, i, 4);
        s[3] = size * back_out(age / 0.14) * (1. + 0.6 * pop);
        s[4] = (1. - pop) * smooth(0., 0.04, age);
        s[5] = (rand(seed, i, 5) - 0.5) * 1.2 + (rand(seed, i, 6) - 0.5) * 6. * age;
        s[6] = smooth(life - 0.25, life - 0.06, age);
    }
}

fn bag_dust(out: &mut [f64], t: f64, seed: f64, rich: bool) {
    for (i, m) in out.chunks_exact_mut(MOTE).enumerate() {
        m.fill(0.);
        let k = i as f64 / BAG_DUST as f64;
        let burst = i % 2 == 0 && k < 0.6;
        let born = BAG_POP
            + if burst {
                0.02 + 0.08 * rand(seed, i, 0)
            } else {
                0.1 + k * 1.1 + 0.15 * rand(seed, i, 0)
            };
        let life = 0.9 + 0.5 * rand(seed, i, 1);
        let age = t - born;
        if age < 0. || age > life {
            continue;
        }
        let a = rand(seed, i, 2) * TAU;
        let r = 0.03 * rand(seed, i, 3);
        let rise = if burst { 0.5 + 0.3 * rand(seed, i, 4) } else { 0.2 + 0.2 * rand(seed, i, 4) };
        let slow = (1. - (-1.8 * age).exp()) / 1.8;
        let sway = rand(seed, i, 5) * TAU;
        m[0] = a.cos() * (r + 0.05 * slow) + 0.04 * (age * 2.1 + sway).sin();
        m[1] = BAG_MOUTH_Y + rise * if burst { slow } else { age } + 0.05 * age;
        m[2] = a.sin() * (r + 0.05 * slow) + 0.04 * (age * 1.7 + sway * 1.7).cos();
        m[3] = 0.014 + 0.014 * rand(seed, i, 6);
        let twinkle = 0.6 + 0.4 * (age * (11. + 9. * rand(seed, i, 7)) + sway).sin();
        let fade = smooth(0., 0.1, age) * (1. - smooth(life * 0.5, life, age));
        m[4] = fade * twinkle * if rich { 1. } else { 0.4 };
    }
}

/// Quadro do saquinho abrindo em `t` segundos desde o início. `t < 0` devolve o repouso:
/// fechado, ou de boca aberta se `open_rest`. Escreve o buffer descrito acima; devolve 1 no fim.
#[no_mangle]
pub extern "C" fn bag_frame(t: f64, seed: f64, rich: bool, open_rest: bool) -> usize {
    let mut done = 0;
    buffer(|b| {
        if b.len() < BAG_SIZE {
            return;
        }
        let (h, rest) = b.split_at_mut(BAG_HEAD);
        let (s, d) = rest.split_at_mut(BAG_STARS * STAR);
        let end = t >= BAG_END;
        bag_head(h, if end { -1. } else { t }, open_rest || end);
        bag_stars(s, t, seed, rich);
        bag_dust(&mut d[..BAG_DUST * MOTE], t, seed, rich);
        done = end as usize;
    });
    done
}

/// [tamanho, cabeça, estrelas, números por estrela, faíscas, números por faísca, duração].
#[no_mangle]
pub extern "C" fn bag_layout() {
    buffer(|b| {
        let layout = [
            BAG_SIZE as f64,
            BAG_HEAD as f64,
            BAG_STARS as f64,
            STAR as f64,
            BAG_DUST as f64,
            MOTE as f64,
            BAG_END,
        ];
        let n = layout.len().min(b.len());
        b[..n].copy_from_slice(&layout[..n]);
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::board::reserve;

    fn frame(t: f64, prev: f64, rich: bool) -> (usize, Vec<f64>) {
        reserve(SIZE);
        let done = chest_frame(t, prev, 0.4321, rich);
        let mut out = vec![];
        buffer(|b| out = b.to_vec());
        (done, out)
    }

    #[test]
    fn closed_at_start_open_at_end() {
        let (_, a) = frame(0., 0., true);
        assert!((a[1] - 1.).abs() < 1e-9 && a[6] == 0.);
        assert_eq!(a[9], 0.);
        let (done, z) = frame(END + 0.1, END, true);
        assert_eq!(done, 1);
        assert!((z[6] - LID_OPEN).abs() < 1e-3, "tampa em repouso {}", z[6]);
        assert!((z[1] - 1.).abs() < 1e-3 && z[5] == 0.);
        assert_eq!(z[9], 0.);
        assert!(
            z[HEAD..LOCK_AT].iter().all(|v| *v == 0.),
            "partículas apagadas no fim"
        );
    }

    #[test]
    fn squash_then_stretch_then_settle() {
        let squash = frame(SQUASH - 0.001, 0., true).1;
        assert!(squash[1] < 0.75 && squash[0] > 1.1, "amassa e alarga");
        let tall = frame(SLAM - 0.001, 0., true).1;
        assert!(
            tall[1] > 1.3 && tall[0] < 0.9 && tall[5] > 0.05,
            "estica e sobe"
        );
        let later = frame(SLAM + 1.5, 0., true).1;
        assert!((later[1] - 1.).abs() < 0.01);
        // o balanço cresce: mais inclinação no fim do passo 1 do que no começo
        let peak = |a: f64, b: f64| {
            (0..60)
                .map(|i| frame(a + (b - a) * i as f64 / 60., 0., true).1[3].abs())
                .fold(0., f64::max)
        };
        assert!(peak(0.3, WOBBLE) > peak(0., 0.15) * 1.5);
    }

    #[test]
    fn wobble_rocks_on_the_edge() {
        for i in 1..60 {
            let b = body(WOBBLE * i as f64 / 60.);
            // a quina de baixo do lado que desce continua no chão (y = 0)
            let (roll, px) = (b[3], -b[3].signum() * HALF_W * b[0]);
            let y = px * roll.sin() + b[5] - HALF_D * b[0] * b[4].sin().abs();
            assert!(y.abs() < 1e-9, "quina em {y}");
            assert!(b[5] >= 0.);
        }
        assert_eq!(body(END)[7], 0.);
    }

    #[test]
    fn lid_slams_bounces_and_rests() {
        assert!(
            (lid_angle(SWING) - LID_OPEN).abs() < 1e-9,
            "chega ao batente"
        );
        let mut min = 0f64;
        let mut max = LID_OPEN;
        for i in 0..200 {
            let a = lid_angle(SWING + i as f64 * 0.005);
            min = min.min(a);
            max = max.max(a);
        }
        assert!(min >= LID_OPEN - 1e-9, "nunca passa do batente");
        assert!(max > LID_OPEN + 0.2, "quica de volta");
    }

    #[test]
    fn slam_impact_fires_once() {
        let step = 1. / 60.;
        let mut hits = 0;
        let mut prev = 0.;
        let mut t = 0.;
        while t < END {
            t += step;
            let (_, b) = frame(t, prev, true);
            if b[13] > 0. {
                hits += 1;
                assert!(b[14] > 0.);
            }
            prev = t;
        }
        assert_eq!(hits, 1);
    }

    #[test]
    fn light_ring_stars_and_dust() {
        let (_, b) = frame(SLAM + 0.3, SLAM + 0.29, true);
        assert!(b[7] > 1.1, "ouro brilha forte logo depois do batente");
        assert!(b[8] > 0.9 && b[9] > 0.9, "raios acesos");
        assert!(b[11] > RING_FROM && b[12] > 0., "onda espalhando");
        let star = &b[HEAD..HEAD + STARS * STAR];
        let lit = star.chunks_exact(STAR).filter(|s| s[4] > 0.).count();
        assert!(lit >= STARS - 1, "estrelas no ar: {lit}");
        assert!(star.chunks_exact(STAR).all(|s| s[4] == 0. || s[1] > 0.4));
        let motes = &b[HEAD + STARS * STAR..];
        assert!(motes.chunks_exact(MOTE).any(|m| m[4] > 0.));
        // o pó continua subindo depois das estrelas
        let (_, late) = frame(SLAM + 2.0, SLAM + 1.99, true);
        assert!(late[HEAD..HEAD + STARS * STAR].iter().all(|v| *v == 0.));
        assert!(
            late[HEAD + STARS * STAR..]
                .chunks_exact(MOTE)
                .filter(|m| m[4] > 0.)
                .count()
                > 5
        );
        // a onda já passou
        assert_eq!(late[12], 0.);
    }

    #[test]
    fn empty_chest_has_no_rays_or_stars() {
        let (_, b) = frame(SLAM + 0.3, SLAM + 0.29, false);
        assert_eq!(b[9], 0.);
        assert!(b[HEAD..HEAD + STARS * STAR].iter().all(|v| *v == 0.));
        assert!(b[12] > 0., "a onda acontece mesmo vazio");
    }

    #[test]
    fn deterministic_and_bounded_random() {
        for i in 0..500 {
            let r = rand(0.77, i, i % 7);
            assert!((0. ..1.).contains(&r));
        }
        let a = frame(SLAM + 0.5, SLAM + 0.49, true).1;
        let b = frame(SLAM + 0.5, SLAM + 0.49, true).1;
        assert_eq!(a, b);
    }

    #[test]
    fn layout_matches() {
        reserve(9);
        chest_layout();
        buffer(|b| {
            assert_eq!(b[0] as usize, SIZE);
            assert_eq!(b[6], LID_OPEN);
        });
    }

    #[test]
    fn lock_hangs_then_falls_bounces_and_rests() {
        assert_eq!(lock(-1.)[1], LOCK_REST[1]);
        // antes da batida: pendurado perto da frente do baú, alça se abrindo
        let pre = lock(SLAM - 0.01);
        assert!(pre[9] > 0.8, "alça abre antes de soltar");
        assert!(pre[1] > 0.3, "ainda no ar junto do baú");
        // depois: sobe um pouco, cai, quica e fica deitado de frente para cima
        let mut max_y = 0f64;
        let mut floor_hits = 0;
        let mut was_air = false;
        for i in 0..400 {
            let l = lock(SLAM + i as f64 * 0.005);
            max_y = max_y.max(l[1]);
            assert!(l[1] >= LOCK_FLOOR - 1e-9, "não afunda no chão: {}", l[1]);
            let air = l[1] > LOCK_FLOOR + 0.01;
            if was_air && !air {
                floor_hits += 1;
            }
            was_air = air;
        }
        assert!(max_y > pre[1], "o tranco joga para cima");
        assert!(floor_hits >= 2, "quica no chão: {floor_hits}");
        let end = lock(END);
        assert!((end[1] - LOCK_FLOOR).abs() < 1e-6);
        assert!((end[3] - 1.5 * std::f64::consts::PI).abs() < 1e-6);
        assert!((end[6] - 1.).abs() < 1e-6 && end[9] == 1.);
        assert!(end[2] > 0.3 && end[2] < 0.5, "cai dentro do quadrado, à frente: {}", end[2]);
    }

    fn bag(t: f64, rich: bool) -> (usize, Vec<f64>) {
        reserve(BAG_SIZE);
        let done = bag_frame(t, 0.31, rich, false);
        let mut out = vec![];
        buffer(|b| out = b.to_vec());
        (done, out)
    }

    #[test]
    fn bag_squashes_opens_and_rests_open() {
        let (_, closed) = bag(-1., true);
        assert!(closed[1] == 1. && closed[4] == 1. && closed[7] == 0.);
        let sq = bag(BAG_SQUASH - 0.001, true).1;
        assert!(sq[1] < 0.8 && sq[0] > 1.1);
        let tall = bag(BAG_POP - 0.001, true).1;
        assert!(tall[1] > 1.15 && tall[3] > 0.04);
        let (done, end) = bag(BAG_END + 0.1, true);
        assert_eq!(done, 1);
        assert!((end[4] - BAG_OPEN[0]).abs() < 1e-9 && (end[6] - BAG_OPEN[2]).abs() < 1e-9);
        assert!(end[BAG_HEAD..].iter().all(|v| *v == 0.), "partículas apagadas no fim");
    }

    #[test]
    fn bag_sparkles_scale_with_treasure() {
        let rich = bag(BAG_POP + 0.2, true).1;
        let poor = bag(BAG_POP + 0.2, false).1;
        let stars = |b: &[f64]| b[BAG_HEAD..BAG_HEAD + BAG_STARS * STAR].chunks_exact(STAR).filter(|s| s[4] > 0.).count();
        assert!(stars(&rich) >= 3 && stars(&poor) == 0);
        let dust = |b: &[f64]| b[BAG_HEAD + BAG_STARS * STAR..].chunks_exact(MOTE).map(|m| m[4]).sum::<f64>();
        assert!(dust(&rich) > dust(&poor) && dust(&poor) > 0.);
        // estrelinhas menores que as do baú
        let big = bag(BAG_POP + 0.3, true).1;
        assert!(big[BAG_HEAD..BAG_HEAD + BAG_STARS * STAR].chunks_exact(STAR).all(|s| s[3] < 0.08));
    }
}
