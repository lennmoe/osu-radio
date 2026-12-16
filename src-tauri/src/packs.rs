use std::{
    io::{self, Cursor, Read, Seek, SeekFrom},
    path::{Path, PathBuf},
    time::Duration,
};

const CHUNK: u64 = 4 * 1024 * 1024;
const PACKS_HOST: &str = "https://packs.ppy.sh/";

struct RemoteFile {
    agent: ureq::Agent,
    url: String,
    len: u64,
    pos: u64,
    start: u64,
    buf: Vec<u8>,
}

impl RemoteFile {
    fn open(url: &str) -> Result<Self, String> {
        let agent: ureq::Agent = ureq::Agent::config_builder()
            .timeout_global(Some(Duration::from_secs(60)))
            .build()
            .into();
        let resp = agent.head(url).call().map_err(|e| e.to_string())?;
        let len = resp
            .headers()
            .get("content-length")
            .and_then(|v| v.to_str().ok())
            .and_then(|v| v.parse().ok())
            .ok_or("pack size unknown")?;
        Ok(Self { agent, url: url.into(), len, pos: 0, start: 0, buf: Vec::new() })
    }

    fn fill(&mut self) -> io::Result<()> {
        let start = if self.len - self.pos < CHUNK { self.len.saturating_sub(CHUNK) } else { self.pos };
        let end = (start + CHUNK).min(self.len) - 1;
        let mut resp = self
            .agent
            .get(&self.url)
            .header("Range", format!("bytes={start}-{end}"))
            .call()
            .map_err(io::Error::other)?;
        if resp.status().as_u16() != 206 {
            return Err(io::Error::other("server does not support partial downloads"));
        }
        self.buf = resp
            .body_mut()
            .with_config()
            .limit(CHUNK + 1)
            .read_to_vec()
            .map_err(io::Error::other)?;
        self.start = start;
        Ok(())
    }

    fn cached(&self) -> bool {
        self.pos >= self.start && self.pos < self.start + self.buf.len() as u64
    }
}

impl Read for RemoteFile {
    fn read(&mut self, out: &mut [u8]) -> io::Result<usize> {
        if self.pos >= self.len || out.is_empty() {
            return Ok(0);
        }
        if !self.cached() {
            self.fill()?;
            if !self.cached() {
                return Err(io::Error::other("short read from pack"));
            }
        }
        let offset = (self.pos - self.start) as usize;
        let n = out.len().min(self.buf.len() - offset);
        out[..n].copy_from_slice(&self.buf[offset..offset + n]);
        self.pos += n as u64;
        Ok(n)
    }
}

impl Seek for RemoteFile {
    fn seek(&mut self, to: SeekFrom) -> io::Result<u64> {
        let pos = match to {
            SeekFrom::Start(p) => i128::from(p),
            SeekFrom::End(d) => i128::from(self.len) + i128::from(d),
            SeekFrom::Current(d) => i128::from(self.pos) + i128::from(d),
        };
        self.pos = u64::try_from(pos).map_err(|_| io::Error::new(io::ErrorKind::InvalidInput, "negative seek"))?;
        Ok(self.pos)
    }
}

fn check_url(url: &str) -> Result<(), String> {
    let rest = url.strip_prefix(PACKS_HOST).ok_or("not a packs.ppy.sh URL")?;
    let path = rest.split('?').next().unwrap_or_default();
    if path.is_empty() || path.contains('/') || !path.to_ascii_lowercase().ends_with(".zip") {
        return Err("not a beatmap pack URL".into());
    }
    Ok(())
}

fn base_name(entry: &str) -> &str {
    entry.rsplit(['/', '\\']).next().unwrap_or(entry)
}

fn is_set(entry: &str, set_id: &str) -> bool {
    let base = base_name(entry);
    base.to_ascii_lowercase().ends_with(".osz") && base.split([' ', '.']).next() == Some(set_id)
}

fn folder_name(osz: &str) -> String {
    let stem = &osz[..osz.len() - ".osz".len()];
    let clean: String = stem
        .chars()
        .map(|c| if matches!(c, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*') || c.is_control() { '_' } else { c })
        .collect();
    clean.trim_end_matches(['.', ' ']).to_string()
}

pub fn download(pack_url: &str, set_id: u64, songs_dir: &Path) -> Result<PathBuf, String> {
    check_url(pack_url)?;
    let set_id = set_id.to_string();

    let mut pack = zip::ZipArchive::new(RemoteFile::open(pack_url)?).map_err(|e| e.to_string())?;
    let entry = pack
        .file_names()
        .flatten()
        .find(|n| is_set(n, &set_id))
        .map(|n| n.into_owned())
        .ok_or("map not found in its pack")?;

    let mut osz = Vec::new();
    pack.by_name(&entry)
        .map_err(|e| e.to_string())?
        .read_to_end(&mut osz)
        .map_err(|e| e.to_string())?;

    let name = folder_name(base_name(&entry));
    if name.is_empty() {
        return Err("invalid map name in pack".into());
    }
    let target = songs_dir.join(name);
    zip::ZipArchive::new(Cursor::new(osz))
        .and_then(|mut a| a.extract(&target))
        .map_err(|e| e.to_string())?;
    Ok(target)
}
