//! mambo-core: el "cerebro" de Mambo Recetas, en Rust puro y sin dependencias.
//!
//! - Lee el recetario (`ui/recetas.json`) con un lector JSON propio.
//! - Recomienda recetas según la hora, tus calorías, tus alérgenos y tus aparatos.
//! - Escala cantidades, escribe los ajustes de cada paso y da la hora en 12 o 24 h.
//!
//! Al no depender de nada externo, compila igual dentro de 10 años.

use std::collections::HashMap;

// ---------------------------------------------------------------- JSON mínimo

#[derive(Debug, Clone, PartialEq)]
pub enum Json {
    Null,
    Bool(bool),
    Num(f64),
    Str(String),
    Arr(Vec<Json>),
    Obj(Vec<(String, Json)>),
}

impl Json {
    pub fn get(&self, k: &str) -> Option<&Json> {
        match self {
            Json::Obj(v) => v.iter().find(|(kk, _)| kk == k).map(|(_, v)| v),
            _ => None,
        }
    }
    pub fn as_str(&self) -> Option<&str> {
        if let Json::Str(s) = self { Some(s) } else { None }
    }
    pub fn as_f64(&self) -> Option<f64> {
        if let Json::Num(n) = self { Some(*n) } else { None }
    }
    pub fn as_arr(&self) -> &[Json] {
        if let Json::Arr(v) = self { v } else { &[] }
    }
}

struct Parser<'a> {
    s: &'a [u8],
    i: usize,
}

impl<'a> Parser<'a> {
    fn ws(&mut self) {
        while self.i < self.s.len() && matches!(self.s[self.i], b' ' | b'\n' | b'\r' | b'\t') {
            self.i += 1;
        }
    }
    fn err<T>(&self, m: &str) -> Result<T, String> {
        Err(format!("JSON: {} en la posición {}", m, self.i))
    }
    fn value(&mut self) -> Result<Json, String> {
        self.ws();
        match self.s.get(self.i) {
            Some(b'{') => self.object(),
            Some(b'[') => self.array(),
            Some(b'"') => Ok(Json::Str(self.string()?)),
            Some(b't') => self.word("true", Json::Bool(true)),
            Some(b'f') => self.word("false", Json::Bool(false)),
            Some(b'n') => self.word("null", Json::Null),
            Some(_) => self.number(),
            None => self.err("fin inesperado"),
        }
    }
    fn word(&mut self, w: &str, v: Json) -> Result<Json, String> {
        if self.s[self.i..].starts_with(w.as_bytes()) {
            self.i += w.len();
            Ok(v)
        } else {
            self.err("palabra desconocida")
        }
    }
    fn number(&mut self) -> Result<Json, String> {
        let st = self.i;
        while self.i < self.s.len() && matches!(self.s[self.i], b'-' | b'+' | b'.' | b'e' | b'E' | b'0'..=b'9') {
            self.i += 1;
        }
        std::str::from_utf8(&self.s[st..self.i])
            .ok()
            .and_then(|t| t.parse::<f64>().ok())
            .map(Json::Num)
            .ok_or_else(|| format!("JSON: número no válido en {}", st))
    }
    fn hex4(&mut self) -> Result<u32, String> {
        let t = std::str::from_utf8(self.s.get(self.i..self.i + 4).unwrap_or(&[])).map_err(|e| e.to_string())?;
        let v = u32::from_str_radix(t, 16).map_err(|e| e.to_string())?;
        self.i += 4;
        Ok(v)
    }
    fn string(&mut self) -> Result<String, String> {
        self.i += 1;
        let mut out: Vec<u8> = Vec::new();
        loop {
            let c = *self.s.get(self.i).ok_or("JSON: texto sin cerrar")?;
            self.i += 1;
            match c {
                b'"' => break,
                b'\\' => {
                    let e = *self.s.get(self.i).ok_or("JSON: escape sin terminar")?;
                    self.i += 1;
                    let ch = match e {
                        b'"' => '"', b'\\' => '\\', b'/' => '/', b'b' => '\u{8}', b'f' => '\u{c}',
                        b'n' => '\n', b'r' => '\r', b't' => '\t',
                        b'u' => {
                            let mut cp = self.hex4()?;
                            if (0xD800..0xDC00).contains(&cp) && self.s.get(self.i..self.i + 2) == Some(b"\\u") {
                                self.i += 2;
                                let lo = self.hex4()?;
                                cp = 0x10000 + ((cp - 0xD800) << 10) + (lo - 0xDC00);
                            }
                            char::from_u32(cp).unwrap_or('\u{fffd}')
                        }
                        _ => return self.err("escape desconocido"),
                    };
                    let mut b = [0u8; 4];
                    out.extend_from_slice(ch.encode_utf8(&mut b).as_bytes());
                }
                _ => out.push(c),
            }
        }
        String::from_utf8(out).map_err(|e| e.to_string())
    }
    fn array(&mut self) -> Result<Json, String> {
        self.i += 1;
        let mut v = Vec::new();
        self.ws();
        if self.s.get(self.i) == Some(&b']') {
            self.i += 1;
            return Ok(Json::Arr(v));
        }
        loop {
            v.push(self.value()?);
            self.ws();
            match self.s.get(self.i) {
                Some(b',') => self.i += 1,
                Some(b']') => { self.i += 1; break; }
                _ => return self.err("se esperaba , o ]"),
            }
        }
        Ok(Json::Arr(v))
    }
    fn object(&mut self) -> Result<Json, String> {
        self.i += 1;
        let mut v = Vec::new();
        self.ws();
        if self.s.get(self.i) == Some(&b'}') {
            self.i += 1;
            return Ok(Json::Obj(v));
        }
        loop {
            self.ws();
            if self.s.get(self.i) != Some(&b'"') {
                return self.err("se esperaba una clave");
            }
            let k = self.string()?;
            self.ws();
            if self.s.get(self.i) != Some(&b':') {
                return self.err("se esperaba :");
            }
            self.i += 1;
            v.push((k, self.value()?));
            self.ws();
            match self.s.get(self.i) {
                Some(b',') => self.i += 1,
                Some(b'}') => { self.i += 1; break; }
                _ => return self.err("se esperaba , o }"),
            }
        }
        Ok(Json::Obj(v))
    }
}

