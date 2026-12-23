use crate::session::transform;
use json::{object, JsonValue as V};

fn meters(s: &str) -> Option<u32> {
    for (i, _) in s.match_indices('m') {
        let head = s[..i].trim_end();
        let number = head
            .rsplit(|c: char| !c.is_ascii_digit() && c != ',')
            .next()?;
        if let Ok(value) = number.replace(',', ".").parse::<f64>() {
            return Some((value / 1.5).round().max(1.) as u32);
        }
    }
    None
}
fn target_count(desc: &str) -> u32 {
    for (i, prefix) in desc.match_indices("até ") {
        let rest = &desc[i + prefix.len()..];
        if let Some((word, _)) = rest.split_once(" criaturas") {
            let n = match word {
                "uma" => 1,
                "duas" => 2,
                "três" => 3,
                "quatro" => 4,
                "cinco" => 5,
                "seis" => 6,
                "dez" => 10,
                "doze" => 12,
                _ => match word.parse::<u32>() {
                    Ok(n) => n,
                    Err(_) => continue,
                },
            };
            return n;
        }
    }
    1
}

/// Dados a mais do espaço maior: (quantidade, faces, a cada quantos níveis). O texto diz "+1d6 por nível
/// acima do 3º", "+1d8 por nível do espaço acima do 1º" ou "a cada dois níveis do espaço acima do 2º".
fn extra_dice(higher: &str) -> Option<(u32, u32, u32)> {
    for sentence in higher.split(['.', ';']) {
        let step = if sentence.contains("a cada dois níveis") {
            2
        } else if sentence.contains("por nível acima") || sentence.contains("por nível do espaço acima") {
            1
        } else {
            continue;
        };
        for word in sentence.split_whitespace() {
            let Some((n, f)) = word.trim_start_matches('+').split_once('d') else { continue };
            if let (Ok(n), Ok(f)) = (n.parse(), f.parse()) {
                return Some((n, f, step));
            }
        }
    }
    None
}

/// Cura fixa a mais por nível ("+10 PV por nível acima do 6º").
fn extra_flat(higher: &str) -> u32 {
    higher
        .split_once(" pv por nível acima")
        .and_then(|(head, _)| head.rsplit('+').next()?.trim().parse().ok())
        .unwrap_or(0)
}

fn scale(expr: &str, tier: u32, gain: Option<(u32, u32, u32)>, levels: u32) -> String {
    let gain = gain.map(|(n, f, step)| (n * (levels / step), f));
    let levels = gain.map_or(0, |(n, _)| n);
    if tier == 1 && levels == 0 {
        return expr.into();
    }
    let mut pending = gain.filter(|_| levels > 0);
    let mut out = String::new();
    let mut chars = expr.chars().peekable();
    while let Some(c) = chars.peek().copied() {
        if !c.is_ascii_digit() {
            out.push(c);
            chars.next();
            continue;
        }
        let mut num = String::new();
        while let Some(v) = chars.next_if(|v| v.is_ascii_digit()) {
            num.push(v);
        }
        let mut n = num.parse::<u32>().unwrap_or(0) * tier;
        if chars.next_if_eq(&'d').is_some() {
            let mut face = String::new();
            while let Some(v) = chars.next_if(|v| v.is_ascii_digit()) {
                face.push(v);
            }
            if let Some((extra, f)) = pending {
                if face == f.to_string() {
                    n += extra;
                    pending = None;
                }
            }
            out.push_str(&format!("{n}d{face}"));
        } else if out.ends_with(['+', '-']) {
            out.push_str(&n.to_string());
        } else {
            out.push_str(&num);
        }
    }
    if let Some((extra, f)) = pending {
        out.push_str(&format!("+{extra}d{f}"));
    }
    out
}

