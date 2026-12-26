use std::cell::RefCell;

thread_local! {
    static BUFFER: RefCell<Vec<f64>> = const { RefCell::new(Vec::new()) };
}

// O JS só conserva a vista até a próxima chamada. Nenhuma referência externa
// é desreferenciada por Rust. Custos infinitos sobrevivem ao transporte.
#[no_mangle]
pub extern "C" fn reserve(n: usize) -> *mut f64 {
    BUFFER.with(|b| {
        let mut b = b.borrow_mut();
        b.resize(n, 0.);
        b.as_mut_ptr()
    })
}

pub fn buffer<F: FnOnce(&mut [f64])>(f: F) {
    BUFFER.with(|b| f(&mut b.borrow_mut()))
}

/// Devolve uma saída de tamanho próprio, ajustando a área de troca: o JS pode ter reservado menos na
/// chamada anterior, e um estouro aqui derruba o núcleo inteiro (nada mais responde até recarregar).
pub fn reply(values: &[f64]) {
    BUFFER.with(|b| {
        let mut b = b.borrow_mut();
        b.clear();
        b.extend_from_slice(values);
    })
}

/// Casa com escada: `LINK` + o índice da casa na outra ponta (ver `reachable` em grid.ts).
const LINK: f64 = 1000.;

// Fila de Dial. Os passos custam 1, 2 ou 4 unidades de cinco pés. Portanto
// apenas cinco distâncias consecutivas podem estar abertas. Em cada faixa,
// um bit indica a posição no vetor, preservando o desempate por swap_remove.
#[derive(Default)]
struct Frontier {
    nodes: Vec<usize>,
    masks: Vec<[u64; 5]>,
    level: usize,
}

impl Frontier {
    fn bucket(cost: f64) -> usize {
        (cost as usize / 5) % 5
    }

    fn insert(&mut self, node: usize, old: f64, new: f64) {
        let to = Self::bucket(new);
        if old.is_finite() {
            // A implementação original enfileira de novo ao encurtar o caminho.
            // Cada posição existente também passa a considerar o novo custo.
            let from = Self::bucket(old);
            for (word, masks) in self.masks.iter_mut().enumerate() {
                let mut bits = masks[from];
                while bits != 0 {
                    let offset = bits.trailing_zeros() as usize;
                    if self.nodes[word * 64 + offset] == node {
                        masks[from] &= !(1 << offset);
                        masks[to] |= 1 << offset;
                    }
                    bits &= bits - 1;
                }
            }
        }
        let i = self.nodes.len();
        if i / 64 == self.masks.len() {
            self.masks.push([0; 5]);
        }
        self.masks[i / 64][to] |= 1 << (i % 64);
        self.nodes.push(node);
    }

    fn pop(&mut self, cost: &[f64]) -> Option<usize> {
        let last = self.nodes.len().checked_sub(1)?;
        loop {
            let k = self.level % 5;
            for word in 0..=last / 64 {
                let mask = self.masks[word][k];
                if mask == 0 {
                    continue;
                }
                let index = word * 64 + mask.trailing_zeros() as usize;
                self.masks[word][k] = mask & (mask - 1);
                if index != last {
                    let moved = Self::bucket(cost[self.nodes[last]]);
                    self.masks[last / 64][moved] &= !(1 << (last % 64));
                    self.masks[word][moved] |= 1 << (index % 64);
                }
                return Some(self.nodes.swap_remove(index));
            }
            self.level += 1;
        }
    }
}