pub fn parse_json(s: &str) -> Result<Json, String> {
    let mut p = Parser { s: s.as_bytes(), i: 0 };
    let v = p.value()?;
    p.ws();
    if p.i != p.s.len() {
        return p.err("sobra texto al final");
    }
    Ok(v)
}

// ---------------------------------------------------------------- recetas

#[derive(Debug, Clone)]
pub struct Ingredient {
    pub name: String,
    pub qty: Option<f64>,
    pub unit: String,
}

#[derive(Debug, Clone)]
pub struct Step {
    pub device: char,
    pub secs: u32,
    pub text: String,
    pub temp: Option<String>,
    pub speed: Option<String>,
    pub accessory: Option<String>,
    pub program: Option<String>,
    pub mode: Option<String>,
    pub position: Option<String>,
}

#[derive(Debug, Clone)]
pub struct Recipe {
    pub id: String,
    pub name: String,
    pub collection: String,
    pub kind: String,
    pub servings: u32,
    pub minutes: u32,
    pub kcal: u32,
    /// grasa, hidratos, proteína (g por ración)
    pub macros: [f64; 3],
    pub devices: String,
    pub allergens: Vec<String>,
    pub note: Option<String>,
    pub tip: Option<String>,
    pub ingredients: Vec<Ingredient>,
    pub steps: Vec<Step>,
    /// orden de fama global (0 = la primera)
    pub rank: usize,
    /// posición dentro de su colección, de 0 a 100
    pub col_rank: u32,
}

fn s_of(j: &Json, k: &str) -> Option<String> {
    j.get(k).and_then(|v| match v {
        Json::Str(s) => Some(s.clone()),
        Json::Num(n) => Some(if n.fract() == 0.0 { format!("{}", *n as i64) } else { n.to_string() }),
        _ => None,
    })
}
fn n_of(j: &Json, k: &str) -> f64 {
    j.get(k).and_then(|v| v.as_f64()).unwrap_or(0.0)
}

pub struct Library {
    pub recipes: Vec<Recipe>,
    index: HashMap<String, usize>,
}

