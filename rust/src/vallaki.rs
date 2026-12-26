//! Vallaki em escala real: gera a cidade inteira (pisos, casas com andares, escadas, móveis e árvores)
//! a partir do traçado medido no mapa (`dados.rs`). Tudo é determinístico: mestre e jogadores montam
//! a mesma cidade sem ela passar pela rede nem ocupar o salvamento.
//!
//! Os andares de cima, sótãos e porões ficam na MESMA grade, numa faixa abaixo do mapa, cercada de
//! parede. Assim caminho, visão, alcance e áreas de magia valem dentro das casas sem regra nova: só a
//! escada liga duas casas distantes da grade. O desenho põe cada andar no lugar e na altura dele.
mod dados;
mod planos;
use dados::{AREAS, FOREST, H, HOUSES, ROADS, TOWERS, W, WALLS};
use planos::{Plan, PLANS};
use std::cell::RefCell;

/// Números por construção no registro lido pelo desenho (cabeçalho + andares).
const HEAD: usize = 20;
const LEVELS: usize = 6;
const PER_LEVEL: usize = 4;
pub const RECORD: usize = HEAD + LEVELS * PER_LEVEL;

const DIRS: [(i32, i32); 4] = [(0, 1), (1, 0), (0, -1), (-1, 0)];

// Tipos de construção.
const CASA: u8 = 0;
const GEMINADA: u8 = 1;
const CASARAO: u8 = 2;
const ELE: u8 = 3;
const ANEXO: u8 = 4;
const CELEIRO: u8 = 5;
const IGREJA: u8 = 6;
const MANSAO: u8 = 7;
const ESTALAGEM: u8 = 8;
const CAPELA: u8 = 9;
const SOLAR: u8 = 10;
const FUNERARIA: u8 = 11;

// Tipos de andar.
const PORAO: i8 = -1;
const TERREO: i8 = 0;
const ANDAR: i8 = 1;
const SOTAO: i8 = 2;
const PALHEIRO: i8 = 3;
const TORRE: i8 = 4;

// Objetos (o desenho tem um modelo para cada).
const CAMA: u8 = 1;
const CAMA_CASAL: u8 = 2;
pub(crate) const ARMARIO: u8 = 3;
pub(crate) const ESTANTE: u8 = 4;
const MESA: u8 = 5;
const MESINHA: u8 = 6;
pub(crate) const BARRIL: u8 = 7;
pub(crate) const CAIXOTE: u8 = 8;
const LAREIRA: u8 = 9;
pub(crate) const BALCAO: u8 = 10;
const BANCO: u8 = 11;
pub(crate) const ALTAR: u8 = 12;
const TAPETE: u8 = 14;
pub(crate) const ESCRIVANINHA: u8 = 16;
const FENO: u8 = 17;
pub(crate) const CARROCA: u8 = 18;
const LENHA: u8 = 19;
const POCO: u8 = 20;
const POSTE: u8 = 21;
const BANCA: u8 = 22;
const CERCA: u8 = 23;
const TUMULO: u8 = 24;
pub(crate) const TONEL: u8 = 26;
pub(crate) const SACO: u8 = 27;
const SINO: u8 = 29;
pub(crate) const SARCOFAGO: u8 = 30;
pub(crate) const BANCADA: u8 = 31;
const VELAS: u8 = 33;
const HORTA: u8 = 36;
const PELOURINHO: u8 = 38;
const MENIR: u8 = 39;
pub(crate) const BAU: u8 = 40;
const COLUNA: u8 = 41;
const MOSAICO: u8 = 42;
const ORGAO: u8 = 43;
const GRADE: u8 = 44;
pub(crate) const CAIXAO: u8 = 45;
const SOFA: u8 = 46;
const POLTRONA: u8 = 47;
const PALCO: u8 = 48;
const FONTE: u8 = 49;
const BANCO_PEDRA: u8 = 50;
const MAUSOLEU: u8 = 51;
const CIRCULO: u8 = 52;
const BANHEIRA: u8 = 53;
const TABUAS: u8 = 54;
const VARAL: u8 = 56;
const TAPETE_URSO: u8 = 57;
const ESTATUETA: u8 = 58;
const ESTRADO: u8 = 59;
const CORDA: u8 = 60;
const MESA_FARTA: u8 = 61;
// de fora: a moita e a roça não atrapalham o passo; o resto ocupa a casa
const ARBUSTO: u8 = 62;
const BRASEIRO: u8 = 63;
pub(crate) const CESTOS: u8 = 64;
pub(crate) const PILHA: u8 = 65;
const VARAL_ROUPA: u8 = 67;
const GALINHEIRO: u8 = 68;
const COCHO: u8 = 69;
const MEDA: u8 = 70;
const TENDA: u8 = 72;
pub(crate) const CARROCAO: u8 = 73;
const TELHEIRO: u8 = 74;
const PEDRAS: u8 = 76;
const TOCO: u8 = 77;
const SOL_VIME: u8 = 78;
const LAVOURA: u8 = 79;
const TRONCO: u8 = 80;
pub(crate) const VASOS: u8 = 81;
const CALCADA: u8 = 82;
const TELHEIRO_CELEIRO: u8 = 83;

/// Sorteio próprio: igual em qualquer navegador.
pub(crate) struct Rng(u32);
impl Rng {
    pub(crate) fn new(seed: u32) -> Self {
        let mut r = Rng(seed.wrapping_mul(0x9E37_79B9) ^ 0x5EED_1234);
        r.next();
        r.next();
        r
    }
    fn next(&mut self) -> u32 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 17;
        self.0 ^= self.0 << 5;
        if self.0 == 0 {
            self.0 = 0x1337;
        }
        self.0
    }
    pub(crate) fn below(&mut self, n: usize) -> usize {
        if n == 0 {
            0
        } else {
            (self.next() >> 8) as usize % n
        }
    }
    fn chance(&mut self, percent: usize) -> bool {
        self.below(100) < percent
    }
}

#[derive(Clone)]
struct Item {
    kind: u8,
    x: i32,
    y: i32,
    rot: u8,
    w: i32,
    h: i32,
}

struct Level {
    kind: i8,
    elev: f64,
    /// Onde o andar mora na grade.
    at: (i32, i32),
    cells: Vec<u8>,
    items: Vec<Item>,
    /// Casas que precisam ficar livres: frente de porta e pontas de escada.
    keep: Vec<bool>,
}

struct Stair {
    low: usize,
    a: (i32, i32),
    b: (i32, i32),
    run: i32,
    dir: usize,
}

struct House {
    kind: u8,
    x: i32,
    y: i32,
    w: i32,
    h: i32,
    side: usize,
    roof: u8,
    seed: u32,
    /// Cantos recortados (bits 0 a 3: noroeste, nordeste, sudeste, sudoeste) e o tamanho do recorte.
    cut: u8,
    cw: i32,
    ch: i32,
    door: (i32, i32),
    chimney: (i32, i32),
    levels: Vec<Level>,
    stairs: Vec<Stair>,
    plan: Option<&'static Plan>,
}

impl House {
    fn inside(&self, x: i32, y: i32) -> bool {
        if x < 0 || y < 0 || x >= self.w || y >= self.h {
            return false;
        }
        let (l, r) = (x < self.cw, x >= self.w - self.cw);
        let (t, b) = (y < self.ch, y >= self.h - self.ch);
        !(self.cut & 1 != 0 && l && t
            || self.cut & 2 != 0 && r && t
            || self.cut & 4 != 0 && r && b
            || self.cut & 8 != 0 && l && b)
    }
    fn long_x(&self) -> bool {
        self.w >= self.h
    }
    fn i(&self, x: i32, y: i32) -> usize {
        (y * self.w + x) as usize
    }
    /// Área do andar conforme o tipo dele (sótão perde a beirada baixa do telhado, torre é só o canto).
    fn covers(&self, kind: i8, x: i32, y: i32) -> bool {
        if !self.inside(x, y) {
            return false;
        }
        match kind {
            SOTAO => {
                // só a ala principal, e sem as faixas onde o telhado encosta no piso
                let (a, b, sx, sy) = self.main_wing();
                let inset = |n: i32| i32::from(n >= 7);
                let (ix, iy) = if sx >= sy { (0, inset(sy)) } else { (inset(sx), 0) };
                x >= a + ix && y >= b + iy && x < a + sx - ix && y < b + sy - iy
            }
            PALHEIRO => {
                if self.long_x() {
                    x < self.w / 2 + 1
                } else {
                    y < self.h / 2 + 1
                }
            }
            TORRE => x >= self.w - 5 && y >= self.h - 5,
            _ => true,
        }
    }
    /// Retângulo da ala com a cumeeira principal: (x, y, largura, fundo).
    fn main_wing(&self) -> (i32, i32, i32, i32) {
        if self.cut == 0 {
            return (0, 0, self.w, self.h);
        }
        if self.cut == 15 {
            return if self.long_x() {
                (0, self.ch, self.w, self.h - 2 * self.ch)
            } else {
                (self.cw, 0, self.w - 2 * self.cw, self.h)
            };
        }
        let top = self.cut & 3 != 0;
        let left = self.cut & 9 != 0;
        if self.long_x() {
            (0, if top { self.ch } else { 0 }, self.w, self.h - self.ch)
        } else {
            (if left { self.cw } else { 0 }, 0, self.w - self.cw, self.h)
        }
    }
    fn blank(&self, kind: i8, elev: f64) -> Level {
        let n = (self.w * self.h) as usize;
        let floor = match (self.kind, kind) {
            (_, PORAO) | (IGREJA | CAPELA, TERREO) => b'p',
            _ => b'm',
        };
        let mut cells = vec![b' '; n];
        for y in 0..self.h {
            for x in 0..self.w {
                if !self.covers(kind, x, y) {
                    continue;
                }
                let edge = (-1..=1).any(|dy| (-1..=1).any(|dx| !self.covers(kind, x + dx, y + dy)));
                cells[self.i(x, y)] = if edge { b'M' } else { floor };
            }
        }
        Level { kind, elev, at: (0, 0), cells, items: vec![], keep: vec![false; n] }
    }
    fn cell(&self, l: usize, x: i32, y: i32) -> u8 {
        if x < 0 || y < 0 || x >= self.w || y >= self.h {
            b' '
        } else {
            self.levels[l].cells[self.i(x, y)]
        }
    }
    fn set(&mut self, l: usize, x: i32, y: i32, v: u8) {
        let i = self.i(x, y);
        self.levels[l].cells[i] = v;
    }
    fn hold(&mut self, l: usize, x: i32, y: i32) {
        if x >= 0 && y >= 0 && x < self.w && y < self.h {
            let i = self.i(x, y);
            self.levels[l].keep[i] = true;
        }
    }
    fn is_floor(c: u8) -> bool {
        matches!(c, b'm' | b'p')
    }
    fn is_way(c: u8) -> bool {
        matches!(c, b'm' | b'p' | b'e' | b'O' | b'D')
    }
    /// Em quantas partes o piso do andar está dividido.
    fn parts(&self, l: usize) -> usize {
        let cells = &self.levels[l].cells;
        let way = |c: u8| Self::is_way(c) || c == b'd';
        let mut seen = vec![false; cells.len()];
        let mut n = 0;
        for i in 0..cells.len() {
            if seen[i] || !way(cells[i]) {
                continue;
            }
            n += 1;
            let mut open = vec![i];
            while let Some(i) = open.pop() {
                if std::mem::replace(&mut seen[i], true) {
                    continue;
                }
                let (x, y) = (i as i32 % self.w, i as i32 / self.w);
                for (dx, dy) in DIRS {
                    if way(self.cell(l, x + dx, y + dy)) {
                        open.push(self.i(x + dx, y + dy));
                    }
                }
            }
        }
        n
    }
    /// Todo o piso do andar continua alcançável a partir da entrada ou da escada?
    fn connected(&self, l: usize) -> bool {
        let cells = &self.levels[l].cells;
        let Some(start) = cells.iter().position(|c| Self::is_way(*c)) else { return true };
        let mut seen = vec![false; cells.len()];
        let mut open = vec![start];
        seen[start] = true;
        let mut n = 1;
        while let Some(i) = open.pop() {
            let (x, y) = (i as i32 % self.w, i as i32 / self.w);
            for (dx, dy) in DIRS {
                let (a, b) = (x + dx, y + dy);
                if Self::is_way(self.cell(l, a, b)) {
                    let k = self.i(a, b);
                    if !seen[k] {
                        seen[k] = true;
                        n += 1;
                        open.push(k);
                    }
                }
            }
        }
        n == cells.iter().filter(|c| Self::is_way(**c)).count()
    }

