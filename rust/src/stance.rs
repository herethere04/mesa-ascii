//! Condições e situação de combate (Livro do Jogador 2014, apêndice A e capítulo 9).
//! O TS monta a máscara de condições da criatura; aqui se decide o que elas causam.
const CEGO: u32 = 1;
const MEDO: u32 = 2;
const VENENO: u32 = 4;
const IMPEDIDO: u32 = 8;
const CAIDO: u32 = 16;
const PARALISADO: u32 = 32;
const ATORDOADO: u32 = 64;
const INCONSCIENTE: u32 = 128;
const PETRIFICADO: u32 = 256;
const INCAPACITADO: u32 = 512;
const CONTORNADO: u32 = 1024;
const AGARRADO: u32 = 2048;
const HELPLESS: u32 = PARALISADO | ATORDOADO | INCONSCIENTE | PETRIFICADO;

/// Pode agir e reagir?
#[no_mangle]
pub extern "C" fn can_act(mask: u32) -> bool {
    mask & (HELPLESS | INCAPACITADO) == 0
}

/// Deslocamento zero.
#[no_mangle]
pub extern "C" fn immobile(mask: u32) -> bool {
    mask & (HELPLESS | IMPEDIDO | AGARRADO) != 0
}

/// Motivos de vantagem (bits 0 a 6) e de desvantagem (bits 16 a 23) de um ataque.
/// A ordem dos bits é a da lista de textos em `src/rust/stance.ts`.
#[no_mangle]
pub extern "C" fn attack_stance(actor: u32, target: u32, distance: f64, exhaustion: f64, heavy: bool) -> u32 {
    let near = distance <= 1.;
    let down = target & CAIDO != 0;
    let pros = [
        target & INCONSCIENTE != 0,
        target & PARALISADO != 0,
        target & ATORDOADO != 0,
        target & PETRIFICADO != 0,
        target & IMPEDIDO != 0,
        down && near,
        target & CONTORNADO != 0,
    ];
    let cons = [
        actor & MEDO != 0,
        actor & CEGO != 0,
        actor & VENENO != 0,
        actor & IMPEDIDO != 0,
        actor & CAIDO != 0,
        // quem está inconsciente também está caído
        (down || target & INCONSCIENTE != 0) && !near,
        exhaustion >= 3.,
        heavy,
    ];
    let bits = |list: &[bool]| list.iter().enumerate().fold(0, |n, (i, on)| n | (u32::from(*on) << i));
    bits(&pros) | bits(&cons) << 16
}

/// 0 errou, 1 acertou, 2 crítico. `from` é a menor face que critica (Campeão: 19 ou 18);
/// golpe a até 1,5 m em quem está inconsciente ou paralisado é crítico.
#[no_mangle]
pub extern "C" fn strike_result(natural: i32, total: f64, ac: f64, from: i32, target: u32, distance: f64) -> u32 {
    match crate::session::outcome(natural, total, ac) {
        1 if natural >= from || target & (PARALISADO | INCONSCIENTE) != 0 && distance <= 1. => 2,
        r => r,
    }
}

/// Teste de resistência: -2 falha automática, -1 desvantagem, 0 normal, 1 vantagem.
/// `ability`: 0 Força, 1 Destreza, 2 as outras. `help`: algo dá vantagem (Esquivar e Velocidade em Destreza, raça).
#[no_mangle]
pub extern "C" fn save_stance(mask: u32, ability: u32, help: bool, exhaustion: f64) -> i32 {
    if ability < 2 && mask & HELPLESS != 0 {
        return -2;
    }
    let bad = exhaustion >= 3. || ability == 1 && mask & IMPEDIDO != 0;
    i32::from(help) - i32::from(bad)
}

/// Dados (d6) do Ataque Furtivo do ladino: uma vez por turno, com arma de acuidade ou à distância,
/// com vantagem ou com um adversário do alvo ao lado dele e sem desvantagem.
#[no_mangle]
pub extern "C" fn sneak_dice(rogue: f64, weapon: bool, odds: i32, ally: bool, used: bool) -> f64 {
    if rogue < 1. || !weapon || used || odds < 0 || odds == 0 && !ally {
        0.
    } else {
        (rogue / 2.).ceil()
    }
}