impl Library {
    pub fn from_json(text: &str) -> Result<Library, String> {
        let root = parse_json(text)?;
        let mut recipes = Vec::new();
        for (i, r) in root.as_arr().iter().enumerate() {
            let ingredients = r
                .get("ings")
                .map(|a| a.as_arr())
                .unwrap_or(&[])
                .iter()
                .map(|x| {
                    let a = x.as_arr();
                    Ingredient {
                        name: a.first().and_then(|v| v.as_str()).unwrap_or("").to_string(),
                        qty: a.get(1).and_then(|v| v.as_f64()),
                        unit: a.get(2).and_then(|v| v.as_str()).unwrap_or("").to_string(),
                    }
                })
                .collect();
            let steps = r
                .get("steps")
                .map(|a| a.as_arr())
                .unwrap_or(&[])
                .iter()
                .map(|s| Step {
                    device: s_of(s, "d").and_then(|d| d.chars().next()).unwrap_or('t'),
                    secs: n_of(s, "s") as u32,
                    text: s_of(s, "x").unwrap_or_default(),
                    temp: s_of(s, "temp"),
                    speed: s_of(s, "v"),
                    accessory: s_of(s, "acc").filter(|x| !x.is_empty()),
                    program: s_of(s, "prog").filter(|x| !x.is_empty()),
                    mode: s_of(s, "mode"),
                    position: s_of(s, "pos"),
                })
                .collect();
            let mac = r.get("mac").map(|a| a.as_arr()).unwrap_or(&[]);
            let m = |k: usize| mac.get(k).and_then(|v| v.as_f64()).unwrap_or(0.0);
            recipes.push(Recipe {
                id: s_of(r, "id").ok_or_else(|| format!("receta {} sin id", i))?,
                name: s_of(r, "n").unwrap_or_default(),
                collection: s_of(r, "col").unwrap_or_default(),
                kind: s_of(r, "type").unwrap_or_default(),
                servings: n_of(r, "serv").max(1.0) as u32,
                minutes: n_of(r, "min") as u32,
                kcal: n_of(r, "kcal") as u32,
                macros: [m(0), m(1), m(2)],
                devices: s_of(r, "dev").unwrap_or_default(),
                allergens: r.get("alg").map(|a| a.as_arr()).unwrap_or(&[]).iter().filter_map(|v| v.as_str().map(String::from)).collect(),
                note: s_of(r, "note"),
                tip: s_of(r, "tip"),
                ingredients,
                steps,
                rank: i,
                col_rank: 0,
            });
        }
        // posición de 0 a 100 dentro de cada colección (igual que en la interfaz)
        let mut total: HashMap<String, usize> = HashMap::new();
        for r in &recipes {
            *total.entry(r.collection.clone()).or_default() += 1;
        }
        let mut seen: HashMap<String, usize> = HashMap::new();
        for r in recipes.iter_mut() {
            let k = seen.entry(r.collection.clone()).or_default();
            r.col_rank = ((*k as f64) * 100.0 / total[&r.collection] as f64).round() as u32;
            *k += 1;
        }
        let index = recipes.iter().enumerate().map(|(i, r)| (r.id.clone(), i)).collect();
        Ok(Library { recipes, index })
    }

    pub fn get(&self, id: &str) -> Option<&Recipe> {
        self.index.get(id).map(|&i| &self.recipes[i])
    }

    pub fn count_by_collection(&self) -> Vec<(String, usize)> {
        let mut out: Vec<(String, usize)> = Vec::new();
        for r in &self.recipes {
            match out.iter_mut().find(|(c, _)| *c == r.collection) {
                Some(x) => x.1 += 1,
                None => out.push((r.collection.clone(), 1)),
            }
        }
        out
    }

