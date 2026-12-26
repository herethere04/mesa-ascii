use crate::board::buffer;
use std::sync::OnceLock;

type Tracks = [Vec<[f64; 11]>; 5];
static CLIPS: OnceLock<Tracks> = OnceLock::new();
fn mix(a: f64, b: f64, t: f64) -> f64 {
    a + (b - a) * t
}

#[no_mangle]
pub extern "C" fn pose(
    dt: f64,
    t: f64,
    distance: f64,
    attack: f64,
    cast: f64,
    hit: f64,
    legs: usize,
    human: bool,
) {
    buffer(|out| sample_pose(out, dt, t, distance, attack, cast, hit, legs, human));
}

fn sample_pose(
    out: &mut [f64],
    dt: f64,
    t: f64,
    distance: f64,
    attack: f64,
    cast: f64,
    hit: f64,
    legs: usize,
    human: bool,
) {
    let curves = CLIPS.get_or_init(|| {
        let src = json::parse(include_str!("../../src/render/fx/motion.json")).unwrap();
        ["jog", "hit", "cast", "swing", "idle"].map(|key| {
            src[key]
                .members()
                .map(|frame| std::array::from_fn(|i| frame[i].as_f64().unwrap()))
                .collect()
        })
    });
    let sample = |key: usize, f: f64, c: usize| {
        let track = &curves[key];
        let x = f.clamp(0., 1.) * ((track.len() - 1) as f64);
        let i = (x as usize).min(track.len() - 2);
        mix(track[i][c], track[i + 1][c], x - i as f64)
    };
    let walk = distance > 0.;
    let w = mix(
        out[0],
        if walk { 1. } else { 0. },
        1. - (-dt * if walk { 17. } else { 12. }).exp(),
    );
    let phase = (out[1] + distance / 2.12) % 1.;
    let lean = out[2];
    let seed = out[3];
    let idle = (t * 0.33 + seed) % 1.;
    let breath = (idle * 6.283185).sin();
    out[0] = w;
    out[1] = phase;
    if !human {
        for i in 0..legs {
            let offset = if legs == 4 {
                if i == 0 || i == 3 {
                    0.
                } else {
                    std::f64::consts::PI
                }
            } else {
                i as f64 * 2.48
            };
            out[10 + i] = (phase * 6.283185 + offset).sin() * w * 0.37;
        }
        out[4] = 1. + breath * 0.009;
        out[5] = w * (phase * 12.566).sin().abs() * 0.037;
        return;
    }
    let swing = 1. - attack;
    let slash = (std::f64::consts::PI * swing).sin();
    let charge = ((0.65 - cast) / 0.32).clamp(0., 1.);
    let magic = (cast * 4.5).min(1.);
    let recoil = sample(1, 1. - hit, 10) - curves[1][0][10];
    let turn = sample(0, phase, 9) * w;
    out[2] = turn * 0.26 + sample(3, swing, 9) * slash * 0.44
        - magic * (sample(2, charge, 9) - 0.32) * 0.39;
    out[3] = lean - 0.66 * recoil * hit + 0.045 * w + slash * 0.09;
    out[4] = 1. + 0.006 * breath * (1. - w);
    out[5] = w * (sample(0, phase, 8) - 0.74).max(0.) * 0.29;
    out[6] = (1. - w) * 0.13 * (t * 0.6 + seed * 6.).sin() - out[2] * 0.58;
    out[7] = 0.055 + 0.035 * breath + w * (0.32 + 0.047 * (phase * 12.566).sin());
    out[8] = -turn * 0.1 + 0.022 * (t * 2. + seed * 8.).sin();
    for i in 0..2 {
        let c = i * 4;
        let at = 10 + i * 5;
        out[at] = mix(-0.04, sample(0, phase, c) * 0.72, w);
        out[at + 1] = mix(0.08, sample(0, phase, c + 1) * 0.72, w);
        let rest = (sample(4, idle, c + 2) - 0.28) * 0.6;
        let mut arm = mix(rest, (sample(0, phase, c + 2) - 0.48) * 0.69, w);
        let mut elbow = mix(
            sample(4, idle, c + 3) * 0.59,
            sample(0, phase, c + 3) * 0.52,
            w,
        );
        arm += (sample(1, 1. - hit, c + 2) - curves[1][0][c + 2]) * hit;
        if magic > 0. {
            arm = mix(
                arm,
                sample(2, charge, 2) * if i == 1 { 0.92 } else { 0.47 },
                magic,
            );
            elbow = mix(elbow, -0.28, magic);
        } else if attack > 0. {
            arm -= slash
                * if i == 1 {
                    1.32 + 0.58 * (swing * std::f64::consts::PI).cos()
                } else {
                    0.36
                };
            if i == 1 {
                elbow = mix(elbow, sample(3, swing, 7).min(-0.08), slash)
            }
        }
        out[at + 2] = arm;
        out[at + 3] = elbow;
        out[at + 4] = if i == 1 {
            slash * (0.83 - 1.55 * swing)
        } else {
            0.
        };
    }
}

