mod discord;
mod scanner;

use std::sync::Arc;
use tauri::{AppHandle, Manager, State};

#[tauri::command]
async fn scan_songs(app: AppHandle) -> Result<Vec<scanner::Song>, String> {
    let Some(dir) = scanner::songs_dir() else {
        return Ok(Vec::new());
    };
    // Lets the webview stream audio files from the Songs folder via asset://.
    app.asset_protocol_scope()
        .allow_directory(&dir, true)
        .map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || scanner::scan(&dir))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn discord_update(discord: State<'_, Arc<discord::Discord>>, presence: discord::Presence) -> Result<(), String> {
    let discord = Arc::clone(&discord);
    let seq = discord.next_seq();
    tauri::async_runtime::spawn_blocking(move || discord.update(seq, presence))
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
        .manage(discord)
        .invoke_handler(tauri::generate_handler![scan_songs, discord_update])
        .run(tauri::generate_context!())
        .expect("error while running osu!radio");
}
