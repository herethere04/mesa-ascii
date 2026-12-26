//! Móveis que se abrem como o baú: armário, estante, barril, caixote... O recheio é miudeza de casa,
//! sorteada uma vez quando alguém mexe no móvel; o mestre troca o que quiser depois.
use crate::vallaki as v;
use json::object;

/// Nome, chance de estar vazio (%), quantas coisas no máximo, moedas (po) no máximo e o que costuma ter.
type Kind = (&'static str, u32, u32, u32, &'static [&'static str]);

fn kind(k: u8) -> Option<Kind> {
    Some(match k {
        v::ARMARIO => ("Armário", 25, 3, 0, &["common_clothes", "trousers", "travelers_clothes", "winter_blanket", "belt_pouch", "candle", "small_knife", "costume", "fine_clothes"]),
        v::ESTANTE => ("Estante", 35, 2, 0, &["letter", "scroll_case_notes", "prayer_book", "ink_and_pen", "candle", "trinket", "city_map", "gothic_trinket", "map_scrap"]),
        v::ESCRIVANINHA => ("Escrivaninha", 25, 3, 4, &["ink_and_pen", "letter", "candle", "scroll_case_notes", "small_knife", "belt_pouch", "bone_dice", "trinket", "magnifying_glass"]),
        v::BARRIL => ("Barril", 45, 2, 0, &["ale", "apple", "ration", "cheese", "rope", "garlic"]),
        v::TONEL => ("Tonel", 40, 2, 0, &["ale", "ale", "ale", "cheese"]),
        v::CAIXOTE => ("Caixote", 35, 3, 0, &["torch_item", "rope", "ration", "candle", "hammer", "crowbar", "oil_flask", "iron_pot", "apple"]),
        v::PILHA => ("Pilha de caixas", 35, 3, 0, &["torch_item", "rope", "ration", "candle", "shovel", "oil_flask", "apple", "cheese"]),
        v::SACO => ("Sacos", 45, 2, 0, &["bread", "apple", "garlic", "ration", "cheese"]),
        v::CESTOS => ("Cestos", 40, 2, 0, &["apple", "bread", "garlic", "cheese", "candle"]),
        v::VASOS => ("Vasos", 60, 1, 2, &["trinket", "candle", "garlic", "gothic_trinket"]),
        v::BALCAO => ("Balcão", 35, 2, 5, &["ale", "bread", "cheese", "bone_dice", "candle", "small_knife", "belt_pouch"]),
        v::BANCADA => ("Bancada", 25, 3, 0, &["hammer", "small_knife", "artisans_tools", "oil_flask", "rope", "tinderbox", "crowbar"]),
        v::BAU => ("Baú", 20, 3, 12, &["common_clothes", "winter_blanket", "belt_pouch", "candle", "silver_ring", "letter", "trinket", "lamp"]),
        v::SARCOFAGO => ("Sarcófago", 55, 1, 6, &["gothic_trinket", "horror_trinket", "supplicant_icon", "silver_ring"]),
        v::CAIXAO => ("Caixão", 70, 1, 0, &["gothic_trinket", "horror_trinket", "vestments"]),
        v::CARROCA => ("Carroça", 40, 3, 0, &["rope", "apple", "ration", "shovel", "torch_item", "garlic"]),
        v::CARROCAO => ("Carroção", 30, 3, 3, &["rope", "ration", "travelers_clothes", "winter_blanket", "lantern", "torch_item", "iron_pot"]),
        _ => return None,
    })
}

fn stock(k: u8, seed: u32) -> Option<json::JsonValue> {
    let (name, empty, most, gold, list) = kind(k)?;
    let mut r = v::Rng::new(seed ^ (k as u32) << 24);
    let mut items: Vec<&str> = Vec::new();
    let mut coins = 0;
    if r.below(100) >= empty as usize {
        for _ in 0..1 + r.below(most as usize) {
            let id = list[r.below(list.len())];
            if !items.contains(&id) {
                items.push(id);
            }
        }
        if gold > 0 && r.below(3) == 0 {
            coins = 1 + r.below(gold as usize);
        }
    }
    Some(object! {name: name, items: items, gold: coins})
}

/// Escreve em `output` o que há no móvel e devolve o tamanho (0: este objeto não se abre).
#[no_mangle]
pub extern "C" fn furnish(k: u32, seed: u32) -> usize {
    let text = u8::try_from(k).ok().and_then(|k| stock(k, seed)).map(|s| s.dump()).unwrap_or_default();
    crate::session::WIRE.with(|w| *w.borrow_mut() = text.into_bytes());
    crate::session::WIRE.with(|w| w.borrow().len())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn furniture_holds_small_things() {
        assert!(stock(v::ALTAR, 1).is_none());
        for k in 0..=90u8 {
            let Some((_, _, most, gold, list)) = kind(k) else { continue };
            let (mut full, mut bare) = (0, 0);
            for seed in 0..200 {
                let s = stock(k, seed).unwrap();
                assert!(s["items"].len() <= most as usize && s["gold"].as_u32().unwrap() <= gold);
                assert!(s["items"].members().all(|i| list.contains(&i.as_str().unwrap())));
                if s["items"].is_empty() { bare += 1 } else { full += 1 }
            }
            assert!(full > 30 && bare > 20, "objeto {k}: {full} cheios, {bare} vazios");
        }
    }
}
