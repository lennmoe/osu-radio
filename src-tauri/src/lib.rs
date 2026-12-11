mod discord;
mod scanner;

use serde::Serialize;
use std::sync::Arc;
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
    let songs = tauri::async_runtime::spawn_blocking(move || scanner::scan(&dir))
        .await
        .map_err(|e| e.to_string())?;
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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let discord = Arc::new(discord::Discord::default());
    let idle = Arc::clone(&discord);
    std::thread::spawn(move || idle.set_idle());

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(discord)
        .invoke_handler(tauri::generate_handler![scan_songs, discord_update, discord_set_enabled])
        .run(tauri::generate_context!())
        .expect("error while running osu!radio");
}
