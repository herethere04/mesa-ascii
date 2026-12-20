//! Regras de combate. Os índices retornados preservam os objetos da partida
//! e os dados de interface que não participam dos cálculos.
use crate::board::buffer;

// Por candidato: modelo de NPC (zero para rolagem individual), Destreza
// efetiva, Destreza base, desempate, iniciativa, face, inconsciente, índice.
// O último bloco contém as amostras aleatórias, uma por rolagem independente.
const INIT: usize = 8;

fn groups(data: &mut [f64], shared: bool) -> usize {
    let mut slots = if shared {
        vec![None; data.len() / INIT + 1]
    } else {
        Vec::new()
    };
    let mut count = 0;
    for row in data.chunks_exact_mut(INIT) {
        let key = row[0] as usize;
        if key != 0 && key < slots.len() {
            if let Some(index) = slots[key] {
                row[0] = index;
                continue;
            }
            slots[key] = Some(count as f64);
        }
        row[0] = count as f64;
        count += 1;
    }
    count
}

#[no_mangle]
pub extern "C" fn initiative_groups(shared: bool) -> usize {
    let mut count = 0;
    buffer(|data| {
        let n = data.len() / (INIT + 1);
        count = groups(&mut data[..n * INIT], shared);
    });
    count
}

fn rank(data: &mut [f64], dex: bool, current: i32) -> usize {
    let n = data.len() / (INIT + 1);
    let (rows, entropy) = data.split_at_mut(n * INIT);
    let mut order = Vec::with_capacity(n);
    for (i, row) in rows.chunks_exact_mut(INIT).enumerate() {
        if current < 0 || i == n - 1 {
            let random = entropy.get(row[0] as usize).copied().unwrap_or_default();
            row[5] = (random as u32 % 20 + 1) as f64;
            row[4] = row[5] + ((row[1] - 10.) / 2.).floor();
        }
        order.push(i);
    }
    // O índice original resolve empates completos sem precisar de ordenação
    // estável ou de uma nova rolagem durante o comparador.
    order.sort_unstable_by(|&i, &j| {
        let a = &rows[i * INIT..];
        let b = &rows[j * INIT..];
        b[4].total_cmp(&a[4])
            .then_with(|| {
                if dex {
                    b[2].total_cmp(&a[2])
                } else {
                    std::cmp::Ordering::Equal
                }
            })
            .then_with(|| b[3].total_cmp(&a[3]))
            .then(i.cmp(&j))
    });
    let mut first = None;
    for (pos, i) in order.into_iter().enumerate() {
        rows[pos * INIT + 7] = i as f64;
        if (current < 0 && rows[i * INIT + 6] == 0.) || current == i as i32 {
            first.get_or_insert(pos);
        }
    }
    first.unwrap_or(0)
}

#[no_mangle]
pub extern "C" fn initiative(dex: bool, current: i32) -> usize {
    let mut first = 0;
    buffer(|data| first = rank(data, dex, current));
    first
}

