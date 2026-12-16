use super::{fail, transform, V};
use json::object;

fn n(v: &V) -> i32 {
    v.as_i32().unwrap_or_default()
}

fn value(v: &V) -> f64 {
    v.as_f64().unwrap_or_default()
}

// O anfitrião só fornece o dado depois da validação. Uma recusa não pode
// consumir entropia, o turno ou uma utilização da habilidade.
fn decide(v: &V, dm: bool) -> V {
    let id = v["id"].as_str().unwrap_or_default();
    let who = v["name"].as_str().unwrap_or_default();
    let act = v["act"].as_str().unwrap_or_default();
    if act == "fear" {
        if !dm {
            return fail("Só o mestre pode fazer isso.");
        }
        if v["immune"] == true {
            return object! {summary:format!("{who} é imune")};
        }
        let dc = value(&v["dc"]);
        let face = value(&v["face"]);
        let b = value(&v["wis"]) - value(&v["stress"]);
        let total = face + b;
        let failed = total < dc;
        let status = if failed { "amedrontado" } else { "resiste" };
        let mut out = object! {
            summary:format!("{who} {face}{b:+} = {total} ({status})"), gift:face==1.,
            event:object!{k:"dice", to:if v["to"]=="dm" {"dm"} else {"all"},who:who,id:id,
                label:format!("Medo (Sabedoria CD {dc})"),value:total,detail:format!("d20 {face} {b:+}"),
                faces:json::array![object!{sides:20,value:face,dropped:false}],mod:b,vs:dc,vsLabel:"CD",
                tone:if failed {"bad"} else {"good"}}
        };
        if failed {
            out["effect"] =
                object! {spell:"fear",name:"Medo",by:id,cond:"amedrontado",ttlOwnEnds:1};
        }
        return out;
    }
    if id.is_empty() || (!dm && v["owned"] != true) {
        return fail("Você não controla essa criatura.");
    }
    if v["unable"] == true {
        return fail(&format!("{who} não pode agir agora."));
    }
    let fight = v["fight"] == true;
    let label = match act {
        "dash" => "Disparada",
        "disengage" => "Desengajar",
        "dodge" => "Esquivar",
        "hide" | "dread" | "secondWind" => "",
        _ => return fail("Ação inválida."),
    };
    if !fight && !label.is_empty() {
        return fail(&format!("{label} só serve no combate."));
    }
    let bonus = v["bonus"] == true || matches!(act, "dread" | "secondWind");
    let mut level = 0;
    match act {
        "dread" => {
            level = n(&v["undead"]);
            if level == 0 {
                return fail("Só o bruxo do patrono Morto-vivo tem a Forma do Pavor.");
            }
            if n(&v["dread"]) >= n(&v["prof"]) {
                return fail("Forma do Pavor sem usos: volta no descanso longo.");
            }
        }
        "secondWind" => {
            level = n(&v["fighter"]);
            if level < 1 {
                return fail("Só guerreiros têm Retomar o Fôlego.");
            }
            if n(&v["wind"]) >= 1 {
                return fail("Retomar o Fôlego já foi usado: volta num descanso curto ou longo.");
            }
        }
        _ if bonus
            && !(n(&v["rogue"]) >= 2 && act != "dodge"
                || act == "disengage" && v["free"] == true) =>
        {
            return fail(
                "Você não tem uma ação bônus para isso (Ação Ardilosa é do ladino de 2º nível).",
            )
        }
        _ => {}
    }
    let mut out = object! {};
    if fight {
        if v["turn"] != true {
            return if dm {
                fail(&format!("Não é a vez de {who}."))
            } else {
                fail("Não é o seu turno.")
            };
        }
        let (cost, used) = if bonus {
            ("bonus", "bonusUsed")
        } else {
            ("action", "actionUsed")
        };
        if v[used] == true {
            let actor = if dm { who } else { "Você" };
            let suffix = if bonus { " bônus" } else { "" };
            return fail(&format!("{actor} já usou a ação{suffix} neste turno."));
        }
        out["cost"] = cost.into();
    }
    let how = if bonus { " (ação bônus)" } else { "" };
    let msg = match act {
        "dash" => {
            let speed = v["speed"].as_f64().unwrap_or_default();
            out["dash"] = (speed + v["dash"].as_f64().unwrap_or_default()).into();
            let meters = (speed * 0.3).round();
            format!("{who} usa Disparada{how}: +{meters} m de deslocamento neste turno.")
        }
        "disengage" => {
            out["disengage"] = true.into();
            format!("{who} usa Desengajar{how}: sai de perto dos inimigos sem provocar ataques de oportunidade.")
        }
        "dodge" => {
            out["effect"] = object! {spell:"dodge",name:"Esquivar",by:id,dodge:true,cond:"esquivando",ttlStart:true};
            format!("{who} se esquiva: ataques contra ele têm desvantagem até o próximo turno.")
        }
        "hide" => {
            if v["face"].is_null() {
                return object! {d20:true};
            }
            let face = value(&v["face"]);
            let b = value(&v["stealth"]);
            let total = face + b;
            out["secret"] =
                format!("{who} tenta se esconder{how}: Furtividade {face}{b:+} = {total}.").into();
            if v["to"] != "dm" {
                out["copy"] =
                    format!("[mestre] {who} tenta se esconder: Furtividade {total}.").into();
            }
            out["event"] = object! {k:"dice",to:v["to"].clone(),who:who,id:id,label:"Furtividade (Esconder)",
            value:total,detail:format!("d20 {face} {b:+}"),mod:b,
            faces:json::array![object!{sides:20,value:face,dropped:false}]};
            return out;
        }
        _ => {
            let roll = &v["roll"];
            if roll.is_null() {
                return object! {expr:format!("1d10+{level}")};
            }
            let amount = n(&roll["total"]);
            let text = roll["text"].as_str().unwrap_or_default();
            let dread = act == "dread";
            out["event"] = object! {k:"dice",to:"all",who:who,id:id,value:amount,
            label:if dread {"Forma do Pavor: PV temporários"} else {"Retomar o Fôlego"},
            detail:text,tone:"good",faces:roll["dice"].clone(),mod:level,outcome:"heal"};
            if dread {
                let count = n(&v["dread"]) + 1;
                out["dread"] = count.into();
                if (amount as f64) > value(&v["temp"]) {
                    out["temp"] = amount.into();
                }
                out["effect"] = object! {spell:"dread",name:"Forma do Pavor",by:id,dread:true,cond:"forma do pavor",ttlEnds:10};
                let left = n(&v["prof"]) - count;
                format!("💀 {who} assume a Forma do Pavor (1 minuto): {amount} PV temporários ({text}), imune a medo e, uma vez por turno, quem for atingido testa Sabedoria ou fica amedrontado. ({left} uso(s) até o descanso longo.)")
            } else {
                let hp = v["hp"].as_f64().unwrap_or_default();
                let next = (hp + amount as f64).min(v["max"].as_f64().unwrap_or_default());
                out["hp"] = next.into();
                format!(
                    "{who} usa Retomar o Fôlego e recupera {} PV ({text}).",
                    next - hp
                )
            }
        }
    };
    out["message"] = msg.into();
    out
}

#[no_mangle]
pub extern "C" fn ability(dm: bool) -> usize {
    transform(|raw| json::parse(raw).map_or_else(|_| fail("Ação inválida."), |v| decide(&v, dm)))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn wait_for_valid_turn_before_drawing() {
        let mut v = object! {act:"hide",id:"a",name:"Ana",owned:true,fight:true};
        assert_eq!(decide(&v, false)["error"], "Não é o seu turno.");
        v["turn"] = true.into();
        assert_eq!(decide(&v, false)["d20"], true);
        v["actionUsed"] = true.into();
        assert!(decide(&v, false).has_key("error"));
    }
}