    /// Recomienda `ctx.n` recetas. Usa las mismas reglas que la interfaz web.
    pub fn recommend(&self, ctx: &Context) -> Vec<String> {
        let per = ctx.kcal_day as f64 / 3.0;
        let meal = meal_of(ctx.hour);
        let mut fav_types: HashMap<&str, u32> = HashMap::new();
        for id in &ctx.favorites {
            if let Some(r) = self.get(id) {
                *fav_types.entry(r.kind.as_str()).or_default() += 1;
            }
        }
        let mut scored: Vec<(f64, &Recipe)> = self
            .recipes
            .iter()
            .filter(|r| ctx.allows(r) && !ctx.queue.contains(&r.id) && !(r.kcal < 120 && r.kind != "bebida") && r.kind != "salsa")
            .map(|r| {
                let t = r.kind.as_str();
                let mut s = 100.0 - r.col_rank as f64 * 0.35 + if r.collection == "clasicos" { 8.0 } else { 0.0 };
                match meal {
                    Meal::Breakfast => s += if ["masa", "postre", "bebida"].contains(&t) && r.minutes <= 40 { 45.0 } else { -40.0 },
                    Meal::Lunch => s += if ["carne", "pescado", "arroz", "legumbre"].contains(&t) { 30.0 } else if ["postre", "bebida", "salsa"].contains(&t) { -60.0 } else { 0.0 },
                    Meal::Snack => s += if ["postre", "masa", "bebida"].contains(&t) { 30.0 } else { -15.0 },
                    Meal::Dinner => {
                        s += if ["verdura", "sopa", "pescado"].contains(&t) { 25.0 } else if ["postre", "bebida", "salsa"].contains(&t) { -60.0 } else { 0.0 };
                        if (r.kcal as f64) <= per {
                            s += 12.0;
                        }
                    }
                }
                if (1..=4).contains(&ctx.weekday) && r.minutes > 75 {
                    s -= 30.0;
                }
                s += (fav_types.get(t).copied().unwrap_or(0) as f64 * 8.0).min(24.0);
                if ctx.favorites.contains(&r.id) {
                    s -= 15.0;
                }
                if !matches!(meal, Meal::Breakfast | Meal::Snack) {
                    s -= (r.kcal as f64 - per).abs() / 25.0;
                }
                s += seed_of(&format!("{}{}", ctx.seed, r.id)) * 30.0;
                (s, r)
            })
            .collect();
        scored.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap_or(std::cmp::Ordering::Equal));
        scored.into_iter().take(ctx.n).map(|(_, r)| r.id.clone()).collect()
    }
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Meal {
    Breakfast,
    Lunch,
    Snack,
    Dinner,
}

pub fn meal_of(hour: u32) -> Meal {
    match hour {
        0..=4 => Meal::Dinner,
        5..=10 => Meal::Breakfast,
        11..=15 => Meal::Lunch,
        16..=18 => Meal::Snack,
        _ => Meal::Dinner,
    }
}

/// Lo que el móvil sabe de ti en este momento.
#[derive(Debug, Clone)]
pub struct Context {
    pub hour: u32,
    /// 0 = domingo … 6 = sábado
    pub weekday: u32,
    pub kcal_day: u32,
    pub allergens: Vec<String>,
    /// aparatos que tienes además del Mambo: "fog" = freidora, horno-micro, plancha
    pub devices: String,
    pub favorites: Vec<String>,
    pub queue: Vec<String>,
    /// texto del día (p. ej. "Sat Dec 12 2026") para que las propuestas cambien cada día
    pub seed: String,
    pub n: usize,
}

impl Context {
    pub fn allows(&self, r: &Recipe) -> bool {
        r.allergens.iter().all(|a| !self.allergens.contains(a))
            && r.devices.chars().all(|d| d == 'm' || !"fog".contains(d) || self.devices.contains(d))
    }
}

/// FNV-1a sobre unidades UTF-16, igual que `seedOf` en la interfaz. Devuelve 0..1.
pub fn seed_of(s: &str) -> f64 {
    let mut h: u32 = 2166136261;
    for u in s.encode_utf16() {
        h ^= u as u32;
        h = h.wrapping_mul(16777619);
    }
    h as f64 / 4294967295.0
}

// ---------------------------------------------------------------- textos

/// Hora en 24 h ("19:42") o en 12 h ("7:42 p. m.").
pub fn hhmm(hour: u32, minute: u32, h12: bool) -> String {
    if !h12 {
        return format!("{}:{:02}", hour, minute);
    }
    let h = if hour % 12 == 0 { 12 } else { hour % 12 };
    format!("{}:{:02} {}", h, minute, if hour < 12 { "a. m." } else { "p. m." })
}

