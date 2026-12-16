//! Camada genérica do vídeo "10 upgrades, 1 earth spell" para TODAS as magias de dano que não têm
//! forma própria na `TABLE` de earthfx.rs (Raio de Fogo, Bola de Fogo, Mísseis Mágicos, Relâmpago,
//! Toque Chocante, Raio de Gelo, Onda Trovejante...). A viagem da magia continua em spellfx.ts; aqui
//! se decide, pelo elemento do dano e pelo nível do espaço, o que acontece quando ela chega:
//!
//! - impacto forte no alvo pelo elemento (bola de fogo, estilhaços de gelo, arcos elétricos, onda de
//!   choque, respingo de ácido, névoa de veneno, luz que desce, faíscas de energia...);
//! - rescaldo: marca no chão que fica alguns segundos (queimado com brasas, geada, poça de ácido,
//!   marca de raio, mancha necrótica, anel de luz, ondas de energia, chão rachado, cratera);
//! - poeira arrastada para trás do alvo, mais longa quanto maior o dano (o recuo do corpo fica com a
//!   animação das figuras);
//! - na área: a explosão, as marcas e o entulho no centro, no cone ou ao longo da linha;
//! - crítico: tudo maior, clarão, e o chão irrompe no material do elemento.
//!
//! O estado é o mesmo de earthfx.rs (as pedras, explosões, marcas e rachaduras saem no mesmo
//! `earth_step`); o tremor e a pausa do golpe continuam em juice.rs.

use crate::board::buffer;
use crate::earthfx::*;
use std::f64::consts::TAU;

/// Material do elemento, pelo texto do tipo de dano ("fogo", "frio", "fogo + radiante"...). O
/// primeiro elemento do texto manda.
pub(crate) fn look_for(damage: &str) -> Option<usize> {
    let d = damage.to_lowercase();
    const KEYS: &[(&str, usize)] = &[
        ("fogo", L_FIRE),
        ("frio", L_ICE),
        ("gelo", L_ICE),
        ("elétric", L_STORM),
        ("eletric", L_STORM),
        ("relâmp", L_STORM),
        ("trovej", L_THUNDER),
        ("trovão", L_THUNDER),
        ("ácid", L_ACID),
        ("acid", L_ACID),
        ("venen", L_VENOM),
        ("necr", L_NECRO),
        ("radiant", L_HOLY),
        ("energia", L_FORCE),
        ("força", L_FORCE),
        ("variável", L_FORCE),
        ("psíqu", L_MIND),
        ("psiqu", L_MIND),
        ("contund", L_EARTH),
        ("perfur", L_EARTH),
        ("cortan", L_STEEL),
        ("da arma", L_STEEL),
    ];
    KEYS.iter()
        .filter_map(|(k, l)| d.find(k).map(|i| (i, *l)))
        .min_by_key(|(i, _)| *i)
        .map(|(_, l)| l)
}

/// Pedrinhas, gotas ou lascas lançadas de `from`.
fn spray(e: &mut Earth, from: [f64; 3], t: f64, k: f64, count: usize, size: f64, rest: f64) {
    for _ in 0..count {
        let a = e.rng.range(0., TAU);
        let s = e.rng.range(0.8, 2.6) * k;
        let v = [a.sin() * s, e.rng.range(1.8, 4.2) * k, a.cos() * s];
        let sz = e.rng.range(0.5, 1.) * size * k;
        let r = rest + e.rng.range(0., 1.2);
        e.rock(from, v, t, sz, r);
    }
}

/// Rachaduras curtas em estrela (no material atual).
fn star(e: &mut Earth, at: [f64; 2], t: f64, count: usize, reach: f64, width: f64) {
    let base = e.rng.range(0., TAU);
    for i in 0..count {
        let a = base + i as f64 * TAU / count as f64 + e.rng.range(-0.3, 0.3);
        let l = reach * e.rng.range(0.6, 1.1);
        e.crack(at, [at[0] + a.sin() * l, at[1] + a.cos() * l], t, width, 12., 0.07);
    }
}

