//! El "cerebro" de Mambo Recetas, en Rust y sin dependencias:
//! lee las 1.001 recetas, recomienda qué cocinar, escala cantidades,
//! da la hora en 12 o 24 horas y reparte los pasos de varias recetas
//! entre el Mambo, la freidora, el horno-micro, la plancha y tú.

pub mod json;

use std::sync::OnceLock;

const DATA: &str = include_str!("../data/recetas.json");

#[derive(Debug, Clone)]
pub struct Step {
    /// m Mambo, f freidora, o horno-micro, g plancha, t tú, w reposo
    pub dev: char,
    pub secs: u32,
    pub text: String,
    pub temp: Option<String>,
    pub speed: Option<String>,
    pub acc: Option<String>,
    pub prog: Option<String>,
    pub mode: Option<String>,
    pub pos: Option<String>,
}

#[derive(Debug, Clone)]
pub struct Ingredient {
    pub name: String,
    pub qty: Option<f64>,
    pub unit: String,
}

#[derive(Debug, Clone)]
pub struct Recipe {
    pub id: String,
    pub name: String,
    pub col: String,
    pub kind: String,
    pub serv: u32,
    pub min: u32,
    pub kcal: u32,
    /// grasa, hidratos, proteína (g por ración)
    pub mac: [f64; 3],
    pub dev: String,
    pub alg: Vec<String>,
    pub note: Option<String>,
    pub tip: Option<String>,
    pub ings: Vec<Ingredient>,
    pub steps: Vec<Step>,
    /// 0 = la más famosa de su colección, 100 = la última
    pub fame: u32,
}

impl Recipe {
    pub fn uses(&self, d: char) -> bool {
        self.dev.contains(d)
    }
}

fn s(v: Option<&json::Value>) -> Option<String> {
    v.and_then(|x| x.as_str()).filter(|x| !x.is_empty()).map(|x| x.to_string())
}
fn n(v: Option<&json::Value>) -> f64 {
    v.and_then(|x| x.as_f64()).unwrap_or(0.0)
}

fn load() -> Vec<Recipe> {
    let root = json::parse(DATA).expect("recetas.json no se puede leer");
    let mut out: Vec<Recipe> = root
        .as_arr()
        .iter()
        .map(|r| {
            let mac = r.get("mac").map(|m| m.as_arr()).unwrap_or(&[]);
            Recipe {
                id: s(r.get("id")).unwrap_or_default(),
                name: s(r.get("n")).unwrap_or_default(),
                col: s(r.get("col")).unwrap_or_default(),
                kind: s(r.get("type")).unwrap_or_default(),
                serv: n(r.get("serv")) as u32,
                min: n(r.get("min")) as u32,
                kcal: n(r.get("kcal")) as u32,
                mac: [
                    mac.first().and_then(|x| x.as_f64()).unwrap_or(0.0),
                    mac.get(1).and_then(|x| x.as_f64()).unwrap_or(0.0),
                    mac.get(2).and_then(|x| x.as_f64()).unwrap_or(0.0),
                ],
                dev: s(r.get("dev")).unwrap_or_default(),
                alg: r.get("alg").map(|a| a.as_arr()).unwrap_or(&[]).iter().filter_map(|x| x.as_str().map(String::from)).collect(),
                note: s(r.get("note")),
                tip: s(r.get("tip")),
                ings: r
                    .get("ings")
                    .map(|a| a.as_arr())
                    .unwrap_or(&[])
                    .iter()
                    .map(|i| {
                        let a = i.as_arr();
                        Ingredient {
                            name: a.first().and_then(|x| x.as_str()).unwrap_or("").to_string(),
                            qty: a.get(1).and_then(|x| x.as_f64()),
                            unit: a.get(2).and_then(|x| x.as_str()).unwrap_or("").to_string(),
                        }
                    })
                    .collect(),
                steps: r
                    .get("steps")
                    .map(|a| a.as_arr())
                    .unwrap_or(&[])
                    .iter()
                    .map(|st| Step {
                        dev: s(st.get("d")).and_then(|d| d.chars().next()).unwrap_or('t'),
                        secs: n(st.get("s")) as u32,
                        text: s(st.get("x")).unwrap_or_default(),
                        temp: st.get("temp").and_then(|t| match t {
                            json::Value::Num(x) => Some(format!("{}", *x as i64)),
                            json::Value::Str(x) => Some(x.clone()),
                            _ => None,
                        }),
                        speed: s(st.get("v")),
                        acc: s(st.get("acc")),
                        prog: s(st.get("prog")),
                        mode: s(st.get("mode")),
                        pos: s(st.get("pos")),
                    })
                    .collect(),
                fame: 0,
            }
        })
        .collect();
    // fama dentro de cada colección: el orden del catálogo va de más a menos famosa
    let cols: Vec<String> = out.iter().map(|r| r.col.clone()).collect();
    for c in cols.iter() {
        let idx: Vec<usize> = (0..out.len()).filter(|&i| &out[i].col == c).collect();
        let total = idx.len().max(1) as u32;
        for (k, &i) in idx.iter().enumerate() {
            out[i].fame = k as u32 * 100 / total;
        }
    }
    out
}

