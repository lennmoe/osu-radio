use lofty::{config::ParseOptions, file::AudioFile, probe::Probe};
use rayon::prelude::*;
use serde::Serialize;
use std::{
    fs,
    io::Read,
    path::{Path, PathBuf},
    time::UNIX_EPOCH,
};

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Song {
    id: String,
    #[serde(rename = "beatmapSetID")]
    beatmap_set_id: String,
    title: String,
    artist: String,
    creator: String,
    audio_path: String,
    folder_path: String,
    bpm: u32,
    duration: f64,
    date_added: f64,
    has_storyboard: bool,
}

fn audio_duration(path: &Path) -> f64 {
    let options = ParseOptions::new().read_tags(false).read_cover_art(false);
    let read = || -> Option<f64> {
        let probe = Probe::open(path).ok()?.options(options).guess_file_type().ok()?;
        Some(probe.read().ok()?.properties().duration().as_secs_f64())
    };
    read().unwrap_or(0.0)
}

pub fn songs_dir(custom: Option<&str>) -> Option<PathBuf> {
    if let Some(custom) = custom {
        let custom = Path::new(custom);
        return [custom.join("Songs"), custom.to_path_buf()].into_iter().find(|p| p.is_dir());
    }
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(p) = std::env::var("OSU_PATH") {
        candidates.push(p.into());
    }
    candidates.push("C:/Osu!".into());
    if let Ok(local) = std::env::var("LOCALAPPDATA") {
        candidates.push(Path::new(&local).join("osu!"));
    }
    candidates.into_iter().map(|p| p.join("Songs")).find(|p| p.is_dir())
}

pub fn scan(songs_dir: &Path) -> Vec<Song> {
    let Ok(entries) = fs::read_dir(songs_dir) else {
        return Vec::new();
    };
    let folders: Vec<PathBuf> = entries.flatten().map(|e| e.path()).filter(|p| p.is_dir()).collect();

    let mut songs: Vec<Song> = folders.par_iter().filter_map(|f| read_folder(f)).collect();
    songs.sort_by_cached_key(|s| (s.artist.to_lowercase(), s.title.to_lowercase()));
    songs
}

#[derive(Default)]
struct OsuMeta {
    title: String,
    title_unicode: String,
    artist: String,
    artist_unicode: String,
    creator: String,
    beatmap_set_id: String,
    audio_filename: String,
    bpm: u32,
    storyboard: bool,
}

fn parse_osu(content: &str) -> OsuMeta {
    let mut meta = OsuMeta::default();
    let mut section = "";

    for raw in content.lines() {
        let line = raw.trim();
        if line.starts_with('[') {
            section = line;
            continue;
        }
        if line.is_empty() {
            continue;
        }
        match section {
            "[General]" | "[Metadata]" => {
                let Some((key, value)) = line.split_once(':') else { continue };
                let value = value.trim().to_string();
                match key.trim() {
                    "AudioFilename" => meta.audio_filename = value,
                    "Title" => meta.title = value,
                    "TitleUnicode" => meta.title_unicode = value,
                    "Artist" => meta.artist = value,
                    "ArtistUnicode" => meta.artist_unicode = value,
                    "Creator" => meta.creator = value,
                    "BeatmapSetID" => meta.beatmap_set_id = value,
                    _ => {}
                }
            }
            "[Events]" if !meta.storyboard => {
                meta.storyboard = is_sprite(line);
            }
            "[TimingPoints]" if meta.bpm == 0 => {
                let beat_length = line.split(',').nth(1).and_then(|v| v.trim().parse::<f64>().ok());
                if let Some(bl) = beat_length.filter(|bl| bl.is_finite() && *bl > 0.0) {
                    meta.bpm = (60000.0 / bl).round() as u32;
                }
            }
            "[Colours]" | "[HitObjects]" => break,
            _ => {}
        }
    }
    meta
}

fn is_sprite(line: &str) -> bool {
    line.starts_with("Sprite,") || line.starts_with("Animation,")
}

fn osb_has_sprites(path: &Path) -> bool {
    let mut head = Vec::new();
    let read = fs::File::open(path).and_then(|f| f.take(64 * 1024).read_to_end(&mut head));
    read.is_ok() && String::from_utf8_lossy(&head).lines().any(|l| is_sprite(l.trim_start()))
}

fn has_ext(name: &str, exts: &[&str]) -> bool {
    let lower = name.to_ascii_lowercase();
    exts.iter().any(|e| lower.ends_with(e))
}

pub fn read_folder(folder: &Path) -> Option<Song> {
    let files: Vec<String> = fs::read_dir(folder)
        .ok()?
        .flatten()
        .filter_map(|e| e.file_name().into_string().ok())
        .collect();

    let osu_file = files.iter().find(|f| has_ext(f, &[".osu"]))?;
    let bytes = fs::read(folder.join(osu_file)).ok()?;
    let meta = parse_osu(&String::from_utf8_lossy(&bytes));

    let declared = (!meta.audio_filename.is_empty())
        .then(|| folder.join(&meta.audio_filename))
        .filter(|p| p.is_file());
    let audio = declared.or_else(|| {
        files
            .iter()
            .find(|f| has_ext(f, &[".mp3", ".ogg"]))
            .map(|f| folder.join(f))
    })?;

    let folder_name = folder.file_name()?.to_string_lossy().into_owned();
    let title = [meta.title, meta.title_unicode]
        .into_iter()
        .find(|t| !t.is_empty())
        .unwrap_or_else(|| folder_name.clone());
    let artist = [meta.artist, meta.artist_unicode]
        .into_iter()
        .find(|a| !a.is_empty())
        .unwrap_or_else(|| "Unknown artist".to_string());
    let date_added = fs::metadata(folder)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map_or(0.0, |d| d.as_secs_f64() * 1000.0);

    let beatmap_set_id = if meta.beatmap_set_id.is_empty() || meta.beatmap_set_id == "-1" {
        folder_name.split(' ').next().unwrap_or_default().to_string()
    } else {
        meta.beatmap_set_id
    };

    let has_storyboard = meta.storyboard
        || files
            .iter()
            .filter(|f| has_ext(f, &[".osb"]))
            .any(|f| osb_has_sprites(&folder.join(f)));

    Some(Song {
        id: folder_name,
        beatmap_set_id,
        title,
        artist,
        creator: meta.creator,
        audio_path: audio.to_string_lossy().into_owned(),
        folder_path: folder.to_string_lossy().into_owned(),
        bpm: meta.bpm,
        duration: audio_duration(&audio),
        date_added,
        has_storyboard,
    })
}
