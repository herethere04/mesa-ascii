use super::{fail, toast, transform, V};
use json::object;

fn text(v: &V) -> &str {
    v.as_str().unwrap_or_default()
}

// Todas as verificações vêm antes da alteração do inventário. As instâncias
// permanecem no navegador, identificadas pelo uid, inclusive durante uma troca.
fn equip(v: &V, dm: bool, kind: &str) -> V {
    let (name, d) = (text(&v["name"]), &v["def"]);
    let label = text(&d["name"]);
    let requested = text(&v["intent"]["slot"]);
    let mut slot = text(&d["slot"]);
    let hand = matches!(slot, "mainHand" | "offHand");
    let two = d["two"] == true;
    let shield = d["shield"] == true;
    let mut cost = false;
    let mut result = V::new_object();
    match kind {
        "equip" => {
            if slot.is_empty() {
                return fail("Esse item não pode ser equipado.");
            }
            if d["requiresFreeHands"] == true
                && (v["empty"] != true || v["torch"] == true
                    || !matches!(requested, "" | "mainHand"))
            {
                return fail(&format!("{label} exige as duas mãos livres."));
            }
            if hand && v["handsReserved"] == true {
                return fail("Guarde a arma de duas mãos antes de equipar outro item nas mãos.");
            }
            if hand && !requested.is_empty() {
                if shield && requested == "mainHand" {
                    return fail("O escudo vai no braço esquerdo.");
                }
                if two && requested == "offHand" {
                    return fail(&format!("{label} precisa das duas mãos."));
                }
                slot = requested;
            }
            if slot == "ring1" {
                if matches!(requested, "ring1" | "ring2") {
                    slot = requested;
                } else if v["ring1"] == true && v["ring2"] != true {
                    slot = "ring2";
                }
            }
            let mut back = vec![slot];
            if two {
                back.push("offHand");
            }
            if slot == "offHand" && v["two"] == true {
                back.push("mainHand");
            }
            cost = shield || ((slot == "offHand" || two) && v["shield"] == true);
            result["equip"] = slot.into();
            result["back"] = back.into();
            result["extinguish"] = (slot == "offHand" && v["torch"] == true).into();
            result["message"] = if d["requiresFreeHands"] == true {
                format!("{name} empunhou {label} com as duas mãos.")
            } else if hand {
                let side = if slot == "mainHand" {
                    "direita"
                } else {
                    "esquerda"
                };
                format!("{name} empunhou {label} na mão {side}.")
            } else {
                format!("{name} equipou {label}.")
            }
            .into();
            if d["attune"] == true && v["attuned"] != true {
                let why = if v["combat"] == true && v["instant"] != true {
                    "em combate não dá para sintonizar"
                } else {
                    text(&v["block"])
                };
                if why.is_empty() {
                    result["start"] = "bind".into();
                } else {
                    result["event"] = toast(
                        text(&v["player"]),
                        &format!(
                            "{label}: sem sintonização os poderes mágicos ficam adormecidos ({}).",
                            why.strip_suffix('.').unwrap_or(why)
                        ),
                    );
                }
            }
        }
        "unequip" => {
            if v["found"] != true {
                return fail("Nada equipado aí.");
            }
            slot = requested;
            cost = shield;
            result["back"] = vec![slot].into();
            result["message"] =
                format!("{name} guardou {}.", d["name"].as_str().unwrap_or("o item")).into();
        }
        _ => {
            if v["empty"] == true {
                return fail("As duas mãos estão vazias.");
            }
            if v["shield"] == true {
                return fail("O escudo fica no braço esquerdo.");
            }
            if v["two"] == true {
                return fail("Arma de duas mãos: não dá para trocar de mão.");
            }
            slot = "mainHand";
            result["swap"] = true.into();
            result["message"] = format!("{name} trocou as armas de mão.").into();
        }
    }
    if !dm && v["combat"] == true {
        if v["turn"] != true {
            return fail("Só dá para trocar o que está nas mãos no seu turno.");
        }
        if !matches!(slot, "mainHand" | "offHand") {
            return fail("Vestir ou tirar armadura leva minutos: não dá no meio do combate.");
        }
        if cost {
            if v["action"] == true {
                return fail("Você já usou a ação neste turno.");
            }
            result["cost"] = "action".into();
        }
    }
    result
}