    fn doorway(&mut self, side: usize) {
        let (dx, dy) = DIRS[side];
        let mid = ((self.w - 1) as f64 / 2., (self.h - 1) as f64 / 2.);
        let mut best: Option<(f64, i32, i32)> = None;
        for y in 0..self.h {
            for x in 0..self.w {
                if self.cell(self.ground(), x, y) != b'M'
                    || self.inside(x + dx, y + dy)
                    || !Self::is_floor(self.cell(self.ground(), x - dx, y - dy))
                {
                    continue;
                }
                let off = if dx == 0 { (x as f64 - mid.0).abs() } else { (y as f64 - mid.1).abs() };
                // prefere a parede da frente à do recuo
                let depth = if dx == 0 { (y as f64 - mid.1) * dy as f64 } else { (x as f64 - mid.0) * dx as f64 };
                let score = off - depth * 0.6;
                if best.is_none_or(|b| score < b.0) {
                    best = Some((score, x, y));
                }
            }
        }
        let Some((_, x, y)) = best else { return };
        let g = self.ground();
        self.door = (x, y);
        self.set(g, x, y, b'D');
        self.hold(g, x - dx, y - dy);
    }
    fn ground(&self) -> usize {
        self.levels.iter().position(|l| l.kind == TERREO).unwrap_or(0)
    }

    /// Escada entre os andares `low` e `low + 1`: sobe em linha reta junto da parede. As casas do
    /// lance ficam fechadas nos dois andares (vão com corrimão em cima, degraus embaixo).
    fn stair(&mut self, low: usize, r: &mut Rng) -> bool {
        let up = low + 1;
        for run in [2, 1] {
            let mut options = vec![];
            for y in 0..self.h {
                for x in 0..self.w {
                    for (dir, (dx, dy)) in DIRS.iter().enumerate() {
                        let at = |k: i32| (x + dx * k, y + dy * k);
                        let end = at(run + 1);
                        let ok = Self::is_floor(self.cell(low, x, y))
                            && !self.levels[low].keep[self.i(x, y)]
                            && Self::is_floor(self.cell(up, end.0, end.1))
                            && !self.levels[up].keep[self.i(end.0, end.1)]
                            && (1..=run).all(|k| {
                                let (a, b) = at(k);
                                Self::is_floor(self.cell(low, a, b))
                                    && Self::is_floor(self.cell(up, a, b))
                                    && !self.levels[low].keep[self.i(a, b)]
                                    && !self.levels[up].keep[self.i(a, b)]
                            });
                        if !ok {
                            continue;
                        }
                        // encostada na parede de um lado é melhor; sob a escada de baixo também
                        let side = |s: i32| {
                            (0..=run + 1)
                                .filter(|k| {
                                    let (a, b) = at(*k);
                                    self.cell(low, a + dy * s, b + dx * s) == b'M'
                                })
                                .count() as i32
                        };
                        let hug = side(1).max(side(-1));
                        options.push((hug * 100 + r.below(60) as i32, x, y, dir));
                    }
                }
            }
            options.sort_by_key(|o| -o.0);
            for (_, x, y, dir) in options.into_iter().take(40) {
                let (dx, dy) = DIRS[dir];
                let saved = (self.levels[low].cells.clone(), self.levels[up].cells.clone());
                let at = |k: i32| (x + dx * k, y + dy * k);
                for k in 1..=run {
                    let (a, b) = at(k);
                    self.set(low, a, b, b'x');
                    self.set(up, a, b, b'x');
                }
                let end = at(run + 1);
                self.set(low, x, y, b'e');
                self.set(up, end.0, end.1, b'e');
                // as duas pontas precisam de saída
                let exit = |h: &House, l: usize, p: (i32, i32)| {
                    DIRS.iter().any(|d| Self::is_floor(h.cell(l, p.0 + d.0, p.1 + d.1)))
                };
                if self.connected(low) && self.connected(up) && exit(self, low, (x, y)) && exit(self, up, end) {
                    for (l, p) in [(low, (x, y)), (up, end)] {
                        for (ox, oy) in DIRS {
                            self.hold(l, p.0 + ox, p.1 + oy);
                        }
                    }
                    self.stairs.push(Stair { low, a: (x, y), b: end, run, dir });
                    return true;
                }
                self.levels[low].cells = saved.0;
                self.levels[up].cells = saved.1;
            }
        }
        false
    }

    /// Divide o andar em cômodos com paredes internas e portas.
    fn rooms(&mut self, l: usize, min: i32, r: &mut Rng) {
        let mut open = vec![(1, 1, self.w - 2, self.h - 2)];
        while let Some((x, y, w, h)) = open.pop() {
            let along = if w == h { r.chance(50) } else { w > h };
            let len = if along { w } else { h };
            if len < 2 * min + 1 {
                continue;
            }
            let mut spots: Vec<i32> = (min..len - min).collect();
            let mut done = false;
            while !spots.is_empty() && !done {
                let k = spots.swap_remove(r.below(spots.len()));
                let line: Vec<(i32, i32)> = if along {
                    (0..h).map(|j| (x + k, y + j)).collect()
                } else {
                    (0..w).map(|j| (x + j, y + k)).collect()
                };
                let line: Vec<_> = line.into_iter().filter(|p| self.cell(l, p.0, p.1) != b' ' && !matches!(self.cell(l, p.0, p.1), b'M' | b'j')).collect();
                if line.len() < 2
                    || line.iter().any(|p| !Self::is_floor(self.cell(l, p.0, p.1)) || self.levels[l].keep[self.i(p.0, p.1)])
                {
                    continue;
                }
                // a parede não termina numa porta nem numa janela
                let (ex, ey) = if along { (0, 1) } else { (1, 0) };
                let (first, last) = (line[0], line[line.len() - 1]);
                if matches!(self.cell(l, first.0 - ex, first.1 - ey), b'D' | b'O' | b'x' | b'e')
                    || matches!(self.cell(l, last.0 + ex, last.1 + ey), b'D' | b'O' | b'x' | b'e')
                {
                    continue;
                }
                let gaps: Vec<_> = line
                    .iter()
                    .filter(|p| {
                        let (a, b) = if along { ((p.0 - 1, p.1), (p.0 + 1, p.1)) } else { ((p.0, p.1 - 1), (p.0, p.1 + 1)) };
                        Self::is_way(self.cell(l, a.0, a.1)) && Self::is_way(self.cell(l, b.0, b.1))
                    })
                    .copied()
                    .collect();
                if gaps.is_empty() {
                    continue;
                }
                let saved = (self.levels[l].cells.clone(), self.levels[l].keep.clone());
                for p in &line {
                    self.set(l, p.0, p.1, b'M');
                }
                let g = gaps[r.below(gaps.len())];
                self.set(l, g.0, g.1, if r.chance(55) { b'D' } else { b'O' });
                for (ox, oy) in DIRS {
                    self.hold(l, g.0 + ox, g.1 + oy);
                }
                if !self.connected(l) {
                    (self.levels[l].cells, self.levels[l].keep) = saved;
                    continue;
                }
                done = true;
                if along {
                    open.push((x, y, k, h));
                    open.push((x + k + 1, y, w - k - 1, h));
                } else {
                    open.push((x, y, w, k));
                    open.push((x, y + k + 1, w, h - k - 1));
                }
            }
        }
    }

    /// Paredes externas do andar: (x, y, lado de fora).
    fn outer(&self, l: usize) -> Vec<(i32, i32, usize)> {
        let kind = self.levels[l].kind;
        let mut out = vec![];
        for y in 0..self.h {
            for x in 0..self.w {
                if self.cell(l, x, y) != b'M' {
                    continue;
                }
                for (d, (dx, dy)) in DIRS.iter().enumerate() {
                    if !self.covers(kind, x + dx, y + dy) && self.cell(l, x - dx, y - dy) != b' ' && self.cell(l, x - dx, y - dy) != b'M' {
                        out.push((x, y, d));
                    }
                }
            }
        }
        out
    }

    fn windows(&mut self, l: usize, r: &mut Rng) {
        let kind = self.levels[l].kind;
        if kind == PORAO || (self.kind == CELEIRO && kind == TERREO) || self.kind == ANEXO {
            return;
        }
        let (_, _, sx, sy) = self.main_wing();
        let phase = r.below(3) as i32;
        for (x, y, d) in self.outer(l) {
            let along = if DIRS[d].0 == 0 { x } else { y };
            let ok = match kind {
                // no sótão só os oitões têm parede
                SOTAO | PALHEIRO => {
                    let gable = (sx >= sy) == (DIRS[d].0 != 0);
                    let mid = if DIRS[d].0 == 0 { self.w } else { self.h } / 2;
                    gable && (along == mid || self.w.min(self.h) >= 10 && (along - mid).abs() == 2)
                }
                TORRE => (along - if DIRS[d].0 == 0 { self.w - 3 } else { self.h - 3 }) == 0,
                _ => (along + phase) % 3 == 0,
            };
            let near_door = l == self.ground() && (x - self.door.0).abs() + (y - self.door.1).abs() < 2;
            if ok && !near_door {
                self.set(l, x, y, b'j');
            }
        }
    }

    /// Tenta pôr um móvel de `w`×`h` casas. `wall`: encostado na parede, de costas para ela.
    fn put(&mut self, l: usize, kind: u8, w: i32, h: i32, wall: bool, code: u8, r: &mut Rng) -> bool {
        let mut spots = vec![];
        for y in 1..self.h - 1 {
            for x in 1..self.w - 1 {
                for rot in 0..4usize {
                    let (sw, sh) = if rot % 2 == 0 { (w, h) } else { (h, w) };
                    let free = (0..sh).all(|b| {
                        (0..sw).all(|a| {
                            Self::is_floor(self.cell(l, x + a, y + b)) && {
                                let (p, q) = (x + a, y + b);
                                !self.levels[l].keep[self.i(p, q)]
                            }
                        })
                    });
                    if !free {
                        continue;
                    }
                    // as costas ficam do lado oposto ao que o móvel olha
                    let (dx, dy) = DIRS[rot];
                    let back = (0..sh).flat_map(|b| (0..sw).map(move |a| (a, b))).filter(|(a, b)| {
                        let (p, q) = (a - dx, b - dy);
                        p < 0 || q < 0 || p >= sw || q >= sh
                    });
                    if wall && !back.clone().all(|(a, b)| matches!(self.cell(l, x + a - dx, y + b - dy), b'M' | b'j')) {
                        continue;
                    }
                    if !wall {
                        // mesas soltas: folga em volta
                        let clear = (-1..=sh).all(|b| (-1..=sw).all(|a| !matches!(self.cell(l, x + a, y + b), b'x' | b'f' | b'D' | b'O' | b'e')));
                        if !clear {
                            continue;
                        }
                    }
                    if wall && matches!(kind, ESTANTE | ARMARIO | LAREIRA) && back.clone().any(|(a, b)| self.cell(l, x + a - dx, y + b - dy) == b'j') {
                        continue;
                    }
                    spots.push((x, y, rot, sw, sh));
                }
            }
        }
        for _ in 0..12 {
            if spots.is_empty() {
                return false;
            }
            let (x, y, rot, sw, sh) = spots.swap_remove(r.below(spots.len()));
            let saved = self.levels[l].cells.clone();
            for b in 0..sh {
                for a in 0..sw {
                    self.set(l, x + a, y + b, code);
                }
            }
            if self.connected(l) {
                self.levels[l].items.push(Item { kind, x, y, rot: rot as u8, w: sw, h: sh });
                return true;
            }
            self.levels[l].cells = saved;
        }
        false
    }