// Cabeçalho de saída: tamanho, posição, rodada e índice de quem terminou.
// Cada par contém uma marca (1 encerra, 2 já agiu) e o estado (0 fora, 1 ativo,
// 2 inconsciente). O início de cada par recebe o índice de origem.
// Resultado: 0 sem mudança, 1 só remoção, 2 próximo turno, 3 fim.
fn step(data: &mut [f64], turn: usize, round: f64, remove: i32) -> u32 {
    if data.len() < 4 {
        return 0;
    }
    let (out, order) = data.split_at_mut(4);
    let count = order.len() / 2;
    let leaving = remove >= 0;
    if leaving && remove as usize >= count {
        return 0;
    }
    let advance = !leaving || remove as usize == turn;
    // Ao retirar o atual, a versão de referência avança a partir do anterior.
    let ended = if leaving && advance {
        turn.checked_sub(1)
    } else {
        Some(turn)
    };
    let previous = ended.and_then(|i| order.get(2 * i)).copied();
    let mut len = 0;
    let mut current = None;
    let mut before = 0;
    for i in 0..count {
        if remove == i as i32 || (advance && order[2 * i + 1] == 0.) {
            continue;
        }
        if previous == Some(order[2 * i]) {
            current.get_or_insert(len);
        }
        if ended.is_some_and(|e| i <= e) || order[2 * i] == 2. {
            before += 1;
        }
        order[2 * len] = i as f64;
        order[2 * len + 1] = order[2 * i + 1];
        len += 1;
    }
    out[0] = len as f64;
    if len == 0 {
        return 3;
    }
    if !advance {
        out[1] = turn.saturating_sub(usize::from((remove as usize) < turn)) as f64;
        return 1;
    }
    let mut next = current.map_or(before, |pos| pos + 1);
    let mut new_round = round;
    for attempts in 1..=len {
        if next >= len {
            next = 0;
            new_round += 1.;
        }
        if order[2 * next + 1] == 1. || attempts == len {
            break;
        }
        next += 1;
    }
    out[1] = next as f64;
    out[2] = new_round;
    out[3] = ended.map_or(-1., |i| i as f64);
    2
}

#[no_mangle]
pub extern "C" fn combat_turn(turn: usize, round: f64, remove: i32) -> u32 {
    let mut result = 0;
    buffer(|data| result = step(data, turn, round, remove));
    result
}

// Sem duração usa NaN. Um efeito pode ter mais de um relógio. Cada um
// só avança se o anterior não tiver encerrado o efeito.
fn tick(e: &mut [f64]) {
    let flags = e[0] as u8;
    if flags & 1 != 0 {
        e[1] -= 1.;
    }
    let mut expired = flags & 1 != 0 && e[1] <= 0.;
    if !expired && flags & 2 != 0 {
        e[2] -= 1.;
        expired = e[2] <= 0.;
    }
    e[0] = u8::from(expired || flags & 4 != 0) as f64;
}

#[no_mangle]
pub extern "C" fn effect_timers() {
    buffer(|data| data.chunks_exact_mut(3).for_each(tick));
}