/// CD de uma fechadura quando o mestre não escolhe outra.
const LOCK_DC: f64 = 15.;

/// O mestre mexe no baú ou no móvel sem precisar de personagem: olhar, trancar, esvaziar.
fn stash(v: &V, kind: &str) -> V {
    if v["exists"] != true {
        return fail("Não há nada aqui.");
    }
    let i = &v["intent"];
    match kind {
        "dm.lock" => {
            let dc = i["dc"].as_f64().or(v["source"]["dc"].as_f64()).unwrap_or(LOCK_DC);
            if dc.fract() != 0. || !(1. ..=30.).contains(&dc) {
                return fail("A CD da fechadura vai de 1 a 30.");
            }
            object! {lock: i["on"] == true, dc: dc}
        }
        "dm.takeOut" => {
            let wanted = text(&i["itemUid"]);
            let out: Vec<usize> = v["source"]["uids"].members().enumerate().filter(|(_, u)| wanted == "all" || *u == wanted).map(|(k, _)| k).collect();
            object! {discard: out, gold: matches!(wanted, "gold" | "all")}
        }
        _ => object! {event: {k: "openLoot", to: "dm", container: i["container"].clone(), wait: 0}},
    }
}

fn loot(v: &V, dm: bool, open: bool) -> V {
    let b = &v["source"];
    // recipiente de outra cena nunca está "aqui", mesmo que caia nas mesmas coordenadas
    if b.is_null() || b["sameScene"] != true || (!open && b["corpse"] == true && b["dead"] != true) {
        return fail("Não há nada aqui.");
    }
    // abrir ou pegar: corpo só morto e com o saque de corpos liberado; pegar de um baú só depois de
    // aberto (trancado sem chave nunca abre). O mestre pode tudo, menos outra cena.
    if (open || !dm) && b["corpse"] == true && (b["dead"] != true || v["lootable"] != true) {
        return fail("Não dá para saquear isso.");
    }
    if !open && !dm && b["corpse"] != true && b["open"] != true {
        return fail(if b["locked"] == true { "Está trancado." } else { "Abra primeiro." });
    }
    let delta =
        |k: &str| (v[k].as_f64().unwrap_or_default() - b[k].as_f64().unwrap_or_default()).abs();
    if !dm && delta("x").max(delta("y")) > 1. {
        return fail("Chegue mais perto.");
    }
    let mut result = V::new_object();
    if open {
        if b["corpse"] != true && b["open"] != true {
            result["message"] = format!("{} abriu {}.", text(&v["name"]), text(&b["name"])).into();
        }
        // trancado: o mestre e quem tem a chave abrem; os outros precisam das ferramentas de ladrão e do teste
        if b["locked"] == true && !dm && v["key"] != true {
            if v["tools"] != true {
                return fail("Está trancado: só dá para abrir com as Ferramentas de Ladrão.");
            }
            if v["able"] != true {
                return fail(&format!("{} não consegue agir agora.", text(&v["name"])));
            }
            if v["combat"] == true {
                if v["turn"] != true {
                    return fail("Não é o seu turno.");
                }
                // Mãos Rápidas do ladrão: ferramentas de ladrão com a ação bônus
                let quick = v["quick"] == true && v["bonus"] != true;
                if !quick && v["action"] == true {
                    return fail("Você já usou a ação neste turno.");
                }
                result["cost"] = if quick { "bonus" } else { "action" }.into();
            }
            let Some(rolled) = v["rolled"].as_f64() else {
                return object! {pick: true};
            };
            if rolled < b["dc"].as_f64().unwrap_or(LOCK_DC) {
                result["message"] = format!("{} tenta abrir {}, mas a fechadura resiste.", text(&v["name"]), text(&b["name"])).into();
                return result;
            }
            result["message"] = format!("{} venceu a fechadura e abriu {}.", text(&v["name"]), text(&b["name"])).into();
            result["unlock"] = true.into();
        }
        let to = if dm { "dm" } else { text(&v["player"]) };
        // baú fechado: a tela toca a abertura e só depois mostra o saque (quem abriu espera)
        let wait = if b["corpse"] != true && b["open"] != true && b["kind"] == "chest" { crate::chestfx::REVEAL } else { 0. };
        result["open"] = true.into();
        result["event"] = object! {k:"openLoot",to:to,container:v["intent"]["container"].clone(),wait:wait};
        return result;
    }
    let wanted = text(&v["intent"]["itemUid"]);
    let gold = b["gold"].as_f64().unwrap_or_default();
    let take_gold = matches!(wanted, "gold" | "all") && gold > 0.;
    let mut indices = Vec::new();
    for (i, id) in b["uids"].members().enumerate() {
        if wanted == "all" || (wanted != "gold" && id == wanted) {
            indices.push(i);
            if wanted != "all" {
                break;
            }
        }
    }
    result["remove"] =
        (b["kind"] == "sack" && (take_gold || gold <= 0.) && indices.len() == b["uids"].len())
            .into();
    result["gold"] = take_gold.into();
    result["take"] = indices.into();
    result
}

