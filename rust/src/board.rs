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
        let mut open = vec![2 * start];
        // Empates e ordem da vizinhança idênticos ao motor original.
        while !open.is_empty() {
            let mut best = 0;
            for i in 1..open.len() {
                if cost[open[i]] < cost[open[best]] {
                    best = i;
                }
            }
            let v = open.swap_remove(best);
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
                let total = cost[v] + step * if cells[i] == 3. { 2. } else { 1. };
                if total <= budget && total < cost[next] {
                    cost[next] = total;
                    prev[next] = v as f64;
                    open.push(next);
                }
            }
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
pub extern "C" fn illuminate(w: usize, h: usize, ambient: f64) {
    buffer(|b| {
        let (map, rest) = b.split_at_mut(w * h);
        let (light, lamps) = rest.split_at_mut(w * h);
        light.fill(ambient);
        if ambient >= 2. {
            return;
        }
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
                    if v > light[i] && visible(map, w, a, i) {
                        light[i] = v
                    }
                }
            }
        }
    })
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
        for (i, l) in light.iter_mut().enumerate() {
            let d = distance(w, a, i);
            if !visible(map, w, a, i) {
                *l = 0.;
                continue;
            }
            let dv = dark > 0 && d <= dark;
            let mut v = if blind {
                0
            } else if *l == 2. || (truth > 0 && d <= truth) || (*l == 1. && dv) {
                3
            } else if *l == 1. {
                2
            } else if dv {
                1
            } else {
                0
            };
            if d == 0 || d <= sense {
                v = v.max(2)
            }
            *l = v as f64;
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;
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
#[no_mangle]
pub extern "C" fn occupancy(w: usize, h: usize) {
    buffer(|b| {
        let (ground, entities) = b.split_at_mut(w * h);
        for v in ground.iter_mut() {
            *v = if *v == 35. || *v == 32. { 1. } else { 0. };
        }
        for e in entities.chunks_exact(3) {
            if e[0] >= 0. && e[1] >= 0. && e[0] < w as f64 && e[1] < h as f64 {
                ground[e[1] as usize * w + e[0] as usize] = e[2];
            }
        }
    })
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
