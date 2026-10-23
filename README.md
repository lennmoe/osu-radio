# osu!radio

A desktop music player for your osu! beatmap collection — playlists, Discord Rich
Presence, OS media keys, a play queue, speed mods and a UI that tints itself to
the current map. Ships as a ~3 MB Windows installer (Tauri).

## Features

- **Auto-scan on launch** — reads your osu! `Songs` folder on startup (in Rust,
  in parallel); a rescan button lives in the library header
- **Library** — search by title / artist / mapper, sort by Artist, Title, BPM or
  Newest (folder date); handles thousands of maps (virtualized list)
- **Playlists** — create, rename, delete; add any track with ⊕; play in order or
  shuffled; next / previous stay inside the playlist
- **Play queue** — hover a track to *Play next* or add it to the queue; the queue
  is consumed before linear playback
- **Repeat modes** — off / all / one (persisted)
- **Speed mod** — `DT` plays at 1.5x with the pitch preserved
- **Discord Rich Presence** — title, artist, cover, map button and a progress bar
  whose timestamps follow the playback rate (DT finishes sooner)
- **OS media integration** — hardware media keys and the Windows "now playing"
  overlay via the Media Session API
- **Likes**, **shuffle**, seekable progress bar, keyboard shortcuts

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play / pause |
| `←` / `→` | Previous / next track |
| `S` | Shuffle |
| `R` | Cycle repeat mode |
| `L` | Like / unlike current track |

## Install

Download `osu!radio_x.y.z_x64-setup.exe` from the releases and run it. Needs
Windows 10/11 (WebView2 is already included) and osu! installed with beatmaps.
[Discord Desktop](https://discord.com/download) is optional, for Rich Presence.

The `Songs` folder is found automatically in `C:/Osu!` or `%LOCALAPPDATA%\osu!`.
For another location, set the `OSU_PATH` environment variable to your osu! folder
(the one containing `Songs`).

## Discord Rich Presence setup

A default application id is built in. To use your own:

1. Create an application at the
   [Discord Developer Portal](https://discord.com/developers/applications)
2. Set the `DISCORD_CLIENT_ID` environment variable to its **Application ID**
3. (Optional) upload a Rich Presence asset named `logo` for the idle image
4. Keep Discord Desktop running — the app reconnects on its own if Discord
   starts later

## Troubleshooting

**Songs not loading** — check `OSU_PATH` points at the folder that contains
`Songs`, and that beatmaps have valid `.osu` files.

**Discord presence not updating** — make sure Discord Desktop is running and
`DISCORD_CLIENT_ID` (if set) matches an existing application.

## Development

Requires [Bun](https://bun.sh/), [Rust](https://rustup.rs/) and the MSVC build
tools.

```bash
bun install
bun run app:dev     # desktop app with hot reload
bun run app:build   # src-tauri/target/release/osu-radio.exe + NSIS installer
bun run lint        # eslint
```

## Tech

Tauri 2 (Rust) · Next.js 14 static export · React 18 · TypeScript · Tailwind CSS ·
`discord-rich-presence` · `rayon`