/// Menor face do d20 que critica com arma (Campeão 3º: 19; 15º: 18).
#[no_mangle]
pub extern "C" fn crit_from(champion: f64) -> i32 {
    if champion >= 15. {
        18
    } else if champion >= 3. {
        19
    } else {
        20
    }
}

/// Dado das Artes Marciais do monge.
#[no_mangle]
pub extern "C" fn martial_die(monk: f64) -> u32 {
    match monk as u32 {
        0 => 0,
        1..=4 => 4,
        5..=10 => 6,
        11..=16 => 8,
        _ => 10,
    }
}

/// A arma na mão de uma criatura do bestiário vira um ataque próprio? Só armas de verdade (garras e presas já
/// estão no bloco), fora de outra forma, e que o bloco ainda não descreva.
#[no_mangle]
pub extern "C" fn held_attack(weapon: bool, natural: bool, form: bool, listed: bool) -> bool {
    weapon && !natural && !form && !listed
}

/// CA de uma criatura do bestiário. A da ficha já conta o escudo que a ficha traz (`listed`): trocar, guardar ou
/// equipar outro muda só a diferença. Com o mesmo escudo, ou em outra forma, vale a da ficha.
#[no_mangle]
pub extern "C" fn sheet_ac(fixed: f64, listed: f64, held: f64, same: bool, form: bool) -> f64 {
    if same || form { fixed } else { fixed - listed + held }
}

#[test]
fn shield_changes_the_sheet_ac() {
    assert_eq!(sheet_ac(16., 0., 2., false, false), 18.); // Strahd pega um escudo
    assert_eq!(sheet_ac(16., 2., 2., true, false), 16.); // Guarda com o escudo da ficha
    assert_eq!(sheet_ac(16., 2., 0., false, false), 14.); // guardou o escudo
    assert_eq!(sheet_ac(16., 2., 4., false, false), 18.); // trocou por um melhor
    assert_eq!(sheet_ac(13., 0., 2., false, true), 13.); // Forma Selvagem
}

#[test]
fn held_weapon_joins_the_stat_block() {
    assert!(held_attack(true, false, false, false));
    assert!(!held_attack(false, false, false, false));
    assert!(!held_attack(true, true, false, false));
    assert!(!held_attack(true, false, true, false));
    assert!(!held_attack(true, false, false, true));
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn conditions_change_attacks_and_saves() {
        // caído: vantagem de perto, desvantagem de longe
        assert_eq!(attack_stance(0, CAIDO, 1., 0., false), 1 << 5);
        assert_eq!(attack_stance(0, CAIDO, 4., 0., false), 1 << 21);
        assert_eq!(attack_stance(VENENO | IMPEDIDO, 0, 1., 0., false), 1 << 18 | 1 << 19);
        assert_eq!(save_stance(PARALISADO, 1, true, 0.), -2);
        assert_eq!(save_stance(PARALISADO, 2, false, 0.), 0);
        assert_eq!(save_stance(IMPEDIDO, 1, false, 0.), -1);
        assert_eq!(save_stance(IMPEDIDO, 1, true, 0.), 0);
        assert!(!can_act(ATORDOADO) && can_act(IMPEDIDO) && immobile(IMPEDIDO));
    }
    #[test]
    fn criticals_need_a_hit() {
        assert_eq!(strike_result(19, 25., 15., 19, 0, 1.), 2);
        assert_eq!(strike_result(19, 12., 15., 19, 0, 1.), 0);
        assert_eq!(strike_result(10, 18., 15., 20, PARALISADO, 1.), 2);
        assert_eq!(strike_result(10, 18., 15., 20, PARALISADO, 6.), 1);
        assert_eq!(strike_result(1, 30., 15., 20, INCONSCIENTE, 1.), 0);
    }
    #[test]
    fn sneak_attack_needs_an_opening() {
        assert_eq!(sneak_dice(4., true, 1, false, false), 2.);
        assert_eq!(sneak_dice(5., true, 0, true, false), 3.);
        assert_eq!(sneak_dice(5., true, 0, false, false), 0.);
        assert_eq!(sneak_dice(5., true, -1, true, false), 0.);
        assert_eq!(sneak_dice(5., true, 1, true, true), 0.);
    }
}
