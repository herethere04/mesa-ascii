use super::WIRE;

// O tipo do pacote também identifica os campos mutáveis daquela ação.
// Operações de efeitos encadeados continuam com fotografia completa.
fn mode(action: &str, combat: bool) -> u32 {
    match action {
        "chat" | "roll" => 1,
        "move" if !combat => 2,
        "light" => 3,
        "dm.setAmbient" | "dm.setMoonlight" | "dm.setWeather" => 4,
        "dm.setCanMove" | "dm.setCanMoveAll" => 5,
        "dm.setRules" => 6,
        _ => 0,
    }
}

#[no_mangle]
pub extern "C" fn delta_mode(combat: bool) -> u32 {
    WIRE.with(|wire| std::str::from_utf8(&wire.borrow()).map_or(0, |s| mode(s, combat)))
}

// 0 descarta duplicatas, 1 aplica sobre a base exata, 2 pede ressincronização.
#[no_mangle]
pub extern "C" fn delta_status(current: f64, base: f64, next: f64) -> u32 {
    if !next.is_finite() || next.fract() != 0. || next <= current {
        0
    } else if current == base && next == current + 1. {
        1
    } else {
        2
    }
}

// O registro é uma janela deslizante. Envia só o sufixo acrescentado.
#[no_mangle]
pub extern "C" fn log_tail(start: f64, end: f64, len: i32) -> i32 {
    let added = end - start;
    if added < 0. || added.fract() != 0. || added > len as f64 {
        -1
    } else {
        len - added as i32
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn explicit_modes_only() {
        assert_eq!(mode("move", false), 2);
        assert_eq!(mode("move", true), 0);
        assert_eq!(mode("cast", false), 0);
        assert_eq!(mode("unknown", false), 0);
    }
    #[test]
    fn missing_or_old_revision() {
        assert_eq!(delta_status(2., 2., 3.), 1);
        assert_eq!(delta_status(3., 2., 3.), 0);
        assert_eq!(delta_status(2., 3., 4.), 2);
        assert_eq!(delta_status(2., 2., 4.), 2);
        assert_eq!(log_tail(400., 402., 400), 398);
        assert_eq!(log_tail(9., 8., 4), -1);
    }
}