/// Duración legible: "5 s", "12 min", "1 h 20 min", "2 días".
pub fn duration(secs: u32) -> String {
    if secs < 60 {
        return format!("{} s", secs);
    }
    if secs < 3600 {
        let (m, r) = (secs / 60, secs % 60);
        return if r > 0 { format!("{} min {} s", m, r) } else { format!("{} min", m) };
    }
    if secs % 86400 == 0 {
        let d = secs / 86400;
        return format!("{} {}", d, if d == 1 { "día" } else { "días" });
    }
    let (h, m) = (secs / 3600, ((secs % 3600) as f64 / 60.0).round() as u32);
    if m > 0 { format!("{} h {} min", h, m) } else { format!("{} h", h) }
}

/// Los ajustes de un paso, como los vería en la pantalla del aparato.
pub fn step_settings(s: &Step) -> String {
    let d = duration(s.secs);
    match s.device {
        'm' => {
            let mut v = vec![d];
            v.push(match &s.temp {
                Some(t) => format!("{} °C", t),
                None => "sin calor".into(),
            });
            v.push(match s.speed.as_deref() {
                Some("turbo") => "turbo".into(),
                Some(x) => format!("vel {}", x.trim_start_matches('v')),
                None => "vel 1".into(),
            });
            if let Some(a) = &s.accessory {
                v.push(a.clone());
            }
            v.join(" · ")
        }
        'f' => {
            let mut v = vec![d, format!("{} °C", s.temp.clone().unwrap_or_default())];
            if let Some(p) = &s.program {
                v.push(format!("programa {}", p));
            }
            v.join(" · ")
        }
        'o' => {
            let m = match s.mode.as_deref() {
                Some("G") => "grill".to_string(),
                Some("C-1") => "combi 1 (micro + grill)".to_string(),
                Some("C-2") => "combi 2 (micro + grill)".to_string(),
                Some(p) if p.starts_with('P') => format!("micro {} %", &p[1..]),
                Some(o) => o.to_string(),
                None => String::new(),
            };
            format!("{} · {}", d, m)
        }
        'g' => {
            let t = match s.temp.as_deref() {
                Some("max") => "a tope".to_string(),
                Some(x) if x.chars().next().map_or(false, |c| c.is_ascii_digit()) => format!("{} °C", x),
                Some(x) => format!("fuego {}", x),
                None => String::new(),
            };
            format!("{} · {} · {}", d, t, s.position.clone().unwrap_or_else(|| "cerrada".into()))
        }
        'w' => format!("espera {}", d),
        _ => d,
    }
}

/// Cantidad escalada a `factor` (nuevas raciones / raciones originales), redondeada para la cocina.
pub fn scale_qty(q: f64, unit: &str, factor: f64) -> String {
    let x = q * factor;
    let frac = |x: f64| -> String {
        let w = x.floor();
        let f = x - w;
        for (v, c) in [(0.25, "¼"), (0.33, "⅓"), (0.5, "½"), (0.66, "⅔"), (0.75, "¾")] {
            if (f - v).abs() < 0.05 {
                return if w > 0.0 { format!("{}{}", w, c) } else { c.to_string() };
            }
        }
        let r = (x * 10.0).round() / 10.0;
        if r.fract() == 0.0 { format!("{}", r as i64) } else { format!("{}", r).replace('.', ",") }
    };
    match unit {
        "g" | "ml" => {
            if x >= 1000.0 {
                let big = (x / 100.0).round() / 10.0;
                let t = if big.fract() == 0.0 { format!("{}", big as i64) } else { format!("{}", big).replace('.', ",") };
                format!("{} {}", t, if unit == "g" { "kg" } else { "l" })
            } else {
                let r = if x >= 50.0 { (x / 5.0).round() * 5.0 } else { x.round() };
                format!("{} {}", r as i64, unit)
            }
        }
        "" | "ud" => frac(x),
        _ => format!("{} {}", frac(x), unit),
    }
}

// ---------------------------------------------------------------- pruebas

#[cfg(test)]
mod tests {
    use super::*;
    const DATA: &str = include_str!("../../ui/recetas.json");

    fn lib() -> Library {
        Library::from_json(DATA).expect("el recetario se lee")
    }

