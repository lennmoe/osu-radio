export interface Song {
  id: string;
  beatmapSetID: string;
  title: string;
  artist: string;
  creator: string;
  audioPath: string;
  folderPath: string;
  bpm: number;
  duration: number;
  dateAdded: number;
  hasStoryboard?: boolean;
  remote?: boolean;
}

export interface Playlist {
  id: string;
  name: string;
  songIds: string[];
  createdAt: number;
}

export type PlaybackMod = 'none' | 'ht' | 'dt' | 'nc';

export const MODS: Exclude<PlaybackMod, 'none'>[] = ['ht', 'dt', 'nc'];

export type RepeatMode = 'off' | 'all' | 'one';

export type SortKey = 'artist' | 'title' | 'bpm' | 'added';

export const SORT_LABEL: Record<SortKey, string> = {
  artist: 'Artist',
  title: 'Title',
  bpm: 'BPM',
  added: 'Newest',
};

export const MOD_RATE: Record<PlaybackMod, number> = {
  none: 1,
  ht: 0.75,
  dt: 1.5,
  nc: 1.5,
};

export const MOD_SHORT: Record<PlaybackMod, string> = {
  none: '',
  ht: 'HT',
  dt: 'DT',
  nc: 'NC',
};

export const MOD_PITCH: Record<PlaybackMod, boolean> = {
  none: true,
  ht: true,
  dt: true,
  nc: false,
};

export const MOD_LABEL: Record<PlaybackMod, string> = {
  none: '',
  ht: 'Half Time',
  dt: 'Double Time',
  nc: 'Nightcore',
};

export interface Settings {
  osuPath: string | null;
  discord: boolean;
  fade: boolean;
  accent: string;
  transparency: boolean;
  backdrop: boolean;
  autoHide: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  osuPath: null,
  discord: true,
  fade: true,
  accent: 'auto',
  transparency: true,
  backdrop: true,
  autoHide: true,
};

export const ACCENTS: { name: string; value: string }[] = [
  { name: 'Pink', value: '333 90% 62%' },
  { name: 'Red', value: '0 84% 62%' },
  { name: 'Orange', value: '24 95% 58%' },
  { name: 'Yellow', value: '45 93% 56%' },
  { name: 'Green', value: '142 70% 50%' },
  { name: 'Cyan', value: '188 85% 52%' },
  { name: 'Blue', value: '217 91% 62%' },
  { name: 'Violet', value: '262 83% 66%' },
];
