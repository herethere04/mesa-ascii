use crate::board::buffer;

// 0 ação, 1 bônus, 2 reação, 3 tempo longo. Códigos negativos recusam
// sem cobrar nada. O cliente confirma o custo só depois de validar os alvos.
#[no_mangle]
pub extern "C" fn cast_turn(
    time: u32,
    level: f64,
    active: bool,
    leveled: bool,
    bonus_spell: bool,
    action: bool,
    bonus: bool,
) -> i32 {
    match time {
        3 => -1,
        2 => 0,
        _ if !active => -2,
        1 if leveled => -3,
        0 if level > 0. && bonus_spell => -4,
        1 if bonus_spell => -5,
        0 if action => -6,
        1 if bonus => -7,
        1 => 2,
        _ => 1,
    }
}

// 0 truque, 1 uso concedido, 2 espaço comum, 3 pacto.
/// Regra da mesa: magia de ataque que erra não gasta o espaço (nem o uso grátis); só gasta ao acertar.
#[no_mangle]
pub extern "C" fn slot_spent(attack: bool, hit: bool) -> bool {
    !attack || hit
}

#[no_mangle]
pub extern "C" fn spell_slot(
    base: f64,
    requested: f64,
    free: f64,
    ordinary: f64,
    used: f64,
    pact: f64,
    pact_used: f64,
) -> i32 {
    if base == 0. {
        0
    } else if free > 0. && (requested == 0. || requested == base) {
        1
    } else if ordinary > 0. && ordinary > used {
        2
    } else if pact > 0. && pact > pact_used {
        3
    } else {
        -1
    }
}

// As triplas x, y, próprio conjurador são compactadas em índices com
// a mesma ordem do mapa para preservar rolagens e animações por alvo.
fn select(
    data: &mut [f64],
    shape: u32,
    size: f64,
    from_self: bool,
    origin: (f64, f64),
    target: (f64, f64),
    length: f64,
) -> usize {
    let (x, y) = origin;
    let (tx, ty) = target;
    let dx = tx - x;
    let dy = ty - y;
    let (ux, uy) = if length == 0. {
        (0., 0.)
    } else {
        (dx / length, dy / length)
    };
    let mut count = 0;
    for i in 0..data.len() / 3 {
        if from_self && data[3 * i + 2] != 0. {
            continue;
        }
        let (px, py) = (data[3 * i], data[3 * i + 1]);
        let (ox, oy) = (px - x, py - y);
        let along = ox * ux + oy * uy;
        let side = (-ox * uy + oy * ux).abs();
        let inside = match shape {
            0 if from_self => ox.abs().max(oy.abs()) <= size,
            0 => (px - tx).abs().max((py - ty).abs()) <= size,
            1 if !from_self => (px - tx).abs().max((py - ty).abs()) <= (size / 2.).floor(),
            1 => along > 0. && along <= size + 0.5 && side <= size / 2. + 0.5,
            2 => {
                let d = ox.hypot(oy);
                d > 0. && d <= size + 0.5 && along / d >= std::f64::consts::FRAC_PI_6.cos() - 0.02
            }
            3 => along > 0. && along <= size + 0.5 && side <= 0.75,
            _ => false,
        };
        if inside {
            data[count] = i as f64;
            count += 1;
        }
    }
    count
}

#[no_mangle]
pub extern "C" fn spell_area(
    shape: u32,
    size: f64,
    from_self: bool,
    x: f64,
    y: f64,
    tx: f64,
    ty: f64,
    length: f64,
) -> usize {
    let mut count = 0;
    buffer(|data| count = select(data, shape, size, from_self, (x, y), (tx, ty), length));
    count
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn choose_slot_and_reaction() {
        assert_eq!(spell_slot(1., 1., 1., 2., 0., 2., 0.), 1);
        assert_eq!(spell_slot(1., 2., 1., 2., 0., 2., 0.), 2);
        assert_eq!(spell_slot(1., 2., 1., 2., 2., 2., 0.), 3);
        assert_eq!(spell_slot(1., 2., 1., 2., 2., 2., 2.), -1);
        assert_eq!(cast_turn(2, 1., false, true, true, true, true), 0);
        assert_eq!(cast_turn(0, 0., true, false, true, false, true), 1);
        assert_eq!(cast_turn(0, 1., true, false, true, false, true), -4);
    }
    #[test]
    fn line_keeps_original_order() {
        let mut data = [0., 0., 1., 2., 2., 0., 2., 0., 0., 1., 1., 0.];
        assert_eq!(
            select(&mut data, 3, 4., true, (0., 0.), (1., 1.), 2f64.sqrt()),
            2
        );
        assert_eq!(&data[..2], &[1., 3.]);
    }
}
