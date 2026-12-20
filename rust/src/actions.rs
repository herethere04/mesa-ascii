mod ability;
mod campaign;
mod gear;
use crate::session::transform;
use json::{object, JsonValue as V};

fn fail(error: &str) -> V {
    object! {error:error}
}
fn toast(to: &str, text: &str) -> V {
    object! {k:"toast",to:to,text:text,tone:"info"}
}

fn reduce(input: &V, dm: bool) -> V {
    let action = &input["intent"];
    let scene = &input["scene"];
    let kind = action["t"].as_str().unwrap_or_default();
    let text = |key: &str| action[key].as_str().unwrap_or_default().to_owned();
    let mut result = object! {};
    if kind.starts_with("dm.") && !dm {
        return fail("Só o mestre pode fazer isso.");
    }
    match kind {
        "chat" => {
            let msg = text("text");
            if msg.trim().is_empty() {
                return fail("vazio");
            }
            result["message"] = msg.into();
        }
        "dm.setAmbient" | "dm.setWeather" => {
            let field = if kind == "dm.setAmbient" {
                "ambient"
            } else {
                "weather"
            };
            let value = text(field);
            if !matches!(
                (field, value.as_str()),
                ("ambient", "dungeon" | "day" | "night" | "dusk") | ("weather", "clear" | "rain")
            ) {
                return fail("Configuração de cenário inválida.");
            }
            result["scene"] = object! {};
            result["scene"][field] = value.into();
        }
        "dm.setMoonlight" => {
            let on = action["on"].as_bool().unwrap_or(false);
            result["scene"] = object! {moonlight:on};
            result["message"] = if on {
                "Lua cheia: a noite fica em penumbra."
            } else {
                "A lua se esconde: a noite volta à escuridão."
            }
            .into();
        }
        "dm.setRules" => {
            if !action["rules"].is_object() {
                return fail("Regras inválidas.");
            }
            result["rules"] = action["rules"].clone();
            result["message"] = "O mestre atualizou as regras da casa.".into();
        }
        "dm.setCanMove" | "dm.setCanMoveAll" => {
            let all = kind == "dm.setCanMoveAll";
            let allowed = action["allowed"].as_bool().unwrap_or(false);
            result["movement"] = object! {};
            if all {
                for id in input["pcs"].members().filter_map(V::as_str) {
                    result["movement"][id] = allowed.into();
                }
                result["event"] = toast(
                    "all",
                    if allowed {
                        "Movimento liberado para todos."
                    } else {
                        "Movimento travado."
                    },
                );
            } else {
                result["movement"][text("id").as_str()] = allowed.into();
                if let Some(to) = input["address"].as_str() {
                    result["event"] = toast(
                        to,
                        if allowed {
                            "O mestre liberou seu movimento."
                        } else {
                            "O mestre travou seu movimento."
                        },
                    );
                }
            }
        }
        "dm.setScene" => {
            let Some(id) = scene["id"].as_str() else {
                return fail("?");
            };
            let name = scene["name"].as_str().unwrap_or_default();
            result["active"] = id.into();
            if action["movePlayers"] == true {
                let spots = [
                    (0, 0),
                    (1, 0),
                    (0, 1),
                    (1, 1),
                    (-1, 0),
                    (0, -1),
                    (-1, -1),
                    (2, 0),
                    (0, 2),
                ];
                let x = scene["spawn"]["x"].as_i32().unwrap_or_default();
                let y = scene["spawn"]["y"].as_i32().unwrap_or_default();
                result["positions"] = V::new_array();
                for (i, pc) in input["pcs"].members().enumerate() {
                    let (dx, dy) = spots[i % spots.len()];
                    let _ = result["positions"].push(object! {id:pc.clone(),x:x+dx,y:y+dy});
                }
            }
            result["message"] = format!("Cena: {name}").into();
            result["event"] = toast("all", name);
        }
        "dm.newScene" => {
            let dim = |key: &str| action[key].as_u32().unwrap_or(8).clamp(8, 80);
            let (w, h) = (dim("w"), dim("h"));
            let id = input["uid"].as_str().unwrap_or_default();
            let base = text("base");
            if base.len() != 1 || !" gdswb#".contains(&base) {
                return fail("Terreno inválido.");
            }
            // mesmas opções do dm.setAmbient
            if !matches!(text("ambient").as_str(), "dungeon" | "day" | "night" | "dusk") {
                return fail("Configuração de cenário inválida.");
            }
            result["create"] = object! {id:id,name:text("name"),w:w,h:h,tiles:base.repeat((w*h) as usize),
            props:[],ambient:text("ambient"),weather:"clear",spawn:{x:w/2,y:h/2}};
            result["active"] = id.into();
        }
        "dm.paint" => {
            let (Some(w), Some(h), Some(tiles)) = (
                scene["w"].as_usize(),
                scene["h"].as_usize(),
                scene["tiles"].as_str(),
            ) else {
                return fail("Cena inválida.");
            };
            let tile = text("tile");
            if tile.len() != 1
                || !" gdswb#".contains(&tile)
                || !tiles.is_ascii()
                || w.checked_mul(h) != Some(tiles.len())
            {
                return fail("Terreno inválido.");
            }
            let mut out = tiles.as_bytes().to_vec();
            for cell in action["cells"].members() {
                if let (Some(x), Some(y)) = (cell["x"].as_usize(), cell["y"].as_usize()) {
                    if x < w && y < h {
                        out[y * w + x] = tile.as_bytes()[0];
                    }
                }
            }
            result["scene"] = object! {tiles:String::from_utf8(out).unwrap()};
        }
        "dm.placeProp" | "dm.removeAt" => {
            let at = |p: &V| p["x"] == action["x"] && p["y"] == action["y"];
            let mut props: Vec<_> = scene["props"]
                .members()
                .filter(|p| !at(p))
                .cloned()
                .collect();
            if kind == "dm.placeProp" {
                props.push(object!{id:input["uid"].clone(),kind:text("kind"),x:action["x"].clone(),y:action["y"].clone(),
                    rot:input["rot"].clone(),scale:input["scale"].clone()});
            } else {
                result["remove"] = input["containers"]
                    .members()
                    .filter(|c| at(c) && c["sceneId"] == scene["id"])
                    .map(|c| c["id"].clone())
                    .collect::<Vec<_>>()
                    .into();
            }
            result["scene"] = object! {props:props};
        }
        _ => return fail("Ação inválida."),
    }
    result
}

#[no_mangle]
pub extern "C" fn action(dm: bool) -> usize {
    transform(|input| {
        json::parse(input).map_or_else(|_| fail("Ação inválida."), |v| reduce(&v, dm))
    })
}