/** Valor em po de `qty` moedas que valem `each` po cada, arredondado ao centésimo (1 pc). */
fn coins_to_po(qty: f64, each: f64) -> f64 {
    (qty * each * 100.).round() / 100.
}

/** Número no jeito brasileiro: 0,5 · 12 · 1,25. */
fn num(x: f64) -> String {
    let s = format!("{:.2}", x);
    let s = s.trim_end_matches('0').trim_end_matches('.');
    s.replace('.', ",")
}

fn decide(v: &V, dm: bool) -> V {
    let kind = text(&v["intent"]["t"]);
    let name = text(&v["name"]);
    let d = &v["def"];
    let label = text(&d["name"]);
    let combat = v["combat"] == true;
    let busy = v["busy"] == true;
    if kind.starts_with("dm.") {
        if !dm {
            return fail("Só o mestre pode fazer isso.");
        }
        if matches!(kind, "dm.lock" | "dm.takeOut" | "dm.look") {
            return stash(v, kind);
        }
        if v["exists"] != true || d.is_null() {
            return fail("?");
        }
        // moedas padrão: viram po na bolsa (do personagem ou do baú), até 9999 de uma vez
        if let Some(abbr) = d["coin"].as_str() {
            let qty = v["intent"]["qty"].as_f64().unwrap_or(1.);
            if qty.fract() != 0. || !(1. ..=9999.).contains(&qty) {
                return fail("Quantidade inválida (1 a 9999).");
            }
            let po = coins_to_po(qty, d["value"].as_f64().unwrap_or_default());
            // bolsa nova já somada e arredondada, para não acumular erro de vírgula
            let purse = coins_to_po(v["purse"].as_f64().unwrap_or_default() + po, 1.);
            let got = if abbr == "po" {
                format!("{} po", num(po))
            } else {
                format!("{} {abbr} ({} po)", num(qty), num(po))
            };
            return match kind {
                "dm.addItemToContainer" => object! {give:"box", coins:po, purse:purse},
                "dm.giveItem" => object! {give:"actor", coins:po, purse:purse, message:format!("{name} recebeu {got}.")},
                _ => fail("Ação inválida."),
            };
        }
        // quantidade: empilháveis viram uma pilha; os outros, cópias separadas
        let qty = v["intent"]["qty"].as_f64().unwrap_or(1.);
        if qty.fract() != 0. || !(1. ..=99.).contains(&qty) {
            return fail("Quantidade inválida (1 a 99).");
        }
        let qty = qty as u32;
        let stack = matches!(
            text(&d["type"]),
            "food" | "potion" | "ammo" | "treasure" | "misc"
        );
        let (copies, each) = if stack { (1, qty) } else { (qty, 1) };
        let amount = if qty > 1 {
            format!("{qty} × {label}")
        } else {
            label.to_owned()
        };
        return match kind {
            // o conteúdo do baú é segredo do mestre: sem mensagem no registro
            "dm.addItemToContainer" => object! {give:"box", copies:copies, each:each},
            "dm.giveItem" => {
                object! {give:"actor", copies:copies, each:each, message:format!("{name} recebeu {amount}.")}
            }
            _ => fail("Ação inválida."),
        };
    }
    if kind == "attuneDone" {
        if !dm || !busy {
            return fail("Nada em sintonização.");
        }
        if v["remaining"].as_f64().is_some_and(|ms| ms > 0.) {
            return fail("Ainda não terminou.");
        }
        return object! {finish:true};
    }
    if v["exists"] != true || !(dm || v["owned"] == true) {
        return fail("Inválido.");
    }
    match kind {
        "equip" | "unequip" | "swapHands" => equip(v, dm, kind),
        "openContainer" | "takeFromContainer" => loot(v, dm, kind == "openContainer"),
        "attuneCancel" => {
            if !busy {
                return fail("Nada em sintonização.");
            }
            object! {cancel:true,message:format!("{name} parou de se concentrar em {}.",d["name"].as_str().unwrap_or("o item"))}
        }
        _ if d.is_null() => fail("Item não encontrado."),
        "attune" | "unattune" => {
            // criatura do mestre não precisa do descanso; o resto da regra é igual
            if combat && v["instant"] != true {
                return fail("Sintonizar pede um descanso curto: não dá no meio do combate.");
            }
            if v["dead"] == true {
                return fail(&format!("{name} está morto."));
            }
            if kind == "attune" {
                if let Some(why) = v["block"].as_str() {
                    return fail(why);
                }
                object! {start:"bind"}
            } else {
                if v["attuned"] != true {
                    return fail(&format!("{name} não está sintonizado com {label}."));
                }
                if busy {
                    return fail(&format!("{name} já está concentrado em outro item."));
                }
                object! {start:"unbind"}
            }
        }
        "dropItem" => object! {drop:true,message:format!("{name} largou {label} no chão.")},
        "useItem" => {
            // caído ou sem ação não bebe sozinho: o mestre usa por ele (um aliado dá a poção)
            if v["able"] != true {
                return fail(&format!("{name} não pode usar itens agora."));
            }
            let potion = d["type"] == "potion";
            if !potion && d["type"] != "food" {
                return fail("Não dá para usar isso.");
            }
            let mut out = object! {consume:true};
            if combat {
                if v["turn"] != true {
                    return if dm {
                        fail(&format!("Não é a vez de {name}."))
                    } else {
                        fail("Não é o seu turno.")
                    };
                }
                let bonus = potion && v["potion"] != "action";
                let cost = if bonus { "bonus" } else { "action" };
                if v[cost] == true {
                    let who = if dm { name } else { "Você" };
                    let which = if bonus { "ação bônus" } else { "ação" };
                    return fail(&format!("{who} já usou a {which} neste turno."));
                }
                out["cost"] = cost.into();
            }
            if d["heal"].is_string() && (potion || v["foodHeals"] == true) {
                out["heal"] = d["heal"].clone();
            } else {
                out["message"] = format!("{name} consumiu {label}.").into();
            }
            out
        }
        _ => fail("Ação inválida."),
    }
}