#[no_mangle]
pub extern "C" fn camera(az: f64, pitch: f64, dist: f64, x: f64, z: f64) {
    buffer(|b| {
        let cp = pitch.cos() * dist;
        b[0] = x - az.sin() * cp;
        b[1] = pitch.sin() * dist;
        b[2] = z - az.cos() * cp;
    });
}

// Monta textura RGBA e lista compacta de instâncias na ordem da grade.
#[no_mangle]
pub extern "C" fn terrain(n: usize) -> usize {
    let mut count = 0;
    buffer(|b| {
        let (codes, rest) = b.split_at_mut(n);
        let (texture, walls) = rest.split_at_mut(n * 4);
        texture.fill(0.);
        for (i, &code) in codes.iter().enumerate() {
            texture[i * 4] = match code as u32 {
                103 => 1.,
                100 => 2.,
                115 => 3.,
                119 => 4.,
                98 => 5.,
                35 => {
                    walls[count] = i as f64;
                    count += 1;
                    6.
                }
                _ => 0.,
            };
        }
    });
    count
}

/// Chão de uma cidade pronta: o que é objeto, árvore, portão ou parede recebe o piso dos vizinhos,
/// e a mata ganha o próprio (7). `rows`: linhas do mapa (o resto da grade são os andares das casas).
#[no_mangle]
pub extern "C" fn terrain_town(w: usize, rows: usize, n: usize) {
    buffer(|b| {
        let (codes, texture) = b.split_at_mut(n);
        let kind = |c: f64| match c as u32 {
            103 => 1u8,
            100 => 2,
            115 => 3,
            119 => 4,
            98 => 5,
            _ => 0,
        };
        texture[..n * 4].fill(0.);
        for y in 0..rows {
            for x in 0..w {
                let i = y * w + x;
                let mut k = kind(codes[i]);
                if codes[i] == 116. {
                    k = 7;
                } else if k == 0 && {
                    // dentro das casas (e nas paredes delas) o chão de fora é terra batida, sem grama
                    let inside = |c: f64| matches!(c as u32, 109 | 112 | 101 | 120);
                    inside(codes[i])
                        || (y.saturating_sub(1)..(y + 2).min(rows)).any(|q| (x.saturating_sub(1)..(x + 2).min(w)).any(|p| inside(codes[q * w + p])))
                } {
                    k = 2;
                } else if k == 0 {
                    let mut votes = [0u8; 8];
                    for q in y.saturating_sub(1)..(y + 2).min(rows) {
                        for p in x.saturating_sub(1)..(x + 2).min(w) {
                            votes[kind(codes[q * w + p]) as usize] += 1;
                        }
                    }
                    // debaixo das construções fica terra; o portão segue a rua
                    k = if codes[i] == 79. && votes[3] > 0 { 3 } else { (1..=3).max_by_key(|&k| (votes[k as usize], k == 2)).filter(|&k| votes[k as usize] > 0).unwrap_or(2) };
                }
                texture[i * 4] = k as f64;
            }
        }
        // chão de mata também entre as árvores
        for y in 1..rows - 1 {
            for x in 1..w - 1 {
                let i = y * w + x;
                if texture[i * 4] != 1. {
                    continue;
                }
                let trees = (y.saturating_sub(2)..(y + 3).min(rows)).flat_map(|q| (x.saturating_sub(2)..(x + 3).min(w)).map(move |p| q * w + p)).filter(|&j| codes[j] == 116.).count();
                if trees >= 2 {
                    texture[i * 4] = 7.;
                }
            }
        }
        // dois campos suaves para o desenho: sombra ao pé do que é alto (canal 1) e chão pisado (canal 2)
        let mut field = vec![0f32; w * rows];
        let mut row = vec![0f32; w.max(rows)];
        for ch in 1..3 {
            for (i, v) in field.iter_mut().enumerate() {
                let c = codes[i] as u32;
                *v = if ch == 1 {
                    match c {
                        77 | 106 | 68 | 109 | 112 | 101 | 120 | 102 => 1.,
                        121 => 0.5,
                        116 => 0.4,
                        _ => 0.,
                    }
                } else {
                    match c {
                        100 | 115 | 79 | 68 | 98 => 1.,
                        121 => 0.8,
                        _ => 0.,
                    }
                };
            }
            const K: [f32; 4] = [0.28, 0.2, 0.11, 0.05];
            for y in 0..rows {
                row[..w].copy_from_slice(&field[y * w..(y + 1) * w]);
                for x in 0..w {
                    field[y * w + x] = K[0] * row[x] + (1..4).map(|k| K[k] * (row[x.saturating_sub(k)] + row[(x + k).min(w - 1)])).sum::<f32>();
                }
            }
            for x in 0..w {
                for y in 0..rows {
                    row[y] = field[y * w + x];
                }
                for y in 0..rows {
                    let v = K[0] * row[y] + (1..4).map(|k| K[k] * (row[y.saturating_sub(k)] + row[(y + k).min(rows - 1)])).sum::<f32>();
                    texture[(y * w + x) * 4 + ch] = (v.clamp(0., 1.) * 255.).round() as f64;
                }
            }
        }
    })
}

