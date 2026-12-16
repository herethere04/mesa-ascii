use crate::board::buffer;

// Cada entrada traz iniciativa, Destreza, sorteio de desempate e estado.
// A saída contém uma permutação dos índices e conserva os objetos originais.
#[no_mangle]
pub extern "C" fn initiative(dex: bool, current: i32) -> usize {
    let mut turn = 0;
    buffer(|data| {
        let n = data.len() / 5;
        let (rows, out) = data.split_at_mut(4 * n);
        let mut order: Vec<usize> = (0..n).collect();
        order.sort_by(|&a, &b| {
            let compare = |k: usize| rows[b * 4 + k].total_cmp(&rows[a * 4 + k]);
            compare(0)
                .then_with(|| {
                    if dex {
                        compare(1)
                    } else {
                        std::cmp::Ordering::Equal
                    }
                })
                .then_with(|| compare(2))
        });
        turn = order
            .iter()
            .position(|&idx| {
                if current < 0 {
                    rows[4 * idx + 3] == 0.
                } else {
                    idx as i32 == current
                }
            })
            .unwrap_or(0);
        for (slot, idx) in out.iter_mut().zip(order) {
            *slot = idx as f64;
        }
    });
    turn
}

// Estado por participante: 0 removido, 1 inconsciente, 2 apto.
// Os três últimos campos guardam índice, rodada e índice original da nova vez.
#[no_mangle]
pub extern "C" fn advance_turn(current: i32, round: u32) -> usize {
    let mut count = 0;
    buffer(|data| {
        let n = (data.len() - 3) / 2;
        let (states, rest) = data.split_at_mut(n);
        let (order, out) = rest.split_at_mut(n);
        let mut cursor = 0;
        for (i, &state) in states.iter().enumerate() {
            if state == 0. {
                continue;
            }
            order[count] = i as f64;
            count += 1;
            if (i as i32) <= current {
                cursor = count;
            }
        }
        if count == 0 {
            return;
        }
        let mut next_round = round;
        for step in 0..count {
            if cursor == count {
                cursor = 0;
                next_round += 1;
            }
            if states[order[cursor] as usize] == 2. || step + 1 == count {
                break;
            }
            cursor += 1;
        }
        out[0] = cursor as f64;
        out[1] = next_round as f64;
        out[2] = order[cursor];
    });
    count
}

// -1 indica que o contador não se aplica nesta passagem de turno.
// Os prazos são verificados na mesma ordem que as regras da mesa.
#[no_mangle]
pub extern "C" fn expire_effects() {
    buffer(|data| {
        for row in data.chunks_exact_mut(3) {
            let mut expired = row[2] != 0.;
            for counter in &mut row[..2] {
                if *counter >= 0. {
                    *counter -= 1.;
                    if *counter <= 0. {
                        expired = true;
                        break;
                    }
                }
            }
            row[2] = expired as u8 as f64;
        }
    });
}

#[no_mangle]
pub extern "C" fn spend_action(turn: bool, bonus: bool, used: bool, bonus_used: bool) -> u32 {
    if !turn {
        1
    } else if !bonus && used {
        2
    } else if bonus && bonus_used {
        3
    } else {
        0
    }
}

#[no_mangle]
pub extern "C" fn cast_cost(
    time: u32,
    turn: bool,
    leveled: bool,
    used: bool,
    bonus_used: bool,
    cast_level: bool,
    cast_bonus: bool,
) -> u32 {
    match time {
        3 => 1,
        _ if !turn && time != 2 => 2,
        1 if cast_level => 3,
        0 if leveled && cast_bonus => 4,
        1 if cast_bonus => 5,
        0 if used => 6,
        1 if bonus_used => 7,
        _ => 0,
    }
}
#[no_mangle]
pub extern "C" fn attack_cost(off: bool, light: bool, bonus: bool, action: bool, left: u32) -> u32 {
    if off && !light {
        1
    } else if off && bonus {
        2
    } else if !off && action && left == 0 {
        3
    } else {
        0
    }
}

#[no_mangle]
pub extern "C" fn attacks_left(started: bool, left: u32, per_action: u32) -> u32 {
    (if started { left } else { per_action }).saturating_sub(1)
}

#[no_mangle]
pub extern "C" fn mitigate(
    amount: f64,
    immune: bool,
    resistant: bool,
    vulnerable: bool,
    other: bool,
) -> f64 {
    if immune {
        0.
    } else if resistant {
        (amount / 2.).floor()
    } else if vulnerable {
        amount * 2.
    } else if other {
        (amount / 2.).floor()
    } else {
        amount
    }
}

#[no_mangle]
pub extern "C" fn injury(hp: f64, temp: f64, amount: f64, lethal: bool, concentrating: bool) {
    buffer(|out| {
        let soaked = if temp > 0. && amount > 0. {
            temp.min(amount)
        } else {
            0.
        };
        let damage = amount - soaked;
        let health = (hp - damage).max(0.);
        out[0] = soaked;
        out[1] = damage;
        out[2] = health;
        out[3] = if !concentrating || damage <= 0. {
            0.
        } else if health == 0. {
            -1.
        } else {
            (damage / 2.).floor().max(10.)
        };
        out[4] = if health > 0. {
            0.
        } else if lethal {
            2.
        } else {
            1.
        };
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::board::reserve;
    #[test]
    fn initiative_survives_removal() {
        reserve(11);
        buffer(|b| b[..4].copy_from_slice(&[2., 0., 0., 1.]));
        assert_eq!(advance_turn(1, 2), 2);
        buffer(|b| assert_eq!(&b[8..], &[0., 3., 0.]));
        assert_eq!(advance_turn(-1, 2), 2);
        buffer(|b| assert_eq!(&b[8..], &[0., 2., 0.]));
    }
    #[test]
    fn concentration_after_absorption() {
        reserve(5);
        injury(42., 8., 33., false, true);
        buffer(|b| assert_eq!(b, &[8., 25., 17., 12., 0.]));
        injury(5., 2., 7., true, true);
        buffer(|b| assert_eq!(b, &[2., 5., 0., -1., 2.]));
        assert_eq!(mitigate(15., false, true, true, false), 7.);
    }
    #[test]
    fn bonus_spell_rules() {
        assert_eq!(cast_cost(0, true, true, false, true, false, true), 4);
        assert_eq!(cast_cost(0, true, false, false, true, false, true), 0);
        assert_eq!(cast_cost(2, false, true, true, true, true, true), 0);
    }
}