#[no_mangle]
pub extern "C" fn reach(w: usize, h: usize, start: usize, budget: f64, alternate: bool) {
    buffer(|b| {
        let n = w * h;
        if start >= n || b.len() != 5 * n {
            return;
        }
        let (cells, out) = b.split_at_mut(n);
        let (cost, prev) = out.split_at_mut(2 * n);
        cost.fill(f64::INFINITY);
        prev.fill(-1.);
        cost[2 * start] = 0.;
        let mut open = Frontier::default();
        open.insert(2 * start, f64::INFINITY, 0.);
        while let Some(v) = open.pop(cost) {
            let tile = v / 2;
            let (x, y) = (tile % w, tile / w);
            for (dx, dy) in [
                (1, 0),
                (-1, 0),
                (0, 1),
                (0, -1),
                (1, 1),
                (1, -1),
                (-1, 1),
                (-1, -1),
            ] {
                let a = x.wrapping_add_signed(dx);
                let d = y.wrapping_add_signed(dy);
                if a >= w || d >= h {
                    continue;
                }
                let i = d * w + a;
                if cells[i] == 1. || cells[i] == 2. {
                    continue;
                }
                let diagonal = dx != 0 && dy != 0;
                if diagonal && (cells[y * w + a] == 1. || cells[d * w + x] == 1.) {
                    continue;
                }
                let flip = diagonal && alternate;
                let next = 2 * i + ((v & 1) ^ usize::from(flip));
                let step = if flip && v % 2 == 1 { 10. } else { 5. };
                // 3: água; 4: casa de um aliado (atravessa como terreno difícil, mas não para nela)
                let hard = cells[i] >= 3. && cells[i] < LINK;
                let total = cost[v] + step * if hard { 2. } else { 1. };
                if total <= budget && total < cost[next] {
                    open.insert(next, cost[next], total);
                    cost[next] = total;
                    prev[next] = v as f64;
                }
            }
            // escada: leva à outra ponta (outro andar) por 15 pés; não para em casa de aliado
            if cells[tile] >= LINK {
                let to = (cells[tile] - LINK) as usize;
                if to < n && cells[to] != 1. && cells[to] != 2. && cells[to] != 4. {
                    let (next, total) = (2 * to + (v & 1), cost[v] + 15.);
                    if total <= budget && total < cost[next] {
                        open.insert(next, cost[next], total);
                        cost[next] = total;
                        prev[next] = v as f64;
                    }
                }
            }
        }
        for i in (0..n).filter(|i| cells[*i] == 4.) {
            cost[2 * i..2 * i + 2].fill(f64::INFINITY);
        }
    })
}

#[no_mangle]
pub extern "C" fn route(mut i: usize) -> usize {
    let mut len = 0;
    buffer(|b| {
        let (prev, path) = b.split_at_mut(b.len() / 2);
        while i < prev.len() && len < path.len() {
            path[len] = (i / 2) as f64;
            len += 1;
            if prev[i] < 0. {
                return;
            }
            i = prev[i] as usize;
        }
        len = 0;
    });
    len
}

// Passagem entre centros em coordenadas inteiras. Cruzar um vértice não
// atravessa as duas casas laterais. Dois sólidos adjacentes fecham a fresta.
fn trace(c: &[f64], w: usize, h: usize, mut x: i32, mut y: i32, tx: i32, ty: i32) -> u32 {
    let cell = |x: i32, y: i32| {
        if x < 0 || y < 0 || x as usize >= w || y as usize >= h {
            1
        } else {
            c[y as usize * w + x as usize] as u32
        }
    };
    if x < 0 || y < 0 || tx < 0 || ty < 0 || x.max(tx) as usize >= w || y.max(ty) as usize >= h {
        return 1;
    }
    let (sx, sy) = ((tx - x).signum(), (ty - y).signum());
    let (dx, dy) = ((tx - x).abs() as i64, (ty - y).abs() as i64);
    let (mut ix, mut iy) = (1i64, 1i64);
    let mut result = 0;
    while x != tx || y != ty {
        let a = ix * dy;
        let b = iy * dx;
        if a == b && cell(x + sx, y) == 1 && cell(x, y + sy) == 1 {
            return 1;
        }
        if a <= b {
            x += sx;
            ix += 2
        }
        if a >= b {
            y += sy;
            iy += 2
        }
        if x == tx && y == ty {
            break;
        }
        match cell(x, y) {
            1 => return 1,
            2 => result = 2,
            _ => {}
        }
    }
    result
}
#[no_mangle]
pub extern "C" fn sight(w: usize, h: usize, x: i32, y: i32, tx: i32, ty: i32) -> u32 {
    BUFFER.with(|b| trace(&b.borrow(), w, h, x, y, tx, ty))
}