    fn free_cells(&self, l: usize) -> usize {
        self.levels[l].cells.iter().filter(|c| Self::is_floor(**c)).count()
    }

    fn furnish(&mut self, l: usize, r: &mut Rng) {
        let n = self.free_cells(l);
        let kind = self.levels[l].kind;
        let some = |per: usize| n / per;
        match (self.kind, kind) {
            (IGREJA | CAPELA, TERREO) => return,
            (_, PORAO) if matches!(self.kind, IGREJA | CAPELA) => {
                for _ in 0..3 {
                    self.put(l, SARCOFAGO, 1, 2, false, b'x', r);
                }
                for _ in 0..3 {
                    self.put(l, VELAS, 1, 1, true, b'f', r);
                }
            }
            (_, PORAO) => {
                for _ in 0..(1 + some(10)).min(5) {
                    self.put(l, TONEL, 1, 1, true, b'x', r);
                }
                for k in 0..(2 + some(9)).min(7) {
                    self.put(l, [BARRIL, CAIXOTE, SACO][k % 3], 1, 1, true, b'x', r);
                }
                self.put(l, ESTANTE, 1, 1, true, b'x', r);
            }
            (_, SOTAO) => {
                self.put(l, CAMA, 1, 2, true, b'x', r);
                self.put(l, BAU, 1, 1, true, b'x', r);
                for k in 0..(1 + some(12)).min(5) {
                    self.put(l, [CAIXOTE, SACO, BARRIL][k % 3], 1, 1, true, b'x', r);
                }
            }
            (_, PALHEIRO) => {
                for _ in 0..(2 + some(6)).min(6) {
                    self.put(l, FENO, 1, 1, true, b'x', r);
                }
            }
            (_, TORRE) => {}
            (CELEIRO, _) => {
                for _ in 0..(2 + some(9)).min(6) {
                    self.put(l, FENO, 1, 1, true, b'x', r);
                }
                self.put(l, BANCADA, 2, 1, true, b'x', r);
                self.put(l, BARRIL, 1, 1, true, b'x', r);
                self.put(l, SACO, 1, 1, true, b'x', r);
            }
            (ANEXO, _) => {
                self.put(l, [LENHA, BANCADA, BARRIL][r.below(3)], 1, 1, true, b'x', r);
                self.put(l, [CAIXOTE, SACO, BARRIL][r.below(3)], 1, 1, true, b'x', r);
            }
            (ESTALAGEM, TERREO) => {
                self.put(l, BALCAO, 3, 1, false, b'x', r);
                for _ in 0..3 {
                    self.put(l, MESA, 2, 1, false, b'x', r);
                }
                for _ in 0..4 {
                    self.put(l, MESINHA, 1, 1, false, b'x', r);
                }
                for _ in 0..3 {
                    self.put(l, TONEL, 1, 1, true, b'x', r);
                }
                self.put(l, ESTANTE, 1, 1, true, b'x', r);
            }
            (_, TERREO) => {
                let big = n > 34;
                if !self.put(l, MESA, 2, 1, false, b'x', r) {
                    self.put(l, MESINHA, 1, 1, false, b'x', r);
                }
                if big {
                    self.put(l, MESINHA, 1, 1, false, b'x', r);
                    self.put(l, ESCRIVANINHA, 2, 1, true, b'x', r);
                }
                for k in 0..(1 + some(12)).min(7) {
                    self.put(l, [ESTANTE, BARRIL, ARMARIO, CAIXOTE, BANCADA][k % 5], 1, 1, true, b'x', r);
                }
                if self.levels.iter().all(|v| v.kind != ANDAR && v.kind != SOTAO) {
                    self.put(l, CAMA, 1, 2, true, b'x', r);
                }
            }
            _ => {
                if !self.put(l, CAMA_CASAL, 2, 2, true, b'x', r) {
                    self.put(l, CAMA, 1, 2, true, b'x', r);
                }
                for _ in 0..(some(16)).min(6) {
                    self.put(l, CAMA, 1, 2, true, b'x', r);
                }
                for k in 0..(1 + some(12)).min(7) {
                    self.put(l, [ARMARIO, BAU, ESTANTE, ESCRIVANINHA][k % 4], 1, 1, true, b'x', r);
                }
                if n > 20 {
                    self.put(l, MESINHA, 1, 1, false, b'x', r);
                }
            }
        }
        // tapetes não fecham casa nenhuma
        if matches!(kind, TERREO | ANDAR) && !matches!(self.kind, ANEXO | CELEIRO) && r.chance(60) {
            let mut spots = vec![];
            for y in 1..self.h - 2 {
                for x in 1..self.w - 3 {
                    if (0..2).all(|b| (0..3).all(|a| Self::is_floor(self.cell(l, x + a, y + b)))) {
                        spots.push((x, y));
                    }
                }
            }
            if !spots.is_empty() {
                let (x, y) = spots[r.below(spots.len())];
                self.levels[l].items.push(Item { kind: TAPETE, x, y, rot: 0, w: 3, h: 2 });
            }
        }
    }

    /// Nave, colunas, bancos e altar. O altar fica no fundo, do lado oposto ao da porta.
    fn nave(&mut self) {
        let g = self.ground();
        let tower = self.kind == IGREJA;
        if tower {
            // base da torre no canto da frente, separada da nave por parede e porta
            for k in 0..5 {
                let (x, y) = (self.w - 5, self.h - 5 + k);
                if self.cell(g, x, y) == b'p' {
                    self.set(g, x, y, b'M');
                }
                let (x, y) = (self.w - 5 + k, self.h - 5);
                if self.cell(g, x, y) == b'p' {
                    self.set(g, x, y, b'M');
                }
            }
            let (x, y) = (self.w - 5, self.h - 3);
            self.set(g, x, y, b'O');
            for (dx, dy) in DIRS {
                self.hold(g, x + dx, y + dy);
            }
        }
        let c = if tower { (self.w - 1) / 2 } else { self.w / 2 };
        let deep = if tower { 4 } else { 2 };
        self.levels[g].items.push(Item { kind: TAPETE, x: c, y: 2, rot: 1, w: 1, h: self.h - 4 });
        for (dx, w) in if tower { [(-1, 3), (0, 0)] } else { [(0, 1), (0, 0)] } {
            if w > 0 {
                for a in 0..w {
                    self.set(g, c + dx + a, deep - 1, b'x');
                }
                self.levels[g].items.push(Item { kind: ALTAR, x: c + dx, y: deep - 1, rot: 0, w, h: 1 });
            }
        }
        let mut y = deep + 2;
        while y < self.h - 3 {
            for (from, step) in [(c - 1, -1), (c + 1, 1)] {
                let mut n = 0;
                let mut x = from;
                while Self::is_floor(self.cell(g, x, y)) && self.cell(g, x + step, y) != b'M' && n < 3 {
                    n += 1;
                    x += step;
                }
                let keep = (0..n).any(|k| self.levels[g].keep[self.i(from + step * k, y)]);
                if n > 0 && !keep {
                    for k in 0..n {
                        self.set(g, from + step * k, y, b'x');
                    }
                    self.levels[g].items.push(Item { kind: BANCO, x: if step < 0 { from - n + 1 } else { from }, y, rot: 2, w: n, h: 1 });
                }
            }
            y += 2;
        }
        for (x, y) in [(1, 1), (self.w - 2, 1)] {
            if Self::is_floor(self.cell(g, x, y)) {
                self.set(g, x, y, b'f');
                self.levels[g].items.push(Item { kind: VELAS, x, y, rot: 0, w: 1, h: 1 });
            }
        }
    }

    fn build(&mut self) {
        let mut r = Rng::new(self.seed);
        let floor = 1.8; // 2,7 m por andar
        let mut plan: Vec<(i8, f64)> = vec![];
        let cellar = match self.kind {
            CASA => r.chance(14),
            GEMINADA => r.chance(8),
            CASARAO => r.chance(35),
            ELE => r.chance(22),
            IGREJA | MANSAO | ESTALAGEM | CAPELA | SOLAR => true,
            _ => false,
        };
        if cellar {
            plan.push((PORAO, -floor));
        }
        plan.push((TERREO, 0.));
        let upper = match self.kind {
            CASA => r.chance(40),
            GEMINADA | CASARAO | MANSAO | ESTALAGEM | SOLAR => true,
            ELE => r.chance(80),
            _ => false,
        };
        let mut top = if matches!(self.kind, MANSAO | SOLAR) { 2.2 } else { floor };
        if upper {
            plan.push((ANDAR, top));
            top += floor;
        }
        let attic = match self.kind {
            CASA => !upper || r.chance(45),
            GEMINADA => r.chance(45),
            CASARAO => r.chance(60),
            ELE => !upper || r.chance(40),
            MANSAO | ESTALAGEM | SOLAR => true,
            _ => false,
        };
        if attic {
            plan.push((SOTAO, top));
        }
        if self.kind == CELEIRO {
            plan.push((PALHEIRO, 1.7));
        }
        if self.kind == IGREJA {
            plan.push((TORRE, 3.4));
            plan.push((TORRE, 7.4));
        }
        self.levels = plan.iter().map(|(k, e)| self.blank(*k, *e)).collect();
        self.doorway(self.side);
        if matches!(self.kind, IGREJA | CAPELA) {
            self.nave();
        }
        // de baixo para cima; o andar sem lugar para a escada não existe
        let mut l = 0;
        while l + 1 < self.levels.len() {
            if self.stair(l, &mut r) {
                l += 1;
                continue;
            }
            if self.levels[l].kind == PORAO {
                self.levels.remove(l);
            } else {
                self.levels.truncate(l + 1);
            }
        }
        for l in 0..self.levels.len() {
            let kind = self.levels[l].kind;
            let min = match (self.kind, kind) {
                (IGREJA | CAPELA | CELEIRO | ANEXO, _) | (_, SOTAO | TORRE | PALHEIRO) => 99,
                (ESTALAGEM, TERREO) => 7,
                (_, PORAO) => 5,
                (MANSAO | SOLAR, TERREO) => 4,
                (_, TERREO) => 4,
                _ => 3,
            };
            self.rooms(l, min, &mut r);
            self.windows(l, &mut r);
        }
        self.hearth(&mut r);
        for l in 0..self.levels.len() {
            self.furnish(l, &mut r);
        }
    }

    /// Lareira do térreo; a chaminé sobe por ela até o telhado e aquece o andar de cima.
    fn hearth(&mut self, r: &mut Rng) {
        if matches!(self.kind, ANEXO | CELEIRO | IGREJA | CAPELA) {
            return;
        }
        let g = self.ground();
        if !self.put(g, LAREIRA, 1, 1, true, b'f', r) {
            return;
        }
        let Some(it) = self.levels[g].items.last().cloned() else { return };
        self.chimney = (it.x, it.y);
        for l in g + 1..self.levels.len() {
            if self.levels[l].kind == ANDAR && Self::is_floor(self.cell(l, it.x, it.y)) && !self.levels[l].keep[self.i(it.x, it.y)] {
                let (dx, dy) = DIRS[it.rot as usize];
                if self.cell(l, it.x - dx, it.y - dy) == b'j' {
                    self.set(l, it.x - dx, it.y - dy, b'M');
                }
                let i = self.i(it.x, it.y);
                self.levels[l].cells[i] = b'f';
                if self.connected(l) {
                    self.levels[l].items.push(it.clone());
                } else {
                    let floor = b'm';
                    self.levels[l].cells[i] = floor;
                }
            }
        }
    }
}

