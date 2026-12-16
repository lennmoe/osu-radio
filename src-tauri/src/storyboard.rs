use serde::Serialize;
use std::{
    fs,
    path::{Path, PathBuf},
};

#[derive(Serialize, Default)]
pub struct Files {
    osb: Option<String>,
    events: Option<String>,
}

fn text(path: &Path) -> Option<String> {
    fs::read(path).ok().map(|b| String::from_utf8_lossy(&b).into_owned())
}

fn events_section(content: &str) -> Option<String> {
    let start = content.find("[Events]")?;
    let rest = &content[start..];
    let end = rest["[Events]".len()..].find("\n[").map_or(rest.len(), |i| i + "[Events]".len());
    Some(rest[..end].to_string())
}

pub fn read(dir: &Path) -> Files {
    let mut paths: Vec<PathBuf> = fs::read_dir(dir)
        .map(|r| r.flatten().map(|e| e.path()).collect())
        .unwrap_or_default();
    paths.sort();
    let find = |ext: &str| {
        paths
            .iter()
            .find(|p| p.extension().is_some_and(|e| e.eq_ignore_ascii_case(ext)))
            .cloned()
    };
    Files {
        osb: find("osb").and_then(|p| text(&p)),
        events: find("osu").and_then(|p| text(&p)).and_then(|t| events_section(&t)),
    }
}
