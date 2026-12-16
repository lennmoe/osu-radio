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
}

export const DEFAULT_SETTINGS: Settings = {
  osuPath: null,
  discord: true,
  fade: true,
};
