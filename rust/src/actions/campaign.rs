use super::{fail, toast, transform, V};
use json::object;

fn name(c: &V) -> &str {
    c["name"].as_str().unwrap_or("?")
}
fn value(n: &V) -> f64 {
    n.as_f64().unwrap_or_default()
}

// Grupo na ordem da seleção, inclusive se uma ficha for citada duas vezes.
fn group(input: &V, kind: &str) -> V {
    let intent = &input["intent"];
    let mut actors = input["actors"].clone();
    let mut names = Vec::new();
    let mut steps = Vec::new();
    let delta = value(&intent["delta"]);
    let on = intent["on"] == true;
    let long = intent["kind"] == "long";
    for id in intent["ids"].members().filter_map(V::as_str) {
        if !actors.has_key(id) {
            continue;
        }
        let actor = &mut actors[id];
        let mut step = object! {id:id};
        match kind {
            "dm.rest" => {
                if actor["dead"] == true {
                    continue;
                }
                names.push(name(actor).to_owned());
                step["rest"] = if long { "long" } else { "short" }.into();
                if long && actor["inMist"] != true && value(&actor["exhaustion"]) > 0. {
                    let next = value(&actor["exhaustion"]) - 1.;
                    step["exhaustion"] = next.into();
                    actor["exhaustion"] = next.into();
                }
            }
            "dm.mist" => {
                names.push(name(actor).to_owned());
                step["inMist"] = on.into();
            }
            _ => {
                let key = if kind == "dm.stress" {
                    "stress"
                } else {
                    "exhaustion"
                };
                let mut next = (value(&actor[key]) + delta).max(0.);
                if key == "exhaustion" {
                    next = next.min(6.);
                }
                actor[key] = next.into();
                step[key] = next.into();
                names.push(format!("{} ({next})", name(actor)));
            }
        }
        steps.push(step);
    }
    if names.is_empty() {
        return fail(if kind == "dm.rest" {
            "Ninguém para descansar."
        } else {
            "Ninguém selecionado."
        });
    }
    let list = names.join(", ");
    let mut out = object! {steps:steps};
    out["message"]=match kind {
        "dm.rest"=>{
            let mut event=toast("all",if long {"Descanso longo"}else{"Descanso curto"});
            event["tone"]="good".into();
            out["event"]=event;
            if long {format!("🌙 Descanso longo: {list} recuperam todos os PV, espaços de magia e habilidades.")}
            else {format!("☕ Descanso curto: {list} recuperam o fôlego, os usos de descanso curto e gastam dados de vida.")}
        }
        "dm.stress" if delta>0. =>format!("😰 Estresse sobe: {list}."),
        "dm.stress"=>format!("😌 Estresse desce: {list}."),
        "dm.exhaustion"=>format!("Exaustão: {list}."),
        _ if on=>format!("🌫 Na névoa: {list}. No começo de cada turno, Constituição CD 20 ou exaustão."),
        _=>format!("🌫 Fora da névoa: {list}.")
    }.into();
    out
}