// Luz e visão usam a amostragem original para preservar a névoa da campanha.
fn visible(map: &[f64], w: usize, a: usize, b: usize) -> bool {
    let (x, y) = ((a % w) as f64, (a / w) as f64);
    let (dx, dy) = ((b % w) as f64 - x, (b / w) as f64 - y);
    let count = (dx.abs().max(dy.abs()) * 3.) as usize;
    for k in 1..count {
        let t = k as f64 / count as f64;
        let i = (x + 0.5 + dx * t) as usize + w * ((y + 0.5 + dy * t) as usize);
        if i != a && i != b && map[i] == 1. {
            return false;
        }
    }
    true
}

fn distance(w: usize, a: usize, b: usize) -> usize {
    (a % w).abs_diff(b % w).max((a / w).abs_diff(b / w)) * 5
}

#[no_mangle]
pub extern "C" fn fixture_lit(off: u32, flipped: u32, sunlit: u32, by_hand: u32) -> u32 {
    lamp(off != 0, flipped != 0, sunlit != 0, by_hand != 0) as u32
}

/// Uma fonte de luz do cenário está acesa? De dia as da rua ficam apagadas, a não ser as acesas à mão;
/// nas outras vale a regra geral da cena (`off`: tudo apagado) e as que fogem dela (`flipped`).
fn lamp(off: bool, flipped: bool, sunlit: bool, by_hand: bool) -> bool {
    if sunlit { by_hand } else { off == flipped }
}

#[no_mangle]
pub extern "C" fn illuminate(w: usize, h: usize, ambient: f64) {
    buffer(|b| {
        let (map, rest) = b.split_at_mut(w * h);
        let (light, lamps) = rest.split_at_mut(w * h);
        light.fill(ambient);
        if ambient >= 2. {
            return;
        }
        let clear = !map.contains(&1.);
        for l in lamps.chunks_exact(4) {
            let (x, y) = (l[0] as usize, l[1] as usize);
            if x >= w || y >= h {
                continue;
            }
            let r = ((l[2] + l[3]) / 5.) as usize;
            for row in y.saturating_sub(r)..=y.saturating_add(r).min(h - 1) {
                for col in x.saturating_sub(r)..=x.saturating_add(r).min(w - 1) {
                    let a = y * w + x;
                    let i = row * w + col;
                    let d = distance(w, a, i) as f64;
                    let v = if d <= l[2] { 2. } else { 1. };
                    if v > light[i] && (clear || visible(map, w, a, i)) {
                        light[i] = v
                    }
                }
            }
        }
    })
}