/// Construção com planta própria (`planos.rs`).
fn planned(p: &'static Plan, seed: u32) -> House {
    let (w, h) = p.size;
    let mut b = House {
        kind: p.kind, x: p.at.0, y: p.at.1, w, h, side: p.side, roof: p.roof, seed, cut: 0, cw: 0, ch: 0,
        door: p.door, chimney: p.chimneys.first().copied().unwrap_or((-1, -1)), levels: vec![], stairs: vec![], plan: Some(p),
    };
    for f in p.floors {
        let mut cells = vec![b' '; (w * h) as usize];
        for (y, row) in f.rows.iter().enumerate() {
            for (x, c) in row.bytes().enumerate() {
                cells[y * w as usize + x] = match c {
                    b'#' => b'M',
                    b'.' => f.tile,
                    b';' => b'd',
                    b'_' => b's',
                    b'E' => b'e',
                    c => c,
                };
            }
        }
        b.levels.push(Level { kind: f.kind, elev: f.elev, at: (0, 0), cells, items: vec![], keep: vec![] });
    }
    for &(low, x, y, dir, run) in p.steps {
        let (dx, dy) = DIRS[dir];
        for k in 1..=run {
            b.set(low, x + dx * k, y + dy * k, b'x');
            b.set(low + 1, x + dx * k, y + dy * k, b'x');
        }
        let end = (x + dx * (run + 1), y + dy * (run + 1));
        b.set(low, x, y, b'e');
        b.set(low + 1, end.0, end.1, b'e');
        b.stairs.push(Stair { low, a: (x, y), b: end, run, dir });
    }
    for (l, f) in p.floors.iter().enumerate() {
        let mut parts = b.parts(l);
        for &(kind, x, y, rot, w, h) in f.items {
            let code = match kind {
                TAPETE | TAPETE_URSO | MOSAICO | ESTRADO | CIRCULO | CORDA => None,
                LAREIRA | VELAS => Some(b'f'),
                _ => Some(b'x'),
            };
            if let Some(code) = code {
                // o móvel não pode fechar porta, escada nem canto do cômodo
                let saved = b.levels[l].cells.clone();
                let free = (y..y + h).all(|q| (x..x + w).all(|p| matches!(b.cell(l, p, q), b'm' | b'p' | b'd')));
                for q in y..y + h {
                    for p in x..x + w {
                        b.set(l, p, q, code);
                    }
                }
                let now = b.parts(l);
                if !free || now > parts {
                    #[cfg(test)]
                    println!("  planta {} andar {l}: objeto {kind} em {x},{y} não cabe", p.kind);
                    b.levels[l].cells = saved;
                    continue;
                }
                parts = now;
            }
            b.levels[l].items.push(Item { kind, x, y, rot, w, h });
        }
    }
    b
}

/// A casa da planta fica dentro da construção? (calçada, escada de fora e gramado não)
fn indoors(p: &Plan, level: usize, x: i32, y: i32) -> bool {
    p.floors[level].rows.get(y as usize).and_then(|r| r.as_bytes().get(x as usize)).is_some_and(|c| !matches!(c, b' ' | b'_' | b'E'))
}

/// Quintal murado do burgomestre e cemitério da igreja: (x, y, largura, fundo).
const ESTATE: (i32, i32, i32, i32) = (291, 214, 31, 21);
/// Posição da rua principal, de portão a portão, na lista de ruas.
const MAIN_STREET: usize = 1;
const CHURCH_AT: (i32, i32) = (610, 212);
const GRAVEYARD: (i32, i32, i32, i32) = (587, 214, 23, 24);
/// Até onde, em quadrados, uma casa ainda é "da rua" e vira a porta para ela.
const FRONTAGE: i32 = 8;

#[derive(Default)]
struct Town {
    w: i32,
    h: i32,
    tiles: Vec<u8>,
    /// Leito das ruas, antes de qualquer construção: 0 nada, 1 terra, 2 calçada, 3 rua principal e praças.
    street: Vec<u8>,
    houses: Vec<f64>,
    items: Vec<f64>,
    links: Vec<f64>,
    walls: Vec<f64>,
    /// Telhados das construções com planta: casa, x, y, largura, fundo, beiral, subida, cumeeira, forma.
    wings: Vec<f64>,
    /// De que construção é cada casa da grade: casa * 8 + andar + 1 (0 na rua).
    owner: Vec<i16>,
    extra: Vec<f64>,
}

type Rect = (i32, i32, i32, i32);
fn overlap(a: Rect, b: Rect) -> bool {
    a.0 < b.0 + b.2 && a.0 + a.2 > b.0 && a.1 < b.1 + b.3 && a.1 + a.3 > b.1
}

fn curve(points: &[(i32, i32)]) -> Vec<(f64, f64)> {
    let p: Vec<(f64, f64)> = points.iter().map(|q| (q.0 as f64 / 10., q.1 as f64 / 10.)).collect();
    if p.len() < 3 {
        return p;
    }
    let mut out = vec![];
    for i in 0..p.len() - 1 {
        let (a, b, c, d) = (p[i.max(1) - 1], p[i], p[i + 1], p[(i + 2).min(p.len() - 1)]);
        for k in 0..6 {
            let t = k as f64 / 6.;
            let f = |a: f64, b: f64, c: f64, d: f64| {
                0.5 * (2. * b + (c - a) * t + (2. * a - 5. * b + 4. * c - d) * t * t + (3. * b - a - 3. * c + d) * t * t * t)
            };
            out.push((f(a.0, b.0, c.0, d.0), f(a.1, b.1, c.1, d.1)));
        }
    }
    out.push(p[p.len() - 1]);
    out
}

fn segment(p: (f64, f64), a: (f64, f64), b: (f64, f64)) -> f64 {
    let (dx, dy) = (b.0 - a.0, b.1 - a.1);
    let n = dx * dx + dy * dy;
    let t = if n > 0. { (((p.0 - a.0) * dx + (p.1 - a.1) * dy) / n).clamp(0., 1.) } else { 0. };
    let (x, y) = (p.0 - a.0 - dx * t, p.1 - a.1 - dy * t);
    (x * x + y * y).sqrt()
}

impl Town {
    fn at(&self, x: i32, y: i32) -> u8 {
        if x < 0 || y < 0 || x >= self.w || y >= H as i32 {
            b' '
        } else {
            self.tiles[(y * self.w + x) as usize]
        }
    }
    fn set(&mut self, x: i32, y: i32, v: u8) {
        if x >= 0 && y >= 0 && x < self.w && y < self.h {
            self.tiles[(y * self.w + x) as usize] = v;
        }
    }
    fn item(&mut self, kind: u8, x: i32, y: i32, rot: usize, w: i32, h: i32) {
        self.items.extend([kind as f64, x as f64, y as f64, rot as f64, w as f64, h as f64, -1., 0.]);
    }
    fn open_ground(&self, x: i32, y: i32) -> bool {
        matches!(self.at(x, y), b'g' | b'd')
    }

    fn road(&self, x: i32, y: i32) -> u8 {
        if x < 0 || y < 0 || x >= self.w || y >= H as i32 { 0 } else { self.street[(y * self.w + x) as usize] }
    }
    fn claim(&mut self, x: i32, y: i32, rank: u8) {
        let i = (y * self.w + x) as usize;
        self.street[i] = self.street[i].max(rank);
    }

    fn roads(&mut self) {
        self.street = vec![0; W * H];
        for (n, (kind, w, pts)) in ROADS.iter().enumerate() {
            let rank = if n == MAIN_STREET { 3 } else if *kind == b's' { 2 } else { 1 };
            let c = curve(pts);
            for s in c.windows(2) {
                let r = *w as f64 / 2.;
                let (x0, x1) = (s[0].0.min(s[1].0) - r - 1., s[0].0.max(s[1].0) + r + 1.);
                let (y0, y1) = (s[0].1.min(s[1].1) - r - 1., s[0].1.max(s[1].1) + r + 1.);
                for y in y0.max(0.) as i32..=(y1 as i32).min(H as i32 - 1) {
                    for x in x0.max(0.) as i32..=(x1 as i32).min(self.w - 1) {
                        if segment((x as f64 + 0.5, y as f64 + 0.5), s[0], s[1]) > r {
                            continue;
                        }
                        self.claim(x, y, rank);
                        if !(self.at(x, y) == b's' && *kind == b'd') {
                            self.set(x, y, *kind);
                        }
                    }
                }
            }
        }
        for (kind, pts) in AREAS {
            let p: Vec<(f64, f64)> = pts.iter().map(|q| (q.0 as f64 / 10., q.1 as f64 / 10.)).collect();
            let (mut x0, mut y0, mut x1, mut y1) = (f64::MAX, f64::MAX, 0f64, 0f64);
            for q in &p {
                x0 = x0.min(q.0);
                y0 = y0.min(q.1);
                x1 = x1.max(q.0);
                y1 = y1.max(q.1);
            }
            for y in y0 as i32..=y1 as i32 {
                for x in x0 as i32..=x1 as i32 {
                    let (px, py) = (x as f64 + 0.5, y as f64 + 0.5);
                    let mut inside = false;
                    let mut edge = f64::MAX;
                    for i in 0..p.len() {
                        let (a, b) = (p[i], p[(i + 1) % p.len()]);
                        if (a.1 > py) != (b.1 > py) && px < (b.0 - a.0) * (py - a.1) / (b.1 - a.1) + a.0 {
                            inside = !inside;
                        }
                        edge = edge.min(segment((px, py), a, b));
                    }
                    if inside && (*kind != b'w' || self.at(x, y) == b'g') {
                        self.set(x, y, if *kind == b'w' && edge < 1.2 { b'd' } else { *kind });
                        if *kind == b's' {
                            self.claim(x, y, 3);
                        }
                    }
                }
            }
        }
    }

    /// Casas atravessadas por um segmento, sem frestas na diagonal.
    fn cross(a: (f64, f64), b: (f64, f64)) -> Vec<(i32, i32)> {
        let n = ((b.0 - a.0).abs().max((b.1 - a.1).abs()) * 8.).ceil().max(1.) as i32;
        let mut out: Vec<(i32, i32)> = vec![];
        for k in 0..=n {
            let t = k as f64 / n as f64;
            let c = ((a.0 + (b.0 - a.0) * t).floor() as i32, (a.1 + (b.1 - a.1) * t).floor() as i32);
            if let Some(&l) = out.last() {
                if l == c {
                    continue;
                }
                if l.0 != c.0 && l.1 != c.1 {
                    out.push((c.0, l.1));
                }
            }
            out.push(c);
        }
        out
    }

    fn palisade(&mut self) {
        for (i, pts) in WALLS.iter().enumerate() {
            let c = curve(pts);
            for s in c.windows(2) {
                for (x, y) in Self::cross(s[0], s[1]) {
                    self.set(x, y, b'M');
                }
            }
            self.walls.extend([0., i as f64, c.len() as f64]);
            for q in &c {
                self.walls.extend([q.0, q.1]);
            }
        }
        // portões: entre o fim de um trecho e o começo do outro
        let ends: Vec<((f64, f64), (f64, f64))> = (0..WALLS.len())
            .map(|i| {
                let a = curve(WALLS[(i + WALLS.len() - 1) % WALLS.len()]);
                let b = curve(WALLS[i]);
                (a[a.len() - 1], b[0])
            })
            .collect();
        for (i, (a, b)) in ends.into_iter().enumerate() {
            // o vão centra-se na rua que passa por ali
            let len = ((b.0 - a.0).powi(2) + (b.1 - a.1).powi(2)).sqrt().max(1.);
            let cells = Self::cross(a, b);
            let on: Vec<_> = cells.iter().filter(|p| matches!(self.at(p.0, p.1), b's' | b'd')).collect();
            let mid = if on.is_empty() {
                ((a.0 + b.0) / 2., (a.1 + b.1) / 2.)
            } else {
                let n = on.len() as f64;
                (on.iter().map(|p| p.0 as f64 + 0.5).sum::<f64>() / n, on.iter().map(|p| p.1 as f64 + 0.5).sum::<f64>() / n)
            };
            let t = (((mid.0 - a.0) * (b.0 - a.0) + (mid.1 - a.1) * (b.1 - a.1)) / (len * len)).clamp(3.4 / len, 1. - (3.4 / len).min(0.5));
            let c = (a.0 + (b.0 - a.0) * t, a.1 + (b.1 - a.1) * t);
            for (x, y) in cells {
                let d = ((x as f64 + 0.5 - c.0).powi(2) + (y as f64 + 0.5 - c.1).powi(2)).sqrt();
                self.set(x, y, if d <= 1.75 { b'O' } else { b'M' });
            }
            // as duas torres do portão
            let (ux, uy) = ((b.0 - a.0) / len, (b.1 - a.1) / len);
            for s in [-1., 1.] {
                let q = (c.0 + ux * 2.55 * s, c.1 + uy * 2.55 * s);
                for dy in -1..=0 {
                    for dx in -1..=0 {
                        let (x, y) = ((q.0 + 0.5) as i32 + dx, (q.1 + 0.5) as i32 + dy);
                        if self.at(x, y) != b'O' {
                            self.set(x, y, b'M');
                        }
                    }
                }
            }
            self.walls.extend([1., i as f64, 3., a.0, a.1, b.0, b.1, c.0, c.1]);
        }
        for (x, y) in TOWERS {
            let (x, y) = (*x as f64 / 10., *y as f64 / 10.);
            // encaixa no traçado mais próximo; junto de portão já existe torre
            let mut best = (f64::MAX, x, y, 0.);
            let mut gate = f64::MAX;
            for pts in WALLS {
                let c = curve(pts);
                for e in [c[0], c[c.len() - 1]] {
                    gate = gate.min(((e.0 - x).powi(2) + (e.1 - y).powi(2)).sqrt());
                }
                for s in c.windows(2) {
                    let d = segment((x, y), s[0], s[1]);
                    if d < best.0 {
                        best = (d, (s[0].0 + s[1].0) / 2., (s[0].1 + s[1].1) / 2., (s[1].1 - s[0].1).atan2(s[1].0 - s[0].0));
                    }
                }
            }
            if gate < 7. || best.0 > 6. {
                continue;
            }
            for dy in -1..=0 {
                for dx in -1..=0 {
                    self.set((best.1 + 0.5) as i32 + dx, (best.2 + 0.5) as i32 + dy, b'M');
                }
            }
            self.walls.extend([2., 0., 2., best.1, best.2, best.3, 0.]);
        }
    }

