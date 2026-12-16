use discord_rich_presence::{
    DiscordIpc, DiscordIpcClient,
    activity::{Activity, ActivityType, Assets, Button, Timestamps},
};
use serde::Deserialize;
use std::{
    collections::HashMap,
    sync::{
        Mutex,
        atomic::{AtomicBool, AtomicU64, Ordering},
    },
    time::{Duration, SystemTime, UNIX_EPOCH},
};

const DEFAULT_CLIENT_ID: &str = "1037879885772890232";
const IDLE_KEY: &str = "logo";

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Presence {
    title: String,
    artist: String,
    #[serde(rename = "beatmapSetID")]
    beatmap_set_id: String,
    is_playing: bool,
    current_time: f64,
    duration: f64,
    rate: f64,
    mod_label: String,
    mod_short: String,
}

#[derive(Default)]
pub struct Discord {
    client: Mutex<Option<DiscordIpcClient>>,
    covers: Mutex<HashMap<String, String>>,
    latest: AtomicU64,
    disabled: AtomicBool,
}

impl Discord {
    pub fn next_seq(&self) -> u64 {
        self.latest.fetch_add(1, Ordering::SeqCst) + 1
    }

    fn is_latest(&self, seq: u64) -> bool {
        self.latest.load(Ordering::SeqCst) == seq
    }

    fn with_client(&self, f: impl FnOnce(&mut DiscordIpcClient) -> bool) {
        let mut guard = self.client.lock().unwrap();
        if self.disabled.load(Ordering::SeqCst) {
            return;
        }
        if guard.is_none() {
            let id = std::env::var("DISCORD_CLIENT_ID").unwrap_or_else(|_| DEFAULT_CLIENT_ID.into());
            let mut client = DiscordIpcClient::new(id);
            if client.connect().is_err() {
                return;
            }
            *guard = Some(client);
        }
        let ok = guard.as_mut().is_some_and(f);
        if !ok {
            if let Some(mut c) = guard.take() {
                let _ = c.close();
            }
        }
    }

    pub fn set_enabled(&self, enabled: bool) {
        self.disabled.store(!enabled, Ordering::SeqCst);
        if enabled {
            return;
        }
        if let Some(mut c) = self.client.lock().unwrap().take() {
            let _ = c.clear_activity();
            let _ = c.close();
        }
    }

    pub fn set_idle(&self) {
        self.with_client(|c| {
            let activity = Activity::new()
                .details("Idle")
                .activity_type(ActivityType::Listening)
                .assets(Assets::new().large_image(IDLE_KEY));
            c.set_activity(activity).is_ok()
        });
    }

    fn cover_key(&self, beatmap_set_id: &str) -> String {
        if beatmap_set_id.is_empty() {
            return IDLE_KEY.into();
        }
        if let Some(key) = self.covers.lock().unwrap().get(beatmap_set_id) {
            return key.clone();
        }
        let url = format!("https://assets.ppy.sh/beatmaps/{beatmap_set_id}/covers/list@2x.jpg");
        let agent: ureq::Agent = ureq::Agent::config_builder()
            .timeout_global(Some(Duration::from_secs(3)))
            .build()
            .into();
        let key = match agent.head(&url).call() {
            Ok(_) => url,
            Err(_) => IDLE_KEY.into(),
        };
        self.covers.lock().unwrap().insert(beatmap_set_id.into(), key.clone());
        key
    }

    pub fn update(&self, seq: u64, p: Presence) {
        let cover = self.cover_key(&p.beatmap_set_id);
        let map_url = format!("https://osu.ppy.sh/beatmapsets/{}", p.beatmap_set_id);
        let buttons = if p.beatmap_set_id.is_empty() {
            Vec::new()
        } else {
            vec![Button::new("Go to this map on osu!", map_url.as_str())]
        };

        if p.is_playing {
            let details = if p.mod_label.is_empty() { p.title.clone() } else { format!("{} +{}", p.title, p.mod_short) };
            let mut activity = Activity::new()
                .details(details)
                .state(p.artist.as_str())
                .activity_type(ActivityType::Listening)
                .assets(Assets::new().large_image(cover.as_str()))
                .buttons(buttons);
            if let Some(ts) = timestamps(p.current_time, p.duration, p.rate) {
                activity = activity.timestamps(ts);
            }
            self.with_client(|c| !self.is_latest(seq) || c.set_activity(activity).is_ok());
        } else {
            let large_text = if p.mod_label.is_empty() { "Paused".to_string() } else { format!("{} · Paused", p.mod_label) };
            let activity = Activity::new()
                .state(p.artist.as_str())
                .activity_type(ActivityType::Listening)
                .assets(Assets::new().large_image(cover.as_str()).large_text(large_text))
                .buttons(buttons);
            self.with_client(|c| !self.is_latest(seq) || c.set_activity(activity).is_ok());
        }
    }
}

fn timestamps(current_time: f64, duration: f64, rate: f64) -> Option<Timestamps> {
    if !(duration.is_finite() && duration > 0.0) {
        return None;
    }
    let rate = if rate > 0.0 { rate } else { 1.0 };
    let current = if current_time.is_finite() { current_time.max(0.0) } else { 0.0 };
    let now_ms = SystemTime::now().duration_since(UNIX_EPOCH).ok()?.as_millis() as i64;
    let end = now_ms + (((duration - current) / rate) * 1000.0) as i64;
    let start = end - ((duration / rate) * 1000.0) as i64;
    Some(Timestamps::new().start(start).end(end))
}
