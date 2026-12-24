//! Animação das figuras de Baróvia que não têm corpo de gente: lobos, corvo, rato, gárgula, caveira
//! flamejante e a cauda do espectro. Os humanoides usam as curvas de `motion.rs` e `strike.rs`.
//!
//! `beast_pose` devolve no buffer: altura extra, altura e giro do corpo (o osso `Body`) e depois
//! três rotações por osso, na ordem do arquivo da figura (`barovia/rig`). Eixos da miniatura: +z é
//! a frente, então rotação x negativa leva a pata para a frente e o focinho para cima.
use crate::board::reply;
use std::f64::consts::{PI, TAU};

const BONES: usize = 12;
/// Tamanho da saída: altura + 3 rotações por osso.
pub const LEN: usize = 1 + BONES * 3;

struct Pose([f64; LEN]);
impl Pose {
    fn set(&mut self, bone: usize, x: f64, y: f64, z: f64) {
        let at = 1 + bone * 3;
        self.0[at] = x;
        self.0[at + 1] = y;
        self.0[at + 2] = z;
    }
}

/// Entrada de cada quadro (os mesmos números de `sample_pose`).
struct In {
    t: f64,
    /// 0 parado, 1 andando.
    w: f64,
    /// Passada, em voltas.
    phase: f64,
    seed: f64,
    /// Força do ataque (0 no começo e no fim, 1 no meio) e quanto dele já passou.
    slash: f64,
    swing: f64,
    magic: f64,
    hit: f64,
}

