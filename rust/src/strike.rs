//! Golpe corpo a corpo com o braço de verdade e a reação de quem apanha.
//!
//! **Golpe.** Cada arma tem um movimento: preparação (ergue ou recolhe a arma), corte rápido
//! atravessando o alvo, acompanhamento e volta, com giro do tronco e um passo. A curva fica aqui,
//! em quadros-chave descritos pela posição da mão e pela direção da lâmina no espaço do tronco.
//! O braço é resolvido por cinemática inversa (ombro, cotovelo, pulso) e sai em ângulos de Euler
//! XYZ, os mesmos que o Three.js aplica. O rastro (`strike_trail`) refaz a cinemática direta com
//! essas mesmas matrizes ao longo do tempo: o arco do rastro é o caminho da ponta da arma,
//! amostrado tão fino quanto se queira, em qualquer taxa de quadros.
//!
//! **Reação.** Quem apanha recua com mola na direção contrária a quem bateu: tronco dobra,
//! cabeça vai para trás, braços abrem, um pé dá um passo e tudo volta ao quadrado. A força vem do
//! dano relativo aos PV; o crítico cambaleia (quase cai) com estrelinhas; o erro vira esquiva para
//! o lado; o golpe fatal desaba e espera a queda (a figura deitada vem quando o estado do jogo
//! chega). O quadrado lógico nunca muda: é só deslocamento visual pequeno.
//!
//! Estado: golpes e reações ativos num anel de vagas (`thread_local`), achados por um número
//! (vaga + geração) que o TypeScript guarda na linha da criatura de `animate_scene`.

use crate::board::buffer;
use crate::swipe::weapon;
use std::cell::RefCell;
use std::f64::consts::PI;

type V = [f64; 3];

