mod discord;
mod packs;
mod scanner;
mod storyboard;

use serde::Serialize;
use std::{path::PathBuf, sync::Arc};
use tauri::{AppHandle, Manager, State};

#[derive(Serialize, Default)]
#[serde(rename_all = "camelCase")]
struct Library {
    songs_dir: Option<String>,
    songs: Vec<scanner::Song>,
}

#[tauri::command]
async fn scan_songs(app: AppHandle, osu_path: Option<String>) -> Result<Library, String> {
    let Some(dir) = scanner::songs_dir(osu_path.as_deref()) else {
        return Ok(Library::default());
    };
    app.asset_protocol_scope()
        .allow_directory(&dir, true)
        .map_err(|e| e.to_string())?;
    let songs_dir = Some(dir.to_string_lossy().into_owned());
    let started = std::time::Instant::now();
    eprintln!("[scan] start {}", dir.display());
    let songs = tauri::async_runtime::spawn_blocking(move || scanner::scan(&dir))
        .await
        .map_err(|e| e.to_string())?;
    eprintln!("[scan] {} songs in {:?}", songs.len(), started.elapsed());
    Ok(Library { songs_dir, songs })
}

#[tauri::command]
async fn discord_update(discord: State<'_, Arc<discord::Discord>>, presence: discord::Presence) -> Result<(), String> {
    let discord = Arc::clone(&discord);
    let seq = discord.next_seq();
    tauri::async_runtime::spawn_blocking(move || discord.update(seq, presence))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn discord_set_enabled(discord: State<'_, Arc<discord::Discord>>, enabled: bool) -> Result<(), String> {
    let discord = Arc::clone(&discord);
    tauri::async_runtime::spawn_blocking(move || discord.set_enabled(enabled))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn owc_download(pack_url: String, set_id: u64, osu_path: Option<String>) -> Result<scanner::Song, String> {
    let dir = scanner::songs_dir(osu_path.as_deref()).ok_or("osu! Songs folder not found")?;
    tauri::async_runtime::spawn_blocking(move || {
        let folder = packs::download(&pack_url, set_id, &dir)?;
        scanner::read_folder(&folder).ok_or_else(|| "downloaded map has no playable audio".to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn read_storyboard(folder: String, osu_path: Option<String>) -> Result<storyboard::Files, String> {
    let root = scanner::songs_dir(osu_path.as_deref()).ok_or("osu! Songs folder not found")?;
    let (Ok(root), Ok(dir)) = (root.canonicalize(), PathBuf::from(folder).canonicalize()) else {
        return Err("map folder not found".into());
    };
    if !dir.starts_with(&root) {
        return Err("map folder is outside the Songs folder".into());
    }
    tauri::async_runtime::spawn_blocking(move || storyboard::read(&dir))
        .await
        .map_err(|e| e.to_string())
}

#[cfg(windows)]
fn window_effect() -> tauri::window::Effect {
    if windows_version::OsVersion::current().build >= 22000 {
        tauri::window::Effect::Acrylic
    } else {
        tauri::window::Effect::Blur
    }
}

#[cfg(not(windows))]
fn window_effect() -> tauri::window::Effect {
    tauri::window::Effect::HudWindow
}

#[tauri::command]
fn set_transparency(window: tauri::WebviewWindow, enabled: bool) -> Result<(), String> {
    let effects = enabled.then(|| tauri::window::EffectsBuilder::new().effect(window_effect()).build());
    window.set_effects(effects).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let discord = Arc::new(discord::Discord::default());

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(discord)
        .invoke_handler(tauri::generate_handler![scan_songs, discord_update, discord_set_enabled, owc_download, read_storyboard, set_transparency])
        .run(tauri::generate_context!())
        .expect("error while running osu!radio");
}