#[no_mangle]
pub extern "C" fn overlay(n: usize, limit: f64, hover: i32, target: i32) {
    buffer(|b| {
        let (out, rest) = b.split_at_mut(n * 4);
        let (cost, path) = rest.split_at_mut(n);
        out.fill(0.);
        for (i, &v) in cost.iter().enumerate() {
            if v.is_finite() && v > 0. && v <= limit {
                out[4 * i] = 255.;
            }
        }
        if (hover as usize) < n {
            out[4 * hover as usize + 1] = 255.;
        }
        if (target as usize) < n {
            out[4 * target as usize + 3] = 255.;
        }
        for &i in path.iter() {
            if i >= 0. && i < n as f64 {
                out[4 * i as usize + 2] = 255.;
            }
        }
    })
}

#[no_mangle]
pub extern "C" fn advance(dt: f64, facing: f64, cur: f64) -> usize {
    let mut done = 0;
    buffer(|b| {
        let (state, queue) = b.split_at_mut(6);
        done = walk(state, queue, dt, facing, cur);
    });
    done
}

fn walk(state: &mut [f64], queue: &[f64], dt: f64, mut facing: f64, cur: f64) -> usize {
    let mut done = 0;
    let mut step = dt * 4.2;
    let mut distance = 0.;
    for goal in queue.chunks_exact(3) {
        if step <= 0. {
            break;
        }
        let dx = goal[0] - state[0];
        let dz = goal[2] - state[2];
        let d = dx.hypot(dz);
        if d > 1e-5 {
            facing = dx.atan2(dz);
        }
        if d <= step {
            state[..3].copy_from_slice(goal);
            done += 1;
        } else {
            for i in 0..3 {
                state[i] += (goal[i] - state[i]) * (step / d);
            }
        }
        distance += step.min(d);
        step -= d;
    }
    let diff = facing - cur;
    state[3] = facing;
    state[4] = if diff == 0. {
        cur
    } else {
        cur + diff.sin().atan2(diff.cos()) * (1. - (-dt * 14.).exp())
    };
    state[5] = distance;
    done
}

// As filas de pontos ficam após os registros de tamanho fixo. Um único
// empréstimo do buffer por quadro, sem alocar um vetor por criatura.
// Estado 0..15, pose 16..35, raiz 36..37, golpe e reação 38..53 (`strike.rs`).
const STRIDE: usize = 16 + crate::strike::POSE_LEN;

#[no_mangle]
pub extern "C" fn animate_scene(count: usize, dt: f64, t: f64) {
    buffer(|data| {
        let (rows, mut tail) = data.split_at_mut(count * STRIDE);
        for row in rows.chunks_exact_mut(STRIDE) {
            let (path, rest) = tail.split_at_mut(row[6] as usize * 3);
            tail = rest;
            let (state, pose) = row.split_at_mut(16);
            let (facing, cur) = (state[3], state[4]);
            state[7] = walk(state, path, dt, facing, cur) as f64;
            let (attack, cast, shake) = (state[8], state[9], state[10]);
            let legs = state[14] as usize;
            if state[13] == 0. {
                sample_pose(
                    pose,
                    dt,
                    t,
                    state[5],
                    attack,
                    cast,
                    shake,
                    legs,
                    state[15] != 0.,
                );
            } else {
                pose[5] = 0.;
            }
            let offset = (attack * std::f64::consts::PI).sin() * 0.35;
            let recoil = if shake > 0. {
                (t * 60.).sin() * 0.05 * shake
            } else {
                0.
            };
            pose[20] = state[0] + state[4].sin() * offset + recoil;
            pose[21] = state[2] + state[4].cos() * offset;
            // golpe com o braço e reação de quem apanha (sem nada ativo, só o repouso)
            crate::strike::apply(state, pose, dt);
            if state[11].is_finite() {
                state[11] -= dt;
                if state[11] <= 0. {
                    state[8] = 1.;
                    state[11] = f64::NAN;
                }
            }
            state[8] = (state[8] - dt * 2.6).max(0.);
            state[9] = (cast - dt).max(0.);
            state[10] = (shake - dt * 3.).max(0.);
            state[12] = (state[12] - dt * 4.).max(0.);
        }
    })
}

#[no_mangle]
pub extern "C" fn flicker(t: f64, flames: usize) {
    buffer(|b| {
        let (fire, lights) = b.split_at_mut(flames * 3);
        for f in fire.chunks_exact_mut(3) {
            let id = f[0];
            let s = 1. + (t * 13. + id).sin() * 0.12 + (t * 23. + id * 3.).sin() * 0.08;
            f[0] = 1. / s.sqrt();
            f[1] = s;
            f[2] = t * 2. + id;
        }
        for l in lights.chunks_exact_mut(2) {
            let seed = l[1];
            l[0] *= 0.82 + 0.12 * (t * 11. + seed).sin() + 0.08 * (t * 27. + seed * 2.1).sin();
        }
    })
}
