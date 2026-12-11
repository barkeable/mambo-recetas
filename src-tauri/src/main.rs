// Evita una ventana de consola extra en Windows (en Android no hace nada).
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    mambo_recetas_lib::run()
}