    fn houses(&mut self) {
        let mut all = vec![];
        let (e, g) = (ESTATE, GRAVEYARD);
        let mut taken = vec![e, g];
        for p in PLANS {
            taken.push((p.at.0, p.at.1, p.size.0, p.size.1));
            all.push(planned(p, all.len() as u32 + 77));
        }
        self.estate(e.0, e.1, e.2, e.3);
        // o que tem planta própria toma o lugar das casas que estariam ali
        let lots: Vec<_> = HOUSES.iter().enumerate().filter_map(|(n, &(kind, x, y, w, h, side, roof))| {
            let lot = (x as i32, y as i32, w as i32, h as i32);
            (!matches!(kind, IGREJA | MANSAO | ESTALAGEM | SOLAR) && !taken.iter().any(|t| overlap(*t, lot))).then_some((n, kind, lot, side, roof))
        }).collect();
        let first = taken.len();
        taken.extend(lots.iter().map(|l| l.2));
        for i in first..taken.len() {
            taken[i] = self.off_street(i, &taken);
        }
        for (i, &(n, kind, _, side, roof)) in lots.iter().enumerate() {
            let (x, y, w, h) = taken[first + i];
            let side = self.facing(first + i, &taken).unwrap_or(side);
            let seed = (n as u32 + 7).wrapping_mul(7919);
            let mut r = Rng::new(seed ^ 0xA5A5);
            let (mut cut, mut cw, mut ch) = (0, 0, 0);
            if kind == ELE {
                // o recuo fica de preferência na frente, como pátio
                let front = match side {
                    0 => [4, 8],
                    1 => [2, 4],
                    2 => [1, 2],
                    _ => [1, 8],
                };
                cut = if r.chance(65) { front[r.below(2)] } else { 1 << r.below(4) };
                cw = (w - 5).min(w * 11 / 25).max(2);
                ch = (h - 5).min(h * 11 / 25).max(2);
            }
            let mut b = House {
                kind, x, y, w, h, side: side as usize, roof, seed, cut, cw, ch,
                door: (0, 0), chimney: (-1, -1), levels: vec![], stairs: vec![], plan: None,
            };
            b.build();
            all.push(b);
        }
        self.strip(&mut all);
        self.owner = vec![0; self.tiles.len()];
        for (n, b) in all.iter().enumerate() {
            for l in &b.levels {
                for y in 0..b.h {
                    for x in 0..b.w {
                        let c = l.cells[b.i(x, y)];
                        if c != b' ' {
                            self.set(l.at.0 + x, l.at.1 + y, c);
                        }
                    }
                }
                for it in &l.items {
                    self.items.extend([
                        it.kind as f64, (l.at.0 + it.x) as f64, (l.at.1 + it.y) as f64, it.rot as f64,
                        it.w as f64, it.h as f64, n as f64, l.elev,
                    ]);
                }
            }
            for s in &b.stairs {
                let (p, q) = (b.levels[s.low].at, b.levels[s.low + 1].at);
                self.links.extend([
                    (p.0 + s.a.0) as f64, (p.1 + s.a.1) as f64, (q.0 + s.b.0) as f64, (q.1 + s.b.1) as f64,
                    n as f64, s.low as f64, s.dir as f64, s.run as f64,
                ]);
            }
            let mut rec = [0.; RECORD];
            let head = [
                b.kind as f64, b.x as f64, b.y as f64, b.w as f64, b.h as f64, b.side as f64, b.roof as f64, b.seed as f64,
                b.cut as f64, b.cw as f64, b.ch as f64, b.door.0 as f64, b.door.1 as f64, b.chimney.0 as f64, b.chimney.1 as f64,
                b.levels.len() as f64, b.ground() as f64,
            ];
            rec[..head.len()].copy_from_slice(&head);
            for (i, l) in b.levels.iter().enumerate() {
                let o = HEAD + i * PER_LEVEL;
                rec[o..o + PER_LEVEL].copy_from_slice(&[l.kind as f64, l.elev, l.at.0 as f64, l.at.1 as f64]);
            }
            self.houses.extend(rec);
            for (k, l) in b.levels.iter().enumerate() {
                for y in 0..b.h {
                    for x in 0..b.w {
                        if b.plan.map_or_else(|| b.inside(x, y), |p| indoors(p, k, x, y)) {
                            self.owner[((l.at.1 + y) * self.w + l.at.0 + x) as usize] = (n * 8 + k + 1) as i16;
                        }
                    }
                }
            }
            let Some(p) = b.plan else { continue };
            for w in p.wings {
                self.wings.extend([n as f64, w.0, w.1, w.2, w.3, w.4, w.5, w.6 as f64, w.7 as f64]);
            }
            for c in p.chimneys {
                self.wings.extend([n as f64, c.0 as f64, c.1 as f64, 1., 1., 0., 0., 0., 9.]);
            }
        }
        self.graveyard();
        for b in all.iter().filter(|b| b.kind == CELEIRO) {
            // telheiro de palha encostado na parede livre mais comprida, como na prancha do celeiro
            let tries = [(b.x + b.w, b.y + 1, 3, b.h - 2, 1), (b.x - 3, b.y + 1, 3, b.h - 2, 3), (b.x + 1, b.y + b.h, b.w - 2, 3, 0)];
            for (x, y, w, h, rot) in tries {
                if self.lawn(x, y, w, h.max(1)) || (y..y + h).all(|q| (x..x + w).all(|p| self.at(p, q) == b'g')) {
                    self.solid(TELHEIRO_CELEIRO, x, y, w, h);
                    let k = self.items.len() - 5;
                    self.items[k] = rot as f64;
                    break;
                }
            }
        }
        for b in &all {
            self.path(b);
        }
    }

    /// Terreno de uma casa fora do leito da rua: se invade, recua para o lugar livre mais perto.
    fn off_street(&self, i: usize, lots: &[Rect]) -> Rect {
        let (x, y, w, h) = lots[i];
        let clear = |q: Rect| {
            (q.1..q.1 + h).all(|b| (q.0..q.0 + w).all(|a| self.road(a, b) == 0 && self.at(a, b) != b'M'))
                && lots.iter().enumerate().all(|(k, t)| k == i || !overlap((t.0 - 1, t.1 - 1, t.2 + 2, t.3 + 2), q))
        };
        if (y..y + h).all(|b| (x..x + w).all(|a| self.road(a, b) == 0)) {
            return lots[i];
        }
        let mut near: Vec<(i32, i32)> = (-12..=12).flat_map(|b| (-12..=12).map(move |a| (a, b))).collect();
        near.sort_by_key(|(a, b)| (a * a + b * b, *b, *a));
        near.into_iter().map(|(a, b)| (x + a, y + b, w, h)).find(|q| clear(*q)).unwrap_or(lots[i])
    }

    /// Para que lado a casa abre a porta: a rua principal ganha das calçadas, e estas das de terra.
    /// `None` quando nenhuma rua passa por perto sem outra casa no meio.
    fn facing(&self, i: usize, lots: &[Rect]) -> Option<u8> {
        let (x, y, w, h) = lots[i];
        (0..4u8).filter_map(|side| {
            let (dx, dy) = DIRS[side as usize];
            let from = (
                match dx { 1 => x + w - 1, -1 => x, _ => x + w / 2 },
                match dy { 1 => y + h - 1, -1 => y, _ => y + h / 2 },
            );
            let (k, rank) = (1..=FRONTAGE).find_map(|k| {
                let (a, b) = (from.0 + dx * k, from.1 + dy * k);
                let built = lots.iter().any(|t| overlap(*t, (a, b, 1, 1))) || self.at(a, b) == b'M';
                if built { Some((k, 0)) } else { Some((k, self.road(a, b))).filter(|r| r.1 > 0) }
            })?;
            (rank > 0).then_some((k + FRONTAGE * (3 - rank as i32), side))
        }).min().map(|v| v.1)
    }

    /// Caminho calçado reto de um portão até a rua.
    fn drive(&mut self, x: i32, y: i32, w: i32) {
        for a in x..x + w {
            for b in y..y + 14 {
                if self.road(a, b) > 0 {
                    break;
                }
                if matches!(self.at(a, b), b'g' | b'd') {
                    self.set(a, b, b's');
                }
            }
        }
    }

    /// Muro, portão e jardim da casa do burgomestre. O portão fica de frente para a porta, virado para a rua.
    fn estate(&mut self, x: i32, y: i32, w: i32, h: i32) {
        let (door, base) = (PLANS[0].at.0 + PLANS[0].door.0 - x, PLANS[0].at.1 + PLANS[0].size.1 - y);
        let gate = door - 1..=door + 2;
        for a in 0..w {
            for b in 0..h {
                let edge = a == 0 || b == 0 || a == w - 1 || b == h - 1;
                let c = if edge {
                    if b == h - 1 && gate.contains(&a) { b'O' } else { b'M' }
                } else if gate.contains(&a) && b >= base || b == base + 1 && (3..door).contains(&a) || a == 3 && (base - 4..=base + 1).contains(&b) {
                    b's'
                } else {
                    b'g'
                };
                self.set(x + a, y + b, c);
            }
        }
        // o vão tem quatro casas: o meio cai na emenda das duas folhas da porta
        self.walls.extend([3., door as f64 + 0.5, 2., x as f64, y as f64, w as f64, h as f64]);
        self.drive(x + door - 1, y + h, 4);
        for k in 0..5 {
            for (a, b) in [(1, 5 + 3 * k), (2, 5 + 3 * k), (5 + 5 * k, 2), (w - 2, 5 + 3 * k)] {
                self.set(x + a, y + b, b'y');
            }
            self.item(HORTA, x + 1, y + 5 + 3 * k, 0, 2, 1);
            self.item(HORTA, x + 5 + 5 * k, y + 2, 0, 1, 1);
            self.item(HORTA, x + w - 2, y + 5 + 3 * k, 0, 1, 1);
        }
    }

