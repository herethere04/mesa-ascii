//! Habilidades de classe, raça e talento (Livro do Jogador 2014): quanto cada uma vale no nível.
//! O TS diz quem tem o quê (`src/game/poderes.ts`); os números e as decisões saem daqui.

/// Valor de uma tabela de degraus: o do maior nível já alcançado.
fn step(level: f64, table: &[(f64, f64)]) -> f64 {
    table.iter().rev().find(|(min, _)| level >= *min).map_or(0., |(_, v)| *v)
}

/// Progressões por nível. A ordem é a de `TABLE` em `src/rust/powers.ts`.
#[no_mangle]
pub extern "C" fn class_table(kind: u32, level: f64) -> f64 {
    step(level, match kind {
        // fúrias por descanso longo (999 = sem limite) e bônus de dano
        0 => &[(1., 2.), (3., 3.), (6., 4.), (12., 5.), (17., 6.), (20., 999.)],
        1 => &[(1., 2.), (9., 3.), (16., 4.)],
        // dados extras do Crítico Brutal
        2 => &[(9., 1.), (13., 2.), (17., 3.)],
        // Inspiração de Bardo: lados do dado
        3 => &[(1., 6.), (5., 8.), (10., 10.), (15., 12.)],
        // Mestre de Batalha: quantos dados de superioridade e quantos lados
        4 => &[(3., 4.), (7., 5.), (15., 6.)],
        5 => &[(3., 8.), (10., 10.), (18., 12.)],
        // Destruir Mortos-Vivos: ND máximo
        6 => &[(5., 0.5), (8., 1.), (11., 2.), (14., 3.), (17., 4.)],
        // Movimento sem Armadura do monge, em pés
        7 => &[(2., 10.), (6., 15.), (10., 20.), (14., 25.), (18., 30.)],
        // Fonte de Magia: pontos por espaço criado
        8 => &[(1., 2.), (2., 3.), (3., 5.), (4., 6.), (5., 7.)],
        // Canalizar Divindade do clérigo
        9 => &[(2., 1.), (6., 2.), (18., 3.)],
        // Indomável e Surto de Ação
        10 => &[(9., 1.), (13., 2.), (17., 3.)],
        11 => &[(2., 1.), (17., 2.)],
        // Forma Selvagem: ND máximo (Terra) e sopro do draconato (dados d6)
        12 => &[(2., 0.25), (4., 0.5), (8., 1.)],
        13 => &[(1., 2.), (6., 3.), (11., 4.), (16., 5.)],
        // Golpe Divino do clérigo (d8)
        14 => &[(8., 1.), (14., 2.)],
        // alcance das auras do paladino, em casas (Proteção no 6º, 9 m no 18º)
        15 => &[(6., 2.), (18., 6.)],
        // Canção de Descanso: lados do dado
        16 => &[(2., 6.), (9., 8.), (13., 10.), (17., 12.)],
        _ => &[],
    })
}

/// Forma Selvagem do Círculo da Lua: ND 1 e, do 6º nível em diante, um terço do nível.
#[no_mangle]
pub extern "C" fn moon_shape(druid: f64) -> f64 {
    if druid < 2. { 0. } else { (druid / 3.).floor().max(1.) }
}

/// Dano depois do teste de resistência. `evade`: Evasão (só em Destreza que daria metade);
/// `graze`: Truque Potente (metade mesmo passando num teste que não daria nada).
#[no_mangle]
pub extern "C" fn save_harm(damage: f64, passed: bool, half: bool, evade: bool, graze: bool) -> f64 {
    let cut = (damage / 2.).floor();
    match (passed, half) {
        (false, true) if evade => cut,
        (false, _) => damage,
        (true, true) if evade => 0.,
        (true, true) => cut,
        (true, false) if graze => cut,
        (true, false) => 0.,
    }
}

/// Vale gastar um recurso para rolar de novo? Só quando ainda dá para passar.
#[no_mangle]
pub extern "C" fn worth_retry(bonus: f64, dc: f64) -> bool {
    20. + bonus >= dc
}

/// Quem chega a 0 PV e fica de pé. `flags`: 1 Proteção contra a Morte, 2 Resistência Implacável,
/// 4 Sentinela Imortal, 8 Casca Necrótica, 16 Fúria Implacável (testa Constituição).
/// Dano maciço só é segurado pela Proteção contra a Morte. Devolve a marca usada (0 = nenhuma).
#[no_mangle]
pub extern "C" fn last_stand(flags: u32, massive: bool) -> u32 {
    let usable = if massive { flags & 1 } else { flags };
    [1, 2, 4, 16, 8].into_iter().find(|f| usable & f != 0).unwrap_or(0)
}

/// CD da Fúria Implacável: 10, e mais 5 a cada uso desde o último descanso.
#[no_mangle]
pub extern "C" fn rage_dc(used: f64) -> f64 {
    10. + 5. * used
}

/// Recuperação Arcana e Natural: gasta metade do nível (para cima) em espaços de até 5º nível,
/// do maior para o menor. Recebe os espaços gastos por nível e devolve quantos voltam de cada.
#[no_mangle]
pub extern "C" fn recover_slots(level: f64) {
    crate::board::buffer(|spent| {
        let mut points = (level / 2.).ceil();
        for i in (0..spent.len()).rev() {
            let cost = (i + 1) as f64;
            let n = if cost > 5. { 0. } else { spent[i].min((points / cost).floor()).max(0.) };
            points -= n * cost;
            spent[i] = n;
        }
    });
}

