use crate::{board::buffer, session::transform};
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

fn extra_dice(higher: &str) -> Option<(u32, u32)> {
    for (i, _) in higher.match_indices('+') {
        let part = &higher[i + 1..];
        let line = part.trim_start().split(['.', ';']).next()?;
        if !line.contains("por nível acima") {
            continue;
        }
        if let Some((n, rest)) = line.split_once('d') {
            let faces = rest.split(|c: char| !c.is_ascii_digit()).next()?;
            if let (Ok(n), Ok(f)) = (n.parse(), faces.parse()) {
                return Some((n, f));
            }
        }
    }
    None
}

fn scale(expr: &str, tier: u32, gain: Option<(u32, u32)>, levels: u32) -> String {
    if tier == 1 && (gain.is_none() || levels == 0) {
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
                    n += extra * levels;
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
        out.push_str(&format!("+{}d{f}", extra * levels));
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
            } else if text.contains("cubo") {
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
    let kind = if field("id") == "light" {
        "light"
    } else if tp.is_some() {
        "teleport"
    } else if v["buff"] == true {
        "buff"
    } else if v["effect"] == true {
        "effect"
    } else if next {
        "utility"
    } else if attack && !field("damage").is_empty() {
        "attack"
    } else if !field("save").is_empty() {
        "save"
    } else if !matches!(field("heal"), "" | "1") {
        "heal"
    } else if !field("damage").is_empty() && !attack && v["auto"] == true {
        "auto"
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
        Some(count)
    } else if duration.contains("minuto") {
        Some(count * 10)
    } else {
        None
    };
    let higher = field("higher").to_lowercase();
    let extra = extra_dice(&higher);
    let more = higher.split('+').skip(1).any(|t| {
        t.trim_start().starts_with("1 alvo por nível")
            || t.trim_start().starts_with("1 criatura por nível")
    });
    let base = target_count(&desc);
    let targets: Vec<u32> = (0u32..=9)
        .map(|i| {
            if field("id") == "magic_missile" {
                3 + i.saturating_sub(1)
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
                    scale(field(key), i + 1, None, 0)
                } else {
                    scale(field(key), 1, extra, i.saturating_sub(level))
                }
            })
            .collect();
        values.into()
    };
    object! {time:time,range:reach,kind:kind,mode:mode,area:area,ttl:ttl,targets:targets,damage:progression("damage"),heal:progression("heal"),
    friendly:matches!(kind,"heal"|"buff")||kind=="effect"&&matches!(field("on"),"ally"|"self"),
    adds:desc.contains("modificador de conjuração")||desc.contains("mod. de conjuração")}
}

#[no_mangle]
pub extern "C" fn spell_profile() -> usize {
    transform(|raw| json::parse(raw).map_or(V::Null, |v| profile(&v)))
}

#[no_mangle]
pub extern "C" fn notebook_spell_area(
    shape: u32,
    size: f64,
    from_self: bool,
    x: f64,
    y: f64,
    tx: f64,
    ty: f64,
) {
    let (dx, dy) = (tx - x, ty - y);
    let hyp = dx.hypot(dy);
    let length = if hyp == 0. { 1. } else { hyp };
    let (ux, uy) = (dx / length, dy / length);
    buffer(|data| {
        for row in data.chunks_exact_mut(3) {
            let (ox, oy) = (row[0] - x, row[1] - y);
            let along = ox * ux + oy * uy;
            let side = (-ox * uy + oy * ux).abs();
            let dist = (row[0] - tx).abs().max((row[1] - ty).abs());
            let hit = match shape {
                0 => {
                    if from_self {
                        ox.abs().max(oy.abs()) <= size
                    } else {
                        dist <= size
                    }
                }
                1 if !from_self => dist <= (size / 2.).floor(),
                1 => along > 0. && along <= size + 0.5 && side <= size / 2. + 0.5,
                2 => {
                    let d = ox.hypot(oy);
                    d > 0.
                        && d <= size + 0.5
                        && along / d >= std::f64::consts::FRAC_PI_6.cos() - 0.02
                }
                _ => along > 0. && along <= size + 0.5 && side <= 0.75,
            };
            row[2] = (hit && !(from_self && row[2] != 0.)) as u8 as f64;
        }
    });
}

// Resultado da reserva, sem gastar nada antes de validar o alvo.
// 0 sem espaço, 1 truque, 2 uso grátis, 3 espaço comum, 4 magia de pacto.
#[no_mangle]
pub extern "C" fn spell_resource(
    base: u32,
    requested: f64,
    free: f64,
    normal: f64,
    spent: f64,
    pact: f64,
    pact_spent: f64,
) -> u32 {
    if base == 0 {
        1
    } else if free > 0. && (requested == 0. || requested == base as f64) {
        2
    } else if normal > 0. && normal > spent {
        3
    } else if pact > 0. && pact > pact_spent {
        4
    } else {
        0
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn first_increase_applies_to_primary_damage() {
        let gain = extra_dice("+2d8 no soco e +2d6 no esmagar por nível acima do 5º.");
        assert_eq!(scale("4d8", 1, gain, 2), "8d8");
        assert_eq!(scale("3d4+3", 3, None, 0), "9d4+9");
        assert_eq!(scale("1d10", 1, Some((1, 6)), 2), "1d10+2d6");
    }

    #[test]
    fn resource_order() {
        assert_eq!(spell_resource(0, 0., 0., 0., 0., 0., 0.), 1);
        assert_eq!(spell_resource(1, 0., 1., 2., 1., 2., 0.), 2);
        assert_eq!(spell_resource(1, 2., 1., 2., 1., 2., 0.), 3);
        assert_eq!(spell_resource(1, 2., 1., 2., 2., 2., 0.), 4);
        assert_eq!(spell_resource(1, 2., 1., 2., 2., 2., 2.), 0);
    }
}