fn perception(light: f64, d: usize, blind: bool, dark: usize, truth: usize, sense: usize) -> f64 {
    let dv = dark > 0 && d <= dark;
    let seen = if blind {
        0
    } else if light == 2. || (truth > 0 && d <= truth) || (light == 1. && dv) {
        3
    } else if light == 1. {
        2
    } else if dv {
        1
    } else {
        0
    };
    if d <= sense {
        seen.max(2) as f64
    } else {
        seen as f64
    }
}
#[no_mangle]
pub extern "C" fn vision(
    w: usize,
    h: usize,
    a: usize,
    blind: bool,
    dark: usize,
    truth: usize,
    sense: usize,
) {
    buffer(|b| {
        let (map, light) = b.split_at_mut(w * h);
        if a >= map.len() {
            light.fill(0.);
            return;
        }
        let clear = !map.contains(&1.);
        for (i, l) in light.iter_mut().enumerate() {
            let d = distance(w, a, i);
            let v = perception(*l, d, blind, dark, truth, sense);
            *l = if v != 0. && (clear || visible(map, w, a, i)) {
                v
            } else {
                0.
            };
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn street_lamps_rest_by_day() {
        // de dia só conta a mão; fora disso, a regra geral e as exceções
        assert!(!lamp(false, false, true, false) && lamp(false, false, true, true) && lamp(true, false, true, true));
        assert!(lamp(false, false, false, false) && !lamp(false, true, false, false));
        assert!(!lamp(true, false, false, false) && lamp(true, true, false, false));
    }

    #[test]
    fn doors_follow_reach_and_turn() {
        assert_eq!(door(false, true, true, false, false, 1, true, false, false), 0);
        assert_eq!(door(false, true, true, true, false, 1, true, false, false), 4);
        assert_eq!(door(false, true, true, false, false, 2, true, false, false), 5);
        assert_eq!(door(true, false, true, false, false, 9, true, false, false), 0);
        assert_eq!(door(true, false, true, false, false, 1, true, true, true), 6);
        assert_eq!(door(true, true, true, false, false, 1, false, false, false), 1);
    }
    #[test]
    fn a_group_gathers_without_crossing_walls() {
        let fill = |f: fn(&mut [f64])| {
            reserve(49);
            buffer(|b| {
                b.fill(0.);
                f(b)
            });
        };
        let out = |n: usize| {
            let mut v = Vec::new();
            buffer(|b| v = b[..n].iter().map(|c| *c as usize).collect());
            v
        };
        // campo aberto: o ponto e a volta dele
        fill(|_| {});
        let n = gather(7, 7, 3, 3, 5);
        assert_eq!(out(n), [24, 17, 23, 25, 31]);
        // parede na coluna 4 e criatura em cima do ponto: ninguém vai para o outro lado nem para a casa dela
        fill(|b| {
            for r in 0..7 {
                b[r * 7 + 4] = 1.;
            }
            b[24] = 2.;
        });
        let n = gather(7, 7, 3, 3, 9);
        let cells = out(n);
        assert_eq!(n, 9);
        assert!(cells.iter().all(|i| i % 7 < 4 && *i != 24));
        // parede não é lugar; sala pequena não cabe todo mundo
        fill(|b| b[25] = 1.);
        assert_eq!(gather(7, 7, 4, 3, 1), 0);
        fill(|b| {
            b.fill(1.);
            b[24] = 0.;
            b[25] = 0.;
        });
        assert_eq!(gather(7, 7, 3, 3, 4), 2);
    }
    #[test]
    fn stairs_link_two_floors() {
        // 0 1 . | . 4 5: a casa 1 sobe para a 4 (parede entre os andares)
        reserve(30);
        buffer(|b| b[..6].copy_from_slice(&[0., LINK + 4., 1., 1., LINK + 1., 0.]));
        reach(6, 1, 0, 25., false);
        buffer(|b| assert_eq!((b[6 + 8], b[6 + 10]), (20., 25.)));
        reserve(30);
        buffer(|b| b[..6].copy_from_slice(&[0., LINK + 4., 1., 1., LINK + 1., 0.]));
        reach(6, 1, 0, 15., false);
        buffer(|b| assert!(b[6 + 8].is_infinite()));
    }
    #[test]
    fn obstruction() {
        let mut c = vec![0.; 25];
        c[12] = 2.;
        for (x, y) in [(0, 0), (0, 2), (2, 0), (4, 0)] {
            assert_eq!(trace(&c, 5, 5, x, y, 4 - x, 4 - y), 2);
        }
        c[18] = 1.;
        assert_eq!(trace(&c, 5, 5, 0, 0, 4, 4), 1);
        assert_eq!(trace(&c, 5, 5, 4, 4, 0, 0), 1);
        assert_eq!(trace(&c, 5, 5, 1, 1, 2, 2), 0);
    }
}

// Layout: N terrenos, depois trios (x, y, classe) de objetos e ocupantes.
// A classe 2 impede ocupar a casa sem bloquear a diagonal vizinha.
/// Casas para um grupo chegar junto a (x, y): as mais próximas do ponto, uma por criatura, sem
/// atravessar parede nem porta fechada. Entra a grade de bloqueio (2 = criatura: passa, não para);
/// sai a lista de casas. Zero quando o ponto não serve.
#[no_mangle]
pub extern "C" fn gather(w: usize, h: usize, x: i32, y: i32, count: usize) -> usize {
    const RADIUS: i32 = 12;
    let mut found: Vec<(i32, usize)> = Vec::new();
    buffer(|b| {
        let open = |c: i32, r: i32| {
            c >= 0 && r >= 0 && (c as usize) < w && (r as usize) < h && {
                let v = b[r as usize * w + c as usize];
                v == 0. || v == 2.
            }
        };
        if !open(x, y) {
            return;
        }
        let side = (RADIUS * 2 + 1) as usize;
        let mut seen = vec![false; side * side];
        let mut queue = std::collections::VecDeque::from([(x, y)]);
        seen[side * side / 2] = true;
        while let Some((c, r)) = queue.pop_front() {
            let i = r as usize * w + c as usize;
            if b[i] == 0. {
                found.push(((c - x).pow(2) + (r - y).pow(2), i));
            }
            for (nc, nr) in [(c + 1, r), (c - 1, r), (c, r + 1), (c, r - 1)] {
                if (nc - x).abs() > RADIUS || (nr - y).abs() > RADIUS || !open(nc, nr) {
                    continue;
                }
                let k = (nr - y + RADIUS) as usize * side + (nc - x + RADIUS) as usize;
                if !std::mem::replace(&mut seen[k], true) {
                    queue.push_back((nc, nr));
                }
            }
        }
    });
    found.sort_unstable();
    found.truncate(count);
    let cells: Vec<f64> = found.iter().map(|(_, i)| *i as f64).collect();
    reply(&cells);
    cells.len()
}

#[no_mangle]
pub extern "C" fn occupancy(w: usize, h: usize) {
    buffer(|b| {
        let (ground, entities) = b.split_at_mut(w * h);
        for v in ground.iter_mut() {
            // parede, vazio e o que fecha a passagem nos mapas prontos (CLOSED em grid.ts)
            *v = f64::from(b"# tMjDxfylv".contains(&(*v as u8)));
        }
        for e in entities.chunks_exact(3) {
            if e[0] >= 0. && e[1] >= 0. && e[0] < w as f64 && e[1] < h as f64 {
                ground[e[1] as usize * w + e[0] as usize] = e[2];
            }
        }
    })
}

/// Abrir ou fechar uma porta: 0 pode; os demais códigos são recusas (textos em engine.ts).
/// Interagir com um objeto é livre, mas em combate só no próprio turno. `blocked`: alguém no vão.
#[no_mangle]
pub extern "C" fn door(
    dm: bool,
    owned: bool,
    able: bool,
    fighting: bool,
    turn: bool,
    distance: usize,
    is_door: bool,
    open: bool,
    blocked: bool,
) -> u32 {
    if !is_door {
        1
    } else if !dm && !owned {
        2
    } else if !dm && !able {
        3
    } else if !dm && fighting && !turn {
        4
    } else if !dm && distance > 1 {
        5
    } else if open && blocked {
        6
    } else {
        0
    }
}

// Autorização da jogada antes de calcular o caminho. Códigos de recusa são
// traduzidos na interface. O orçamento infinito também vale fora da iniciativa.
#[no_mangle]
pub extern "C" fn movement(
    dm: bool,
    owned: bool,
    unable: bool,
    walkable: bool,
    in_combat: bool,
    enlisted: bool,
    turn: bool,
    active: bool,
    unlocked: bool,
    force: bool,
    speed: f64,
    dash: f64,
    spent: f64,
) -> f64 {
    if !dm && !owned {
        return -1.;
    }
    if unable {
        return -2.;
    }
    if !walkable {
        return -3.;
    }
    if in_combat && enlisted {
        if !turn && !dm {
            return -4.;
        }
        if turn && !(dm && force) {
            return (speed + dash - spent).max(0.);
        }
    } else if !dm {
        if in_combat && active {
            return -5.;
        }
        if !unlocked {
            return -6.;
        }
    }
    f64::INFINITY
}

#[no_mangle]
pub extern "C" fn finish_walk(w: usize, spent: f64, deduct: bool, facing: f64) {
    buffer(|data| {
        // Trajeto efetivo, possivelmente interrompido por reação. Cada ponto
        // inclui seu custo desde a origem. A saída é x, y, orientação e gasto.
        let (out, path) = data.split_at_mut(4);
        let mut points = path.chunks_exact(2).rev();
        let Some(end) = points.next() else { return };
        let prev = points.next().unwrap_or(end);
        let pos = |v: f64| ((v as usize % w) as f64, (v as usize / w) as f64);
        let (x, y) = pos(end[0]);
        let (px, py) = pos(prev[0]);
        out[0] = x;
        out[1] = y;
        out[2] = if end[0] == prev[0] {
            facing
        } else {
            (x - px).atan2(y - py)
        };
        out[3] = spent + if deduct { end[1] } else { 0. };
    })
}

// Primeiro vêm os pares (x,y) do caminho, depois triplas (x,y,alcance).
// Preserva a ordem dos passos e, em cada passo, a das criaturas da cena.
// Um inimigo pode sair da área mais de uma vez. O JS confirma a visibilidade
// e a disponibilidade da reação no instante de cada cruzamento.
fn crossings(data: &mut Vec<f64>, steps: usize) -> usize {
    if steps < 2 || steps > data.len() / 2 {
        return 0;
    }
    let original = data.len();
    let n = (original - 2 * steps) / 3;
    for i in 1..steps {
        let (ax, ay, bx, by) = (
            data[2 * i - 2],
            data[2 * i - 1],
            data[2 * i],
            data[2 * i + 1],
        );
        for j in 0..n {
            let pos = 2 * steps + j * 3;
            let (x, y, reach) = (data[pos], data[pos + 1], data[pos + 2]);
            if (x - ax).abs().max((y - ay).abs()) <= reach
                && (x - bx).abs().max((y - by).abs()) > reach
            {
                data.push((i * n + j) as f64);
            }
        }
    }
    let count = data.len() - original;
    data.copy_within(original.., 0);
    count
}

#[no_mangle]
pub extern "C" fn reaction_exits(steps: usize) -> usize {
    BUFFER.with(|b| crossings(&mut b.borrow_mut(), steps))
}

#[test]
fn reaction_priority_and_reentry() {
    let mut path = vec![
        0., 0., 1., 0., 2., 0., 1., 0., 2., 0., 0., 1., 1., 0., -1., 1.,
    ];
    assert_eq!(crossings(&mut path, 5), 4);
    assert_eq!(&path[..4], &[4., 5., 8., 9.]);
}

// Alcance da visão clara, em pés: o círculo em volta do personagem que a tela
// mostra nítido; além dele tudo aparece como penumbra, cada vez mais escuro.
// Vale o alcance escrito na ficha (`sight`); sem ele, o maior sentido da ficha
// (visão no escuro, visão verdadeira, percepção às cegas), e no mínimo 18 m.
pub const SIGHT_DEFAULT: f64 = 60.;

#[no_mangle]
pub extern "C" fn sight_radius(sight: f64, dark: f64, truth: f64, blind: f64) -> f64 {
    if sight.is_finite() && sight > 0. {
        return sight;
    }
    [dark, truth, blind]
        .into_iter()
        .filter(|v| v.is_finite())
        .fold(SIGHT_DEFAULT, f64::max)
}

#[test]
fn sight_radius_follows_the_sheet() {
    assert_eq!(sight_radius(0., 0., 0., 0.), 60.);
    assert_eq!(sight_radius(0., 120., 0., 10.), 120.);
    assert_eq!(sight_radius(30., 120., 0., 0.), 30.);
    assert_eq!(sight_radius(f64::NAN, 0., 0., 0.), 60.);
}