/// Todas las recetas, leídas una sola vez.
pub fn library() -> &'static [Recipe] {
    static LIB: OnceLock<Vec<Recipe>> = OnceLock::new();
    LIB.get_or_init(load)
}

pub fn by_id(id: &str) -> Option<&'static Recipe> {
    library().iter().find(|r| r.id == id)
}

#[derive(Debug, Clone)]
pub struct Settings {
    pub kcal: u32,
    pub avoid: Vec<String>,
    pub has_fryer: bool,
    pub has_oven: bool,
    pub has_grill: bool,
    pub h12: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Settings { kcal: 2000, avoid: vec![], has_fryer: true, has_oven: true, has_grill: true, h12: false }
    }
}

impl Settings {
    pub fn allows(&self, r: &Recipe) -> bool {
        (!r.uses('f') || self.has_fryer)
            && (!r.uses('o') || self.has_oven)
            && (!r.uses('g') || self.has_grill)
            && !r.alg.iter().any(|a| self.avoid.contains(a))
    }
}

fn seed(text: &str) -> f64 {
    let mut h: u32 = 2166136261;
    for b in text.bytes() {
        h ^= b as u32;
        h = h.wrapping_mul(16777619);
    }
    h as f64 / u32::MAX as f64
}

/// Recetas para ahora mismo. `weekday`: 0 domingo … 6 sábado.
pub fn recommend(set: &Settings, hour: u32, weekday: u32, day_key: &str, favs: &[String], queue: &[String], n: usize) -> Vec<&'static Recipe> {
    let per = set.kcal as f64 / 3.0;
    let meal = if hour < 11 { 'd' } else if hour < 16 { 'c' } else if hour < 19 { 'm' } else { 'n' };
    let fav_kind = |k: &str| favs.iter().filter_map(|id| by_id(id)).filter(|r| r.kind == k).count() as f64;
    let mut scored: Vec<(f64, &'static Recipe)> = library()
        .iter()
        .filter(|r| set.allows(r) && !queue.contains(&r.id))
        .map(|r| {
            let k = r.kind.as_str();
            let mut sc = 100.0 - r.fame as f64 * 0.35 + if r.col == "clasicos" { 8.0 } else { 0.0 };
            match meal {
                'd' => sc += if matches!(k, "masa" | "postre" | "bebida") && r.min <= 40 { 45.0 } else { -40.0 },
                'c' => sc += if matches!(k, "carne" | "pescado" | "arroz" | "legumbre") { 30.0 } else if matches!(k, "postre" | "bebida" | "salsa") { -60.0 } else { 0.0 },
                'm' => sc += if matches!(k, "postre" | "masa" | "bebida") { 30.0 } else { -15.0 },
                _ => {
                    sc += if matches!(k, "verdura" | "sopa" | "pescado") { 25.0 } else if matches!(k, "postre" | "bebida" | "salsa") { -60.0 } else { 0.0 };
                    if (r.kcal as f64) <= per {
                        sc += 12.0
                    }
                }
            }
            if (1..=4).contains(&weekday) && r.min > 75 {
                sc -= 30.0
            }
            if r.min > 120 {
                sc -= 70.0
            } else if r.min > 75 {
                sc -= 20.0
            }
            if hour >= 22 || hour < 6 {
                sc += if r.min <= 40 { 15.0 } else { -15.0 }
            }
            sc += (fav_kind(k) * 8.0).min(24.0) - if favs.contains(&r.id) { 15.0 } else { 0.0 };
            if meal == 'c' || meal == 'n' {
                sc -= (r.kcal as f64 - per).abs() / 25.0
            }
            sc += seed(&format!("{}{}", day_key, r.id)) * 30.0;
            (sc, r)
        })
        .collect();
    scored.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap_or(std::cmp::Ordering::Equal));
    scored.into_iter().take(n).map(|x| x.1).collect()
}

/// "19:42" o "7:42 p. m."
pub fn format_clock(h: u32, m: u32, h12: bool) -> String {
    if !h12 {
        return format!("{}:{:02}", h, m);
    }
    let hh = if h % 12 == 0 { 12 } else { h % 12 };
    format!("{}:{:02} {}", hh, m, if h < 12 { "a. m." } else { "p. m." })
}