fn pose_of(kind: u32, i: &In) -> Pose {
    let mut p = Pose([0.; LEN]);
    let &In { t, w, phase, seed, slash, swing, magic, hit } = i;
    let s = seed * TAU;
    let breath = (t * 2.1 + s).sin();
    let still = 1. - w;
    let look = still * 0.22 * (t * 0.6 + s).sin();
    let step = |offset: f64| ((phase + offset) * TAU).sin();
    // a perna dobra enquanto vai para a frente
    let fold = |offset: f64| ((phase + offset) * TAU).cos().max(0.) * w;
    // recuo antes do bote, depois a cabeça desce sobre o alvo
    let windup = (PI * (swing * 2.).min(1.)).sin() * slash.min(1.);
    let snap = if swing > 0.35 { slash } else { 0. };
    match kind {
        // lobos: trote com patas em diagonal, bote e uivo
        0 => {
            let rear = 0.2 * windup + 0.16 * magic;
            p.0[0] = 0.035 * w * ((phase * TAU * 2.).sin()).abs() + 0.05 * slash;
            p.set(0, -rear + 0.05 * snap + 0.012 * breath * still, 0., 0.13 * hit);
            p.set(1, 0.05 * breath * still - 0.25 * windup + 0.38 * snap - 0.75 * magic + 0.09 * step(0.25) * w, look, -0.3 * hit);
            for (bone, off, front) in [(2, 0.5, true), (4, 0., true), (6, 0., false), (8, 0.5, false)] {
                let reach = if front { -0.75 * windup } else { 0.3 * snap };
                p.set(bone, -0.46 * step(off) * w + rear + reach, 0., 0.);
                let bend = 0.75 * fold(off) + 0.7 * windup;
                p.set(bone + 1, if front { bend } else { -0.55 * fold(off) - 0.2 * snap }, 0., 0.);
            }
            let wag = (t * 2.3 + s).sin();
            p.set(10, -0.3 * w - 0.25 * slash + 0.05 * breath, 0., 0.16 * wag);
            p.set(11, -0.2 * w, 0., 0.2 * (t * 2.3 + s - 0.8).sin());
        }
        // corvo: anda aos pulos, vira a cabeça de estalo, abre as asas para bicar
        1 => {
            let hop = ((phase * TAU).sin()).abs() * w;
            let flap = (t * 26.).sin();
            let ruffle = still * ((t * 0.37 + seed).fract() * 14. - 12.5).clamp(0., 1.) * (t * 30.).sin().abs() * 0.3;
            let open = (0.35 * hop + (0.95 + 0.35 * flap) * slash + (0.8 + 0.3 * flap) * magic + 0.7 * hit + ruffle).min(1.5);
            let peck = -0.25 * windup + 0.6 * snap;
            p.0[0] = 0.16 * hop + 0.12 * slash;
            p.set(0, peck + 0.08 * w - 0.2 * magic, 0., 0.12 * hit);
            p.set(1, 0.4 * peck + 0.05 * breath, still * 0.55 * ((t * 0.9 + s).sin() * 5.).tanh(), still * 0.12 * ((t * 0.53 + s).sin() * 6.).tanh());
            for bone in [2, 4] {
                p.set(bone, -peck * 0.8 - 0.35 * hop, 0., 0.);
                p.set(bone + 1, 0.5 * hop, 0., 0.);
            }
            p.set(6, 0., 0.25 * open, -open);
            p.set(7, 0., -0.25 * open, open);
            p.set(8, 0.08 * breath - 0.3 * slash - 0.2 * hop, 0., 0.);
        }
        // rato em pé: passinhos, focinho farejando, arranha com as duas patas
        2 => {
            p.0[0] = 0.05 * w * ((phase * TAU).sin()).abs();
            p.set(0, 0.16 * w - 0.16 * windup + 0.42 * snap + 0.02 * breath - 0.2 * magic, 0.08 * step(0.) * w, 0.06 * step(0.) * w + 0.2 * hit);
            p.set(1, -0.1 * w + 0.045 * (t * 9.).sin() * still + 0.2 * snap - 0.3 * magic, look * 1.3, 0.);
            for (bone, off, k) in [(2, 0., 1.), (4, 0.5, 0.75)] {
                p.set(bone, 0.16 * step(off) * w + 0.05 * breath - 1.05 * k * slash - 0.8 * magic - 0.4 * hit, 0., 0.);
                p.set(bone + 1, 0.07 * (t * 5. + off * 4.).sin() * still + 0.35 * snap, 0., 0.);
            }
            for (bone, off) in [(6, 0.), (8, 0.5)] {
                p.set(bone, -0.5 * step(off) * w, 0., 0.);
                p.set(bone + 1, 0.5 * step(off) * w + 0.35 * fold(off), 0., 0.);
            }
            p.set(10, 0., 0.22 * (t * 1.6 + s).sin() + 0.2 * step(0.) * w, 0.);
            p.set(11, 0., 0.35 * (t * 1.6 + s - 1.).sin(), 0.);
        }
        // gárgula agachada: anda de quatro, abre as asas e golpeia com a garra direita
        3 => {
            let spread = 0.05 * breath + 0.1 * w * step(0.).abs() + 0.5 * slash + 0.6 * magic + 0.25 * hit;
            p.0[0] = 0.03 * w * ((phase * TAU * 2.).sin()).abs();
            p.set(0, -0.32 * windup + 0.18 * snap - 0.22 * magic + 0.015 * breath, 0.07 * step(0.) * w - 0.2 * windup + 0.25 * snap, 0.1 * hit);
            p.set(1, 0.2 * snap - 0.25 * magic + 0.03 * breath, look, 0.);
            p.set(2, -0.34 * step(0.) * w - 1.35 * windup - 0.55 * snap - 0.3 * hit, 0., 0.);
            p.set(3, 0.4 * fold(0.) - 0.3 * windup, 0., 0.);
            p.set(4, -0.34 * step(0.5) * w + 0.2 * windup - 0.3 * hit, 0., 0.);
            p.set(5, 0.4 * fold(0.5), 0., 0.);
            for (bone, off) in [(6, 0.5), (8, 0.)] {
                p.set(bone, -0.26 * step(off) * w, 0., 0.);
                p.set(bone + 1, 0.26 * step(off) * w + 0.2 * fold(off), 0., 0.);
            }
            p.set(10, 0., 0.55 * spread, -0.45 * spread);
            p.set(11, 0., -0.55 * spread, 0.45 * spread);
        }
        // caveira flamejante: paira, inclina-se ao voar e dá cabeçada
        4 => {
            p.0[0] = 0.1 + 0.09 * (t * 1.7 + s).sin() + 0.15 * magic;
            let nod = 0.24 * w - 0.45 * windup + 0.6 * snap - 0.3 * magic - 0.4 * hit;
            p.set(0, nod + 0.05 * (t * 1.3 + s).sin(), look * 1.6, 0.07 * (t * 1.1 + s).sin() + 0.1 * hit * (t * 40.).sin());
            p.set(1, 0.04 * (t * 21.).sin() * magic, 0., 0.);
            p.set(2, 0.1 * (t * 3.1 + s).sin() + 0.4 * w, 0., 0.16 * (t * 2.6 + s).sin());
            p.set(3, 0.16 * (t * 3.1 + s - 1.1).sin() + 0.3 * w, 0., 0.28 * (t * 2.6 + s - 1.2).sin());
            p.set(4, 0.16 * (t * 7.3).sin() - 0.4 * w, 0., 0.18 * (t * 5.9 + 1.).sin());
        }
        // espectro: só a cauda de névoa (coxa e joelho dos dois lados) e a altura
        _ => {
            p.0[0] = 0.07 + 0.045 * (t * 1.5 + s).sin();
            let drift = 0.32 * w + 0.07 * (t * 1.3 + s).sin();
            let sway = 0.09 * (t * 1.1 + s).sin();
            for bone in [0, 2] {
                p.set(bone, drift, 0., sway);
                p.set(bone + 1, drift * 0.8 + 0.08 * (t * 1.3 + s - 1.).sin(), 0., sway * 1.3);
            }
        }
    }
    p
}