    #[test]
    fn json_basico() {
        let j = parse_json(r#"{"a":[1,2.5,"hóla",true,null],"b":{"c":"🍳"}}"#).unwrap();
        assert_eq!(j.get("a").unwrap().as_arr()[2].as_str(), Some("hóla"));
        assert_eq!(j.get("b").unwrap().get("c").unwrap().as_str(), Some("🍳"));
        assert!(parse_json("[1,").is_err());
    }

    #[test]
    fn hay_1001_recetas_en_6_colecciones() {
        let l = lib();
        assert_eq!(l.recipes.len(), 1001);
        let c = l.count_by_collection();
        assert_eq!(c.len(), 6);
        let get = |k: &str| c.iter().find(|x| x.0 == k).map(|x| x.1).unwrap_or(0);
        assert_eq!(get("clasicos"), 300);
        assert_eq!(get("espana"), 200);
        assert_eq!(get("inter"), 200);
        assert_eq!(get("chefs"), 101);
        assert_eq!(get("street"), 100);
        assert_eq!(get("francia"), 100);
    }

    #[test]
    fn ids_unicos_y_pasos_con_aparato_valido() {
        let l = lib();
        let mut ids = std::collections::HashSet::new();
        for r in &l.recipes {
            assert!(ids.insert(r.id.clone()), "id repetido {}", r.id);
            assert!(!r.steps.is_empty(), "{} sin pasos", r.name);
            for s in &r.steps {
                assert!("mfogtw".contains(s.device), "{}: aparato {}", r.name, s.device);
                if s.device == 'm' {
                    if let Some(t) = &s.temp {
                        let t: u32 = t.parse().unwrap();
                        assert!((37..=120).contains(&t), "{}: {} °C", r.name, t);
                    }
                }
            }
        }
    }

    #[test]
    fn recomienda_sin_alergenos_ni_aparatos_que_faltan() {
        let l = lib();
        let ctx = Context {
            hour: 21, weekday: 3, kcal_day: 2000,
            allergens: vec!["pescado".into(), "gluten".into()],
            devices: "f".into(), favorites: vec![], queue: vec![], seed: "Wed Dec 16 2026".into(), n: 12,
        };
        let ids = l.recommend(&ctx);
        assert_eq!(ids.len(), 12);
        for id in ids {
            let r = l.get(&id).unwrap();
            assert!(!r.allergens.iter().any(|a| a == "pescado" || a == "gluten"), "{}", r.name);
            assert!(!r.devices.contains('o') && !r.devices.contains('g'), "{}", r.name);
            assert_ne!(r.kind, "salsa");
        }
    }

    #[test]
    fn la_semilla_cambia_las_propuestas_cada_dia() {
        let l = lib();
        let mut ctx = Context { hour: 13, weekday: 6, kcal_day: 2000, allergens: vec![], devices: "fog".into(), favorites: vec![], queue: vec![], seed: "Sat Dec 12 2026".into(), n: 8 };
        let a = l.recommend(&ctx);
        ctx.seed = "Sun Dec 13 2026".into();
        let b = l.recommend(&ctx);
        assert_ne!(a, b);
    }

    #[test]
    fn horas_en_12_y_24() {
        assert_eq!(hhmm(19, 42, false), "19:42");
        assert_eq!(hhmm(19, 42, true), "7:42 p. m.");
        assert_eq!(hhmm(0, 5, true), "12:05 a. m.");
        assert_eq!(hhmm(12, 0, true), "12:00 p. m.");
    }

    #[test]
    fn duraciones_y_cantidades() {
        assert_eq!(duration(5), "5 s");
        assert_eq!(duration(600), "10 min");
        assert_eq!(duration(4800), "1 h 20 min");
        assert_eq!(duration(172800), "2 días");
        assert_eq!(scale_qty(700.0, "g", 0.5), "350 g");
        assert_eq!(scale_qty(700.0, "g", 2.0), "1,4 kg");
        assert_eq!(scale_qty(1.0, "ud", 1.5), "1½");
        assert_eq!(scale_qty(2.0, "cdas", 0.25), "½ cdas");
    }

    #[test]
    fn ajustes_del_mambo_como_en_su_pantalla() {
        let l = lib();
        let r = l.get("crema-de-calabacin").expect("existe");
        assert_eq!(step_settings(&r.steps[2]), "5 min · 120 °C · vel 1");
        assert_eq!(step_settings(&r.steps[1]), "5 s · sin calor · vel 5");
    }
}