// O catálogo e as exceções da campanha são carregados uma só vez por magia.
// A saída inclui valores para os nove círculos e os quatro graus de truque.
fn profile(v: &V) -> V {
    let field = |k: &str| v[k].as_str().unwrap_or("");
    let level = v["level"].as_u32().unwrap_or(0);
    let range = field("range").to_lowercase();
    let self_cast = range.starts_with("pessoal");
    let attack = !field("attack").is_empty();
    let sq = v["rangeSq"].as_u32().filter(|n| *n > 0);
    let tp = v["teleport"].as_u32().filter(|n| *n > 0);
    let reach = if let Some(n) = tp {
        n
    } else if range.starts_with("toque") {
        1
    } else if self_cast && attack {
        sq.unwrap_or(if field("attack") == "melee" { 1 } else { 6 })
    } else if self_cast {
        0
    } else if [
        "visão",
        "visao",
        "ilimitad",
        "quilometro",
        "quilômetro",
        "especial",
    ]
    .iter()
    .any(|s| range.contains(s))
    {
        999
    } else {
        sq.or_else(|| meters(&range)).unwrap_or(1)
    };
    let src = v["area"].as_str().or_else(|| {
        if self_cast {
            range.split_once('(')?.1.split_once(')').map(|v| v.0)
        } else {
            None
        }
    });
    let mut area = V::Null;
    let mut centered = false;
    if let Some(text) = src {
        let text = text.to_lowercase();
        if let Some(size) = meters(&text) {
            let shape = if text.contains("cone") {
                "cone"
            } else if text.contains("linha") {
                "line"
            } else if text.contains("cubo") || text.contains("quadrado") {
                "cube"
            } else {
                "sphere"
            };
            let from_self = self_cast || matches!(shape, "line" | "cone");
            centered = from_self && shape == "sphere";
            area = object! {shape:shape,size:size,fromSelf:from_self};
        }
    }
    let time = field("castingTime").to_lowercase();
    let time = if time.contains("bônus") {
        "bonus"
    } else if time.contains("reação") {
        "reaction"
    } else if time.starts_with("1 ação") {
        "action"
    } else {
        "long"
    };
    let desc = field("desc").to_lowercase();
    let next = ["próximo", "seu próximo", "o próximo"]
        .iter()
        .any(|s| desc.starts_with(s));
    let id = field("id");
    // pessoal, sem área e com resistência (Vidência, Detectar Pensamentos): quem testa é outra criatura, depois
    let deferred = self_cast && area.is_null() && id != "contact_other_plane";
    let kind = if id == "light" {
        "light"
    } else if tp.is_some() {
        "teleport"
    } else if v["buff"] == true {
        "buff"
    } else if v["effect"] == true {
        "effect"
    } else if next {
        "utility"
    } else if attack {
        "attack"
    } else if v["auto"] == true {
        "auto"
    } else if !field("save").is_empty() && !deferred {
        "save"
    } else if !matches!(field("heal"), "" | "1") {
        "heal"
    } else {
        "utility"
    };
    let mode = match kind {
        "teleport" => "cell",
        "attack" => "creature",
        "effect" if field("special") != "pool" => {
            if field("on") == "self" {
                "self"
            } else {
                "creature"
            }
        }
        _ if !area.is_null() => {
            if centered {
                "self"
            } else {
                "area"
            }
        }
        "light" => "self",
        _ if self_cast => "self",
        "utility" => "none",
        "buff" if v["buffSelf"] == true => "self",
        _ => "creature",
    };
    let duration = field("duration").to_lowercase();
    let count = duration
        .split(|c: char| !c.is_ascii_digit())
        .find_map(|s| s.parse::<u32>().ok())
        .unwrap_or(1);
    let ttl = if duration.contains("rodada") {
        // o turno em que se conjura não conta: "1 rodada" vai até o fim do próximo turno
        Some(count + 1)
    } else if duration.contains("minuto") {
        Some(count * 10)
    } else {
        None
    };
    let higher = field("higher").to_lowercase();
    let extra = extra_dice(&higher);
    let flat = extra_flat(&higher);
    let more = higher.split('+').skip(1).any(|t| {
        ["alvo", "criatura", "humanoide", "besta", "salto"]
            .iter()
            .any(|w| t.trim_start().starts_with(&format!("1 {w} por nível")))
    });
    let base = match id {
        "acid_splash" => 2,
        // um alvo e até três saltos
        "chain_lightning" => 4,
        // quantas criaturas o conjurador quiser
        "mass_heal" | "divine_word" | "compulsion" | "enthrall" => 99,
        _ => target_count(&desc),
    };
    // raios separados, cada um com a própria jogada de ataque
    let rays: Vec<u32> = (0u32..=9)
        .map(|i| match id {
            "eldritch_blast" => (i + 1).min(4),
            "scorching_ray" => 3 + i.saturating_sub(level),
            _ => 1,
        })
        .collect();
    let targets: Vec<u32> = (0u32..=9)
        .map(|i| {
            if id == "magic_missile" {
                3 + i.saturating_sub(1)
            } else if id == "scorching_ray" {
                rays[i as usize]
            } else if id == "eldritch_blast" {
                4
            } else if more {
                base + i.saturating_sub(level)
            } else {
                base
            }
        })
        .collect();
    let progression = |key: &str| -> V {
        if field(key).is_empty() {
            return V::Null;
        }
        let cantrip = level == 0 && key == "damage";
        let values: Vec<_> = (0u32..=if cantrip { 3 } else { 9 })
            .map(|i| {
                if cantrip {
                    scale(field(key), if id == "eldritch_blast" { 1 } else { i + 1 }, None, 0)
                } else if key == "heal" && flat > 0 {
                    let base = field(key).parse::<u32>().unwrap_or(0);
                    (base + flat * i.saturating_sub(level)).to_string()
                } else {
                    scale(field(key), 1, extra, i.saturating_sub(level))
                }
            })
            .collect();
        values.into()
    };
    object! {time:time,range:reach,kind:kind,mode:mode,area:area,ttl:ttl,targets:targets,rays:rays,damage:progression("damage"),heal:progression("heal"),
    friendly:matches!(kind,"heal"|"buff")||kind=="effect"&&matches!(field("on"),"ally"|"self"),
    adds:desc.contains("modificador de conjuração")||desc.contains("mod. de conjuração")}
}

#[no_mangle]
pub extern "C" fn spell_profile() -> usize {
    transform(|raw| json::parse(raw).map_or(V::Null, |v| profile(&v)))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn first_increase_applies_to_primary_damage() {
        let gain = extra_dice("+2d8 no soco e +2d6 no esmagar por nível acima do 5º.");
        assert_eq!(scale("4d8", 1, gain, 2), "8d8");
        assert_eq!(scale("3d4+3", 3, None, 0), "9d4+9");
        assert_eq!(scale("1d10", 1, Some((1, 6, 1)), 2), "1d10+2d6");
    }
    #[test]
    fn slot_wording_scales() {
        let gain = extra_dice("+1d8 de cura por nível do espaço acima do 1º.");
        assert_eq!(scale("1d8", 1, gain, 2), "3d8");
        let gain = extra_dice("+1d8 de dano a cada dois níveis do espaço acima do 2º.");
        assert_eq!(scale("1d8", 1, gain, 3), "2d8");
        assert_eq!(extra_flat("+10 pv por nível acima do 6º."), 10);
    }
}