#[no_mangle]
pub extern "C" fn beast_pose(
    kind: u32,
    t: f64,
    weight: f64,
    phase: f64,
    seed: f64,
    attack: f64,
    cast: f64,
    hit: f64,
) {
    let swing = 1. - attack.clamp(0., 1.);
    let input = In {
        t,
        w: weight,
        phase,
        seed,
        slash: (PI * swing).sin().max(0.),
        swing,
        magic: (cast * 4.5).clamp(0., 1.),
        hit,
    };
    let pose = pose_of(kind, &input);
    reply(&pose.0);
}

#[cfg(test)]
mod tests {
    use super::*;

    fn at(kind: u32, t: f64, w: f64, phase: f64, attack: f64, cast: f64, hit: f64) -> [f64; LEN] {
        let swing = 1. - attack;
        let slash = (PI * swing).sin().max(0.);
        pose_of(kind, &In { t, w, phase, seed: 0.3, slash, swing, magic: (cast * 4.5).min(1.), hit }).0
    }

    #[test]
    fn anda_so_quando_anda() {
        for kind in 0..4 {
            let (a, b) = (at(kind, 1., 0., 0.1, 0., 0., 0.), at(kind, 1., 0., 0.4, 0., 0., 0.));
            assert_eq!(a, b, "parado, a passada não mexe ({kind})");
            let c = at(kind, 1., 1., 0.4, 0., 0., 0.);
            assert!(a.iter().zip(&c).any(|(x, y)| (x - y).abs() > 0.1), "andando, mexe ({kind})");
        }
    }

    /// Corvo, caveira e espectro leem menos ossos: a leitura deles encolhe a área de troca, e o bicho
    /// seguinte do mesmo quadro precisa caber assim mesmo (duas figuras dessas travavam a mesa).
    #[test]
    fn varios_bichos_no_mesmo_quadro() {
        for bones in [0, 4, 5, 9, 12] {
            crate::board::reserve(1 + bones * 3);
            for kind in 0..6 {
                beast_pose(kind, 1., 0.5, 0.2, 0.3, 0.4, 0., 0.);
                crate::board::buffer(|b| assert_eq!(b.len(), LEN));
                crate::board::reserve(1 + bones * 3);
            }
        }
    }

    #[test]
    fn sem_saltos_nem_exageros() {
        for kind in 0..6 {
            // passada fecha a volta sem tranco
            let (a, b) = (at(kind, 2., 1., 0., 0., 0., 0.), at(kind, 2., 1., 1., 0., 0., 0.));
            assert!(a.iter().zip(&b).all(|(x, y)| (x - y).abs() < 1e-9));
            // ataque começa e termina no repouso
            let rest = at(kind, 2., 0., 0., 0., 0., 0.);
            let start = at(kind, 2., 0., 0., 1., 0., 0.);
            assert!(rest.iter().zip(&start).all(|(x, y)| (x - y).abs() < 1e-9));
            for n in 0..400 {
                let k = n as f64 / 400.;
                let p = at(kind, k * 20., k, k * 3., 1. - k, k * 0.6, 1. - k);
                assert!(p.iter().all(|v| v.is_finite() && v.abs() < 3.2));
            }
        }
    }
}