/// A habilidade pode ser usada? 0 sim, -1 não tem, -2 sem usos, -3 não é a vez, -4 ação gasta,
/// -5 ação bônus gasta, -6 reação gasta, -7 só em combate.
/// `cost`: 0 livre, 1 ação, 2 ação bônus, 3 reação.
#[no_mangle]
pub extern "C" fn power_ready(has: bool, left: f64, need: f64, cost: u32, fight: bool, turn: bool,
    action: bool, bonus: bool, reaction: bool, only_fight: bool) -> i32 {
    if !has {
        -1
    } else if left < need {
        -2
    } else if !fight {
        if only_fight { -7 } else { 0 }
    } else if cost == 3 {
        if reaction { -6 } else { 0 }
    } else if !turn {
        -3
    } else if cost == 1 && action {
        -4
    } else if cost == 2 && bonus {
        -5
    } else {
        0
    }
}

/// Expulsar Mortos-Vivos: 0 passou no teste, 1 foge, 2 destruído na hora.
#[no_mangle]
pub extern "C" fn turn_undead(passed: bool, cr: f64, cleric: f64, undead: bool) -> u32 {
    if passed { 0 } else { 1 + u32::from(undead && cleric >= 5. && cr <= class_table(6, cleric)) }
}

/// Contramágica: 1 corta a magia, 0 não corta. Magia acima do espaço usado pede o teste (d20 + atributo) contra 10 + nível.
#[no_mangle]
pub extern "C" fn counterspell(slot: f64, level: f64, roll: f64) -> bool {
    level <= slot || roll >= 10. + level
}

/// Bônus de perícia além da proficiência. `half`: 1 Versatilidade (metade, para baixo), 2 Atleta Extraordinário (para cima).
#[no_mangle]
pub extern "C" fn skill_extra(proficient: bool, prof: f64, half: u32, traceless: bool) -> f64 {
    let part = if proficient { 0. } else { match half { 2 => (prof / 2.).ceil(), 1 => (prof / 2.).floor(), _ => 0. } };
    part + if traceless { 10. } else { 0. }
}

/// Dado de um teste de perícia com o mínimo do Talento Confiável (10) ou da Loquacidade (15).
#[no_mangle]
pub extern "C" fn check_face(face: f64, reliable: bool, glib: bool) -> f64 {
    face.max(if glib { 15. } else if reliable { 10. } else { 0. })
}

#[cfg(test)]
mod tests {
    #[test]
    fn skill_checks() {
        assert_eq!((skill_extra(true, 3., 1, false), skill_extra(false, 3., 1, true), skill_extra(false, 3., 2, false)), (0., 11., 2.));
        assert_eq!((check_face(3., true, false), check_face(12., true, true), check_face(3., false, false)), (10., 15., 3.));
    }

    use super::*;
    #[test]
    fn tables_follow_the_level() {
        assert_eq!(class_table(0, 1.), 2.);
        assert_eq!(class_table(0, 20.), 999.);
        assert_eq!(class_table(1, 8.), 2.);
        assert_eq!(class_table(2, 8.), 0.);
        assert_eq!(class_table(6, 10.), 1.);
        assert_eq!(class_table(15, 17.), 2.);
        assert_eq!(class_table(99, 20.), 0.);
        assert_eq!((moon_shape(1.), moon_shape(5.), moon_shape(9.)), (0., 1., 3.));
    }
    #[test]
    fn evasion_and_potent_cantrip() {
        assert_eq!(save_harm(21., true, true, false, false), 10.);
        assert_eq!(save_harm(21., true, true, true, false), 0.);
        assert_eq!(save_harm(21., false, true, true, false), 10.);
        assert_eq!(save_harm(21., false, false, true, false), 21.);
        assert_eq!(save_harm(21., true, false, false, true), 10.);
        assert_eq!(save_harm(21., true, false, false, false), 0.);
    }
    #[test]
    fn falling_order_and_massive_damage() {
        assert_eq!(last_stand(1 | 2, false), 1);
        assert_eq!(last_stand(2 | 16, false), 2);
        assert_eq!(last_stand(8 | 16, false), 16);
        assert_eq!(last_stand(2 | 4 | 8 | 16, true), 0);
        assert_eq!(last_stand(1 | 2, true), 1);
        assert_eq!(rage_dc(2.), 20.);
    }
    #[test]
    fn powers_need_the_right_moment() {
        assert_eq!(power_ready(false, 1., 1., 0, false, false, false, false, false, false), -1);
        assert_eq!(power_ready(true, 0., 1., 0, false, false, false, false, false, false), -2);
        assert_eq!(power_ready(true, 1., 1., 1, true, false, false, false, false, false), -3);
        assert_eq!(power_ready(true, 1., 1., 1, true, true, true, false, false, false), -4);
        assert_eq!(power_ready(true, 1., 1., 2, true, true, true, false, false, false), 0);
        assert_eq!(power_ready(true, 1., 1., 3, true, false, true, true, false, false), 0);
        assert_eq!(power_ready(true, 1., 1., 3, true, false, true, true, true, false), -6);
        assert_eq!(power_ready(true, 1., 0., 0, false, false, false, false, false, true), -7);
    }
    #[test]
    fn undead_and_counterspell() {
        assert_eq!(turn_undead(true, 0., 20., true), 0);
        assert_eq!(turn_undead(false, 0.5, 5., true), 2);
        assert_eq!(turn_undead(false, 1., 5., true), 1);
        assert_eq!(turn_undead(false, 0.25, 5., false), 1);
        assert!(counterspell(3., 3., 1.) && !counterspell(3., 5., 14.) && counterspell(3., 5., 15.));
    }
}
