# osu!radio

A desktop music player for your osu! beatmaps. It reads your `Songs` folder and
plays the music, with playlists, a queue and Discord Rich Presence.

## Features

- Library with search and sorting, plus playlists, likes and a play queue
- Shuffle, repeat, and a `DT` button that plays at 1.5x
- Discord Rich Presence and media key support
- Settings: osu! folder, Discord on/off, fade between tracks
- Remembers your volume, playlists and preferences

## Install

Download the installer from the releases and run it (Windows 10/11).

Your osu! folder is detected automatically. If it isn't, open **Settings** (gear
icon, top left) and pick it with **Browse…**.

## Shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play / pause |
| `←` / `→` | Previous / next |
| `S` | Shuffle |
| `R` | Repeat mode |
| `L` | Like |

## Development

Requires [Bun](https://bun.sh/) and [Rust](https://rustup.rs/).

```bash
bun install
bun run app:dev     # run the app
bun run app:build   # build the installer
```

Built with Tauri 2, Next.js, React and Tailwind CSS.
