# osu!radio

A desktop music player for your osu! beatmaps. It reads your `Songs` folder and
plays the music, with playlists, a queue and Discord Rich Presence.

## Features

- Library with search and sorting, plus playlists, likes and a play queue
- **osu! World Cup** mappools from every edition: maps you don't have play as
  previews, and 2023–2026 maps download straight into your Songs folder
- Mods: `HT` (0.75x), `DT` (1.5x) and `NC` (1.5x, pitched up)
- Discord Rich Presence and media key support
- Settings: osu! folder, accent color, Discord on/off, fade between tracks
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

## Credits

OWC mappool data comes from the [osu! wiki](https://osu.ppy.sh/wiki/en/Tournaments/OWC)
(CC BY-NC 4.0), compiled by [osu!wave](https://github.com/tohrumeow/osu-wave) (MIT).
