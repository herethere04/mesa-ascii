use crate::board::buffer;

// A ordem de aplicação é a do bloco da criatura, seguida de raça,
// efeitos ativos e equipamento. Resistências não se acumulam.
#[no_mangle]
pub extern "C" fn defense(
    immune: bool,
    resist: bool,
    weak: bool,
    innate: bool,
    effect: bool,
    worn: bool,
) -> u32 {
    if immune {
        1
    } else if resist {
        2
    } else if weak {
        3
    } else if innate {
        2
    } else if effect {
        4
    } else if worn {
        5
    } else {
        0
    }
}

#[no_mangle]
pub extern "C" fn defended_damage(amount: f64, source: u32) -> f64 {
    match source {
        1 => 0.,
        2 | 4 | 5 => (amount / 2.).floor(),
        3 => amount * 2.,
        _ => amount,
    }
}

fn incoming(hp: f64, temp: f64, amount: f64) -> [f64; 5] {
    let absorbed = if temp != 0. && amount > 0. {
        temp.min(amount)
    } else {
        0.
    };
    let rest = amount - absorbed;
    let dc = (rest / 2.).floor().max(10.);
    [(hp - rest).max(0.), temp - absorbed, absorbed, rest, dc]
}

#[no_mangle]
pub extern "C" fn hit_points(hp: f64, temp: f64, amount: f64) {
    buffer(|out| {
        if out.len() == 5 {
            out.copy_from_slice(&incoming(hp, temp, amount));
        }
    })
}

// Avaliado depois de remover sono e concentração, que podem alterar os PV.
#[no_mangle]
pub extern "C" fn fallen(hp: f64, npc: bool, lethal: bool) -> u32 {
    if hp > 0. {
        0
    } else if npc && lethal {
        2
    } else {
        1
    }
}

#[no_mangle]
pub extern "C" fn save_damage(damage: f64, passed: bool, half: bool) -> f64 {
    if !passed {
        damage
    } else if half {
        (damage / 2.).floor()
    } else {
        0.
    }
}

#[no_mangle]
pub extern "C" fn mist_level(total: f64, exhaustion: f64) -> f64 {
    if total < 20. {
        (exhaustion + 1.).min(6.)
    } else {
        f64::NAN
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn temporary_health_before_concentration() {
        assert_eq!(incoming(8., 10., 5.), [8., 5., 5., 0., 10.]);
        assert_eq!(incoming(40., 2., 27.), [15., 0., 2., 25., 12.]);
        assert_eq!(fallen(0., true, false), 1);
        assert_eq!(fallen(0., true, true), 2);
    }
    #[test]
    fn resist_and_round_down_once() {
        assert_eq!(defense(true, true, true, true, true, true), 1);
        assert_eq!(defense(false, false, true, true, true, true), 3);
        assert_eq!(
            defended_damage(7., defense(false, true, true, true, true, true)),
            3.
        );
        assert_eq!(save_damage(17., true, true), 8.);
        assert_eq!(mist_level(19., 6.), 6.);
        assert!(mist_level(20., 4.).is_nan());
    }
}