    /// Cemitério de Santo Andral: grade, caminhos calçados, túmulos em fileira e três mausoléus.
    fn graveyard(&mut self) {
        let (x, y, w, h) = GRAVEYARD;
        let mut r = Rng::new(1331);
        let path = |a: i32, b: i32| {
            let inner = (3..=w - 4).contains(&a) && (3..=h - 4).contains(&b);
            inner && (matches!(a, 3 | 11 | 19) || matches!(b, 3 | 10 | 17 | 18)) || a > w - 5 && matches!(b, 17 | 18) || a == 11 && b > h - 5
        };
        for b in 0..h {
            for a in 0..w {
                let edge = a == 0 || b == 0 || a == w - 1 || b == h - 1;
                self.set(x + a, y + b, if path(a, b) { b's' } else if edge { b'y' } else { b'g' });
            }
        }
        self.item(GRADE, x, y, 0, w, h);
        for a in [3, 11, 19] {
            self.item(CALCADA, x + a, y + 3, 0, 1, h - 6);
        }
        for (b, d) in [(3, 1), (10, 1), (17, 2)] {
            for a in [4, 12] {
                self.item(CALCADA, x + a, y + b, 0, 7, d);
            }
        }
        self.item(CALCADA, x + 20, y + 17, 0, 3, 2);
        self.item(CALCADA, x + 11, y + h - 3, 0, 1, 3);
        self.set(x + 11, y + 17, b't');
        self.drive(x + 11, y + h, 1);
        // adro calçado, dos degraus da porta principal até a rua
        let (cx, cy) = (CHURCH_AT.0 + 13, CHURCH_AT.1 + 38);
        for b in 0..3 {
            for a in 0..4 {
                self.set(cx + a, cy + b, b's');
            }
        }
        self.item(CALCADA, cx, cy, 0, 4, 3);
        for (a, b, rot) in [(6, 6, 0), (14, 19, 0), (6, 13, 3)] {
            let (mw, mh) = if rot == 0 { (2, 3) } else { (3, 2) };
            self.solid(MAUSOLEU, x + a, y + b, mw, mh);
            let k = self.items.len() - 5;
            self.items[k] = rot as f64;
        }
        for b in (1..h - 1).step_by(2) {
            for a in (1..w - 1).step_by(2) {
                let (p, q) = (x + a, y + b);
                let clear = (-1..=1).all(|j| (-1..=1).all(|i| self.at(p + i, q + j) != b'y' || self.items_at(p + i, q + j)));
                if self.at(p, q) == b'g' && clear && r.chance(86) {
                    self.set(p, q, b'y');
                    self.item(TUMULO, p, q, usize::from(a < 3 || a > w - 4), 1, 1);
                }
            }
        }
    }
    /// Só as grades podem encostar nos túmulos.
    fn items_at(&self, x: i32, y: i32) -> bool {
        let g = GRAVEYARD;
        x == g.0 || y == g.1 || x == g.0 + g.2 - 1 || y == g.1 + g.3 - 1
    }

    /// Guarda os andares na faixa abaixo do mapa, em prateleiras, com três casas de parede entre eles.
    fn strip(&mut self, all: &mut [House]) {
        let mut order: Vec<(i32, usize, usize)> = vec![];
        for (n, b) in all.iter().enumerate() {
            for (k, l) in b.levels.iter().enumerate() {
                if l.kind != TERREO {
                    order.push((-b.h, n, k));
                }
            }
        }
        order.sort();
        let (mut x, mut y, mut shelf) = (3, H as i32 + 4, 0);
        for (_, n, k) in order {
            let (w, h) = (all[n].w, all[n].h);
            if x + w + 3 > self.w {
                x = 3;
                y += shelf + 3;
                shelf = 0;
            }
            all[n].levels[k].at = (x, y);
            shelf = shelf.max(h);
            x += w + 3;
        }
        for b in all.iter_mut() {
            let g = b.ground();
            b.levels[g].at = (b.x, b.y);
        }
        self.h = y + shelf + 3;
        self.tiles.resize((self.w * self.h) as usize, b'M');
    }

    /// Caminho de terra da porta até a rua mais próxima.
    fn path(&mut self, b: &House) {
        let (dx, dy) = DIRS[b.side];
        let start = (b.x + b.door.0 + dx, b.y + b.door.1 + dy);
        let (x0, y0) = (start.0 - 16, start.1 - 16);
        let i = |x: i32, y: i32| ((y - y0) * 33 + x - x0) as usize;
        let mut prev = vec![-1i32; 33 * 33];
        let mut open = std::collections::VecDeque::from([start]);
        prev[i(start.0, start.1)] = -2;
        let mut end = None;
        while let Some((x, y)) = open.pop_front() {
            if self.at(x, y) == b's' || (self.at(x, y) == b'd' && (x, y) != start) {
                end = Some((x, y));
                break;
            }
            for (ox, oy) in DIRS {
                let (a, c) = (x + ox, y + oy);
                if (a - start.0).abs() > 16 || (c - start.1).abs() > 16 || !matches!(self.at(a, c), b'g' | b'd' | b's') || prev[i(a, c)] != -1 {
                    continue;
                }
                prev[i(a, c)] = i(x, y) as i32;
                open.push_back((a, c));
            }
        }
        if self.at(start.0, start.1) == b'g' {
            self.set(start.0, start.1, b'd');
        }
        let Some(mut p) = end else { return };
        while prev[i(p.0, p.1)] >= 0 {
            let k = prev[i(p.0, p.1)];
            p = (k % 33 + x0, k / 33 + y0);
            if self.at(p.0, p.1) == b'g' {
                self.set(p.0, p.1, b'd');
            }
        }
    }

    /// Passagem livre em volta: não fecha beco, porta nem caminho.
    fn spare(&self, x: i32, y: i32) -> bool {
        self.at(x, y) == b'g' && (-1..=1).all(|b| (-1..=1).all(|a| !matches!(self.at(x + a, y + b), b'D' | b'O' | b'y' | b'l')))
    }

    fn outdoors(&mut self) {
        let mut r = Rng::new(4242);
        // iluminação da rua principal e das travessas calçadas
        for (kind, w, pts) in ROADS {
            if *kind != b's' {
                continue;
            }
            let c = curve(pts);
            let (mut walked, mut side) = (6., 1.);
            for s in c.windows(2) {
                let (dx, dy) = (s[1].0 - s[0].0, s[1].1 - s[0].1);
                let len = (dx * dx + dy * dy).sqrt().max(0.01);
                walked += len;
                if walked < 13. {
                    continue;
                }
                let off = *w as f64 / 2. + 0.9;
                for flip in [side, -side] {
                    let (x, y) = ((s[1].0 - dy / len * off * flip) as i32, (s[1].1 + dx / len * off * flip) as i32);
                    if self.open_ground(x, y) && self.road(x, y) == 0 && !DIRS.iter().any(|d| matches!(self.at(x + d.0, y + d.1), b'D' | b'O')) {
                        self.set(x, y, b'l');
                        self.item(POSTE, x, y, usize::from(dx.abs() < dy.abs()), 1, 1);
                        walked = 0.;
                        side = -flip;
                        break;
                    }
                }
            }
        }
        // poços, pelourinho, estátua e bancas do mercado
        for (x, y) in [(536, 233), (541, 278), (574, 272), (466, 224), (331, 236)] {
            self.solid(POCO, x, y, 2, 2);
        }
        // praça: fonte com bancos e varal de bandeirinhas, palanque, pelourinho e bancas
        self.solid(FONTE, 648, 285, 3, 3);
        for (x, y, rot) in [(649, 283, 2), (649, 289, 0), (646, 286, 3), (652, 286, 1)] {
            self.set(x, y, b'y');
            self.item(BANCO_PEDRA, x, y, rot, 1, 1);
        }
        self.item(VARAL, 646, 283, 0, 7, 7);
        for y in 276..280 {
            for x in 655..660 {
                self.set(x, y, b'b');
            }
        }
        self.item(PALCO, 655, 276, 0, 5, 4);
        self.solid(PELOURINHO, 657, 277, 2, 1);
        self.solid(PELOURINHO, 649, 292, 2, 1);
        self.market(&mut r);
        // círculo de pedras na mata do sudoeste
        for k in 0..10 {
            let a = k as f64 * std::f64::consts::TAU / 10.;
            let (x, y) = ((55.8 + a.cos() * 5.5) as i32, (392.7 + a.sin() * 5.5) as i32);
            self.set(x, y, b'y');
            self.item(MENIR, x, y, k % 4, 1, 1);
        }
        let houses: Vec<[i32; 6]> = self.houses.chunks_exact(RECORD).map(|h| [h[0] as i32, h[1] as i32, h[2] as i32, h[3] as i32, h[4] as i32, h[5] as i32]).collect();
        // cemitérios junto da igreja e da capela
        for h in houses.iter().filter(|h| h[0] == CAPELA as i32) {
            for y in (h[2] - 6..h[2] + h[4] + 6).step_by(3) {
                for x in (h[1] - 9..h[1] + h[3] + 10).step_by(2) {
                    if self.spare(x, y) && self.at(x, y + 1) == b'g' && r.chance(62) {
                        self.set(x, y, b'y');
                        self.item(TUMULO, x, y, 0, 1, 1);
                    }
                }
            }
        }
        // tralha encostada nas casas, na rua e nos quintais
        for h in &houses {
            self.clutter(*h, &mut r);
        }
        // quintais: lenha, barris, caixotes, carroças e hortas cercadas
        for h in &houses {
            let [kind, x, y, w, d, side] = *h;
            if kind >= IGREJA as i32 {
                continue;
            }
            for _ in 0..if kind == ANEXO as i32 { 1 } else { 1 + r.below(4) } {
                let s = r.below(4);
                let (a, b) = match s {
                    0 => (x + r.below(w as usize) as i32, y + d),
                    1 => (x + w, y + r.below(d as usize) as i32),
                    2 => (x + r.below(w as usize) as i32, y - 1),
                    _ => (x - 1, y + r.below(d as usize) as i32),
                };
                if self.spare(a, b) {
                    self.set(a, b, b'y');
                    let k = [BARRIL, CAIXOTE, LENHA, LENHA, BARRIL, SACO][r.below(6)];
                    self.item(k, a, b, s, 1, 1);
                }
            }
            if r.chance(if kind == CELEIRO as i32 { 100 } else { 9 }) {
                let (a, b) = match side {
                    0 => (x + w / 2 + 2, y + d + 1),
                    1 => (x + w + 1, y + d / 2 + 2),
                    2 => (x + w / 2 + 2, y - 3),
                    _ => (x - 3, y + d / 2 + 2),
                };
                if (0..2).all(|j| (0..2).all(|i| self.spare(a + i, b + j))) {
                    self.solid(CARROCA, a, b, 2, 1);
                }
            }
            if kind != ANEXO as i32 && r.chance(50) {
                self.garden(*h, &mut r);
            }
            if kind != ANEXO as i32 {
                self.yard(*h, &mut r);
            }
        }
        self.fields(&mut r);
    }

    /// Feira da praça: corredores de bancas costa com costa, tendas, carroções e o sol de vime da festa.
    fn market(&mut self, r: &mut Rng) {
        self.turned(SOL_VIME, 660, 282, 3, 3, 0);
        for (x, y) in [(645, 282), (653, 282), (645, 290), (653, 290), (660, 280), (643, 266), (660, 266)] {
            self.solid(BRASEIRO, x, y, 1, 1);
        }
        for (x, y, rot) in [(634, 283, 1), (634, 287, 1), (642, 272, 1), (656, 270, 3), (641, 277, 1), (664, 287, 3), (636, 279, 1)] {
            self.turned(TENDA, x, y, 3, 3, rot);
        }
        for (x, y, rot) in [(645, 269, 0), (651, 273, 1), (668, 295, 1), (667, 290, 0), (640, 268, 1)] {
            let (w, h) = if rot == 0 { (3, 2) } else { (2, 3) };
            self.turned(CARROCAO, x, y, w, h, rot);
        }
        for (row, (y, rot)) in [(292, 0), (297, 2), (299, 0), (303, 2)].into_iter().enumerate() {
            for k in 0..11 {
                let x = 634 + 3 * k;
                // corredor do meio e uma falha ou outra, para a feira não virar pente
                if (648..=650).contains(&x) || (x + 1 == 648) || r.chance(9) {
                    continue;
                }
                self.turned(BANCA, x, y, 2, 2, rot);
                if r.chance(70) {
                    let kind = [CESTOS, CESTOS, SACO, BARRIL, CAIXOTE, VASOS, VASOS][r.below(7)];
                    self.solid(kind, x + 2, y + usize::from(row % 2 == 1) as i32, 1, 1);
                }
            }
        }
        for (x, y) in [(644, 294), (655, 301), (641, 285)] {
            self.solid(CARROCA, x, y, 2, 1);
        }
        for (x, y) in [(655, 283), (655, 286), (657, 288), (643, 288)] {
            self.solid(MESA, x, y, 2, 1);
        }
        for (x, y) in [(662, 278), (639, 290), (665, 285), (670, 299)] {
            self.solid(PILHA, x, y, 2, 2);
        }
        for _ in 0..46 {
            let (x, y) = (632 + r.below(40) as i32, 264 + r.below(42) as i32);
            // só no meio do calçamento, com passagem dos quatro lados
            if (-1..=1).all(|b| (-1..=1).all(|a| self.at(x + a, y + b) == b's')) {
                let kind = [CESTOS, SACO, BARRIL, CAIXOTE, VASOS, FENO][r.below(6)];
                self.solid(kind, x, y, 1, 1);
            }
        }
    }

