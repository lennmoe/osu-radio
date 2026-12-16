import { Song } from '@/types';

export type OwcMod = 'NM' | 'HD' | 'HR' | 'DT' | 'FM' | 'TB';

export interface OwcRow {
  year: number;
  stage: string;
  mod: OwcMod;
  slot: number;
  setId: number;
  mapId: number;
  artist: string;
  title: string;
  mapper: string;
  custom?: boolean;
}

export interface OwcData {
  packs: Record<string, string>;
  rows: OwcRow[];
}

export interface OwcEntry extends OwcRow {
  song: Song;
  local: boolean;
}

export interface OwcCatalogue {
  entries: OwcEntry[];
  years: number[];
  packs: Record<string, string>;
}

export const MOD_COLOR: Record<OwcMod, string> = {
  NM: '#60a5fa',
  HD: '#facc15',
  HR: '#f87171',
  DT: '#c084fc',
  FM: '#4ade80',
  TB: '#e5e7eb',
};

export const editionName = (year: number): string => (year < 100 ? `OWC #${year}` : `OWC ${year}`);

export const previewUrl = (setId: number | string): string => `https://b.ppy.sh/preview/${setId}.mp3`;

export function packUrl(packs: Record<string, string>, entry: OwcRow): string | undefined {
  return packs[`${entry.year} ${entry.stage}`];
}

export function buildCatalogue(data: OwcData, songs: Song[]): OwcCatalogue {
  const local = new Map<string, Song>();
  for (const s of songs) if (s.beatmapSetID && !local.has(s.beatmapSetID)) local.set(s.beatmapSetID, s);

  const remote = new Map<number, Song>();
  const entries = data.rows.map((row): OwcEntry => {
    const owned = local.get(String(row.setId));
    if (owned) return { ...row, song: owned, local: true };
    let song = remote.get(row.setId);
    if (!song) {
      song = {
        id: `owc:${row.setId}`,
        beatmapSetID: String(row.setId),
        title: row.title,
        artist: row.artist,
        creator: row.mapper,
        audioPath: previewUrl(row.setId),
        folderPath: '',
        bpm: 0,
        duration: 0,
        dateAdded: 0,
        remote: true,
      };
      remote.set(row.setId, song);
    }
    return { ...row, song, local: false };
  });

  const years = Array.from(new Set(data.rows.map((r) => r.year))).sort((a, b) => b - a);
  return { entries, years, packs: data.packs };
}

export function remoteSongs(catalogue: OwcCatalogue | null): Song[] {
  if (!catalogue) return [];
  const seen = new Set<string>();
  const out: Song[] = [];
  for (const e of catalogue.entries) {
    if (e.local || seen.has(e.song.id)) continue;
    seen.add(e.song.id);
    out.push(e.song);
  }
  return out;
}