pub fn greeting(hour: u32, month: u32, day: u32, name: &str) -> String {
    let base = if hour < 6 { "Buenas noches" } else if hour < 13 { "Buenos días" } else if hour < 21 { "Buenas tardes" } else { "Buenas noches" };
    let special = match (month, day) {
        (1, 1) => Some("Feliz año nuevo"),
        (1, 6) => Some("Día de Reyes: ¿un dulce?"),
        (2, 14) => Some("San Valentín: ¿cena especial?"),
        (12, 24) => Some("Feliz Nochebuena"),
        (12, 25) => Some("Feliz Navidad"),
        (12, 31) => Some("Última noche del año"),
        _ => None,
    };
    let hi = if name.is_empty() { base.to_string() } else { format!("{}, {}", base, name) };
    match special {
        Some(x) => format!("{}. {}", hi, x),
        None => hi,
    }
}

fn frac(x: f64) -> String {
    let w = x.floor();
    let f = x - w;
    for (v, c) in [(0.25, "¼"), (0.33, "⅓"), (0.5, "½"), (0.66, "⅔"), (0.75, "¾")] {
        if (f - v).abs() < 0.05 {
            return if w > 0.0 { format!("{}{}", w as i64, c) } else { c.to_string() };
        }
    }
    let r = (x * 10.0).round() / 10.0;
    if r.fract() == 0.0 { format!("{}", r as i64) } else { format!("{}", r).replace('.', ",") }
}

/// Cantidad escalada para mostrar: 500 g → "565 g", 1 diente × 2 → "2 dientes".
pub fn scale_qty(q: Option<f64>, unit: &str, k: f64) -> String {
    let Some(q) = q else { return String::new() };
    let x = q * k;
    match unit {
        "g" | "ml" => {
            if x >= 1000.0 {
                return format!("{} {}", frac(x / 1000.0), if unit == "g" { "kg" } else { "l" });
            }
            let v = if x >= 50.0 { (x / 5.0).round() * 5.0 } else { x.round() };
            format!("{} {}", v as i64, unit)
        }
        "kg" | "l" => format!("{} {}", frac(x), unit),
        "" | "ud" => frac(x),
        u => {
            let plural = |w: &str| -> String {
                match w {
                    "diente" => "dientes".into(),
                    "cda" => "cdas".into(),
                    "cdta" => "cdtas".into(),
                    "lámina" => "láminas".into(),
                    w if w.ends_with('s') => w.into(),
                    w => format!("{}s", w),
                }
            };
            let single = |w: &str| -> String {
                match w {
                    "dientes" => "diente".into(),
                    "cdas" => "cda".into(),
                    "cdtas" => "cdta".into(),
                    "láminas" => "lámina".into(),
                    w if w.ends_with('s') => w[..w.len() - 1].into(),
                    w => w.into(),
                }
            };
            let uu = if x <= 1.01 { single(u) } else { plural(u) };
            format!("{} {}", frac(x), uu)
        }
    }
}

/// Un hueco del plan: qué paso de qué receta, en qué aparato y cuándo (en segundos desde el inicio).
#[derive(Debug, Clone, PartialEq)]
pub struct Slot {
    pub recipe: String,
    pub step: usize,
    pub dev: char,
    pub start: u32,
    pub end: u32,
}

