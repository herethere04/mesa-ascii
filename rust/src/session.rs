mod persistence;
mod replication;
use json::JsonValue as Value;
use std::cell::RefCell;

thread_local! {
    pub(crate) static WIRE: RefCell<Vec<u8>> = const {RefCell::new(Vec::new())};
}
#[no_mangle]
pub extern "C" fn bytes(len: usize) -> *mut u8 {
    WIRE.with(|w| {
        let mut v = w.borrow_mut();
        v.resize(len, 0);
        v.as_mut_ptr()
    })
}

// Valida a estrutura sem reserializar ou reordenar os registros do mestre.
fn valid_state(s: &Value) -> bool {
    let Some(id) = s["activeSceneId"].as_str() else {
        return false;
    };
    let counter = |key: &str| s[key].as_u64().is_some_and(|n| n <= 9_007_199_254_740_991);
    let scenes = &s["scenes"];
    s["version"] == 1
        && s["campaign"]["id"].is_string()
        && s["campaign"]["name"].is_string()
        && counter("rev")
        && counter("nextLogId")
        && s["players"].is_object()
        && s["rules"].is_object()
        && s["creatures"].is_object()
        && s["creatures"]
            .entries()
            .all(|(_, c)| c["equipment"].is_object() && c["inventory"].is_array())
        && s["containers"].is_object()
        && s["log"].is_array()
        && scenes.has_key(id)
        && scenes.entries().all(|(_, scene)| {
            let (Some(w), Some(h), Some(t)) = (
                scene["w"].as_u64(),
                scene["h"].as_u64(),
                scene["tiles"].as_str(),
            ) else {
                return false;
            };
            w > 0
                && h > 0
                // mapa pronto: os pisos não são guardados (src/game/mapas.ts os refaz)
                && (w.checked_mul(h) == Some(t.encode_utf16().count() as u64)
                    || t.is_empty() && scene["mapa"].is_string())
                && scene["props"].is_array()
        })
}
#[no_mangle]
pub extern "C" fn valid_save() -> bool {
    WIRE.with(|w| {
        std::str::from_utf8(&w.borrow())
            .ok()
            .and_then(|s| json::parse(s).ok())
            .is_some_and(|s| valid_state(&s))
    })
}
#[no_mangle]
pub extern "C" fn outcome(natural: i32, total: f64, ac: f64) -> u32 {
    if natural == 20 {
        2
    } else if natural == 1 || total < ac {
        0
    } else {
        1
    }
}
#[no_mangle]
pub extern "C" fn advantage(positive: usize, negative: usize) -> i32 {
    i32::from(positive > 0) - i32::from(negative > 0)
}
#[no_mangle]
pub extern "C" fn dispatch(dm: bool) -> u32 {
    WIRE.with(|w| {
        let buf = w.borrow();
        let Ok(t) = std::str::from_utf8(&buf) else {
            return 0;
        };
        if t.starts_with("dm.") && !dm {
            return 0;
        }
        match t {
            "move" | "attack" | "roll" | "useItem" | "steal" | "dm.startCombat"
            | "dm.addToCombat" | "cast" | "act" | "power" | "auto" | "promote" | "leap" | "openContainer" => 2,
            "door"
            | "lamp"
            | "takeFromContainer"
            | "equip"
            | "attune"
            | "unattune"
            | "attuneCancel"
            | "attuneDone"
            | "swapHands"
            | "unpromote"
            | "unequip"
            | "dropItem"
            | "endTurn"
            | "light"
            | "chat"
            | "carryAspect"
            | "dm.setCanMove"
            | "dm.setCanMoveAll"
            | "dm.nextTurn"
            | "dm.endCombat"
            | "dm.spawn"
            | "dm.updateCreature"
            | "dm.removeCreature"
            | "dm.giveItem"
            | "dm.paint"
            | "dm.placeProp"
            | "dm.removeAt"
            | "dm.placeChest"
            | "dm.addItemToContainer"
            | "dm.setScene"
            | "dm.newScene"
            | "dm.addMap"
            | "dm.teleport"
            | "dm.look"
            | "dm.lock"
            | "dm.takeOut"
            | "dm.lights"
            | "dm.setWeather"
            | "dm.stress"
            | "dm.fear"
            | "dm.mist"
            | "dm.exhaustion"
            | "dm.curse"
            | "dm.tarokka"
            | "dm.setAmbient"
            | "dm.setMoonlight"
            | "dm.setRules"
            | "dm.resolveDecision"
            | "dm.heal"
            | "dm.assign"
            | "dm.rest" => 1,
            _ => 0,
        }
    })
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn checks() {
        assert_eq!(advantage(1, 4), 0);
        assert_eq!(advantage(0, 2), -1);
        assert_eq!(outcome(20, 20., 25.), 2);
        assert_eq!(outcome(1, 30., 20.), 0);
        assert!(!valid_state(&json::object!("version" => 1)));
    }
}

// A sessão mantém os canais de E/S no navegador. As decisões de roteamento,
// revisão e aceitação de mensagens ficam no núcleo comum aos dois transportes.
#[no_mangle]
pub extern "C" fn recipient(broadcast: bool, dm_only: bool, host: bool, owner: bool) -> bool {
    broadcast || (dm_only && host) || owner
}
#[no_mangle]
pub extern "C" fn revision(current: f64) -> f64 {
    current + 1.
}
#[no_mangle]
pub extern "C" fn accepts(welcomed: bool, welcome: bool, current: f64, received: f64) -> bool {
    received.is_finite()
        && received >= 0.
        && received.fract() == 0.
        && (if welcomed {
            received > current
        } else {
            welcome
        })
}
#[no_mangle]
pub extern "C" fn admission(owned: bool, sheet: bool, template: bool) -> u32 {
    match (owned, sheet, template) {
        (false, true, _) => 1,
        (false, false, true) => 2,
        (true, true, _) => 3,
        _ => 0,
    }
}
#[no_mangle]
pub extern "C" fn spawn_cell(w: usize, h: usize, x: i32, y: i32) -> i32 {
    let mut spot = -1;
    crate::board::buffer(|b| {
        for r in 0..8 {
            for dy in -r..=r {
                for dx in -r..=r {
                    let (col, row) = (x + dx, y + dy);
                    if col >= 0 && row >= 0 && (col as usize) < w && (row as usize) < h {
                        let i = row as usize * w + col as usize;
                        if b[i] == 0. {
                            spot = i as i32;
                            return;
                        }
                    }
                }
            }
        }
    });
    spot
}
#[no_mangle]
pub extern "C" fn speed(
    base: f64,
    bonus: f64,
    stuck: bool,
    exhaustion: u32,
    slow: bool,
    load: u32,
) -> f64 {
    if stuck || exhaustion >= 5 {
        return 0.;
    }
    let v = base + bonus;
    if load == 3 {
        return v.min(5.);
    }
    let v = (v - 10. * load as f64).max(0.);
    if exhaustion >= 2 || slow {
        (v / 10.).floor() * 5.
    } else {
        v
    }
}

#[no_mangle]
pub extern "C" fn output() -> *const u8 {
    WIRE.with(|b| b.borrow().as_ptr())
}

pub fn transform(f: impl FnOnce(&str) -> Value) -> usize {
    WIRE.with(|b| {
        let mut data = b.borrow_mut();
        let result = f(std::str::from_utf8(&data).unwrap_or_default());
        *data = result.dump().into_bytes();
        data.len()
    })
}