/// Espinhos pequenos de gelo em volta dos pés (a geada que fica).
fn frost_spikes(e: &mut Earth, at: [f64; 2], t: f64, k: f64, count: usize) {
    for _ in 0..count {
        let a = e.rng.range(0., TAU);
        let d = e.rng.range(0.2, 0.55) * k.min(1.6);
        let h = e.rng.range(0.18, 0.42) * k;
        let shard = Shard {
            x: at[0] + a.sin() * d,
            z: at[1] + a.cos() * d,
            yaw: a,
            tilt: e.rng.range(0.25, 0.7),
            r: h * e.rng.range(0.2, 0.28),
            h,
            born: t + d * 0.08,
            rise: 0.07,
            hold: 2.4 + e.rng.range(0., 0.6),
            sink: 0.7,
            look: 0,
            tone: 0.,
            heat: 0.9,
        };
        e.shard(shard);
    }
}

/// O impacto do elemento num ponto (`y` = altura do peito do alvo), com força `k`.
pub(crate) fn blast(e: &mut Earth, look: usize, at: [f64; 2], y: f64, t: f64, k: f64) {
    e.look = look;
    let ground = [at[0], 0.05, at[1]];
    let mid = [at[0], y, at[1]];
    match look {
        L_FIRE | L_MAGMA => {
            e.burst(FIREBALL, mid, t, 0.85, k);
            e.burst(SPARKS, mid, t, 0.6, k);
            e.burst(EMBERS, ground, t + 0.1, 3.2, k);
            e.burst(DUST, ground, t + 0.12, 2.2, k * 0.9);
            spray(e, mid, t, k, 3, 0.06, 0.8);
        }
        L_ICE => {
            e.burst(SPARKS, mid, t, 0.6, k);
            e.burst(MIST, ground, t, 2.6, k);
            spray(e, mid, t, k, (5. * k) as usize + 2, 0.09, 2.5);
            frost_spikes(e, at, t, k, (4. * k) as usize + 3);
        }
        L_STORM => {
            e.burst(ARCS, mid, t, 0.9, k);
            e.burst(SPARKS, mid, t, 0.5, k * 1.2);
            e.burst(DUST, ground, t, 1.2, k * 0.6);
            star(e, at, t, 4, 0.9 * k, 0.05);
            e.flashes.push((t, 0.22));
        }
        L_THUNDER | L_CRYSTAL => {
            e.burst(RING, ground, t, 0.8, k * 1.2);
            e.burst(SHOCK, [at[0], 0.4, at[1]], t, 0.5, k);
            e.burst(DUST, ground, t, 1.6, k);
            spray(e, [at[0], 0.2, at[1]], t, k, 4, 0.07, 3.);
            star(e, at, t, 5, 0.8 * k, 0.06);
            e.jolts.push((t, 0.12 * k));
        }
        L_ACID => {
            e.burst(SPARKS, mid, t, 0.65, k);
            e.burst(MIST, ground, t + 0.1, 2.2, k * 0.8);
            spray(e, mid, t, k * 0.8, 5, 0.05, 0.6);
        }
        L_VENOM => {
            e.burst(MIST, ground, t, 2.8, k * 1.1);
            e.burst(MOTES, ground, t, 1.4, k * 0.6);
            e.burst(SPARKS, mid, t, 0.4, k * 0.6);
        }
        L_NECRO => {
            e.burst(MOTES, ground, t, 1.7, k);
            e.burst(DUST, ground, t, 1.8, k * 0.8);
            e.burst(SPARKS, mid, t, 0.5, k * 0.7);
        }
        L_HOLY | L_MOON => {
            // a luz desce sobre o alvo
            e.beam(at, 0.32 * k.min(1.6), t - 0.08, 0.08, 0.22, B_LIGHT);
            e.burst(MOTES, ground, t, 1.5, k);
            e.burst(SPARKS, mid, t, 0.6, k);
            e.flashes.push((t, 0.15));
        }
        L_FORCE | L_MIND => {
            e.burst(SHOCK, mid, t, 0.5, k);
            e.burst(RING, ground, t, 0.6, k * 0.8);
            e.burst(SPARKS, mid, t, 0.5, k);
            if look == L_MIND {
                e.burst(MOTES, ground, t, 1.2, k * 0.8);
            }
        }
        _ => {
            e.burst(DUST, ground, t, 1.6, k);
            e.burst(SPARKS, mid, t, 0.4, k * 0.7);
            spray(e, [at[0], 0.2, at[1]], t, k, 4, 0.08, 3.);
        }
    }
}

