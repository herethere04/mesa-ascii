use crate::board::buffer;

#[no_mangle]
pub extern "C" fn carried_kg(gold: f64, equipped: usize) -> f64 {
    let mut kg = gold / 100.;
    buffer(|b| {
        let (inventory, worn) = b.split_at(b.len() - equipped);
        let stored: f64 = inventory.chunks_exact(2).map(|v| v[0] * v[1]).sum();
        kg += (stored + worn.iter().sum::<f64>()) * 0.5;
    });
    kg
}
#[no_mangle]
pub extern "C" fn capacity(strength: f64, factor: f64) {
    buffer(|b| {
        for (v, k) in b.iter_mut().zip([7.5, 2.5, 5., 15.]) {
            *v = strength * k * factor;
        }
    });
}
#[no_mangle]
pub extern "C" fn load(kg: f64, max: f64, heavy: f64, light: f64, variant: bool) -> usize {
    if kg > max {
        3
    } else if variant && kg > heavy {
        2
    } else if variant && kg > light {
        1
    } else {
        0
    }
}

/// Nível que uma classe da ficha pode ter, dados os níveis já gastos nas outras (o total vai até 20); 0 = não cabe.
#[no_mangle]
pub extern "C" fn class_level(level: f64, used: f64) -> f64 {
    if used >= 20. {
        return 0.;
    }
    let level = if level.is_finite() { level.floor() } else { 1. };
    level.max(1.).min(20. - used)
}
/// Atributo da ficha antes dos bônus: de 1 a 20; 10 quando não é número.
#[no_mangle]
pub extern "C" fn base_score(score: f64) -> f64 {
    if score.is_finite() {
        score.floor().clamp(1., 20.)
    } else {
        10.
    }
}

#[test]
fn sheet_limits() {
    assert_eq!(class_level(10_000., 0.), 20.);
    assert_eq!(class_level(5., 18.), 2.);
    assert_eq!(class_level(3., 20.), 0.);
    assert_eq!(class_level(f64::NAN, 0.), 1.);
    assert_eq!(class_level(-4., 0.), 1.);
    assert_eq!(base_score(999.), 20.);
    assert_eq!(base_score(f64::INFINITY), 10.);
}

// As posições são emitidas na ordem usada no seletor da mesa.
const HORSE: [(i32, i32); 8] = [
    (1, 2),
    (2, 1),
    (-1, 2),
    (-2, 1),
    (1, -2),
    (2, -1),
    (-1, -2),
    (-2, -1),
];
const RAYS: [(i32, i32); 8] = [
    (1, 0),
    (-1, 0),
    (0, 1),
    (0, -1),
    (1, 1),
    (1, -1),
    (-1, 1),
    (-1, -1),
];

#[no_mangle]
pub extern "C" fn chess(w: usize, h: usize, x: i32, y: i32, kind: usize) -> usize {
    let mut count = 0;
    buffer(|b| {
        let (blocked, out) = b.split_at_mut(w * h);
        let mut add = |col: i32, row: i32| -> bool {
            if col < 0 || row < 0 || col as usize >= w || row as usize >= h {
                return false;
            }
            let i = col as usize + w * row as usize;
            if kind < 2 && blocked[i] != 0. || kind > 2 && blocked[i] == 1. {
                return false;
            }
            out[count] = i as f64;
            count += 1;
            true
        };
        match kind {
            0 | 2 => {
                for (dx, dy) in HORSE {
                    add(x + dx, y + dy);
                }
            }
            1 => {
                for dy in -2..=2 {
                    for dx in -2..=2 {
                        if dx != 0 || dy != 0 {
                            add(x + dx, y + dy);
                        }
                    }
                }
            }
            3..=5 => {
                let range = match kind {
                    3 => 0..4,
                    4 => 4..8,
                    _ => 0..8,
                };
                for &(dx, dy) in &RAYS[range] {
                    for step in 1..=8 {
                        if !add(x + dx * step, y + dy * step) {
                            break;
                        }
                    }
                }
            }
            _ => {}
        }
    });
    count
}