fn decide(input: &V, dm: bool) -> V {
    let i = &input["intent"];
    let kind = i["t"].as_str().unwrap_or_default();
    if !dm && kind.starts_with("dm.") {
        return fail("Só o mestre pode fazer isso.");
    }
    let c = &input["actor"];
    let who = name(c);
    let owned = dm || input["owned"] == true;
    match kind {
        "dm.stress" | "dm.exhaustion" | "dm.mist" | "dm.rest" => group(input, kind),
        "dm.endCombat" => {
            object! {end:true,combat:"Fim do combate.", event:toast("all","Fim do combate")}
        }
        "dm.resolveDecision" => {
            let d = &input["decision"];
            if d.is_null() {
                return object! {};
            }
            if i["action"] == "combat" {
                object! {resolve:true,hostile:true,event:object!{k:"combatPrompt",to:"dm",
                ids:vec![d["thiefId"].clone(),d["victimId"].clone()]}}
            } else {
                object! {resolve:true,secret:format!("[mestre] {who} deixou passar.")}
            }
        }
        "dm.curse" => {
            if c.is_null() {
                return fail("Criatura não encontrada.");
            }
            let curse = &i["curse"];
            if curse.is_object() {
                let title = name(curse);
                let burden = curse["burden"].as_str().unwrap_or_default();
                object! {addCurse:true,secret:format!("[mestre] Maldição em {who}: {title} — {burden}."),
                combat:format!("☠ {who} foi amaldiçoado: {title}.")}
            } else if let Some(gone) = input["removed"].as_str() {
                object! {removeCurse:true,combat:format!("✧ A maldição {gone} deixa {who}.")}
            } else {
                object! {}
            }
        }
        "dm.assign" if !c.is_null() => object! {assign:true},
        "dm.heal" if !c.is_null() => {
            let amount = value(&i["amount"]);
            let hp = value(&c["hp"]);
            let max = value(&c["maxHp"]);
            // o registro é público: de companheiro sai só a mudança, sem quanto resta
            let left = |next: f64| if c["side"] == true && c["pc"] != true { String::new() } else { format!(" ({next}/{max})") };
            if amount < 0. {
                if c["dead"] == true {
                    return fail("Já está morto.");
                }
                let next = (hp + amount).max(0.);
                // a vida dos monstros fica só com o mestre
                let key = if c["side"] == true { "message" } else { "secret" };
                let mut out = object! {damage:-amount};
                out[key] = format!("{who}: {amount} PV{}.", left(next)).into();
                out
            } else {
                let next = (hp + amount).min(max);
                let mut out = object! {health:next,revive:next>0.};
                let key = if c["side"] == true { "message" } else { "secret" };
                out[key] = format!("{who}: +{amount} PV{}.", left(next)).into();
                // número verde na tela
                if next > hp {
                    out["event"] = object! {k:"heal",id:i["id"].clone(),amount:next-hp};
                }
                out
            }
        }
        "carryAspect" => {
            if !owned || c.is_null() {
                return fail("Inválido.");
            }
            let eligible = c["classes"].members().any(|k| {
                k["id"] == "barbarian" && k["sub"] == "totem_warrior" && value(&k["level"]) >= 6.
            });
            if !eligible {
                return fail(
                    "Só o bárbaro do Guerreiro Totêmico de 6º nível tem o Aspecto da Besta.",
                );
            }
            let on = i["on"] == true;
            let text = if on {
                "escolheu o Urso no Aspecto da Besta: capacidade de carga dobrada"
            } else {
                "não usa o Aspecto do Urso"
            };
            object! {bear:on,message:format!("{who} {text}.")}
        }
        "light" => {
            if !owned || c.is_null() {
                return fail("Criatura inválida.");
            }
            if c["dead"] == true {
                return fail(&format!("{who} está morto."));
            }
            if i["source"].is_null() {
                if let Some(old) = input["old"].as_str() {
                    return object! {light:true,message:format!("{who} apaga {old}.")};
                }
                return object! {};
            }
            let l = &input["source"];
            if l.is_null() {
                return fail("Fonte de luz desconhecida.");
            }
            if l["handsReserved"] == true {
                return fail("Guarde a arma de duas mãos para segurar a luz.");
            }
            if !dm && l["available"] != true {
                if let Some(item) = l["item"].as_str() {
                    return fail(&format!("{who} não tem {item}."));
                }
                return fail(&format!("{who} não conhece o truque {}.", name(l)));
            }
            let bright = l["bright"].as_str().unwrap_or_default();
            let dim = l["dim"].as_str().unwrap_or_default();
            object! {light:true,message:format!("{who} acende {}: luz plena em {bright} m e penumbra por mais {dim} m.",name(l).to_lowercase())}
        }
        _ => fail("?"),
    }
}

#[no_mangle]
pub extern "C" fn campaign(dm: bool) -> usize {
    transform(|raw| json::parse(raw).map_or_else(|_| fail("Ação inválida."), |v| decide(&v, dm)))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn exhaustion_caps_and_permission() {
        let v = object! {intent:object!{t:"dm.exhaustion",ids:json::array!["a","a"],delta:1},
        actors:object!{a:object!{name:"Z",exhaustion:5}}};
        assert!(decide(&v, false).has_key("error"));
        assert_eq!(decide(&v, true)["message"], "Exaustão: Z (6), Z (6).");
    }
}

// Converte as amostras do mesmo gerador em índices sem reposição. A posição
// relativa das cartas restantes é importante para repetir uma leitura.
#[no_mangle]
pub extern "C" fn draw_cards(size: usize) {
    crate::board::buffer(|draws| {
        let mut deck: Vec<_> = (0..size).collect();
        for draw in draws {
            if deck.is_empty() {
                break;
            }
            let idx = ((*draw * deck.len() as f64) as usize).min(deck.len() - 1);
            *draw = deck.remove(idx) as f64;
        }
    });
}