/// Um alvo da camada genérica levou dano.
#[allow(clippy::too_many_arguments)]
pub(crate) fn strike(e: &mut Earth, t: &Target, look: usize, in_area: bool, now: f64, height: f64, amount: f64, critical: bool) {
    let at = [t.x, t.z];
    let heavy = (amount / 12.).clamp(0., 1.5);
    let k = t.power * (0.75 + 0.35 * heavy) * if critical { 1.5 } else { 1. } * if in_area { 0.7 } else { 1. };
    blast(e, look, at, height * 0.55, now, k);
    e.mark(at, 0.42 + 0.22 * k + if critical { 0.35 } else { 0. }, now, if critical { 7. } else { 5.5 });
    // poeira arrastada para trás do alvo, mais longa com mais dano
    let len = (0.25 + amount.max(0.) * 0.035).min(1.3) * if critical { 1.4 } else { 1. };
    let to = [at[0] + t.dir[0] * len, at[1] + t.dir[1] * len];
    let tr = e.burst(TRAIL, [at[0], 0.04, at[1]], now, 1.1, 0.55 + 0.2 * heavy);
    tr.to = to;
    tr.extra = 0.16;
    e.jolts.push((now, 0.04 + 0.08 * heavy));
    if critical {
        e.erupt(at, now, t.dir, 1.1);
        e.burst(SHOCK, [at[0], 0.1, at[1]], now, 0.7, 1.8);
        e.burst(RING, [at[0], 0.04, at[1]], now, 1., 1.8);
        e.flashes.push((now, 0.4));
    }
}

/// O elemento também no alvo de uma magia de forma própria (brasas no fogo, geada no gelo...).
pub(crate) fn touch(e: &mut Earth, look: usize, at: [f64; 2], height: f64, t: f64, p: f64, _amount: f64) {
    match look {
        L_MAGMA | L_FIRE | L_ICE | L_STORM | L_HOLY | L_MOON | L_NECRO | L_FORCE | L_CRYSTAL => {
            blast(e, look, at, height * 0.55, t, 0.7 * p);
        }
        _ => {}
    }
}

/// Rescaldo de uma magia de área, quando ela chega: no centro (esfera, cubo), espalhado no cone
/// ou ao longo da linha.
#[allow(clippy::too_many_arguments)]
fn aftermath(e: &mut Earth, look: usize, shape: f64, center: [f64; 2], radius: f64, from: [f64; 2], t: f64, p: f64) {
    e.look = look;
    let (dx, dz) = (center[0] - from[0], center[1] - from[1]);
    let d = dx.hypot(dz);
    let dir = if d < 1e-3 { [0., 1.] } else { [dx / d, dz / d] };
    match shape as u32 {
        3 => {
            // cone: marcas crescendo para longe do conjurador
            let len = radius.min(8.);
            let n = ((len / 1.6) as usize).clamp(2, 5);
            for i in 0..n {
                let u = (i as f64 + 0.8) / n as f64;
                let c = [from[0] + dir[0] * len * u, from[1] + dir[1] * len * u];
                let born = t + u * 0.18;
                e.mark(c, 0.45 + len * u * 0.32, born, 6.);
                if i % 2 == 1 || n == 2 {
                    blast(e, look, c, 0.5, born, p * (0.6 + 0.3 * u));
                }
            }
            e.jolts.push((t, 0.12));
        }
        4 => {
            // linha (Relâmpago, Raio Solar): sulco no chão com o veio do elemento
            let len = radius.min(14.);
            let a = [from[0] + dir[0] * 0.5, from[1] + dir[1] * 0.5];
            let b = [from[0] + dir[0] * len, from[1] + dir[1] * len];
            e.crack(a, b, t, 0.16 * p, 60., 0.05);
            let n = ((len / 2.5) as usize).clamp(2, 6);
            for i in 0..n {
                let u = (i as f64 + 0.5) / n as f64;
                let c = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
                e.mark(c, 0.55, t + u * 0.12, 5.);
            }
            blast(e, look, b, 0.6, t + 0.12, p);
            e.jolts.push((t, 0.15));
        }
        _ => {
            // esfera ou cubo: a explosão inteira no centro
            let r = radius.min(4.);
            let k = p * (0.8 + r * 0.22);
            blast(e, look, center, 0.6, t, k);
            e.mark(center, (r * 0.85).max(0.8), t, 7.);
            for _ in 0..(2 + r as usize).min(5) {
                let a = e.rng.range(0., TAU);
                let dd = r * e.rng.range(0.4, 0.95);
                let c = [center[0] + a.sin() * dd, center[1] + a.cos() * dd];
                let rr = e.rng.range(0.35, 0.7);
                let born = t + dd * 0.04;
                e.mark(c, rr, born, 6.);
            }
            e.burst(RING, [center[0], 0.04, center[1]], t, 1., k);
            if matches!(look, L_FIRE | L_MAGMA) {
                e.burst(EMBERS, [center[0], 0.05, center[1]], t + 0.15, 3.6, r * 0.7);
            }
            if r > 1.5 {
                spray(e, [center[0], 0.3, center[1]], t, k.min(1.6), 6, 0.08, 3.);
            }
            e.jolts.push((t, 0.12 + 0.05 * r));
        }
    }
}

