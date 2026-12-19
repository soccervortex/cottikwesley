#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use mp_core::games::{detect_all, DetectedGame};
use mp_core::profiles::{default_root, Profile, Store};

fn store() -> Store { Store::new(default_root()) }
fn e(x: std::io::Error) -> String { x.to_string() }

#[tauri::command]
fn detect_games() -> Vec<DetectedGame> { detect_all() }

#[tauri::command]
fn list_profiles(game: Option<String>) -> Vec<Profile> { store().list(game.as_deref()) }

#[tauri::command]
fn create_profile(game: String, name: String, loader: String) -> Result<Profile, String> { store().create(&game, &name, &loader).map_err(e) }

#[tauri::command]
fn delete_profile(game: String, id: String) -> Result<(), String> { store().delete(&game, &id).map_err(e) }

/// Copies the profile's mods into the detected game's mod folder (only files this app placed earlier are replaced).
#[tauri::command]
fn activate_profile(game: String, id: String) -> Result<usize, String> {
    let g = detect_all().into_iter().find(|g| g.slug == game).ok_or("game not found on this PC")?;
    store().activate(&game, &id, &g.mod_dir).map_err(e)
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![detect_games, list_profiles, create_profile, delete_profile, activate_profile])
        .run(tauri::generate_context!())
        .expect("error while running the companion");
}
