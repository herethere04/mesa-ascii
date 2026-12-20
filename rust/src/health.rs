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


/// Salvaguarda contra a morte (Livro do Jogador): d20 de 10 ou mais é sucesso; 1 conta duas falhas;
/// 20 levanta com 1 PV. Três sucessos estabilizam; três falhas matam.
/// Retorna sucessos + falhas·4 + resultado·16 (0 segue caído, 1 estável, 2 morre, 3 levanta com 1 PV).
#[no_mangle]
pub extern "C" fn death_save(roll: f64, ok: f64, fail: f64) -> f64 {
    if roll >= 20. {
        return 3. * 16.;
    }
    let (ok, fail) = if roll >= 10. {
        ((ok + 1.).min(3.), fail)
    } else {
        (ok, (fail + if roll <= 1. { 2. } else { 1. }).min(3.))
    };
    let result = if fail >= 3. {
        2.
    } else if ok >= 3. {
        1.
    } else {
        0.
    };
    ok + fail * 4. + result * 16.
}

/// Dano em quem cai a 0 PV (`down` falso) ou já está caído. Retorna as falhas na salvaguarda
/// contra a morte depois do golpe; 3 é morte. Ao cair, o dano que sobra igual ou acima do PV
/// máximo mata na hora; já caído, qualquer dano é uma falha (crítico, duas) e dano igual ou acima
/// do PV máximo mata.
#[no_mangle]
pub extern "C" fn death_hit(down: bool, fails: f64, hp_before: f64, amount: f64, max_hp: f64, crit: bool) -> f64 {
    if !down {
        return if amount - hp_before >= max_hp { 3. } else { 0. };
    }
    if amount <= 0. {
        return fails;
    }
    if amount >= max_hp {
        return 3.;
    }
    (fails + if crit { 2. } else { 1. }).min(3.)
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

    #[test]
    fn death_saving_throws() {
        let dec = |v: f64| ((v % 4.), ((v / 4.).floor() % 4.), (v / 16.).floor());
        assert_eq!(dec(death_save(10., 0., 0.)), (1., 0., 0.));
        assert_eq!(dec(death_save(9., 0., 0.)), (0., 1., 0.));
        assert_eq!(dec(death_save(1., 0., 1.)), (0., 3., 2.));
        assert_eq!(dec(death_save(15., 2., 2.)), (3., 2., 1.));
        assert_eq!(dec(death_save(20., 0., 2.)), (0., 0., 3.));
        assert_eq!(death_hit(false, 0., 5., 10., 20., false), 0.);
        assert_eq!(death_hit(false, 0., 5., 25., 20., false), 3.);
        assert_eq!(death_hit(true, 1., 0., 4., 20., false), 2.);
        assert_eq!(death_hit(true, 1., 0., 4., 20., true), 3.);
        assert_eq!(death_hit(true, 0., 0., 20., 20., false), 3.);
    }
}