/// Registra uma magia de dano comum (o tipo de dano vem em `bytes`). Entrada no buffer:
/// [agora, nível, quando chega (s), conjurador x, z, área x, z, raio (0 = sem área), forma da área
/// (1 esfera, 2 cubo, 3 cone, 4 linha), 0, (alvo x, z, código) × n]. Devolve o elemento (0: sem
/// elemento conhecido, nada registrado).
#[no_mangle]
pub extern "C" fn hit_cast(n: usize) -> f64 {
    let text = crate::session::WIRE.with(|w| String::from_utf8_lossy(&w.borrow()).into_owned());
    let Some(look) = look_for(&text) else {
        return 0.;
    };
    let mut input = vec![0.; CAST_IN + 3 * n];
    buffer(|b| input.copy_from_slice(&b[..CAST_IN + 3 * n]));
    with_state(|e| cast(e, look, &input, n));
    LOOKS[look].element
}

fn cast(e: &mut Earth, look: usize, input: &[f64], n: usize) {
    let (now, p, when) = (input[0], power(input[1]), input[0] + input[2]);
    let from = [input[3], input[4]];
    let area = (input[7] > 0.).then_some(([input[5], input[6]], input[7], input[8]));
    for i in 0..n {
        let t = &input[CAST_IN + 3 * i..CAST_IN + 3 * i + 3];
        let (dx, dz) = (t[0] - from[0], t[1] - from[1]);
        let d = dx.hypot(dz);
        let dir = if d < 1e-3 { [0., 1.] } else { [dx / d, dz / d] };
        e.mark_generic(t[2], [t[0], t[1]], dir, when, p, look, area.is_some());
    }
    if let Some((c, r, shape)) = area {
        aftermath(e, look, shape, c, r, from, when, p);
    }
    let _ = now;
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::board::reserve;

    fn run(text: &str, input: &[f64], n: usize) -> f64 {
        crate::session::WIRE.with(|w| *w.borrow_mut() = text.as_bytes().to_vec());
        reserve(input.len());
        buffer(|b| b[..input.len()].copy_from_slice(input));
        hit_cast(n)
    }

    #[test]
    fn damage_text_picks_the_element() {
        assert_eq!(look_for("fogo"), Some(L_FIRE));
        assert_eq!(look_for("fogo + radiante"), Some(L_FIRE));
        assert_eq!(look_for("radiante e fogo"), Some(L_HOLY));
        assert_eq!(look_for("frio"), Some(L_ICE));
        assert_eq!(look_for("elétrico"), Some(L_STORM));
        assert_eq!(look_for("trovejante"), Some(L_THUNDER));
        assert_eq!(look_for("ácido"), Some(L_ACID));
        assert_eq!(look_for("necrótico"), Some(L_NECRO));
        assert_eq!(look_for("energia"), Some(L_FORCE));
        assert_eq!(look_for("psíquico"), Some(L_MIND));
        assert_eq!(look_for("cortante"), Some(L_STEEL));
        assert_eq!(look_for(""), None);
        assert_eq!(look_for("undefined"), None);
        // cada material diz seu elemento (cor do número)
        assert_eq!(LOOKS[L_FIRE].element, E_FIRE);
        assert_eq!(LOOKS[L_ICE].element, E_COLD);
        assert_eq!(LOOKS[L_STORM].element, E_LIGHTNING);
        assert_eq!(LOOKS[L_HOLY].element, E_RADIANT);
    }

    #[test]
    fn bolt_hit_bursts_by_element_and_leaves_a_mark() {
        with_state(|e| *e = Earth::new());
        // Raio de Fogo num alvo a 4 quadrados: nada acontece até o golpe
        let el = run("fogo", &[10., 0., 0.6, 0., 0., 0., 0., 0., 0., 0., 4., 0., 7.], 1);
        assert_eq!(el, E_FIRE);
        let quiet = with_state(|e| e.step(10.5));
        assert_eq!(quiet[4], 0., "sem explosões antes do golpe");
        // o golpe chega: bola de fogo, brasas, marca de queimado e poeira arrastada para trás
        let got = with_state(|e| e.strike(7., 10.62, 1.8, 9., false));
        assert_eq!(got, E_FIRE);
        let f = with_state(|e| e.step(10.8));
        assert!(f[4] >= 4., "explosões: {}", f[4]);
        assert!(f[6] >= 1., "marca no chão");
        // o mesmo alvo não herda o elemento num golpe comum logo depois
        assert_eq!(with_state(|e| e.strike(7., 10.9, 1.8, 5., false)), 0.);
        // a marca de queimado fica alguns segundos e some
        let later = with_state(|e| e.step(14.));
        assert!(later[6] >= 1.);
        let gone = with_state(|e| e.step(30.));
        assert_eq!(gone[6], 0.);
    }

    #[test]
    fn critical_is_bigger_and_erupts() {
        with_state(|e| *e = Earth::new());
        run("frio", &[0., 1., 0.4, 0., 0., 0., 0., 0., 0., 0., 3., 0., 2., 5., 5., 3.], 2);
        with_state(|e| e.step(0.45));
        let before = with_state(|e| e.shards.len());
        with_state(|e| e.strike(2., 0.5, 1.8, 6., false));
        let normal = with_state(|e| e.shards.len()) - before;
        with_state(|e| e.strike(3., 0.5, 1.8, 6., true));
        let crit = with_state(|e| e.shards.len()) - before - normal;
        assert!(normal >= 3, "geada nos pés: {normal}");
        assert!(crit >= normal + 12, "o chão irrompe: {crit}");
        let f = with_state(|e| e.step(0.52));
        assert!(f[8] > 0.3, "clarão no crítico");
    }

    #[test]
    fn area_aftermath_on_impact() {
        with_state(|e| *e = Earth::new());
        // Bola de Fogo (esfera de 4 quadrados) chega em 0,62 s
        run("fogo", &[0., 3., 0.62, 0., 0., 8., 2., 4., 1., 0.], 0);
        let early = with_state(|e| e.step(0.5));
        assert_eq!(early[6], 0.);
        let f = with_state(|e| e.step(0.7));
        assert!(f[6] >= 3., "marcas espalhadas: {}", f[6]);
        assert!(f[5] > 0.1, "tremor");
        // Relâmpago (linha): o sulco corre do conjurador até o fim da linha
        with_state(|e| *e = Earth::new());
        run("elétrico", &[0., 3., 0.4, 0., 0., 3., 0., 20., 4., 0.], 0);
        let cracks = with_state(|e| e.cracks.iter().map(|c| c.len).fold(0., f64::max));
        assert!(cracks > 10., "{cracks}");
        // sem tipo de dano conhecido: nada
        assert_eq!(run("", &[0.; CAST_IN], 0), 0.);
    }
}