#[no_mangle]
pub extern "C" fn gear(dm: bool) -> usize {
    transform(|raw| json::parse(raw).map_or_else(|_| fail("Ação inválida."), |v| decide(&v, dm)))
}

#[no_mangle]
pub extern "C" fn heal_hp(hp: f64, max: f64, amount: f64) -> f64 {
    (hp + amount).min(max)
}

// Prioridade das restrições compartilhada pelo menu e pela ação da mesa.
#[no_mangle]
pub extern "C" fn attune_reason(
    required: bool,
    bound: bool,
    busy: bool,
    count: usize,
    limit: usize,
    duplicate: bool,
    allowed: bool,
) -> u32 {
    if !required {
        1
    } else if bound {
        2
    } else if busy {
        3
    } else if count >= limit {
        4
    } else if duplicate {
        5
    } else if !allowed {
        6
    } else {
        0
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn failed_change_has_no_cost() {
        let input = object! {intent:object!{t:"equip"},exists:true,owned:true,
        def:object!{name:"Escudo",shield:true,slot:"offHand"}, combat:true,turn:true,action:true};
        let out = decide(&input, false);
        assert_eq!(out["error"], "Você já usou a ação neste turno.");
        assert!(!out.has_key("cost"));
        assert!(!out.has_key("equip"));
    }
    #[test]
    fn dm_gives_stacks_or_copies() {
        let potion = object! {intent:object!{t:"dm.giveItem",qty:3},exists:true,name:"Ana",
        def:object!{name:"Poção de Cura",type:"potion"}};
        let out = decide(&potion, true);
        assert_eq!(out["copies"], 1);
        assert_eq!(out["each"], 3);
        assert_eq!(out["message"], "Ana recebeu 3 × Poção de Cura.");
        let sword = object! {intent:object!{t:"dm.addItemToContainer",qty:2},exists:true,
        def:object!{name:"Espada Longa",type:"weapon"}};
        let out = decide(&sword, true);
        assert_eq!(out["give"], "box");
        assert_eq!(out["copies"], 2);
        assert_eq!(out["each"], 1);
        assert!(!out.has_key("message"));
        let bad = object! {intent:object!{t:"dm.giveItem",qty:0},exists:true,def:object!{name:"X",type:"misc"}};
        assert_eq!(decide(&bad, true)["error"], "Quantidade inválida (1 a 99).");
        assert_eq!(decide(&potion, false)["error"], "Só o mestre pode fazer isso.");
    }
    #[test]
    fn closed_chest_waits_for_the_animation() {
        let chest = |open: bool| object! {intent:object!{t:"openContainer",container:"b1"},exists:true,owned:true,name:"Ana",player:"p1",x:1,y:1,
        source:object!{name:"Baú",x:1,y:2,sameScene:true,kind:"chest",open:open,corpse:false,uids:json::array![]}};
        let out = decide(&chest(false), false);
        assert_eq!(out["event"]["wait"], crate::chestfx::REVEAL);
        assert_eq!(out["message"], "Ana abriu Baú.");
        assert_eq!(decide(&chest(true), false)["event"]["wait"], 0.);
    }
    #[test]
    fn a_lock_asks_for_tools_and_a_check() {
        let ask = |extra: V| {
            let mut v = object! {intent:object!{t:"openContainer",container:"b1"},exists:true,owned:true,name:"Ana",player:"p1",x:1,y:1,able:true,
            source:object!{name:"Armário",x:1,y:2,sameScene:true,kind:"movel",open:false,locked:true,dc:17,corpse:false,uids:json::array![]}};
            for (k, x) in extra.entries() {
                v[k] = x.clone();
            }
            v
        };
        assert!(decide(&ask(object! {}), false)["error"].as_str().unwrap().starts_with("Está trancado"));
        assert_eq!(decide(&ask(object! {tools:true}), false)["pick"], true);
        let miss = decide(&ask(object! {tools:true,rolled:16}), false);
        assert!(!miss.has_key("open") && !miss.has_key("event") && miss["message"].as_str().unwrap().contains("resiste"));
        let hit = decide(&ask(object! {tools:true,rolled:17}), false);
        assert!(hit["unlock"] == true && hit["open"] == true && hit["event"]["wait"] == 0);
        // chave e mestre dispensam o teste
        assert_eq!(decide(&ask(object! {key:true}), false)["open"], true);
        assert_eq!(decide(&ask(object! {}), true)["open"], true);
        // em combate gasta a ação, ou a ação bônus de quem tem Mãos Rápidas
        let fight = |more: V| {
            let mut e = object! {tools:true,rolled:20,combat:true,turn:true};
            for (k, x) in more.entries() {
                e[k] = x.clone();
            }
            decide(&ask(e), false)
        };
        assert_eq!(fight(object! {})["cost"], "action");
        assert_eq!(fight(object! {quick:true,action:true})["cost"], "bonus");
        assert!(fight(object! {action:true}).has_key("error"));
        assert!(fight(object! {turn:false}).has_key("error"));
        // o mestre tranca, esvazia e olha sem personagem
        let dm = |i: V| decide(&object! {intent:i,exists:true,source:object!{uids:json::array!["a","b"]}}, true);
        assert_eq!(dm(object! {t:"dm.lock",on:true})["dc"], 15);
        assert!(dm(object! {t:"dm.lock",on:true,dc:40}).has_key("error"));
        assert_eq!(dm(object! {t:"dm.takeOut",itemUid:"b"})["discard"], json::array![1]);
        assert_eq!(dm(object! {t:"dm.look",container:"b1"})["event"]["to"], "dm");
    }
    #[test]
    fn loot_needs_same_scene_open_chest_and_lootable_corpse() {
        let take = |source: V, lootable: bool| object! {intent:object!{t:"takeFromContainer",container:"b1",itemUid:"all"},exists:true,owned:true,
        name:"Ana",player:"p1",x:1,y:1,lootable:lootable,source:source};
        let chest = |open: bool, locked: bool, same: bool| object! {name:"Baú",x:1,y:2,sameScene:same,kind:"chest",open:open,locked:locked,corpse:false,gold:5,uids:json::array!["a"]};
        assert_eq!(decide(&take(chest(false, true, true), true), false)["error"], "Está trancado.");
        assert_eq!(decide(&take(chest(false, false, true), true), false)["error"], "Abra primeiro.");
        assert_eq!(decide(&take(chest(true, false, false), true), false)["error"], "Não há nada aqui.");
        assert!(!decide(&take(chest(true, true, true), true), false).has_key("error"));
        // o mestre pega de baú fechado, mas nunca de outra cena
        assert!(!decide(&take(chest(false, true, true), true), true).has_key("error"));
        assert_eq!(decide(&take(chest(true, false, false), true), true)["error"], "Não há nada aqui.");
        let corpse = object! {name:"Lobo",x:1,y:2,sameScene:true,corpse:true,dead:true,gold:0,uids:json::array!["a"]};
        assert_eq!(decide(&take(corpse.clone(), false), false)["error"], "Não dá para saquear isso.");
        assert!(!decide(&take(corpse, true), false).has_key("error"));
    }
    #[test]
    fn dm_gives_coins_into_the_purse() {
        let sp = object! {intent:object!{t:"dm.giveItem",qty:35},exists:true,name:"Ana",purse:0.2,
        def:object!{name:"Peça de Prata",type:"treasure",coin:"pp",value:0.1}};
        let out = decide(&sp, true);
        assert_eq!(out["give"], "actor");
        assert_eq!(out["coins"], 3.5);
        assert_eq!(out["message"], "Ana recebeu 35 pp (3,5 po).");
        assert_eq!(out["purse"], 3.7);
        let gp = object! {intent:object!{t:"dm.addItemToContainer",qty:250},exists:true,
        def:object!{name:"Peça de Ouro",type:"treasure",coin:"po",value:1}};
        let out = decide(&gp, true);
        assert_eq!(out["coins"], 250.);
        assert!(!out.has_key("message"));
        let cp = object! {intent:object!{t:"dm.giveItem",qty:7},exists:true,name:"Ana",
        def:object!{name:"Peça de Cobre",type:"treasure",coin:"pc",value:0.01}};
        assert_eq!(decide(&cp, true)["coins"], 0.07);
        let big = object! {intent:object!{t:"dm.giveItem",qty:10000},exists:true,def:object!{coin:"po",value:1}};
        assert_eq!(decide(&big, true)["error"], "Quantidade inválida (1 a 9999).");
    }
    #[test]
    fn creatures_of_the_master_skip_only_the_rest() {
        let mut input = object! {intent:object!{t:"attune"},exists:true,owned:true,found:true,name:"Strahd",
            def:object!{name:"Espada Solar",attune:true},combat:true,instant:true};
        assert_eq!(decide(&input, true)["start"], "bind");
        input["block"] = "limite".into();
        assert_eq!(decide(&input, true)["error"], "limite");
        input["instant"] = false.into();
        assert!(decide(&input, true)["error"].as_str().unwrap().contains("descanso curto"));
    }
    #[test]
    fn only_one_copy() {
        assert_eq!(attune_reason(true, false, false, 1, 3, true, true), 5);
        assert_eq!(attune_reason(true, false, true, 3, 3, true, false), 3);
    }
}
