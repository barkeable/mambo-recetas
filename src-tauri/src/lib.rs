//! Envoltorio Tauri: muestra la interfaz (carpeta `ui/`) y le presta el cerebro en Rust (`mambo-core`).
use mambo_core::{hhmm, Context, Library};
use std::sync::OnceLock;

static LIB: OnceLock<Library> = OnceLock::new();

fn lib() -> &'static Library {
    LIB.get_or_init(|| Library::from_json(include_str!("../../ui/recetas.json")).expect("recetario válido"))
}

/// Propuestas "Para ti". La interfaz la llama al abrir Inicio; si falla, usa su propia copia en JS.
#[tauri::command]
#[allow(clippy::too_many_arguments)]
fn recomendar(hora: u32, dia_semana: u32, kcal: u32, alergenos: Vec<String>, aparatos: String, favoritas: Vec<String>, cola: Vec<String>, semilla: String, n: usize) -> Vec<String> {
    lib().recommend(&Context { hour: hora, weekday: dia_semana, kcal_day: kcal, allergens: alergenos, devices: aparatos, favorites: favoritas, queue: cola, seed: semilla, n })
}

/// Hora en formato 12 h o 24 h.
#[tauri::command]
fn hora(h: u32, m: u32, doce: bool) -> String {
    hhmm(h, m, doce)
}

#[tauri::command]
fn version() -> String {
    format!("Mambo Recetas {} · {} recetas", env!("CARGO_PKG_VERSION"), lib().recipes.len())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![recomendar, hora, version])
        .run(tauri::generate_context!())
        .expect("no se pudo arrancar Mambo Recetas");
}