#[no_mangle]
pub extern "C" fn spend_turn(
    enlisted: bool,
    active: bool,
    bonus: bool,
    action_used: bool,
    bonus_used: bool,
) -> i32 {
    match (enlisted, active, bonus, action_used, bonus_used) {
        (false, ..) => 0,
        (_, false, ..) => -1,
        (_, _, true, _, true) => -2,
        (_, _, false, true, _) => -2,
        (_, _, true, ..) => 2,
        _ => 1,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn grouped_rolls_and_ties() {
        let mut data = [0.; 27];
        data[0] = 1.;
        data[8] = 1.;
        data[1] = 12.;
        data[9] = 12.;
        data[17] = 10.;
        data[2] = 10.;
        data[10] = 11.;
        data[18] = 12.;
        data[24] = 7.;
        data[25] = 8.;
        assert_eq!(groups(&mut data[..24], true), 2);
        assert_eq!(rank(&mut data, true, -1), 0);
        assert_eq!([data[7], data[15], data[23]], [2., 1., 0.]);
        assert_eq!(data[5], data[13]);
    }
    #[test]
    fn skips_unconscious_and_wraps() {
        let mut data = [0., 0., 0., 0., 1., 2., 2., 1., 3., 0.];
        assert_eq!(step(&mut data, 1, 3., -1), 2);
        assert_eq!(data[..4], [2., 1., 4., 1.]);
    }
    #[test]
    fn effect_expiry_order() {
        let mut e = [7., 1., 3.];
        tick(&mut e);
        assert_eq!(e, [1., 0., 3.]);
        let mut e = [3., 2., 3.];
        tick(&mut e);
        assert_eq!(e, [0., 1., 2.]);
    }
}

// A validação precede a linha de visão. Os códigos positivos reservam
// uma ação ou ação bônus, cobrada pelo anfitrião apenas após validar o alvo.
#[no_mangle]
pub extern "C" fn attack_turn(
    enlisted: bool,
    active: bool,
    offhand: bool,
    ready: bool,
    light: bool,
    bonus_used: bool,
    used: bool,
    left: f64,
) -> i32 {
    if enlisted && !active {
        return -1;
    }
    if offhand && !ready {
        return -2;
    }
    if !active {
        return 0;
    }
    if offhand {
        if !light {
            return -3;
        }
        if bonus_used {
            return -4;
        }
        return 2;
    }
    if used && left == 0. {
        return -5;
    }
    1
}

#[no_mangle]
pub extern "C" fn attack_range(
    distance: f64,
    limit: f64,
    ranged: bool,
    shadow: bool,
    used: f64,
    prof: f64,
) -> i32 {
    if distance <= limit {
        0
    } else if !ranged && shadow && distance <= limit + 2. && used < prof {
        1
    } else {
        -1
    }
}

/// Regra da mesa para tudo o que é à distância (arma, arremesso ou magia): vale só o alcance da
/// ficha (sem alcance longo) e o alvo precisa estar à vista e dentro da visão clara do atacante.
/// 0 pode; -1 não vê o alvo; -2 além da visão clara; -3 fora do alcance.
#[no_mangle]
pub extern "C" fn distant_target(distance: f64, limit: f64, sees: bool, sight: f64) -> i32 {
    if !sees {
        -1
    } else if distance > limit {
        -3
    } else if distance > sight {
        -2
    } else {
        0
    }
}

#[test]
fn distant_targets_need_range_and_sight() {
    assert_eq!(distant_target(16., 16., true, 12.), -2);
    assert_eq!(distant_target(17., 16., true, 40.), -3);
    assert_eq!(distant_target(3., 16., false, 40.), -1);
    assert_eq!(distant_target(12., 16., true, 12.), 0);
}

/// Regra da mesa: com um combate em andamento, quem é atacado (ou alvo de magia hostil) fora da
/// ordem rola iniciativa e entra; quem ataca de fora também entra.
#[no_mangle]
pub extern "C" fn joins_combat(combat: bool, enlisted: bool, alive: bool, same_scene: bool) -> bool {
    combat && !enlisted && alive && same_scene
}

#[no_mangle]
pub extern "C" fn remaining_attacks(used: bool, left: f64, per_action: f64) -> f64 {
    if used {
        (left - 1.).max(0.)
    } else {
        per_action - 1.
    }
}

#[test]
fn extra_attack_and_bonus() {
    assert_eq!(
        attack_turn(true, true, false, false, false, false, true, 0.),
        -5
    );
    assert_eq!(
        attack_turn(true, true, false, false, false, false, true, 1.),
        1
    );
    assert_eq!(
        attack_turn(true, true, true, true, false, false, true, 0.),
        -3
    );
    assert_eq!(
        attack_turn(true, true, true, true, true, false, true, 0.),
        2
    );
    assert_eq!(attack_range(3., 1., false, true, 1., 2.), 1);
    assert_eq!(attack_range(3., 1., false, true, 2., 2.), -1);
}

// Flanqueamento (regra da casa da mesa): quem ataca corpo a corpo, colado ao
// alvo, tem vantagem quando o alvo está cercado por dois ou mais adversários
// nas casas em volta (o atacante incluído). Vale para os dois lados.
// Buffer: [alvo x, alvo y, atacante x, atacante y, depois x, y de cada outro
// adversário do alvo que pode lutar (vivo, consciente, na mesma cena)].
fn flanked(data: &[f64], melee: bool) -> bool {
    if !melee || data.len() < 4 {
        return false;
    }
    let (tx, ty) = (data[0], data[1]);
    let adjacent = |x: f64, y: f64| (x - tx).abs().max((y - ty).abs()) <= 1. && (x != tx || y != ty);
    if !adjacent(data[2], data[3]) {
        return false;
    }
    data[4..]
        .chunks_exact(2)
        .any(|p| adjacent(p[0], p[1]))
}

#[no_mangle]
pub extern "C" fn flanking(melee: bool) -> bool {
    let mut out = false;
    buffer(|data| out = flanked(data, melee));
    out
}

// Tiro de longe em alvo cercado (regra da casa da mesa): a desvantagem do alcance
// longo some quando o alvo está flanqueado, isto é, com dois ou mais adversários
// dele nas casas em volta. Só essa desvantagem: as outras continuam valendo.
// Buffer igual ao do flanqueamento (o atacante, longe, não conta).
fn surrounded(data: &[f64]) -> bool {
    if data.len() < 4 {
        return false;
    }
    let (tx, ty) = (data[0], data[1]);
    let adjacent = |x: f64, y: f64| (x - tx).abs().max((y - ty).abs()) <= 1. && (x != tx || y != ty);
    data[4..].chunks_exact(2).filter(|p| adjacent(p[0], p[1])).count() >= 2
}

#[no_mangle]
pub extern "C" fn long_shot_flanked() -> bool {
    let mut out = false;
    buffer(|data| out = surrounded(data));
    out
}

#[test]
fn long_shot_on_flanked_target() {
    // atacante longe em (0,0); dois aliados dele colados no alvo (5,5)
    assert!(surrounded(&[5., 5., 0., 0., 4., 5., 6., 6.]));
    // só um aliado colado
    assert!(!surrounded(&[5., 5., 0., 0., 4., 5., 8., 8.]));
    assert!(!surrounded(&[5., 5., 0., 0.]));
}

#[test]
fn flanking_needs_two_around_the_target() {
    // alvo em (5,5), atacante ao lado
    assert!(!flanked(&[5., 5., 4., 5.], true));
    assert!(flanked(&[5., 5., 4., 5., 6., 6.], true));
    // o outro está longe
    assert!(!flanked(&[5., 5., 4., 5., 8., 5.], true));
    // à distância não conta
    assert!(!flanked(&[5., 5., 4., 5., 6., 6.], false));
    // atacante longe do alvo (arma de alcance) não flanqueia
    assert!(!flanked(&[5., 5., 3., 5., 6., 6.], true));
}

// Arma arremessada: no acerto ela fica com o alvo (vai para o inventário dele e
// pode ser recuperada depois, saqueando ou furtando); no erro ela se perde.
// A mão é recarregada com a próxima arma igual do inventário.
// Buffer: 1 para cada item do inventário que é a mesma arma, 0 nos demais.
// Resultado: bit 0 = a arma vai para o alvo; o resto = índice da recarga + 1
// (0 = nenhuma arma igual para sacar).
fn thrown_plan(same: &[f64], hit: bool) -> i32 {
    let reload = same.iter().position(|&f| f != 0.).map_or(0, |i| i as i32 + 1);
    reload << 1 | i32::from(hit)
}

#[no_mangle]
pub extern "C" fn thrown(hit: bool) -> i32 {
    let mut out = 0;
    buffer(|data| out = thrown_plan(data, hit));
    out
}

#[test]
fn thrown_weapon_goes_to_target_and_reloads() {
    assert_eq!(thrown_plan(&[0., 1., 1.], true), (2 << 1) | 1);
    assert_eq!(thrown_plan(&[0., 0.], false), 0);
    assert_eq!(thrown_plan(&[], true), 1);
    assert_eq!(thrown_plan(&[1.], false), 1 << 1);
}

// Destruição Divina (paladino 2º nível): ao acertar um ataque corpo a corpo com arma,
// gasta um espaço de magia para causar dano radiante extra: 2d8 com o espaço de 1º nível,
// +1d8 por nível acima do 1º (no máximo 5d8), e +1d8 contra mortos-vivos e corruptores.
// Destruição Divina Aprimorada (11º nível): todo acerto corpo a corpo com arma causa +1d8 radiante.
// Resultado: quantidade de d8 (0 = nada a somar).
#[no_mangle]
pub extern "C" fn smite_dice(paladin: i32, slot: i32, undead_fiend: bool, melee_weapon: bool) -> i32 {
    if !melee_weapon {
        return 0;
    }
    let smite = if paladin >= 2 && slot >= 1 { (slot + 1).min(5) + i32::from(undead_fiend) } else { 0 };
    smite + i32::from(paladin >= 11)
}

#[test]
fn divine_smite_dice() {
    assert_eq!(smite_dice(4, 1, false, true), 2);
    assert_eq!(smite_dice(4, 2, true, true), 4);
    assert_eq!(smite_dice(20, 5, false, true), 6);
    assert_eq!(smite_dice(17, 9, true, true), 7);
    assert_eq!(smite_dice(1, 1, false, true), 0);
    assert_eq!(smite_dice(4, 1, false, false), 0);
    assert_eq!(smite_dice(11, 0, false, true), 1);
}

// Mestre de Armas Grandes: com arma corpo a corpo pesada, o atacante pode trocar
// −5 no acerto por +10 no dano (decide antes de rolar).
#[no_mangle]
pub extern "C" fn power_attack(feat: bool, heavy_melee: bool, wanted: bool) -> bool {
    feat && heavy_melee && wanted
}

// Mestre de Armas Grandes: no seu turno, um crítico ou derrubar alguém a 0 PV com
// arma corpo a corpo dá um ataque com arma como ação bônus (se ela ainda estiver livre).
#[no_mangle]
pub extern "C" fn cleave_bonus(feat: bool, melee_weapon: bool, own_turn: bool, crit: bool, dropped: bool, bonus_used: bool) -> bool {
    feat && melee_weapon && own_turn && !bonus_used && (crit || dropped)
}

// Custo do ataque bônus concedido pelo talento: -1 fora do turno, -4 ação bônus já usada,
// -6 nenhum ataque bônus concedido, 2 = gasta a ação bônus.
#[no_mangle]
pub extern "C" fn cleave_turn(active: bool, granted: bool, bonus_used: bool) -> i32 {
    if !active {
        -1
    } else if bonus_used {
        -4
    } else if !granted {
        -6
    } else {
        2
    }
}

#[test]
fn great_weapon_master() {
    assert!(power_attack(true, true, true));
    assert!(!power_attack(true, false, true));
    assert!(!power_attack(false, true, true));
    assert!(!power_attack(true, true, false));
    assert!(cleave_bonus(true, true, true, true, false, false));
    assert!(cleave_bonus(true, true, true, false, true, false));
    assert!(!cleave_bonus(true, true, true, false, false, false));
    assert!(!cleave_bonus(true, true, false, true, true, false));
    assert!(!cleave_bonus(true, true, true, true, true, true));
    assert!(!cleave_bonus(true, false, true, true, true, false));
    assert_eq!(cleave_turn(false, true, false), -1);
    assert_eq!(cleave_turn(true, true, true), -4);
    assert_eq!(cleave_turn(true, false, false), -6);
    assert_eq!(cleave_turn(true, true, false), 2);
}

// Estilo Combate com Armas Grandes: com arma corpo a corpo de duas mãos (ou versátil
// usada com as duas mãos), cada dado de dano que cair 1 ou 2 é rolado de novo uma vez,
// e fica o novo resultado. Buffer: valores dos dados; sai 1 onde rola de novo, 0 nos demais.
// Resultado: quantos dados rolam de novo.
fn reroll_mask(values: &mut [f64], active: bool) -> i32 {
    let mut n = 0;
    for v in values.iter_mut() {
        let again = active && *v >= 1. && *v <= 2.;
        n += i32::from(again);
        *v = f64::from(u8::from(again));
    }
    n
}

#[no_mangle]
pub extern "C" fn great_weapon_reroll(active: bool) -> i32 {
    let mut out = 0;
    buffer(|data| out = reroll_mask(data, active));
    out
}

#[test]
fn great_weapon_fighting_rerolls_ones_and_twos() {
    let mut v = [1., 2., 3., 6.];
    assert_eq!(reroll_mask(&mut v, true), 2);
    assert_eq!(v, [1., 1., 0., 0.]);
    let mut w = [1., 2.];
    assert_eq!(reroll_mask(&mut w, false), 0);
    assert_eq!(w, [0., 0.]);
}

// Ataque à distância com um inimigo ao lado: desvantagem só se esse inimigo puder agir
// (vivo, consciente, sem estar incapacitado, paralisado, atordoado ou petrificado).
// Buffer: [ax, ay] e, para cada inimigo, [x, y, pode_agir].
fn crowded(data: &[f64]) -> bool {
    if data.len() < 2 {
        return false;
    }
    let (ax, ay) = (data[0], data[1]);
    data[2..]
        .chunks_exact(3)
        .any(|p| p[2] != 0. && (p[0] - ax).abs().max((p[1] - ay).abs()) <= 1.)
}

#[no_mangle]
pub extern "C" fn ranged_crowded() -> bool {
    let mut out = false;
    buffer(|data| out = crowded(data));
    out
}

// Aura de Ódio (Quebrador de Juramento, 7º nível): o paladino e os mortos-vivos e corruptores
// a até 2 quadrados dele (6 no 18º nível) somam o mod. de Carisma do paladino ao dano corpo a corpo.
#[no_mangle]
pub extern "C" fn hate_aura(paladin: i32, squares: f64, self_or_kin: bool, able: bool) -> bool {
    let reach = if paladin >= 18 { 6. } else { 2. };
    paladin >= 7 && able && self_or_kin && squares <= reach
}

#[test]
fn ranged_needs_an_able_enemy_nearby() {
    assert!(crowded(&[5., 5., 6., 5., 1.]));
    assert!(!crowded(&[5., 5., 6., 5., 0.]));
    assert!(!crowded(&[5., 5., 8., 5., 1.]));
    assert!(crowded(&[5., 5., 9., 9., 1., 4., 4., 1.]));
}

#[test]
fn aura_of_hate() {
    assert!(hate_aura(7, 0., true, true));
    assert!(hate_aura(7, 2., true, true));
    assert!(!hate_aura(7, 3., true, true));
    assert!(hate_aura(18, 6., true, true));
    assert!(!hate_aura(6, 0., true, true));
    assert!(!hate_aura(7, 1., false, true));
    assert!(!hate_aura(7, 1., true, false));
}

// Canalizar Divindade do paladino (livro de 2014): um uso a partir do 3º nível; volta no descanso curto ou longo.
#[no_mangle]
pub extern "C" fn channel_uses(paladin: i32) -> i32 {
    if paladin >= 3 { 1 } else { 0 }
}

// Aspecto Terrível (Quebrador de Juramento): cada inimigo a até 6 quadrados (9 m) que vê o paladino
// e não é imune a medo testa Sabedoria ou fica amedrontado por 1 minuto.
#[no_mangle]
pub extern "C" fn dread_aspect(paladin: i32, squares: f64, foe: bool, sees: bool, immune: bool) -> bool {
    paladin >= 3 && foe && sees && !immune && squares <= 6.
}

// No fim de cada turno, quem está amedrontado pelo Aspecto e terminou a mais de 6 quadrados
// do paladino repete o teste.
#[no_mangle]
pub extern "C" fn dread_aspect_retry(squares: f64) -> bool {
    squares > 6.
}

#[test]
fn dreadful_aspect() {
    assert_eq!(channel_uses(2), 0);
    assert_eq!(channel_uses(3), 1);
    assert_eq!(channel_uses(20), 1);
    assert!(dread_aspect(3, 6., true, true, false));
    assert!(!dread_aspect(3, 7., true, true, false));
    assert!(!dread_aspect(2, 1., true, true, false));
    assert!(!dread_aspect(3, 1., false, true, false));
    assert!(!dread_aspect(3, 1., true, false, false));
    assert!(!dread_aspect(3, 1., true, true, true));
    assert!(dread_aspect_retry(7.));
    assert!(!dread_aspect_retry(6.));
}

// CA secreta dos monstros (regra da casa): os jogadores veem "?" no escudo até o primeiro ataque
// cujo total alcança a CA; aí o escudo quebra e a CA daquela criatura fica revelada.
// 0 = CA à vista, 1 = continua secreta, 2 = revelada agora.
#[no_mangle]
pub extern "C" fn ac_secret(player_side: bool, known: bool, total: f64, ac: f64) -> i32 {
    if player_side || known { 0 } else if total >= ac { 2 } else { 1 }
}

#[test]
fn secret_armor_class() {
    assert_eq!(ac_secret(true, false, 5., 15.), 0);
    assert_eq!(ac_secret(false, true, 5., 15.), 0);
    assert_eq!(ac_secret(false, false, 14., 15.), 1);
    assert_eq!(ac_secret(false, false, 15., 15.), 2);
}

// Amedrontado: não pode se aproximar da fonte do medo. Uma casa é proibida quando fica mais perto
// da fonte (em quadrados, com diagonal) do que a casa onde a criatura está agora.
#[no_mangle]
pub extern "C" fn fear_closer(sx: i32, sy: i32, fx: i32, fy: i32, x: i32, y: i32) -> bool {
    let d = |ax: i32, ay: i32| (ax - fx).abs().max((ay - fy).abs());
    d(x, y) < d(sx, sy)
}

// Marca no buffer (uma posição por casa do mapa) as casas proibidas pelo medo.
#[no_mangle]
pub extern "C" fn fear_ring(w: i32, sx: i32, sy: i32, fx: i32, fy: i32) {
    buffer(|data| {
        for (i, v) in data.iter_mut().enumerate() {
            let (x, y) = (i as i32 % w, i as i32 / w);
            *v = if fear_closer(sx, sy, fx, fy, x, y) { 1. } else { 0. };
        }
    });
}

#[test]
fn frightened_keeps_distance() {
    assert!(fear_closer(5, 5, 8, 5, 6, 5));
    assert!(!fear_closer(5, 5, 8, 5, 4, 5));
    assert!(!fear_closer(5, 5, 8, 5, 5, 7));
    assert!(fear_closer(5, 5, 8, 5, 6, 7));
}

// Controlar Mortos-Vivos (Quebrador de Juramento, Canalizar Divindade): um morto-vivo a até 6 quadrados
// (9 m) que o paladino vê testa Sabedoria; se falhar, obedece ao paladino. Quem tem ND igual ou maior
// que o nível de paladino é imune.
// -1 não é morto-vivo, -2 longe demais, -3 fora de vista, 1 imune, 2 testa Sabedoria.
#[no_mangle]
pub extern "C" fn control_undead(paladin: i32, undead: bool, cr: f64, squares: f64, sees: bool) -> i32 {
    if !undead {
        -1
    } else if squares > 6. {
        -2
    } else if !sees {
        -3
    } else if cr >= paladin as f64 {
        1
    } else {
        2
    }
}

#[test]
fn control_undead_targets() {
    assert_eq!(control_undead(4, false, 1., 2., true), -1);
    assert_eq!(control_undead(4, true, 1., 7., true), -2);
    assert_eq!(control_undead(4, true, 1., 2., false), -3);
    assert_eq!(control_undead(4, true, 4., 2., true), 1);
    assert_eq!(control_undead(4, true, 3., 6., true), 2);
}
