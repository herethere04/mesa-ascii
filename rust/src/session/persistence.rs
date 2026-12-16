use super::transform;
use json::{object, JsonValue as V};

// Só converte os campos da ficha v1 cujo formato mudou. Dados extras da
// campanha permanecem no objeto de origem, inclusive campos desconhecidos.
fn upgrade_sheet(old: &V) -> V {
    let Some(id) = old["classId"].as_str() else {
        return V::Null;
    };
    let mut class = object! {classId:id, level:old["level"].as_u32().unwrap_or(1)};
    if old.has_key("subclass") {
        class["subclass"] = old["subclass"].clone()
    }
    let mut choices = V::new_object();
    for (key, value) in old["choices"].entries() {
        choices[&format!("{id}:{key}")] = value.clone();
    }
    let spells = |key: &str| {
        let mut out = V::new_object();
        out[id] = if old[key].is_null() {
            V::new_array()
        } else {
            old[key].clone()
        };
        out
    };
    object! {
        version:2, classes:vec![class], choices:choices, cantrips:spells("cantrips"),
        spells:spells("spells"), asis:V::new_object(), arcanum:V::new_array()
    }
}

fn migrate_actor(c: &V) -> V {
    let mut out = V::new_object();
    if c["initial"].is_array() {
        let mut skills = Vec::new();
        let mut add = |list: &V| {
            for value in list.members() {
                if value.is_string() && !skills.contains(value) {
                    skills.push(value.clone());
                }
            }
        };
        add(&c["initial"]);
        for extra in c["multi"].members() {
            add(extra);
        }
        add(&c["race"]);
        let name = c["raceName"].as_str().unwrap_or_default();
        if let Some(sub) = c["subraces"]
            .members()
            .find(|s| s["name"].as_str().is_some_and(|n| name.contains(n)))
        {
            add(&sub["skills"]);
        }
        out["weaponProfs"] = skills.into();
    }
    if c["legs"] == true && c["slot"] != "legs" {
        out["moveTo"] = if c["feet"] == true {
            "inventory"
        } else {
            "feet"
        }
        .into();
    }
    out
}

// O índice é derivado, nunca é fonte para regravar a campanha.
fn update_index(input: &V) -> V {
    let mut rows = Vec::new();
    if input["entry"].is_object() {
        rows.push(input["entry"].clone());
    }
    for row in input["rows"].members() {
        if row["id"] != input["id"]
            && row["id"].is_string()
            && row["name"].is_string()
            && row["updatedAt"].is_number()
        {
            rows.push(row.clone());
        }
    }
    rows.into()
}

#[no_mangle]
pub extern "C" fn persistence() -> usize {
    transform(|raw| {
        let Ok(input) = json::parse(raw) else {
            return V::Null;
        };
        match input["op"].as_str() {
            Some("sheet") => upgrade_sheet(&input),
            Some("actors") => input["actors"]
                .members()
                .map(migrate_actor)
                .collect::<Vec<_>>()
                .into(),
            Some("index") => update_index(&input),
            _ => V::Null,
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn old_sheet_keeps_class_choices() {
        let s = upgrade_sheet(
            &object! {classId:"bard", choices:object! {skill:json::array!["Atuação"]}},
        );
        assert_eq!(s["classes"][0]["level"], 1);
        assert_eq!(s["choices"]["bard:skill"][0], "Atuação");
        assert_eq!(s["spells"]["bard"].len(), 0);
    }
    #[test]
    fn old_gear_and_proficiencies() {
        let p = migrate_actor(&object! {
            initial:json::array!["a","b"],multi:json::array![json::array!["b","c"]],
            raceName:"Elfo · Alto Elfo",subraces:json::array![object!{name:"Alto Elfo",skills:json::array!["d"]}],
            legs:true, slot:"feet", feet:true
        });
        assert_eq!(p["weaponProfs"], json::array!["a", "b", "c", "d"]);
        assert_eq!(p["moveTo"], "inventory");
        assert!(!migrate_actor(&object! {legs:true,slot:"legs"}).has_key("moveTo"));
    }
}