    fn turned(&mut self, kind: u8, x: i32, y: i32, w: i32, h: i32, rot: usize) -> bool {
        let n = self.items.len();
        self.solid(kind, x, y, w, h);
        if self.items.len() == n {
            return false;
        }
        self.items[n + 3] = rot as f64;
        true
    }

    /// Encostado na parede, deixando a rua livre: nunca perto de porta nem em passagem estreita.
    fn aside(&self, x: i32, y: i32, side: usize) -> bool {
        let (dx, dy) = DIRS[side];
        let way = |c: u8| matches!(c, b'g' | b'd' | b's');
        way(self.at(x, y))
            && self.road(x, y) == 0
            && (1..=3).all(|k| (-1..=1).all(|j| way(self.at(x + dx * k + dy * j, y + dy * k + dx * j))))
            && (-1..=1).all(|b| (-1..=1).all(|a| !matches!(self.at(x + a, y + b), b'D' | b'O' | b'l')))
    }

    /// Beira das casas: barris, lenha, cestos, vasos, cocho, e mato nos cantos.
    fn clutter(&mut self, h: [i32; 6], r: &mut Rng) {
        let [kind, x, y, w, d, _] = h;
        if kind == MANSAO as i32 || kind == IGREJA as i32 {
            return;
        }
        for side in 0..4 {
            let n = if side % 2 == 0 { w } else { d };
            for k in 0..n {
                let (a, b) = match side {
                    0 => (x + k, y + d),
                    1 => (x + w, y + k),
                    2 => (x + k, y - 1),
                    _ => (x - 1, y + k),
                };
                if self.at(a, b) == b'g' && r.chance(26) {
                    self.item(ARBUSTO, a, b, 0, 1, 1);
                } else if r.chance(21) && self.aside(a, b, side) {
                    let kind = [BARRIL, CAIXOTE, LENHA, LENHA, CESTOS, SACO, VASOS, TOCO, BARRIL, VASOS][r.below(10)];
                    if self.turned(kind, a, b, 1, 1, side) && r.chance(35) {
                        // um segundo volume do lado: monte, não fila
                        let (p, q) = if side % 2 == 0 { (a + 1, b) } else { (a, b + 1) };
                        if self.aside(p, q, side) {
                            self.turned([BARRIL, CAIXOTE, SACO, CESTOS][r.below(4)], p, q, 1, 1, side);
                        }
                    }
                }
            }
        }
    }

    /// Só grama no retângulo e uma casa de folga em volta.
    fn lawn(&self, x: i32, y: i32, w: i32, h: i32) -> bool {
        (-1..=h).all(|b| (-1..=w).all(|a| self.at(x + a, y + b) == b'g'))
    }

    /// Vida de quintal em volta da casa: varal, galinheiro, feno, cocho, telheiro, pilhas.
    fn yard(&mut self, h: [i32; 6], r: &mut Rng) {
        let [_, x, y, w, d, _] = h;
        let mut left = 1 + r.below(3);
        for _ in 0..26 {
            if left == 0 {
                break;
            }
            let (kind, a, b) = [(VARAL_ROUPA, 3, 1), (GALINHEIRO, 2, 1), (MEDA, 2, 2), (COCHO, 2, 1), (TELHEIRO, 3, 2), (PILHA, 2, 2), (TOCO, 1, 1), (TRONCO, 2, 1), (CARROCA, 2, 1)][r.below(9)];
            let (px, py) = (x - 6 + r.below(w as usize + 12) as i32, y - 6 + r.below(d as usize + 12) as i32);
            let rot = r.below(4);
            let (fw, fh) = if rot % 2 == 1 { (b, a) } else { (a, b) };
            // nada de quintal encostado na igreja
            let church = (px + fw > CHURCH_AT.0 - 4 && px < CHURCH_AT.0 + 31) && (py + fh > CHURCH_AT.1 - 4 && py < CHURCH_AT.1 + 44);
            if !church && self.lawn(px, py, fw, fh) {
                self.turned(kind, px, py, fw, fh, rot);
                left -= 1;
            }
        }
    }

    /// Dentro da paliçada não sobra gramado vazio: roças, pomares, currais, medas, moitas e pedras.
    /// Fora dela, só moitas, pedras e troncos caídos.
    fn fields(&mut self, r: &mut Rng) {
        let (w, h) = (self.w, H as i32);
        let mut out = vec![false; (w * h) as usize];
        let mut open = vec![(0, 0)];
        while let Some((x, y)) = open.pop() {
            if x < 0 || y < 0 || x >= w || y >= h || out[(y * w + x) as usize] || matches!(self.at(x, y), b'M' | b'O' | b'D' | b'j') {
                continue;
            }
            out[(y * w + x) as usize] = true;
            open.extend(DIRS.iter().map(|d| (x + d.0, y + d.1)));
        }
        // duas passadas: a segunda preenche o que ficou entre as primeiras
        for turn in 0..2 {
            for cell in 0..(w / 8) * (h / 8) {
                let (gx, gy) = (cell % (w / 8), cell / (w / 8));
                let (x, y) = (gx * 8 + turn * 4 + r.below(3) as i32, gy * 8 + turn * 4 + r.below(3) as i32);
                if out[(y * w + x) as usize] {
                    continue;
                }
                match r.below(10) {
                    0..=3 => {
                        let (a, b) = (5 + r.below(7) as i32, 4 + r.below(5) as i32);
                        if self.lawn(x, y, a, b) {
                            for j in 0..b {
                                for i in 0..a {
                                    self.set(x + i, y + j, b'd');
                                }
                            }
                            self.item(LAVOURA, x, y, r.below(4), a, b);
                        }
                    }
                    4 | 5 => {
                        for j in 0..3 {
                            for i in 0..3 {
                                let (a, b) = (x + i * 3, y + j * 3);
                                if self.lawn(a, b, 1, 1) && r.chance(88) {
                                    self.set(a, b, b't');
                                }
                            }
                        }
                    }
                    6 => self.pen(x, y, 7, 6, r),
                    7 => {
                        for _ in 0..3 {
                            let (a, b) = (x + r.below(7) as i32, y + r.below(7) as i32);
                            if self.lawn(a, b, 2, 2) {
                                self.turned(MEDA, a, b, 2, 2, r.below(4));
                            }
                        }
                    }
                    8 => {
                        for _ in 0..4 {
                            let (a, b) = (x + r.below(8) as i32, y + r.below(8) as i32);
                            if self.lawn(a, b, 1, 1) {
                                self.turned([PEDRAS, TOCO][r.below(2)], a, b, 1, 1, r.below(4));
                            }
                        }
                    }
                    _ => {
                        if self.lawn(x, y, 3, 2) {
                            self.turned(TELHEIRO, x, y, 3, 2, 0);
                        }
                    }
                }
            }
        }
        // moitas em volta de tudo; pedras e troncos soltos no campo
        for _ in 0..9000 {
            let (x, y) = (r.below(w as usize) as i32, r.below(h as usize) as i32);
            if self.at(x, y) != b'g' {
                continue;
            }
            let inside = !out[(y * w + x) as usize];
            let near = (-2..=2).any(|b| (-2..=2).any(|a| matches!(self.at(x + a, y + b), b'M' | b'y' | b't')));
            let v = r.below(100);
            if v < if near { 62 } else if inside { 30 } else { 14 } {
                self.item(ARBUSTO, x, y, 0, 1, 1);
            } else if v > 93 && self.lawn(x, y, 1, 1) {
                self.turned(PEDRAS, x, y, 1, 1, r.below(4));
            } else if v == 95 && self.lawn(x, y, 2, 1) {
                self.turned(TRONCO, x, y, 2, 1, 0);
            }
        }
    }

    /// Curral: cerca com entrada, cocho e feno.
    fn pen(&mut self, x: i32, y: i32, w: i32, h: i32, r: &mut Rng) {
        if !self.lawn(x, y, w, h) {
            return;
        }
        let gap = w / 2;
        for j in 0..h {
            for i in 0..w {
                let edge = i == 0 || j == 0 || i == w - 1 || j == h - 1;
                self.set(x + i, y + j, if edge && !(j == h - 1 && i == gap) { b'y' } else { b'd' });
            }
        }
        self.item(CERCA, x, y, 0, w, h);
        self.solid(COCHO, x + 1, y + 1, 2, 1);
        self.solid(if r.chance(50) { FENO } else { GALINHEIRO }, x + w - 3, y + 1, 1 + r.below(2) as i32, 1);
    }

    fn solid(&mut self, kind: u8, x: i32, y: i32, w: i32, h: i32) {
        if (0..h).any(|b| (0..w).any(|a| !matches!(self.at(x + a, y + b), b'g' | b'd' | b's' | b'b'))) {
            return;
        }
        for b in 0..h {
            for a in 0..w {
                self.set(x + a, y + b, b'y');
            }
        }
        self.item(kind, x, y, 0, w, h);
    }

    /// Horta cercada nos fundos da casa, se couber.
    fn garden(&mut self, h: [i32; 6], r: &mut Rng) {
        let [_, x, y, w, d, side] = h;
        let (gw, gh) = (5 + r.below(3) as i32, 5 + r.below(2) as i32);
        let (a, b) = match (side + 2) % 4 {
            0 => (x + (w - gw) / 2, y + d + 1),
            1 => (x + w + 1, y + (d - gh) / 2),
            2 => (x + (w - gw) / 2, y - gh - 1),
            _ => (x - gw - 1, y + (d - gh) / 2),
        };
        if (-1..=gh).any(|j| (-1..=gw).any(|i| !matches!(self.at(a + i, b + j), b'g' | b'M' | b'j' | b'y') || (0..gh).contains(&j) && (0..gw).contains(&i) && self.at(a + i, b + j) != b'g')) {
            return;
        }
        let gap = gw / 2;
        for j in 0..gh {
            for i in 0..gw {
                let edge = i == 0 || j == 0 || i == gw - 1 || j == gh - 1;
                if edge {
                    let front = match side {
                        0 => j == gh - 1 && i == gap,
                        2 => j == 0 && i == gap,
                        1 => i == gw - 1 && j == gh / 2,
                        _ => i == 0 && j == gh / 2,
                    };
                    if !front {
                        self.set(a + i, b + j, b'y');
                    }
                } else {
                    self.set(a + i, b + j, b'd');
                }
            }
        }
        self.item(CERCA, a, b, side as usize, gw, gh);
        self.item(HORTA, a + 1, b + 1, 1, gw - 2, gh - 2);
    }

    fn trees(&mut self) {
        let wood: Vec<Vec<bool>> = FOREST.iter().map(|row| row.bytes().flat_map(|c| {
            let v = (c as char).to_digit(16).unwrap_or(0);
            (0..4).map(move |k| v >> (3 - k) & 1 == 1)
        }).collect()).collect();
        let mut r = Rng::new(90210);
        for gy in 0..H as i32 / 3 {
            for gx in 0..W as i32 / 3 {
                let (x, y) = (gx * 3 + r.below(3) as i32, gy * 3 + r.below(3) as i32);
                let in_wood = wood.get((y / 4) as usize).and_then(|w| w.get((x / 4) as usize)).copied().unwrap_or(false);
                let pick = r.below(1000);
                if !(if in_wood { pick < 930 } else { pick < 14 }) {
                    continue;
                }
                let near = |s: &Town, n: i32| (-n..=n).all(|b| (-n..=n).all(|a| matches!(s.at(x + a, y + b), b'g' | b't' | b' ')));
                if self.at(x, y) == b'g' && near(self, 1) && (in_wood || near(self, 2)) {
                    self.set(x, y, b't');
                }
            }
        }
    }