fn add(a: V, b: V) -> V {
    [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}
fn sub(a: V, b: V) -> V {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
fn mul(a: V, k: f64) -> V {
    [a[0] * k, a[1] * k, a[2] * k]
}
fn dot(a: V, b: V) -> f64 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
fn cross(a: V, b: V) -> V {
    [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ]
}
fn len(a: V) -> f64 {
    dot(a, a).sqrt()
}
fn unit(a: V) -> V {
    let l = len(a);
    if l < 1e-12 {
        [0., 1., 0.]
    } else {
        mul(a, 1. / l)
    }
}
fn mix(a: f64, b: f64, t: f64) -> f64 {
    a + (b - a) * t
}
fn smooth(a: f64, b: f64, x: f64) -> f64 {
    let t = ((x - a) / (b - a)).clamp(0., 1.);
    t * t * (3. - 2. * t)
}

/// Direção pelo azimute (0 = frente +z, positivo para +x, a esquerda da figura) e elevação.
fn dir(az: f64, el: f64) -> V {
    [az.sin() * el.cos(), el.sin(), az.cos() * el.cos()]
}

/// Matriz de rotação 3x3 (linhas).
#[derive(Clone, Copy, Debug)]
struct M([[f64; 3]; 3]);

impl M {
    fn rx(a: f64) -> M {
        let (s, c) = a.sin_cos();
        M([[1., 0., 0.], [0., c, -s], [0., s, c]])
    }
    fn ry(a: f64) -> M {
        let (s, c) = a.sin_cos();
        M([[c, 0., s], [0., 1., 0.], [-s, 0., c]])
    }
    fn rz(a: f64) -> M {
        let (s, c) = a.sin_cos();
        M([[c, -s, 0.], [s, c, 0.], [0., 0., 1.]])
    }
    fn mul(&self, o: &M) -> M {
        let mut r = [[0.; 3]; 3];
        for (i, row) in r.iter_mut().enumerate() {
            for (j, v) in row.iter_mut().enumerate() {
                *v = (0..3).map(|k| self.0[i][k] * o.0[k][j]).sum();
            }
        }
        M(r)
    }
    fn v(&self, p: V) -> V {
        let m = &self.0;
        [dot(m[0], p), dot(m[1], p), dot(m[2], p)]
    }
    fn t(&self) -> M {
        let m = &self.0;
        M([
            [m[0][0], m[1][0], m[2][0]],
            [m[0][1], m[1][1], m[2][1]],
            [m[0][2], m[1][2], m[2][2]],
        ])
    }
    fn cols(a: V, b: V, c: V) -> M {
        M([[a[0], b[0], c[0]], [a[1], b[1], c[1]], [a[2], b[2], c[2]]])
    }
    /// Euler XYZ como o Three.js (`Rx * Ry * Rz`).
    fn euler(e: V) -> M {
        M::rx(e[0]).mul(&M::ry(e[1])).mul(&M::rz(e[2]))
    }
    /// Inverso de `euler`, igual a `Euler.setFromRotationMatrix` do Three.js na ordem XYZ.
    fn to_euler(&self) -> V {
        let m = &self.0;
        let y = m[0][2].clamp(-1., 1.).asin();
        if m[0][2].abs() < 0.9999999 {
            [(-m[1][2]).atan2(m[2][2]), y, (-m[0][1]).atan2(m[0][0])]
        } else {
            [m[2][1].atan2(m[1][1]), y, 0.]
        }
    }
    /// Menor rotação que leva a direção unitária `a` até `b`.
    fn arc(a: V, b: V) -> M {
        let c = dot(a, b);
        if c < -0.99999 {
            // meia-volta em torno de um eixo perpendicular qualquer
            let axis = unit(if a[0].abs() < 0.9 { cross(a, [1., 0., 0.]) } else { cross(a, [0., 1., 0.]) });
            let [x, y, z] = axis;
            return M([
                [2. * x * x - 1., 2. * x * y, 2. * x * z],
                [2. * x * y, 2. * y * y - 1., 2. * y * z],
                [2. * x * z, 2. * y * z, 2. * z * z - 1.],
            ]);
        }
        let v = cross(a, b);
        let k = 1. / (1. + c);
        let [x, y, z] = v;
        M([
            [1. - k * (y * y + z * z), -z + k * x * y, y + k * x * z],
            [z + k * x * y, 1. - k * (x * x + z * z), -x + k * y * z],
            [-y + k * x * z, x + k * y * z, 1. - k * (x * x + y * y)],
        ])
    }
}

/// Quatérnio `[x, y, z, w]` de uma matriz de rotação.
fn quat(m: &M) -> [f64; 4] {
    let m = &m.0;
    let tr = m[0][0] + m[1][1] + m[2][2];
    if tr > 0. {
        let s = 0.5 / (tr + 1.).sqrt();
        [(m[2][1] - m[1][2]) * s, (m[0][2] - m[2][0]) * s, (m[1][0] - m[0][1]) * s, 0.25 / s]
    } else if m[0][0] > m[1][1] && m[0][0] > m[2][2] {
        let s = 2. * (1. + m[0][0] - m[1][1] - m[2][2]).sqrt();
        [0.25 * s, (m[0][1] + m[1][0]) / s, (m[0][2] + m[2][0]) / s, (m[2][1] - m[1][2]) / s]
    } else if m[1][1] > m[2][2] {
        let s = 2. * (1. + m[1][1] - m[0][0] - m[2][2]).sqrt();
        [(m[0][1] + m[1][0]) / s, 0.25 * s, (m[1][2] + m[2][1]) / s, (m[0][2] - m[2][0]) / s]
    } else {
        let s = 2. * (1. + m[2][2] - m[0][0] - m[1][1]).sqrt();
        [(m[0][2] + m[2][0]) / s, (m[1][2] + m[2][1]) / s, 0.25 * s, (m[1][0] - m[0][1]) / s]
    }
}

fn from_quat(q: [f64; 4]) -> M {
    let [x, y, z, w] = q;
    M([
        [1. - 2. * (y * y + z * z), 2. * (x * y - z * w), 2. * (x * z + y * w)],
        [2. * (x * y + z * w), 1. - 2. * (x * x + z * z), 2. * (y * z - x * w)],
        [2. * (x * z - y * w), 2. * (y * z + x * w), 1. - 2. * (x * x + y * y)],
    ])
}

/// Mistura dois ângulos de Euler XYZ pela menor rotação (slerp). Nos extremos devolve os
/// próprios ângulos, para a cinemática direta do rastro bater com a pose aplicada.
fn blend(a: V, b: V, t: f64) -> V {
    if t <= 0. {
        return a;
    }
    if t >= 1. {
        return b;
    }
    let p = quat(&M::euler(a));
    let mut q = quat(&M::euler(b));
    let mut c: f64 = (0..4).map(|i| p[i] * q[i]).sum();
    if c < 0. {
        q = q.map(|v| -v);
        c = -c;
    }
    let r = if c > 0.9995 {
        std::array::from_fn(|i| mix(p[i], q[i], t))
    } else {
        let th = c.min(1.).acos();
        let (sa, sb) = (((1. - t) * th).sin() / th.sin(), (t * th).sin() / th.sin());
        std::array::from_fn(|i| p[i] * sa + q[i] * sb)
    };
    let l = r.iter().map(|v| v * v).sum::<f64>().sqrt();
    from_quat(r.map(|v| v / l)).to_euler()
}

// ------------------------------------------------------------------------------- o golpe

/// Índices de uma pose-chave: mão (azimute, elevação, extensão 0..1 do braço), lâmina (azimute,
/// elevação), tronco (giro, inclinação para a frente, inclinação lateral) e passo à frente (m).
const HAZ: usize = 0;
const HEL: usize = 1;
const EXT: usize = 2;
const BAZ: usize = 3;
const BEL: usize = 4;
const TURN: usize = 5;
const LEAN: usize = 6;
const ROLL: usize = 7;
const STEP: usize = 8;
const N: usize = 9;
type P = [f64; N];

/// Repouso: braço caído, arma para a frente. Só serve de ponto de partida e de chegada (o peso
/// do golpe é zero aí, a pose de respiração manda).
const REST: P = [-0.1, -1.42, 0.97, 0., 0.35, 0., 0., 0., 0.];

/// Um movimento: preparação, impacto e fim do acompanhamento.
struct Move {
    windup: P,
    impact: P,
    follow: P,
}

// Corte da direita para a esquerda (o braço da arma fica na direita da figura, lado -x).
const FOREHAND: Move = Move {
    windup: [-1.85, 0.6, 0.6, -2.45, 0.85, -0.55, -0.06, 0.05, 0.],
    impact: [-0.08, -0.08, 0.98, 0.04, -0.22, 0.12, 0.12, 0., 0.22],
    follow: [0.95, -0.55, 0.88, 1.7, -0.75, 0.55, 0.17, -0.04, 0.2],
};
// Revés: da esquerda para a direita, a mão começa perto do ombro esquerdo.
const BACKHAND: Move = Move {
    windup: [0.78, 0.5, 0.55, 2.25, 0.7, 0.55, -0.04, -0.05, 0.],
    impact: [-0.12, -0.1, 0.98, -0.06, -0.25, -0.1, 0.12, 0., 0.22],
    follow: [-1.55, -0.55, 0.86, -2.0, -0.7, -0.5, 0.15, 0.04, 0.2],
};
// De cima para baixo: a arma passa por cima da cabeça.
const CHOP: Move = Move {
    windup: [-0.3, 1.3, 0.72, -0.1, 2.25, -0.3, -0.16, 0.05, 0.],
    impact: [-0.08, 0.02, 0.98, -0.02, -0.3, 0.05, 0.24, 0., 0.24],
    follow: [0.05, -0.78, 0.9, 0.05, -1.1, 0.12, 0.36, -0.02, 0.24],
};
// Estocada: recolhe junto do quadril e estica.
const THRUST: Move = Move {
    windup: [-0.55, -0.38, 0.42, -0.4, 0.28, -0.38, -0.05, 0., -0.04],
    impact: [-0.06, -0.04, 0.99, 0., -0.04, 0.22, 0.14, 0., 0.3],
    follow: [0.02, -0.08, 0.99, 0.08, -0.08, 0.26, 0.16, 0., 0.32],
};

#[derive(Clone, Copy, PartialEq, Debug)]
enum Style {
    Slash,
    Chop,
    Thrust,
}

/// Tempos de um estilo (s): preparação, corte, acompanhamento, retomada (entre os dois cortes
/// do crítico) e volta ao repouso.
fn timing(style: Style) -> [f64; 5] {
    match style {
        Style::Slash => [0.2, 0.1, 0.11, 0.1, 0.3],
        Style::Chop => [0.24, 0.1, 0.1, 0.12, 0.32],
        Style::Thrust => [0.15, 0.07, 0.07, 0.1, 0.26],
    }
}

/// Estilo, ritmo (multiplica os tempos), amplitude do tronco, se usa as duas mãos (distância da
/// mão esquerda no cabo, m; 0 = uma mão) e onde começa a faixa do rastro (0 no cabo, 1 na ponta).
fn style(kind: u32) -> (Style, f64, f64, f64, f64) {
    use crate::swipe::*;
    match kind {
        NONE => (Style::Slash, 0.8, 0.8, 0., 0.),
        DAGGER => (Style::Thrust, 0.9, 0.8, 0., 0.2),
        SWORD => (Style::Slash, 1., 1., 0., 0.22),
        LONGSWORD => (Style::Slash, 1.06, 1.05, 0., 0.22),
        GREATSWORD => (Style::Slash, 1.3, 1.35, 0.14, 0.26),
        AXE => (Style::Chop, 1., 1., 0., 0.55),
        GREATAXE => (Style::Chop, 1.3, 1.3, 0.24, 0.6),
        MACE => (Style::Chop, 1., 1., 0., 0.55),
        SPEAR => (Style::Thrust, 1.15, 1.1, 0.32, 0.7),
        STAFF => (Style::Slash, 1.15, 1.3, 0.34, 0.5),
        _ => (Style::Slash, 1., 1., 0., 0.22),
    }
}

/// Medidas do boneco, lidas dos objetos de verdade no começo do golpe (espaço local de cada pai).
#[derive(Clone, Copy, Default, Debug)]
struct Rig {
    scale: f64,
    body: V,
    /// Ombros: braço da arma (direita, -x) e o outro.
    shoulder: [V; 2],
    elbow: V,
    hand: V,
    /// Ponta e empunhadura da arma no espaço da mão.
    tip: V,
    grip: V,
    /// Inclinação de repouso do tronco.
    lean: f64,
    /// A outra mão está livre (sem escudo nem segunda arma): armas de duas mãos usam as duas.
    free: bool,
}

const RIG_LEN: usize = 24;

impl Rig {
    fn read(b: &[f64]) -> Rig {
        let v = |i: usize| [b[i], b[i + 1], b[i + 2]];
        Rig {
            scale: b[0],
            body: v(1),
            shoulder: [v(4), v(7)],
            elbow: v(10),
            hand: v(13),
            tip: v(16),
            grip: v(19),
            lean: b[22],
            free: b[23] != 0.,
        }
    }
}

#[derive(Clone, Copy)]
struct Key {
    t: f64,
    p: P,
    stop: bool,
}

/// Um golpe em andamento.
#[derive(Clone, Copy)]
struct Strike {
    kind: u32,
    rig: Rig,
    keys: [Key; 8],
    count: usize,
    duration: f64,
    impacts: [f64; 2],
    /// Janelas de rastro (começo, fim); a segunda só no crítico.
    windows: [(f64, f64); 2],
    /// Quanto tempo de caminho o rastro mostra.
    life: [f64; 2],
    two_hands: f64,
    inner: f64,
    fire: bool,
    /// Fim da entrada e começo da saída do peso do golpe sobre a pose de respiração.
    blend: (f64, f64),
}

/// Ângulos aplicados nas juntas num instante do golpe.
#[derive(Clone, Copy, Debug, Default)]
struct Joints {
    body: V,
    arm: [V; 2],
    elbow: [f64; 2],
    hand: V,
    step: f64,
}

impl Strike {
    fn plan(kind: u32, side: f64, critical: bool, fire: bool, rig: Rig) -> Strike {
        let (st, pace, amp, two, inner) = style(kind);
        let two = if rig.free { two } else { 0. };
        let [tw, tc, tf, tr, rec] = timing(st).map(|t| t * pace);
        let first = match st {
            Style::Slash if side < 0. => &BACKHAND,
            Style::Slash => &FOREHAND,
            Style::Chop => &CHOP,
            Style::Thrust => &THRUST,
        };
        let second = match st {
            Style::Slash if side < 0. => &FOREHAND,
            Style::Slash | Style::Chop => &BACKHAND,
            Style::Thrust => &THRUST,
        };
        // o crítico é um golpe mais forte: tronco gira mais e o passo é maior
        let force = if critical { 1.18 } else { 1. };
        let wide = |p: &P| {
            let mut p = *p;
            p[TURN] *= amp * force;
            p[STEP] *= force;
            p
        };
        let mut keys = [Key { t: 0., p: REST, stop: true }; 8];
        let mut n = 1;
        let mut t = 0.;
        let mut push = |t: f64, p: P, stop: bool| {
            keys[n] = Key { t, p, stop };
            n += 1;
        };
        let mut impacts = [-1.; 2];
        let mut windows = [(-1., -1.); 2];
        let moves: &[&Move] = if critical { &[first, second] } else { &[first] };
        for (i, m) in moves.iter().enumerate() {
            t += if i == 0 { tw } else { tr };
            let w = t;
            push(t, wide(&m.windup), true);
            t += tc;
            impacts[i] = t;
            push(t, wide(&m.impact), false);
            t += tf;
            push(t, wide(&m.follow), true);
            windows[i] = (w + tc * 0.5, t);
        }
        t += rec;
        push(t, REST, true);
        let count = n;
        let life = tc * 0.75 + tf;
        Strike {
            kind,
            rig,
            keys,
            count,
            duration: t,
            impacts,
            windows,
            life: [life, life],
            two_hands: two,
            inner,
            fire,
            blend: (tw * 0.6, (t - rec + life).max(t - rec * 0.8).min(t - 0.05)),
        }
    }

    /// Pose-chave interpolada (Hermite; as chaves de parada têm velocidade zero, as do impacto
    /// passam direto com a tangente de Catmull-Rom).
    fn sample(&self, age: f64) -> P {
        let keys = &self.keys[..self.count];
        if age <= 0. {
            return keys[0].p;
        }
        let i = (0..keys.len() - 1)
            .find(|&i| age < keys[i + 1].t)
            .unwrap_or(keys.len() - 2);
        let (a, b) = (&keys[i], &keys[i + 1]);
        let h = (b.t - a.t).max(1e-6);
        let s = ((age - a.t) / h).clamp(0., 1.);
        let tangent = |j: usize, c: usize| {
            let k = &keys[j];
            if k.stop || j == 0 || j + 1 >= keys.len() {
                0.
            } else {
                (keys[j + 1].p[c] - keys[j - 1].p[c]) / (keys[j + 1].t - keys[j - 1].t)
            }
        };
        let (s2, s3) = (s * s, s * s * s);
        let h00 = 2. * s3 - 3. * s2 + 1.;
        let h10 = s3 - 2. * s2 + s;
        let h01 = -2. * s3 + 3. * s2;
        let h11 = s3 - s2;
        std::array::from_fn(|c| {
            h00 * a.p[c] + h10 * h * tangent(i, c) + h01 * b.p[c] + h11 * h * tangent(i + 1, c)
        })
    }

    /// Peso do golpe sobre a pose de respiração: entra na preparação, sai na volta.
    fn weight(&self, age: f64) -> f64 {
        smooth(0., self.blend.0, age) * (1. - smooth(self.blend.1, self.duration, age))
    }

    /// Resolve as juntas para a pose-chave `p`.
    fn joints(&self, p: &P) -> Joints {
        let r = &self.rig;
        let (l1, l2) = (len(r.elbow), len(r.hand));
        let reach = l1 + l2;
        let body = [r.lean + p[LEAN], p[TURN], p[ROLL]];
        // braço da arma: a mão vai até o alvo da pose (ombro + direção x extensão)
        let s1 = r.shoulder[0];
        let target = add(s1, mul(dir(p[HAZ], p[HEL]), p[EXT] * reach));
        let (arm1, e1) = ik(s1, target, l1, l2, [-1., -0.55, -0.3]);
        // pulso: a lâmina aponta para a direção da pose
        let parent = arm1.mul(&M::rx(e1));
        let blade = unit(sub(r.tip, r.grip));
        let want = parent.t().v(dir(p[BAZ], p[BEL]));
        let hand = M::arc(blade, unit(want)).to_euler();
        let arm1 = arm1.to_euler();
        // outro braço: segura o cabo mais abaixo (duas mãos) ou guarda o escudo à frente
        let s0 = r.shoulder[1];
        let (arm0, e0) = if self.two_hands > 0. {
            let f = self.forward(&Joints { body, arm: [arm1, [0.; 3]], elbow: [e1, 0.], hand, step: 0. });
            let grip = f.1;
            let down = unit(sub(f.1, f.0));
            let at = add(grip, mul(down, self.two_hands));
            ik(s0, at, l1, l2, [1., -0.55, -0.3])
        } else {
            let guard = add(s0, mul(dir(0.3 + 0.25 * p[TURN], -0.85), 0.82 * reach));
            ik(s0, guard, l1, l2, [1., -0.4, -0.4])
        };
        Joints {
            body,
            arm: [arm1, arm0.to_euler()],
            elbow: [e1, e0],
            hand,
            step: p[STEP],
        }
    }

    /// Ponta e empunhadura no espaço do tronco (antes da rotação do tronco), com as mesmas
    /// matrizes de Euler que o Three.js monta.
    fn forward(&self, j: &Joints) -> (V, V) {
        let r = &self.rig;
        let arm = M::euler(j.arm[0]);
        let elbow = M::rx(j.elbow[0]);
        let hand = M::euler(j.hand);
        let at = |p: V| add(r.shoulder[0], arm.v(add(r.elbow, elbow.v(add(r.hand, hand.v(p))))));
        (at(r.tip), at(r.grip))
    }

    /// Ponta e começo da faixa no mundo, com a raiz em `root` virada para `rot`.
    fn world(&self, j: &Joints, root: V, rot: f64) -> (V, V) {
        let r = &self.rig;
        let (tip, grip) = self.forward(j);
        let body = M::euler(j.body);
        let yaw = M::ry(rot);
        let place = |p: V| add(root, mul(yaw.v(add(r.body, body.v(p))), r.scale));
        let inner = add(grip, mul(sub(tip, grip), self.inner));
        (place(tip), place(inner))
    }
}

/// Cinemática inversa de dois ossos pendurados em -y (ombro→cotovelo→pulso). Devolve a rotação
/// do ombro e o ângulo do cotovelo (negativo dobra para +z local, como no boneco). O cotovelo
/// aponta para o lado de `pole`.
fn ik(shoulder: V, target: V, l1: f64, l2: f64, pole: V) -> (M, f64) {
    let d = sub(target, shoulder);
    let dist = len(d).clamp((l1 - l2).abs() + 1e-3, (l1 + l2) * 0.999);
    let cos_e = ((dist * dist - l1 * l1 - l2 * l2) / (2. * l1 * l2)).clamp(-1., 1.);
    let e = -cos_e.acos();
    let hand = [0., -l1 - l2 * e.cos(), -l2 * e.sin()];
    let a_l = unit(hand);
    let elbow = [0., -l1, 0.];
    let b_l = unit(sub(elbow, mul(a_l, dot(elbow, a_l))));
    let c_l = cross(a_l, b_l);
    let a_w = unit(d);
    let mut b = sub(pole, mul(a_w, dot(pole, a_w)));
    if len(b) < 1e-6 {
        b = sub([0., 0., -1.], mul(a_w, a_w[2] * -1.));
    }
    let b_w = unit(b);
    let c_w = cross(a_w, b_w);
    let r = M::cols(a_w, b_w, c_w).mul(&M::cols(a_l, b_l, c_l).t());
    (r, e)
}

// ------------------------------------------------------------------------------ a reação

#[derive(Clone, Copy, PartialEq, Debug)]
enum Hurt {
    Hit,
    Critical,
    Dodge,
    Lethal,
}

#[derive(Clone, Copy)]
struct React {
    hurt: Hurt,
    /// Força 0..1 (dano relativo aos PV).
    power: f64,
    /// Direção do empurrão no mundo (x, z); NaN = para trás de quem apanha.
    push: (f64, f64),
    /// Só o tronco (a magia de terra já arremessa a figura).
    trunk: bool,
    /// Lado da esquiva (+1/-1).
    side: f64,
    duration: f64,
}

/// Resposta de uma mola amortecida a um tranco no instante 0, normalizada para pico 1.
fn spring(t: f64, hz: f64, zeta: f64) -> f64 {
    if t <= 0. {
        return 0.;
    }
    let w = 2. * PI * hz;
    let wd = w * (1. - zeta * zeta).max(1e-4).sqrt();
    let tp = (wd / (zeta * w)).atan() / wd;
    let peak = (-zeta * w * tp).exp() * (wd * tp).sin();
    (-zeta * w * t).exp() * (wd * t).sin() / peak
}

/// Deslocamentos da reação num instante.
#[derive(Clone, Copy, Default, Debug, PartialEq)]
struct Recoil {
    /// Raiz (mundo): x, y (abaixa), z.
    root: V,
    /// Tronco: frente (+ dobra para a frente), giro, lado.
    body: V,
    head: f64,
    /// Braços: abrir para os lados e erguer.
    open: f64,
    raise: f64,
    /// Perna que recua (rotação) e joelhos dobrando.
    step: f64,
    knees: f64,
    stun: f64,
}

impl React {
    fn new(amount: f64, hp: f64, max: f64, critical: bool, miss: bool, trunk: bool, push: (f64, f64), seed: f64) -> React {
        let max = max.max(1.);
        let rel = (amount.max(0.) / max).min(1.);
        let lethal = !miss && amount > 0. && amount >= hp && hp > 0.;
        let hurt = if miss {
            Hurt::Dodge
        } else if lethal {
            Hurt::Lethal
        } else if critical {
            Hurt::Critical
        } else {
            Hurt::Hit
        };
        let mut power = (0.32 + 2.2 * rel).clamp(0.32, 1.);
        if critical {
            power = power.max(0.8);
        }
        let duration = match hurt {
            Hurt::Hit => 0.62,
            Hurt::Critical => 1.4,
            Hurt::Dodge => 0.5,
            Hurt::Lethal => 2.6,
        };
        React {
            hurt,
            power,
            push,
            trunk,
            side: if seed.fract() < 0.5 { 1. } else { -1. },
            duration,
        }
    }

    fn at(&self, age: f64, rot: f64) -> Recoil {
        let t = age;
        let s = self.power;
        // direção do empurrão no mundo e no espaço da figura (que olha para +z)
        let (dx, dz) = if self.push.0.is_finite() && self.push.1.is_finite() && self.push.0.hypot(self.push.1) > 1e-6 {
            let l = self.push.0.hypot(self.push.1);
            (self.push.0 / l, self.push.1 / l)
        } else {
            (-rot.sin(), -rot.cos())
        };
        let (sn, cs) = rot.sin_cos();
        let lx = dx * cs - dz * sn;
        let lz = dx * sn + dz * cs;
        // volta macia ao fim (o golpe fatal só volta se a figura não cair)
        let fade = 1. - smooth(self.duration - 0.18, self.duration, t);
        let mut r = Recoil::default();
        match self.hurt {
            Hurt::Dodge => {
                // passo curto para o lado, abaixando um pouco e inclinando para longe do golpe
                let k = spring(t, 1.6, 0.62) * fade;
                let (sx, sz) = (-dz * self.side, dx * self.side);
                let d = 0.24 * k;
                r.root = [sx * d, -0.035 * k, sz * d];
                let side_l = -lz * self.side; // lado da esquiva no espaço da figura (x local)
                r.body = [-0.08 * k, 0.25 * k * self.side, -0.2 * k * side_l];
                r.head = -0.06 * k;
                r.open = 0.15 * k;
                r.step = 0.;
                r.knees = 0.12 * k;
            }
            Hurt::Hit => {
                let push = 0.16 * s * spring(t, 1.7, 0.5);
                let tilt = 0.34 * s * spring(t, 2.3, 0.3);
                let head = 0.55 * s * spring(t, 3.1, 0.34);
                let open = 0.5 * s * spring(t, 2.0, 0.45);
                let step = 0.4 * s * spring(t, 1.5, 0.6);
                r.root = [dx * push, -0.025 * s * spring(t, 1.8, 0.6), dz * push];
                r.body = [tilt * lz, 0.5 * tilt * lx, -tilt * lx];
                r.head = head * lz;
                r.open = open;
                r.raise = 0.4 * open;
                r.step = step;
                r.knees = 0.1 * step;
                r = r.scaled(fade);
            }
            Hurt::Critical | Hurt::Lethal => {
                // tranco forte: vai longe, dobra, as pernas cedem (quase cai) e cambaleia
                let lethal = self.hurt == Hurt::Lethal;
                let push = 0.3 * s * spring(t, 1.15, 0.42);
                let tilt = 0.52 * s * spring(t, 1.9, 0.28);
                let head = 0.75 * s * spring(t, 2.6, 0.3);
                let open = 0.75 * s * spring(t, 1.5, 0.4);
                let step = 0.6 * s * spring(t, 1.2, 0.55);
                let buckle = spring(t, 0.85, 0.5);
                let sway = 0.14 * (2. * PI * 2.1 * t).sin() * (-1.8 * t).exp() * smooth(0.15, 0.35, t);
                r.root = [dx * push, -0.11 * s * buckle, dz * push];
                r.body = [tilt * lz + 0.12 * buckle, 0.5 * tilt * lx + sway * 0.5, -tilt * lx + sway];
                r.head = head * lz;
                r.open = open;
                r.raise = 0.35 * open;
                r.step = step;
                r.knees = 0.5 * buckle * s;
                if lethal {
                    // desaba e fica: tronco dobrado, cabeça pendida, pernas cedendo
                    let hold = smooth(0.25, 0.7, t);
                    let slump = Recoil {
                        root: [dx * 0.12, -0.16, dz * 0.12],
                        body: [0.5, 0., 0.08],
                        head: 0.35,
                        open: 0.25,
                        raise: -0.1,
                        step: 0.25,
                        knees: 0.7,
                        stun: 0.,
                    };
                    r = r.lerp(&slump, hold);
                } else {
                    r.stun = smooth(0.08, 0.25, t) * (1. - smooth(1.05, 1.32, t));
                }
                r = r.scaled(fade);
            }
        }
        if self.trunk {
            r.root = [0.; 3];
            r.step = 0.;
            r.knees = 0.;
        }
        r
    }
}

impl Recoil {
    fn scaled(mut self, k: f64) -> Recoil {
        self.root = mul(self.root, k);
        self.body = mul(self.body, k);
        self.head *= k;
        self.open *= k;
        self.raise *= k;
        self.step *= k;
        self.knees *= k;
        self.stun *= k;
        self
    }
    fn lerp(&self, o: &Recoil, t: f64) -> Recoil {
        let v = |a: V, b: V| [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
        Recoil {
            root: v(self.root, o.root),
            body: v(self.body, o.body),
            head: mix(self.head, o.head, t),
            open: mix(self.open, o.open, t),
            raise: mix(self.raise, o.raise, t),
            step: mix(self.step, o.step, t),
            knees: mix(self.knees, o.knees, t),
            stun: mix(self.stun, o.stun, t),
        }
    }
}

// ------------------------------------------------------------------------------ as vagas

const SLOTS: usize = 32;

struct Ring<T: Copy> {
    items: [Option<(u32, T)>; SLOTS],
    next: u32,
}

impl<T: Copy> Ring<T> {
    const fn new() -> Self {
        Ring { items: [None; SLOTS], next: 0 }
    }
    /// Guarda e devolve o número (vaga + 1 + geração × SLOTS); nunca 0.
    fn put(&mut self, v: T) -> u32 {
        let id = self.next;
        self.next = self.next.wrapping_add(1);
        let handle = (id % (u32::MAX / 2)) + 1;
        self.items[(handle as usize - 1) % SLOTS] = Some((handle, v));
        handle
    }
    fn get(&self, handle: u32) -> Option<T> {
        if handle == 0 {
            return None;
        }
        match self.items[(handle as usize - 1) % SLOTS] {
            Some((h, v)) if h == handle => Some(v),
            _ => None,
        }
    }
    fn drop(&mut self, handle: u32) {
        if handle == 0 {
            return;
        }
        let i = (handle as usize - 1) % SLOTS;
        if matches!(self.items[i], Some((h, _)) if h == handle) {
            self.items[i] = None;
        }
    }
}

thread_local! {
    static STRIKES: RefCell<Ring<Strike>> = const { RefCell::new(Ring::new()) };
    static REACTS: RefCell<Ring<React>> = const { RefCell::new(Ring::new()) };
    static SIDE: std::cell::Cell<u32> = const { std::cell::Cell::new(0) };
}

/// Começa um golpe. Lê do buffer as medidas do boneco (`RIG_LEN` números: escala, posição do
/// tronco, ombro da arma, outro ombro, cotovelo, pulso, ponta e empunhadura da arma na mão,
/// inclinação do tronco e 1 se a outra mão está livre). `side` +1/-1 força o lado do corte (0 alterna).
/// Devolve o número do golpe (0 = arma sem golpe) e escreve `[duração, impacto 1, impacto 2]`.
#[no_mangle]
pub extern "C" fn strike_start(kind: u32, side: f64, critical: bool, fire: bool) -> u32 {
    let mut handle = 0;
    buffer(|b| {
        if b.len() < RIG_LEN {
            return;
        }
        let rig = Rig::read(b);
        if !(rig.scale > 0.) || len(rig.elbow) < 1e-3 || len(rig.hand) < 1e-3 || len(sub(rig.tip, rig.grip)) < 1e-3 {
            return;
        }
        let side = if side != 0. {
            side.signum()
        } else {
            SIDE.with(|c| {
                let n = c.get();
                c.set(n.wrapping_add(1));
                if n % 2 == 0 { 1. } else { -1. }
            })
        };
        let s = Strike::plan(kind, side, critical, fire, rig);
        b[0] = s.duration;
        b[1] = s.impacts[0];
        b[2] = s.impacts[1];
        handle = STRIKES.with(|r| r.borrow_mut().put(s));
    });
    handle
}

/// Começa a reação de quem apanhou. `push_x/push_z` é a direção do empurrão no mundo (de quem
/// bateu para quem apanha); NaN = sem origem (recua para trás). Devolve o número da reação e
/// escreve `[duração, tipo]` (0 acerto, 1 crítico, 2 esquiva, 3 fatal).
#[no_mangle]
#[allow(clippy::too_many_arguments)]
pub extern "C" fn react_start(amount: f64, hp: f64, max: f64, critical: bool, miss: bool, trunk: bool, push_x: f64, push_z: f64, seed: f64) -> u32 {
    let r = React::new(amount, hp, max, critical, miss, trunk, (push_x, push_z), seed);
    let handle = REACTS.with(|s| s.borrow_mut().put(r));
    buffer(|b| {
        if b.len() >= 2 {
            b[0] = r.duration;
            b[1] = match r.hurt {
                Hurt::Hit => 0.,
                Hurt::Critical => 1.,
                Hurt::Dodge => 2.,
                Hurt::Lethal => 3.,
            };
        }
    });
    handle
}

/// Esquece golpes e reações (troca de cena).
#[no_mangle]
pub extern "C" fn strike_clear() {
    STRIKES.with(|r| *r.borrow_mut() = Ring::new());
    REACTS.with(|r| *r.borrow_mut() = Ring::new());
}

// Campos da linha de `animate_scene` depois da pose (índices em `pose`, que começa no 16 da linha).
pub const S_HANDLE: usize = 22;
pub const S_AGE: usize = 23;
pub const R_HANDLE: usize = 24;
pub const R_AGE: usize = 25;
pub const LIFT: usize = 26;
pub const BODY_Z: usize = 27;
pub const HEAD_X: usize = 28;
pub const ARM0_Z: usize = 29;
pub const ARM1_Z: usize = 30;
pub const HAND_X: usize = 31;
pub const STUN: usize = 34;
pub const FLAG: usize = 35;
/// Tamanho da parte da linha depois do estado (pose + raiz + golpe e reação).
pub const POSE_LEN: usize = 38;
/// Abertura de repouso dos braços (`arm.rotation.z` em builders.ts).
const SPLAY: f64 = 0.1;

/// Cotovelo de quem segura arma ou luz, giro do antebraço que põe o escudo na frente do corpo e
/// limite do pulso (rad).
const GUARD_ELBOW: f64 = -1.05;
const SHIELD_ARM: f64 = -0.45;
const SHIELD_ELBOW: f64 = -0.9;
const SHIELD_TURN: f64 = -0.85;
const WRIST: f64 = 0.5;

/// Guarda: quem segura algo dobra o cotovelo, deixa o cabo em pé no punho e a lâmina na direção do
/// inimigo. `right` e `left` são a soma pedida para braço + cotovelo + pulso (negativa; 0 = mão vazia;
/// `left` positivo = escudo). A corrida só balança um pouco os braços ocupados; no golpe genérico e na
/// magia a pose original volta. Espelhada em `src/render/hold.ts`.
fn guard(pose: &mut [f64], right: f64, left: f64, lunge: f64, cast: f64) {
    let act = (PI * lunge.clamp(0., 1.)).sin().max((cast * 4.5).clamp(0., 1.));
    if right < 0. {
        let arm = mix(pose[17] * 0.35 + 0.1, pose[17], act);
        let elbow = mix(GUARD_ELBOW + pose[18] * 0.25, pose[18], act);
        pose[17] = arm;
        pose[18] = elbow;
        pose[HAND_X] = (right - arm - elbow).clamp(-WRIST, WRIST) * (1. - act);
    }
    if left != 0. {
        let shield = left > 0.;
        let act = act * 0.4;
        let bend = if shield { SHIELD_ELBOW } else { GUARD_ELBOW };
        pose[12] = mix(pose[12] * 0.3 + if shield { SHIELD_ARM } else { 0.1 }, pose[12], act);
        pose[13] = mix(bend + pose[13] * 0.2, pose[13], act);
        if shield {
            pose[14] = mix(SHIELD_TURN, pose[14], act);
        }
    }
}

/// Aplica golpe e reação na pose de uma criatura (chamado por `animate_scene` depois da pose de
/// respiração/corrida). `state` são os 16 números do começo da linha.
pub fn apply(state: &mut [f64], pose: &mut [f64], dt: f64) {
    let human = state[15] != 0.;
    let dead = state[13] != 0.;
    let rot = state[4];
    // repouso dos canais extras
    pose[LIFT] = 0.;
    pose[BODY_Z] = 0.;
    pose[HEAD_X] = 0.;
    // cada figura pode trazer a própria abertura (ombreiras, casacos largos)
    let splay = if pose[ARM0_Z] > 0. && pose[ARM0_Z] < 1. {
        pose[ARM0_Z]
    } else {
        SPLAY
    };
    pose[ARM0_Z] = splay;
    pose[ARM1_Z] = -splay;
    let (right, left) = (pose[HAND_X], pose[HAND_X + 1]);
    pose[HAND_X..HAND_X + 3].fill(0.);
    if human && !dead {
        guard(pose, right, left, state[8], state[9]);
    }
    pose[STUN] = 0.;
    pose[FLAG] = 0.;
    if dead {
        let (s, r) = (pose[S_HANDLE] as u32, pose[R_HANDLE] as u32);
        STRIKES.with(|x| x.borrow_mut().drop(s));
        REACTS.with(|x| x.borrow_mut().drop(r));
        pose[S_HANDLE] = 0.;
        pose[R_HANDLE] = 0.;
        return;
    }
    let sh = pose[S_HANDLE] as u32;
    if sh != 0 {
        let age = pose[S_AGE] + dt;
        match STRIKES.with(|x| x.borrow().get(sh)) {
            Some(s) if age < s.duration && human => {
                pose[S_AGE] = age;
                pose[FLAG] = 1.;
                let w = s.weight(age);
                let j = s.joints(&s.sample(age));
                let old_turn = pose[2];
                pose[3] = mix(pose[3], j.body[0], w);
                pose[2] = mix(pose[2], j.body[1], w);
                pose[BODY_Z] = mix(0., j.body[2], w);
                pose[6] += (old_turn - pose[2]) * 0.58;
                pose[4] = mix(pose[4], 1., w);
                // braço da arma (arms[1]) e o outro (arms[0])
                // (mistura das rotações por quatérnio: a pose de respiração e a do golpe
                // descrevem o mesmo braço com ângulos de Euler bem diferentes)
                let a1 = blend([pose[17], pose[19], -splay], j.arm[0], w);
                pose[17] = a1[0];
                pose[19] = a1[1];
                pose[ARM1_Z] = a1[2];
                pose[18] = mix(pose[18], j.elbow[0], w);
                let h = blend([pose[HAND_X], 0., 0.], j.hand, w);
                pose[HAND_X..HAND_X + 3].copy_from_slice(&h);
                let a0 = blend([pose[12], pose[14], splay], j.arm[1], w);
                pose[12] = a0[0];
                pose[14] = a0[1];
                pose[ARM0_Z] = a0[2];
                pose[13] = mix(pose[13], j.elbow[1], w);
                let step = j.step * w;
                pose[20] += rot.sin() * step;
                pose[21] += rot.cos() * step;
            }
            _ => {
                STRIKES.with(|x| x.borrow_mut().drop(sh));
                pose[S_HANDLE] = 0.;
            }
        }
    }
    let rh = pose[R_HANDLE] as u32;
    if rh != 0 {
        let age = pose[R_AGE] + dt;
        match REACTS.with(|x| x.borrow().get(rh)) {
            Some(r) if age < r.duration => {
                pose[R_AGE] = age;
                pose[FLAG] = 1.;
                let k = r.at(age, rot);
                pose[20] += k.root[0];
                pose[21] += k.root[2];
                pose[LIFT] += k.root[1];
                pose[STUN] = k.stun;
                if human {
                    pose[3] += k.body[0];
                    pose[2] += k.body[1];
                    pose[BODY_Z] += k.body[2];
                    pose[HEAD_X] += k.head;
                    pose[ARM0_Z] += k.open;
                    pose[ARM1_Z] -= k.open;
                    pose[12] -= k.raise;
                    pose[17] -= k.raise;
                    // um pé recua (perna 0), o outro firma; joelhos cedem
                    pose[10] += k.step - k.knees * 0.5;
                    pose[11] += k.step * 0.6 + k.knees;
                    pose[15] += -k.step * 0.35 - k.knees * 0.5;
                    pose[16] += k.knees;
                }
            }
            _ => {
                REACTS.with(|x| x.borrow_mut().drop(rh));
                pose[R_HANDLE] = 0.;
            }
        }
    }
}

/// Faixa do rastro de um golpe no quadro de agora. `which` 0 é o primeiro corte, 1 o segundo do
/// crítico. `x, y, z, rot` são a posição e o giro da raiz da figura neste quadro.
///
/// Escreve `[alfa, clarão, r, g, b, brilho, listras, cabeça]` e depois `(segments+1)*2`
/// vértices `[x, y, z, u, v]` no mundo: pares (começo da faixa, ponta) do mais antigo ao mais
/// novo. Devolve o número de vértices (0 = nada a desenhar agora).
#[no_mangle]
#[allow(clippy::too_many_arguments)]
pub extern "C" fn strike_trail(handle: u32, which: usize, age: f64, x: f64, y: f64, z: f64, rot: f64, segments: usize) -> usize {
    let Some(s) = STRIKES.with(|r| r.borrow().get(handle)) else {
        return 0;
    };
    let mut count = 0;
    buffer(|b| {
        count = trail(&s, b, which, age, [x, y, z], rot, segments.max(2));
    });
    count
}

pub const TRAIL_HEADER: usize = 8;

fn trail(s: &Strike, b: &mut [f64], which: usize, age: f64, root: V, rot: f64, segments: usize) -> usize {
    if which > 1 || b.len() < TRAIL_HEADER + (segments + 1) * 10 {
        return 0;
    }
    let (e0, e1) = s.windows[which];
    let life = s.life[which];
    if e0 < 0. || age <= e0 || age - life >= e1 {
        return 0;
    }
    let a0 = e0.max(age - life);
    let a1 = age.min(e1);
    if a1 - a0 < 1e-4 {
        return 0;
    }
    let w = weapon(s.kind);
    let gold = which == 1;
    let (r, g, bl) = if s.fire {
        (1.0, 0.42, 0.12)
    } else if gold {
        (0.95, 0.5, 0.16)
    } else {
        (0.16, 0.48, 1.0)
    };
    let fade_in = smooth(e0, e0 + 0.025, age);
    let fade_out = 1. - smooth(e1, e1 + life * 0.9, age);
    let impact = s.impacts[which];
    let flare = (-((age - impact) / 0.06).powi(2)).exp();
    b[0] = fade_in * fade_out;
    b[1] = flare;
    b[2] = r;
    b[3] = g;
    b[4] = bl;
    b[5] = w.glow * if gold { 1.25 } else { 1. };
    b[6] = w.stripes;
    // a cabeça da faixa fica no último ponto: depois do fim do corte a máscara recua junto
    b[7] = 1.03;
    let dir = (rot.sin(), rot.cos());
    let step_now = s.joints(&s.sample(age)).step;
    let verts = &mut b[TRAIL_HEADER..];
    for i in 0..=segments {
        let f = i as f64 / segments as f64;
        let t = a0 + (a1 - a0) * f;
        let j = s.joints(&s.sample(t));
        let d = j.step - step_now;
        let base = [root[0] + dir.0 * d, root[1], root[2] + dir.1 * d];
        let (tip, inner) = s.world(&j, base, rot);
        // u: 0 na cauda (o mais antigo que ainda aparece) até perto de 1 na ponta
        let u = ((t - (age - life)) / life).clamp(0., 1.);
        for (k, p) in [inner, tip].into_iter().enumerate() {
            let at = (i * 2 + k) * 5;
            verts[at..at + 3].copy_from_slice(&p);
            verts[at + 3] = u;
            verts[at + 4] = k as f64;
        }
    }
    (segments + 1) * 2
}

/// Estrelinhas do atordoamento: `n` estrelas girando sobre a cabeça. Escreve `n × [x, y, z,
/// escala]` relativos ao ponto acima da cabeça.
#[no_mangle]
pub extern "C" fn stun_stars(t: f64, amount: f64, n: usize) {
    buffer(|b| {
        let n = n.min(b.len() / 4);
        let a = amount.clamp(0., 1.);
        for i in 0..n {
            let phase = t * 3.6 + i as f64 * 2. * PI / n as f64;
            let r = 0.2 * (0.6 + 0.4 * a);
            b[i * 4] = phase.cos() * r;
            b[i * 4 + 1] = 0.035 * (t * 7. + i as f64 * 1.7).sin() + 0.05 * (1. - a);
            b[i * 4 + 2] = phase.sin() * r;
            b[i * 4 + 3] = a * (0.75 + 0.25 * (t * 9. + i as f64 * 2.3).sin());
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::board::reserve;
    use crate::swipe::*;

    /// Medidas de um humano do builders.ts (escala 1).
    fn rig() -> Rig {
        Rig {
            scale: 1.,
            body: [0.; 3],
            shoulder: [[-0.185, 1.12, 0.], [0.185, 1.12, 0.]],
            elbow: [0., -0.235, 0.],
            hand: [0., -0.216, 0.],
            // espada curta: empunhadura logo abaixo da mão, lâmina na direção da pega (1,15 rad)
            grip: [0., -0.03, 0.01],
            tip: add([0., -0.03, 0.01], mul([0., 1.15f64.cos(), 1.15f64.sin()], 0.68)),
            lean: 0.,
            free: true,
        }
    }

    fn tip_at(s: &Strike, age: f64) -> V {
        s.world(&s.joints(&s.sample(age)), [0.; 3], 0.).0
    }

    #[test]
    fn euler_ida_e_volta() {
        for e in [[0.3, -0.7, 1.1], [-2.0, 0.4, -0.2], [1.2, 1.3, 2.9]] {
            let m = M::euler(e);
            let back = M::euler(m.to_euler());
            for i in 0..3 {
                for j in 0..3 {
                    assert!((m.0[i][j] - back.0[i][j]).abs() < 1e-9);
                }
            }
        }
        let a = unit([0.2, 0.9, -0.3]);
        let b = unit([-0.7, 0.1, 0.6]);
        let r = M::arc(a, b).v(a);
        assert!(len(sub(r, b)) < 1e-9);
        let r = M::arc(a, mul(a, -1.)).v(a);
        assert!(len(add(r, a)) < 1e-9);
        // quatérnio e mistura
        for e in [[0.3, -0.7, 1.1], [-2.0, 0.4, -0.2], [2.9, 0.1, -3.0]] {
            let back = from_quat(quat(&M::euler(e)));
            let m = M::euler(e);
            assert!((0..3).all(|i| (0..3).all(|j| (m.0[i][j] - back.0[i][j]).abs() < 1e-9)));
        }
        let (a, b) = ([0.1, 0.2, -0.1], [-1.5, 1.0, 0.4]);
        assert_eq!(blend(a, b, 0.), a);
        assert_eq!(blend(a, b, 1.), b);
        let mid = M::euler(blend(a, b, 0.5)).v([0., -1., 0.]);
        let (pa, pb) = (M::euler(a).v([0., -1., 0.]), M::euler(b).v([0., -1., 0.]));
        assert!((dot(mid, pa) - dot(mid, pb)).abs() < 0.05);
    }

    #[test]
    fn cinematica_inversa_alcanca_o_alvo() {
        let s = [-0.185, 1.12, 0.];
        for target in [[-0.4, 1.3, 0.2], [0.05, 0.95, 0.25], [-0.2, 1.5, -0.1], [-0.6, 1.0, 0.]] {
            let (r, e) = ik(s, target, 0.235, 0.216, [-1., -0.55, -0.3]);
            let r = M::euler(r.to_euler());
            let hand = add(s, r.v(add([0., -0.235, 0.], M::rx(e).v([0., -0.216, 0.]))));
            assert!(len(sub(hand, target)) < 1e-6, "{hand:?} {target:?}");
            assert!(e <= 0.);
        }
        // longe demais: estica na direção do alvo
        let (r, e) = ik(s, [-0.185, 1.12, 3.], 0.235, 0.216, [-1., 0., 0.]);
        let hand = add(s, r.v(add([0., -0.235, 0.], M::rx(e).v([0., -0.216, 0.]))));
        assert!(hand[2] > 0.44 && (hand[1] - 1.12).abs() < 0.03);
    }

    #[test]
    fn lamina_aponta_para_a_pose() {
        let s = Strike::plan(SWORD, 1., false, false, rig());
        for age in [0.2, 0.3, 0.41] {
            let p = s.sample(age);
            let j = s.joints(&p);
            let (tip, grip) = s.forward(&j);
            let want = dir(p[BAZ], p[BEL]);
            assert!(dot(unit(sub(tip, grip)), want) > 0.999, "idade {age}");
        }
    }

    #[test]
    fn corte_lateral_cruza_pela_frente_na_hora_do_impacto() {
        let s = Strike::plan(SWORD, 1., false, false, rig());
        let start = tip_at(&s, s.windows[0].0);
        let hit = tip_at(&s, s.impacts[0]);
        let end = tip_at(&s, s.windows[0].1);
        // olhando para +z, a direita é -x: começa à direita (e atrás), termina à esquerda
        assert!(start[0] < -0.3, "{start:?}");
        assert!(end[0] > 0.3, "{end:?}");
        // no impacto a ponta passa pelo quadrado da frente, na altura do tronco
        assert!(hit[2] > 0.85 && hit[0].abs() < 0.3 && hit[1] > 0.6 && hit[1] < 1.4, "{hit:?}");
        // revés: espelhado
        let b = Strike::plan(SWORD, -1., false, false, rig());
        assert!(tip_at(&b, b.windows[0].0)[0] > 0.2 && tip_at(&b, b.windows[0].1)[0] < -0.3);
    }

    #[test]
    fn machado_desce_de_cima() {
        let s = Strike::plan(AXE, 1., false, false, rig());
        let top = tip_at(&s, s.keys[1].t);
        let hit = tip_at(&s, s.impacts[0]);
        let end = tip_at(&s, s.windows[0].1);
        assert!(top[1] > 1.6, "{top:?}");
        assert!(hit[2] > 0.7 && hit[1] < top[1], "{hit:?}");
        assert!(end[1] < hit[1], "{end:?}");
    }

    #[test]
    fn estocada_vai_para_a_frente_e_e_curta() {
        let s = Strike::plan(DAGGER, 1., false, false, rig());
        let back = tip_at(&s, s.keys[1].t);
        let hit = tip_at(&s, s.impacts[0]);
        assert!(hit[2] > back[2] + 0.3, "{back:?} {hit:?}");
        let sword = Strike::plan(SWORD, 1., false, false, rig());
        assert!(s.duration < sword.duration && s.impacts[0] < sword.impacts[0]);
        // duas mãos: mais lento e o tronco gira mais
        let great = Strike::plan(GREATSWORD, 1., false, false, rig());
        assert!(great.duration > sword.duration * 1.2 && great.two_hands > 0.);
    }

    #[test]
    fn critico_tem_dois_cortes() {
        let s = Strike::plan(SWORD, 1., true, false, rig());
        assert!(s.impacts[1] > s.impacts[0] && s.windows[1].0 > s.windows[0].1 - 1e-9);
        // o segundo volta da esquerda para a direita
        let a = tip_at(&s, s.windows[1].0);
        let b = tip_at(&s, s.windows[1].1);
        assert!(a[0] > b[0] + 0.5, "{a:?} {b:?}");
        let plain = Strike::plan(SWORD, 1., false, false, rig());
        assert!(s.duration > plain.duration && plain.impacts[1] < 0.);
    }

    #[test]
    fn rastro_segue_a_ponta_da_lamina() {
        let mut r = rig();
        r.scale = 1.1;
        let s = Strike::plan(LONGSWORD, 1., true, false, r);
        let h = STRIKES.with(|x| x.borrow_mut().put(s));
        let seg = 24;
        let root = [3.5, 0.02, 7.5];
        let rot: f64 = 0.9;
        for which in 0..2 {
            let (e0, e1) = s.windows[which];
            for k in 1..12 {
                let age = e0 + (e1 - e0 + s.life[which]) * k as f64 / 12.;
                reserve(TRAIL_HEADER + (seg + 1) * 10);
                // a raiz já tem o passo do golpe deste quadro
                let step = s.joints(&s.sample(age)).step;
                let now = [root[0] + rot.sin() * step, root[1], root[2] + rot.cos() * step];
                let n = strike_trail(h, which, age, now[0], now[1], now[2], rot, seg);
                let mut b = vec![];
                buffer(|x| b = x.to_vec());
                if age >= e1 + s.life[which] {
                    assert_eq!(n, 0);
                    continue;
                }
                assert_eq!(n, (seg + 1) * 2);
                // a ponta mais nova do rastro é a ponta da arma agora
                if age <= e1 {
                    let head = &b[TRAIL_HEADER + (seg * 2 + 1) * 5..][..3];
                    let tip = s.world(&s.joints(&s.sample(age)), now, rot).0;
                    assert!(len(sub([head[0], head[1], head[2]], tip)) < 1e-9);
                }
                // u cresce da cauda para a ponta; v 0 dentro, 1 na ponta
                for i in 0..seg {
                    assert!(b[TRAIL_HEADER + (i * 2 + 2) * 5 + 3] >= b[TRAIL_HEADER + i * 2 * 5 + 3]);
                    assert_eq!(b[TRAIL_HEADER + (i * 2 + 1) * 5 + 4], 1.);
                }
                assert!((0. ..=1.).contains(&b[0]));
            }
        }
        // a cor do segundo corte é dourada
        reserve(TRAIL_HEADER + (seg + 1) * 10);
        strike_trail(h, 1, s.impacts[1], 0., 0., 0., 0., seg);
        buffer(|x| assert!(x[2] > x[4]));
    }

    #[test]
    fn golpe_comeca_e_termina_pela_linha() {
        reserve(RIG_LEN);
        let r = rig();
        buffer(|b| {
            b[0] = r.scale;
            b[1..4].copy_from_slice(&r.body);
            b[4..7].copy_from_slice(&r.shoulder[0]);
            b[7..10].copy_from_slice(&r.shoulder[1]);
            b[10..13].copy_from_slice(&r.elbow);
            b[13..16].copy_from_slice(&r.hand);
            b[16..19].copy_from_slice(&r.tip);
            b[19..22].copy_from_slice(&r.grip);
            b[22] = 0.;
            b[23] = 1.;
        });
        let h = strike_start(SWORD, 0., false, false);
        assert!(h != 0);
        let (mut dur, mut impact) = (0., 0.);
        buffer(|b| {
            dur = b[0];
            impact = b[1];
        });
        assert!(impact > 0.2 && impact < dur);
        let mut state = [0.; 16];
        state[15] = 1.;
        let mut pose = [0.; POSE_LEN];
        pose[S_HANDLE] = h as f64;
        let mut ages = vec![];
        let mut moved = false;
        for _ in 0..200 {
            pose[ARM0_Z] = 0.25; // a cena manda a abertura da figura a cada quadro
            apply(&mut state, &mut pose, 1. / 60.);
            if pose[S_HANDLE] == 0. {
                break;
            }
            ages.push(pose[S_AGE]);
            moved |= pose[17] < -1.0 && pose[FLAG] == 1.;
        }
        assert!(moved, "o braço sobe no golpe");
        assert_eq!(pose[S_HANDLE], 0.);
        assert!((ages.last().unwrap() - dur).abs() < 0.05);
        // repouso de volta nos canais extras
        apply(&mut state, &mut pose, 1. / 60.);
        assert_eq!(pose[FLAG], 0.);
        assert_eq!(pose[ARM1_Z], -0.25);
        pose[ARM0_Z] = 0.; // sem abertura própria, a de sempre
        apply(&mut state, &mut pose, 1. / 60.);
        assert_eq!(pose[ARM1_Z], -SPLAY);
        // buffer curto ou boneco sem medidas: sem golpe
        reserve(3);
        assert_eq!(strike_start(SWORD, 1., false, false), 0);
        reserve(RIG_LEN);
        buffer(|b| b.fill(0.));
        assert_eq!(strike_start(SWORD, 1., false, false), 0);
    }

    #[test]
    fn mola_volta_ao_lugar() {
        assert_eq!(spring(0., 2., 0.5), 0.);
        let peak = (1..400).map(|i| spring(i as f64 / 400., 1.7, 0.5)).fold(0., f64::max);
        assert!((peak - 1.).abs() < 0.01);
        assert!(spring(1.2, 1.7, 0.5).abs() < 0.03);
    }

    #[test]
    fn reacao_recua_longe_de_quem_bateu() {
        // atacante em -z, empurrão para +z; a figura olha para -z (para o atacante)
        let rot = PI;
        let r = React::new(6., 20., 20., false, false, false, (0., 1.), 0.2);
        assert_eq!(r.hurt, Hurt::Hit);
        let k = r.at(0.12, rot);
        assert!(k.root[2] > 0.02 && k.root[0].abs() < 1e-9, "{k:?}");
        // empurrado para trás (local -z): o tronco vai para trás e a cabeça também
        assert!(k.body[0] < 0. && k.head < 0. && k.open > 0. && k.step > 0.);
        // volta ao quadrado no fim
        let end = r.at(r.duration - 1e-3, rot);
        assert!(len(end.root) < 1e-3 && end.body[0].abs() < 1e-3);
        // dano maior empurra mais; máximo limitado
        let big = React::new(18., 20., 20., false, false, false, (0., 1.), 0.2);
        assert!(big.at(0.12, rot).root[2] > k.root[2]);
        assert!(big.at(0.12, rot).root[2] < 0.25);
    }

    #[test]
    fn critico_cambaleia_com_estrelas_e_fatal_desaba() {
        let c = React::new(9., 30., 30., true, false, false, (1., 0.), 0.7);
        assert_eq!(c.hurt, Hurt::Critical);
        let hit = React::new(9., 30., 30., false, false, false, (1., 0.), 0.7);
        let peak = |r: &React| (1..100).map(|i| r.at(i as f64 / 100., 0.).root[0]).fold(0., f64::max);
        assert!(peak(&c) > peak(&hit) * 1.5);
        assert!(c.at(0.6, 0.).stun > 0.9 && c.at(0.6, 0.).knees > 0.);
        assert_eq!(c.at(c.duration - 0.01, 0.).stun, 0.);
        let l = React::new(9., 5., 30., false, false, false, (1., 0.), 0.7);
        assert_eq!(l.hurt, Hurt::Lethal);
        let slump = l.at(1.4, 0.);
        assert!(slump.root[1] < -0.1 && slump.body[0] > 0.3 && slump.stun == 0.);
    }

    #[test]
    fn erro_esquiva_para_o_lado_e_terra_so_mexe_o_tronco() {
        let d = React::new(0., 10., 10., false, true, false, (0., 1.), 0.1);
        assert_eq!(d.hurt, Hurt::Dodge);
        let k = (1..50).map(|i| d.at(i as f64 / 100., 0.)).max_by(|a, b| a.root[0].abs().total_cmp(&b.root[0].abs())).unwrap();
        // golpe vindo de -z: a esquiva vai para os lados (x), quase sem recuar
        assert!(k.root[0].abs() > 0.15 && k.root[2].abs() < 1e-9, "{k:?}");
        let t = React::new(8., 20., 20., false, false, true, (0., 1.), 0.1);
        let k = t.at(0.12, 0.);
        assert_eq!(k.root, [0.; 3]);
        assert!(k.body[0].abs() > 0.01);
        // sem origem: recua para trás de quem apanha
        let n = React::new(8., 20., 20., false, false, false, (f64::NAN, f64::NAN), 0.1);
        let k = n.at(0.12, 0.);
        assert!(k.root[2] < -0.02);
    }

    #[test]
    fn reacao_pela_linha_e_estrelas() {
        reserve(2);
        let h = react_start(30., 40., 40., true, false, false, 1., 0., 0.3);
        let mut state = [0.; 16];
        state[15] = 1.;
        let mut pose = [0.; POSE_LEN];
        pose[R_HANDLE] = h as f64;
        let mut stunned = false;
        let mut far: f64 = 0.;
        for _ in 0..200 {
            apply(&mut state, &mut pose, 1. / 60.);
            stunned |= pose[STUN] > 0.5;
            far = far.max(pose[20]);
            pose[20] = 0.;
            pose[21] = 0.;
        }
        assert!(stunned && far > 0.15);
        assert_eq!(pose[R_HANDLE], 0.);
        reserve(20);
        stun_stars(1.3, 1., 5);
        buffer(|b| {
            for i in 0..5 {
                let r = b[i * 4].hypot(b[i * 4 + 2]);
                assert!(r > 0.1 && r < 0.3 && b[i * 4 + 3] > 0.4);
            }
        });
        // morto: tudo para
        state[13] = 1.;
        pose[R_HANDLE] = react_start(1., 5., 5., false, false, false, 1., 0., 0.) as f64;
        apply(&mut state, &mut pose, 1. / 60.);
        assert_eq!(pose[R_HANDLE], 0.);
        assert_eq!(pose[FLAG], 0.);
    }

    #[test]
    fn animate_scene_leva_golpe_e_reacao_na_linha() {
        use crate::motion::animate_scene;
        const STRIDE: usize = 16 + POSE_LEN;
        // golpe de espada de quem olha para +z e reação de quem leva
        reserve(RIG_LEN);
        let r = rig();
        buffer(|b| {
            b[0] = 1.;
            b[4..7].copy_from_slice(&r.shoulder[0]);
            b[7..10].copy_from_slice(&r.shoulder[1]);
            b[10..13].copy_from_slice(&r.elbow);
            b[13..16].copy_from_slice(&r.hand);
            b[16..19].copy_from_slice(&r.tip);
            b[19..22].copy_from_slice(&r.grip);
            b[23] = 1.;
        });
        let strike = strike_start(SWORD, 1., false, false);
        let mut impact = 0.;
        buffer(|b| impact = b[1]);
        reserve(2);
        let react = react_start(4., 10., 10., false, false, false, 0., 1., 0.4);
        let mut rows = vec![0.; STRIDE * 2];
        for (k, row) in rows.chunks_exact_mut(STRIDE).enumerate() {
            row[2] = k as f64;
            row[14] = 2.;
            row[15] = 1.;
            row[16 + 19] = 0.3;
        }
        rows[16 + S_HANDLE] = strike as f64;
        rows[STRIDE + 16 + R_HANDLE] = react as f64;
        let (mut reach, mut pushed, mut t) = (0f64, 0f64, 0.);
        for _ in 0..90 {
            reserve(rows.len());
            buffer(|b| b.copy_from_slice(&rows));
            t += 1. / 60.;
            animate_scene(2, 1. / 60., t);
            let n = rows.len();
            buffer(|b| rows.copy_from_slice(&b[..n]));
            if (rows[16 + S_AGE] - impact).abs() < 0.01 {
                reach = rows[37];
            }
            pushed = pushed.max(rows[STRIDE + 37] - 1.);
        }
        // o passo à frente do golpe e o empurrão do alvo chegam à posição final da raiz
        assert!(reach > 0.15, "{reach}");
        assert!(pushed > 0.05, "{pushed}");
        // tudo acabou e voltou ao repouso
        assert_eq!(rows[16 + S_HANDLE], 0.);
        assert_eq!(rows[STRIDE + 16 + R_HANDLE], 0.);
        assert!((rows[STRIDE + 37] - 1.).abs() < 1e-9);
        assert_eq!(rows[16 + FLAG], 0.);
    }
}