/// Reparte los pasos de varias recetas para terminar cuanto antes.
/// Cada receta va en orden; cada aparato (y tú) hace una cosa a la vez;
/// el reposo no ocupa a nadie.
pub fn plan(ids: &[&str]) -> Vec<Slot> {
    let recs: Vec<&Recipe> = ids.iter().filter_map(|id| by_id(id)).collect();
    let mut next = vec![0usize; recs.len()];
    let mut ready = vec![0u32; recs.len()];
    let mut free: std::collections::HashMap<char, u32> = std::collections::HashMap::new();
    let mut out = Vec::new();
    loop {
        let mut best: Option<(u32, u32, usize)> = None; // (inicio, -trabajo restante, receta)
        for (i, r) in recs.iter().enumerate() {
            if next[i] >= r.steps.len() {
                continue;
            }
            let st = &r.steps[next[i]];
            let dev_free = if st.dev == 'w' { 0 } else { *free.get(&st.dev).unwrap_or(&0) };
            let start = ready[i].max(dev_free);
            let left: u32 = r.steps[next[i]..].iter().map(|s| s.secs).sum();
            let key = (start, u32::MAX - left, i);
            if best.map_or(true, |b| key < b) {
                best = Some(key);
            }
        }
        let Some((start, _, i)) = best else { break };
        let st = &recs[i].steps[next[i]];
        let end = start + st.secs;
        if st.dev != 'w' {
            free.insert(st.dev, end);
        }
        ready[i] = end;
        out.push(Slot { recipe: recs[i].id.clone(), step: next[i], dev: st.dev, start, end });
        next[i] += 1;
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hay_1001_recetas_en_6_colecciones() {
        let lib = library();
        assert_eq!(lib.len(), 1001);
        let count = |c: &str| lib.iter().filter(|r| r.col == c).count();
        assert_eq!((count("clasicos"), count("espana"), count("inter"), count("chefs"), count("street"), count("francia")), (300, 200, 200, 101, 100, 100));
        let mut ids: Vec<&str> = lib.iter().map(|r| r.id.as_str()).collect();
        ids.sort();
        ids.dedup();
        assert_eq!(ids.len(), 1001, "ids repetidos");
        assert!(lib.iter().all(|r| !r.steps.is_empty() && r.kcal > 0 && r.serv > 0));
    }

    #[test]
    fn el_mambo_nunca_se_pasa_de_120_grados() {
        for r in library() {
            for s in r.steps.iter().filter(|s| s.dev == 'm') {
                if let Some(t) = s.temp.as_deref().and_then(|t| t.parse::<u32>().ok()) {
                    assert!((37..=120).contains(&t), "{}: {} °C", r.name, t);
                }
            }
        }
    }

    #[test]
    fn recomienda_sin_alergenos_ni_aparatos_que_faltan() {
        let set = Settings { avoid: vec!["pescado".into(), "gluten".into()], has_grill: false, ..Default::default() };
        let rec = recommend(&set, 14, 3, "2026-12-11", &[], &[], 20);
        assert_eq!(rec.len(), 20);
        for r in rec {
            assert!(!r.alg.iter().any(|a| a == "pescado" || a == "gluten"), "{}", r.name);
            assert!(!r.uses('g'), "{}", r.name);
        }
    }

    #[test]
    fn hora_en_12_y_24() {
        assert_eq!(format_clock(19, 42, false), "19:42");
        assert_eq!(format_clock(19, 42, true), "7:42 p. m.");
        assert_eq!(format_clock(0, 5, true), "12:05 a. m.");
        assert_eq!(format_clock(12, 0, true), "12:00 p. m.");
    }

    #[test]
    fn saludos() {
        assert_eq!(greeting(9, 3, 3, "Álvaro"), "Buenos días, Álvaro");
        assert_eq!(greeting(21, 12, 24, ""), "Buenas noches. Feliz Nochebuena");
    }

    #[test]
    fn cantidades() {
        assert_eq!(scale_qty(Some(500.0), "g", 9.0 / 8.0), "565 g");
        assert_eq!(scale_qty(Some(1.0), "dientes", 1.0), "1 diente");
        assert_eq!(scale_qty(Some(1.0), "diente", 2.0), "2 dientes");
        assert_eq!(scale_qty(Some(0.5), "ud", 1.0), "½");
        assert_eq!(scale_qty(Some(800.0), "ml", 1.5), "1,2 l");
        assert_eq!(scale_qty(None, "", 2.0), "");
    }

    #[test]
    fn el_plan_respeta_orden_y_aparatos() {
        let ids = ["croquetas-de-jamon", "crema-de-calabacin", "tortilla-de-patatas"];
        let p = plan(&ids);
        let total: usize = ids.iter().map(|id| by_id(id).unwrap().steps.len()).sum();
        assert_eq!(p.len(), total);
        // cada receta en orden
        for id in ids {
            let mine: Vec<&Slot> = p.iter().filter(|s| s.recipe == id).collect();
            for w in mine.windows(2) {
                assert!(w[1].start >= w[0].end && w[1].step == w[0].step + 1);
            }
        }
        // ningún aparato hace dos cosas a la vez
        for d in ['m', 'f', 'o', 'g', 't'] {
            let mut on: Vec<&Slot> = p.iter().filter(|s| s.dev == d).collect();
            on.sort_by_key(|s| s.start);
            for w in on.windows(2) {
                assert!(w[1].start >= w[0].end, "{} se solapa", d);
            }
        }
        // en paralelo se tarda menos que una detrás de otra
        let end = p.iter().map(|s| s.end).max().unwrap();
        let serial: u32 = ids.iter().map(|id| by_id(id).unwrap().steps.iter().map(|s| s.secs).sum::<u32>()).sum();
        assert!(end < serial);
    }
}