    /// Nenhuma árvore tapa a porta das construções com planta própria: abre a frente delas.
    fn fronts(&mut self) {
        for p in PLANS.iter() {
            let ((x, y), (dx, dy)) = ((p.at.0 + p.door.0, p.at.1 + p.door.1), DIRS[p.side]);
            for k in 0..=9 {
                for s in -5..=5 {
                    let (a, b) = (x + dx * k + dy * s, y + dy * k + dx * s);
                    if self.at(a, b) == b't' {
                        self.set(a, b, b'g');
                    }
                }
            }
            // um lampião ilumina a entrada, se o da rua já não ilumina
            if (0..=8).any(|k| (-5..=5).any(|s| self.at(x + dx * k + dy * s, y + dy * k + dx * s) == b'l')) {
                continue;
            }
            for (k, s) in [(3, -3), (4, -3), (3, 3), (4, 3), (5, -4), (5, 4), (2, -4), (2, 4)] {
                let (a, b) = (x + dx * k + dy * s, y + dy * k + dx * s);
                if matches!(self.at(a, b), b'g' | b'd' | b's') {
                    self.set(a, b, b'l');
                    self.item(POSTE, a, b, 0, 1, 1);
                    break;
                }
            }
        }
    }

    fn build() -> Town {
        let mut t = Town { w: W as i32, h: H as i32, tiles: vec![b'g'; W * H], ..Default::default() };
        t.roads();
        t.palisade();
        t.houses();
        t.outdoors();
        t.trees();
        t.fronts();
        t.extra = vec![t.w as f64, t.h as f64, H as f64, RECORD as f64, HEAD as f64, PER_LEVEL as f64, 217., 226., SINO as f64];
        t
    }
}

thread_local! {
    static TOWN: RefCell<Option<Town>> = const { RefCell::new(None) };
}

/// Quantos valores tem a parte `part` da cidade: 0 medidas, 1 construções, 2 objetos, 3 escadas,
/// 4 paliçada e muros (números), 5 pisos (bytes), 6 telhados (números) e
/// 7 dono de cada casa da grade (inteiros de 16 bits). Monta a cidade na primeira chamada.
#[no_mangle]
pub extern "C" fn town_len(part: usize) -> usize {
    TOWN.with(|t| {
        let mut t = t.borrow_mut();
        let t = t.get_or_insert_with(Town::build);
        match part {
            0 => t.extra.len(),
            1 => t.houses.len(),
            2 => t.items.len(),
            3 => t.links.len(),
            4 => t.walls.len(),
            5 => t.tiles.len(),
            6 => t.wings.len(),
            _ => t.owner.len(),
        }
    })
}

#[no_mangle]
pub extern "C" fn town_data(part: usize) -> *const u8 {
    TOWN.with(|t| {
        let t = t.borrow();
        let Some(t) = t.as_ref() else { return std::ptr::null() };
        match part {
            0 => t.extra.as_ptr().cast(),
            1 => t.houses.as_ptr().cast(),
            2 => t.items.as_ptr().cast(),
            3 => t.links.as_ptr().cast(),
            4 => t.walls.as_ptr().cast(),
            5 => t.tiles.as_ptr(),
            6 => t.wings.as_ptr().cast(),
            _ => t.owner.as_ptr().cast(),
        }
    })
}

/// O JavaScript já copiou tudo: devolve a memória.
#[no_mangle]
pub extern "C" fn town_free() {
    TOWN.with(|t| *t.borrow_mut() = None);
}

#[cfg(test)]
mod tests {
    use super::*;

    fn way(c: u8) -> bool {
        matches!(c, b'g' | b'd' | b's' | b'm' | b'p' | b'e' | b'O' | b'D' | b'b' | b'w')
    }

    #[test]
    fn every_floor_is_reachable_from_the_gate() {
        let t = Town::build();
        let mut link = std::collections::HashMap::new();
        for l in t.links.chunks_exact(8) {
            let (a, b) = ((l[0] as i32, l[1] as i32), (l[2] as i32, l[3] as i32));
            assert_eq!(t.tiles[(a.1 * t.w + a.0) as usize], b'e');
            assert_eq!(t.tiles[(b.1 * t.w + b.0) as usize], b'e');
            assert!(link.insert(a, b).is_none() && link.insert(b, a).is_none(), "uma escada por casa da grade");
        }
        let mut seen = vec![false; t.tiles.len()];
        let mut open = vec![(217, 226)];
        assert!(way(t.at(217, 226)));
        while let Some(p) = open.pop() {
            let i = (p.1 * t.w + p.0) as usize;
            if seen[i] {
                continue;
            }
            seen[i] = true;
            let next = DIRS.iter().map(|d| (p.0 + d.0, p.1 + d.1)).chain(link.get(&p).copied());
            for q in next {
                if q.0 >= 0 && q.1 >= 0 && q.0 < t.w && q.1 < t.h && way(t.tiles[(q.1 * t.w + q.0) as usize]) {
                    open.push(q);
                }
            }
        }
        let mut shut = vec![];
        for h in t.houses.chunks_exact(RECORD) {
            for l in 0..h[15] as usize {
                let o = HEAD + l * PER_LEVEL;
                let (x, y) = (h[o + 2] as i32, h[o + 3] as i32);
                for b in 0..h[4] as i32 {
                    for a in 0..h[3] as i32 {
                        let i = ((y + b) * t.w + x + a) as usize;
                        if matches!(t.tiles[i], b'm' | b'p' | b'e') && !seen[i] {
                            shut.push((h[0], l, a, b));
                        }
                    }
                }
            }
        }
        assert!(shut.is_empty(), "casas fechadas (tipo, andar, x, y): {shut:?}");
    }

    #[test]
    fn market_and_fields_fill_the_open_ground() {
        let t = Town::build();
        let count = |k: u8| t.items.chunks(8).filter(|i| i[0] == k as f64).count();
        assert!(count(BANCA) >= 25, "bancas {}", count(BANCA));
        assert!(count(LAVOURA) >= 20, "roças {}", count(LAVOURA));
        assert!(count(ARBUSTO) >= 2000, "moitas {}", count(ARBUSTO));
        assert_eq!(count(SOL_VIME), 1);
        assert_eq!(count(BRASEIRO), 7);
        // moita e roça não impedem o passo; o resto ocupa as casas
        for i in t.items.chunks(8) {
            let (x, y) = (i[1] as usize, i[2] as usize);
            let c = t.tiles[y * t.w as usize + x];
            if i[0] == ARBUSTO as f64 {
                assert_ne!(c, b'M');
            } else if i[0] == LAVOURA as f64 {
                assert_eq!(c, b'd');
            } else if i[0] == BANCA as f64 || i[0] == BRASEIRO as f64 {
                assert_eq!(c, b'y');
            }
        }
    }

    #[test]
    fn town_is_stable_and_full() {
        let (a, b) = (Town::build(), Town::build());
        assert!(a.tiles == b.tiles && a.items == b.items && a.houses == b.houses);
        let levels: usize = a.houses.chunks_exact(RECORD).map(|h| h[15] as usize).sum();
        println!("{}x{} casas {} andares {} objetos {} escadas {} arvores {}", a.w, a.h, a.houses.len() / RECORD, levels,
            a.items.len() / 8, a.links.len() / 8, a.tiles.iter().filter(|c| **c == b't').count());
        for (n, h) in a.houses.chunks_exact(RECORD).enumerate().filter(|(n, _)| [0, 1, 2, 4, 5, 10, 60, 120].contains(n)) {
            println!("casa {n} tipo {} lado {}", h[0], h[5]);
            for l in 0..h[15] as usize {
                let o = HEAD + l * PER_LEVEL;
                println!(" andar {} alt {}", h[o], h[o + 1]);
                for y in 0..h[4] as usize {
                    let i = (h[o + 3] as usize + y) * a.w as usize + h[o + 2] as usize;
                    println!("  {}", String::from_utf8_lossy(&a.tiles[i..i + h[3] as usize]));
                }
            }
        }
        assert!(levels > 450 && a.houses.len() / RECORD > HOUSES.len() - 40);
        for p in PLANS {
            for f in p.floors {
                assert!(f.rows.len() <= p.size.1 as usize && f.rows.iter().all(|r| r.len() <= p.size.0 as usize), "planta {} maior que o terreno", p.kind);
            }
        }
    }

    /// Casa, muro, cerca ou poste nunca pega a rua; só os portões da paliçada e a feira da praça ficam nela.
    #[test]
    fn nothing_is_built_on_the_streets() {
        let t = Town::build();
        let lots: Vec<Rect> = t.houses.chunks_exact(RECORD).map(|h| (h[1] as i32, h[2] as i32, h[3] as i32, h[4] as i32)).chain([ESTATE, GRAVEYARD]).collect();
        let square: Rect = (632, 258, 42, 52);
        for y in 0..H as i32 {
            for x in 0..t.w {
                if t.road(x, y) == 0 {
                    continue;
                }
                let c = t.at(x, y);
                assert!(matches!(c, b's' | b'd') || lots.iter().all(|l| !overlap(*l, (x, y, 1, 1))), "construção na rua em {x},{y}");
                assert!(overlap(square, (x, y, 1, 1)) || !matches!(c, b'y' | b'l' | b't'), "objeto na rua em {x},{y}");
            }
        }
        // o muro do burgomestre e a grade do cemitério deixam uma beira livre
        for l in [ESTATE, GRAVEYARD] {
            assert!((l.1 - 1..=l.1 + l.3).all(|y| (l.0 - 1..=l.0 + l.2).all(|x| t.road(x, y) == 0)), "muro encostado na rua: {l:?}");
        }
    }

    /// Quem tem a rua principal ao alcance abre a porta para ela.
    #[test]
    fn main_street_doors_face_the_street() {
        let t = Town::build();
        let lots: Vec<Rect> = t.houses.chunks_exact(RECORD).map(|h| (h[1] as i32, h[2] as i32, h[3] as i32, h[4] as i32)).collect();
        let view = |l: Rect, side: usize| {
            let (dx, dy) = DIRS[side];
            let (x, y) = (match dx { 1 => l.0 + l.2 - 1, -1 => l.0, _ => l.0 + l.2 / 2 }, match dy { 1 => l.1 + l.3 - 1, -1 => l.1, _ => l.1 + l.3 / 2 });
            (1..=FRONTAGE).map(|k| (x + dx * k, y + dy * k)).take_while(|p| lots.iter().all(|o| !overlap(*o, (p.0, p.1, 1, 1))) && t.at(p.0, p.1) != b'M').any(|p| t.road(p.0, p.1) == 3)
        };
        let mut facing = 0;
        for (n, h) in t.houses.chunks_exact(RECORD).enumerate() {
            if (0..4).any(|s| view(lots[n], s)) {
                assert!(view(lots[n], h[5] as usize), "casa {n} de costas para a rua principal: {:?}", lots[n]);
                facing += 1;
            }
        }
        assert!(facing > 30, "casas na rua principal: {facing}");
    }

    /// Da porta do burgomestre sai um caminho calçado reto, pelo meio do portão, até a rua.
    #[test]
    fn estate_gate_is_in_front_of_the_door() {
        let (t, p) = (Town::build(), &PLANS[0]);
        let (x, y) = (p.at.0 + p.door.0, p.at.1 + p.door.1);
        for a in [x, x + 1] {
            assert_eq!(t.at(a, y), b'D');
            let gate = ESTATE.1 + ESTATE.3 - 1;
            assert_eq!(t.at(a, gate), b'O');
            let street = (y + 1..H as i32).find(|b| t.road(a, *b) > 0).unwrap();
            assert!(street - gate < 14 && (y + 1..street).all(|b| b == gate || t.at(a, b) == b's'), "caminho do portão interrompido");
        }
    }
}
