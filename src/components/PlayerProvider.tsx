'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import { DEFAULT_SETTINGS, MOD_LABEL, MOD_RATE, MOD_SHORT, PlaybackMod, Playlist, RepeatMode, Settings, Song } from '@/types';
import { coverUrl, shuffled } from '@/lib/songs';
import { useLikes } from '@/hooks/useLikes';
import { usePlaylists } from '@/hooks/usePlaylists';
import { usePlaybackMod } from '@/hooks/usePlaybackMod';
import { useAccentColor } from '@/hooks/useAccentColor';
import { useMediaSession } from '@/hooks/useMediaSession';
import { useSettings } from '@/hooks/useSettings';
import { buildCatalogue, OwcCatalogue, OwcData, OwcRow, packUrl, remoteSongs } from '@/lib/owc';

const REPEAT_KEY = 'osu-radio-repeat';
const VOLUME_KEY = 'osu-radio-volume';
const MUTED_KEY = 'osu-radio-muted';
const FADE_OUT_MS = 250;
const FADE_IN_MS = 600;

interface Library {
  songsDir: string | null;
  songs: Song[];
}

export interface PlayerApi {
  songs: Song[];
  songsById: Map<string, Song>;
  songsDir: string | null;
  isScanning: boolean;
  rescan: () => void;

  owc: OwcCatalogue | null;
  downloads: Record<number, 'loading' | 'error'>;
  downloadOwc: (entry: OwcRow) => void;

  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => void;

  currentSong: Song | undefined;
  isPlaying: boolean;
  volume: number;
  muted: boolean;
  mod: PlaybackMod;
  rate: number;
  repeat: RepeatMode;
  queue: Song[];
  upNext: Song | undefined;

  playSong: (id: string, context?: string[]) => void;
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  next: () => void;
  previous: () => void;
  shuffle: () => void;
  seek: (time: number) => void;
  getAudioTime: () => number;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  setMod: (mod: PlaybackMod) => void;
  cycleRepeat: () => void;

  enqueue: (id: string) => void;
  playNext: (id: string) => void;
  removeFromQueue: (pos: number) => void;
  clearQueue: () => void;
  playFromQueue: (pos: number) => void;

  likedSongs: Set<string>;
  isLiked: (id: string) => boolean;
  toggleLike: (id: string) => void;

  playlists: Playlist[];
  createPlaylist: (name: string, songIds?: string[]) => string;
  renamePlaylist: (id: string, name: string) => void;
  deletePlaylist: (id: string) => void;
  addToPlaylist: (id: string, songId: string) => void;
  removeFromPlaylist: (id: string, songId: string) => void;
  playPlaylist: (id: string, shuffle?: boolean) => void;
}

interface PlaybackTime {
  currentTime: number;
  duration: number;
}

const PlayerContext = createContext<PlayerApi | null>(null);
const TimeContext = createContext<PlaybackTime>({ currentTime: 0, duration: 0 });

export function usePlayer(): PlayerApi {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used inside <PlayerProvider>');
  return ctx;
}

export function usePlaybackTime(): PlaybackTime {
  return useContext(TimeContext);
}

function safePlay(audio: HTMLAudioElement | null): void {
  audio?.play().catch((err: unknown) => {
    if (!(err instanceof DOMException && err.name === 'AbortError')) console.error(err);
  });
}

export function PlayerProvider({ children }: { children: ReactNode }): JSX.Element {
  const [songs, setSongs] = useState<Song[]>([]);
  const [songsDir, setSongsDir] = useState<string | null>(null);
  const [owcData, setOwcData] = useState<OwcData | null>(null);
  const [downloads, setDownloads] = useState<Record<number, 'loading' | 'error'>>({});
  const [isScanning, setIsScanning] = useState(true);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [context, setContext] = useState<string[] | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playToken, setPlayToken] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [seekCount, setSeekCount] = useState(0);
  const [volume, setVolumeState] = useState(0.7);
  const [muted, setMuted] = useState(false);
  const [mod, setMod] = useState<PlaybackMod>('none');
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [queueIds, setQueueIds] = useState<string[]>([]);

  const audioRef = useRef<HTMLAudioElement>(null);
  const scanId = useRef(0);
  const gain = useRef(1);
  const fadeTimer = useRef<ReturnType<typeof setInterval>>();
  const { settings, updateSettings } = useSettings();
  const osuPath = settings ? settings.osuPath : undefined;
  const discordEnabled = settings?.discord;
  const { likedSongs, toggleLike, isLiked, replaceLikeId } = useLikes();
  const {
    playlists,
    createPlaylist,
    renamePlaylist,
    deletePlaylist,
    addToPlaylist,
    removeFromPlaylist,
    replaceSongId,
  } = usePlaylists();

  const owc = useMemo(() => (owcData ? buildCatalogue(owcData, songs) : null), [owcData, songs]);
  const songsById = useMemo(
    () => new Map([...songs, ...remoteSongs(owc)].map((s) => [s.id, s])),
    [songs, owc],
  );
  const currentSong = (currentId ? songsById.get(currentId) : undefined) ?? songs[0];
  const rate = MOD_RATE[mod];
  const queue = useMemo(
    () => queueIds.map((id) => songsById.get(id)).filter((s): s is Song => Boolean(s)),
    [queueIds, songsById],
  );

  const upNext = useMemo((): Song | undefined => {
    if (queue[0]) return queue[0];
    if (!currentSong) return undefined;
    const ids = context && context.length > 0 ? context : songs.map((s) => s.id);
    const i = ids.indexOf(currentSong.id);
    if (repeat === 'off' && i >= ids.length - 1) return undefined;
    return songsById.get(ids[(i + 1) % ids.length] ?? '');
  }, [queue, currentSong, context, songs, songsById, repeat]);

  const fade = settings?.fade ?? true;
  const latest = useRef({ songs, songsById, currentSong, context, queueIds, repeat, isPlaying, playlists, volume, muted, fade });
  latest.current = { songs, songsById, currentSong, context, queueIds, repeat, isPlaying, playlists, volume, muted, fade };

  const applyVolume = useCallback((): void => {
    const audio = audioRef.current;
    if (!audio) return;
    const { volume: level, muted: silent } = latest.current;
    audio.volume = silent ? 0 : level * gain.current;
  }, []);

  const stopFade = useCallback((): void => clearInterval(fadeTimer.current), []);

  const rampGain = useCallback(
    (to: number, ms: number, done?: () => void): void => {
      stopFade();
      const from = gain.current;
      const start = performance.now();
      fadeTimer.current = setInterval(() => {
        const t = Math.min(1, (performance.now() - start) / ms);
        gain.current = from + (to - from) * t;
        applyVolume();
        if (t < 1) return;
        stopFade();
        done?.();
      }, 16);
    },
    [applyVolume, stopFade],
  );

  useEffect(() => stopFade, [stopFade]);

  const contextIds = useCallback((): string[] => {
    const { context: ctx, songs: all } = latest.current;
    return ctx && ctx.length > 0 ? ctx : all.map((s) => s.id);
  }, []);

  const startTrack = useCallback(
    (id: string): void => {
      const switchTo = (): void => {
        const audio = audioRef.current;
        if (audio && id === latest.current.currentSong?.id) audio.currentTime = 0;
        setCurrentId(id);
        setIsPlaying(true);
        setPlayToken((t) => t + 1);
      };
      const audio = audioRef.current;
      if (latest.current.fade && audio && !audio.paused && !audio.ended) rampGain(0, FADE_OUT_MS, switchTo);
      else switchTo();
    },
    [rampGain],
  );

  useEffect(() => {
    if (playToken === 0) return;
    stopFade();
    gain.current = latest.current.fade ? 0 : 1;
    applyVolume();
    safePlay(audioRef.current);
    if (latest.current.fade) rampGain(1, FADE_IN_MS);
  }, [playToken, applyVolume, rampGain, stopFade]);

  const loadSongs = useCallback(async (path: string | null): Promise<void> => {
    const id = ++scanId.current;
    setIsScanning(true);
    try {
      const library = await invoke<Library>('scan_songs', { osuPath: path });
      if (id !== scanId.current) return;
      setSongs(library.songs);
      setSongsDir(library.songsDir);
    } catch (error) {
      console.error('[App] scan failed', error);
    } finally {
      if (id === scanId.current) setIsScanning(false);
    }
  }, []);

  useEffect(() => {
    if (osuPath !== undefined) void loadSongs(osuPath);
  }, [osuPath, loadSongs]);

  useEffect(() => {
    fetch('/owc.json')
      .then((r) => r.json() as Promise<OwcData>)
      .then(setOwcData)
      .catch((error: unknown) => console.error('[App] OWC data failed', error));
  }, []);

  const rescan = useCallback((): void => {
    if (osuPath !== undefined) void loadSongs(osuPath);
  }, [osuPath, loadSongs]);

  useEffect(() => {
    const stored = localStorage.getItem(REPEAT_KEY);
    if (stored === 'off' || stored === 'all' || stored === 'one') setRepeat(stored);
  }, []);

  useEffect(() => {
    const stored = parseFloat(localStorage.getItem(VOLUME_KEY) ?? '');
    if (Number.isFinite(stored)) setVolumeState(Math.min(1, Math.max(0, stored)));
    setMuted(localStorage.getItem(MUTED_KEY) === '1');
  }, []);

  const setVolume = useCallback((value: number): void => {
    const clamped = Math.min(1, Math.max(0, value));
    setVolumeState(clamped);
    setMuted(false);
    localStorage.setItem(VOLUME_KEY, String(clamped));
    localStorage.setItem(MUTED_KEY, '0');
  }, []);

  const toggleMute = useCallback((): void => {
    setMuted((m) => {
      localStorage.setItem(MUTED_KEY, m ? '0' : '1');
      return !m;
    });
  }, []);

  const cycleRepeat = useCallback((): void => {
    setRepeat((r) => {
      const next: RepeatMode = r === 'off' ? 'all' : r === 'all' ? 'one' : 'off';
      localStorage.setItem(REPEAT_KEY, next);
      return next;
    });
  }, []);

  const playSong = useCallback(
    (id: string, ctx?: string[]): void => {
      if (ctx) setContext(ctx);
      startTrack(id);
    },
    [startTrack],
  );

  const consumeQueue = useCallback((): boolean => {
    const { queueIds: ids, songsById: byId } = latest.current;
    const idx = ids.findIndex((id) => byId.has(id));
    if (idx < 0) {
      if (ids.length > 0) setQueueIds([]);
      return false;
    }
    setQueueIds(ids.slice(idx + 1));
    startTrack(ids[idx]);
    return true;
  }, [startTrack]);

  const next = useCallback((): void => {
    if (consumeQueue()) return;
    const ids = contextIds();
    if (ids.length === 0) return;
    const i = ids.indexOf(latest.current.currentSong?.id ?? '');
    startTrack(ids[(i + 1) % ids.length]);
  }, [consumeQueue, contextIds, startTrack]);

  const previous = useCallback((): void => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    const ids = contextIds();
    if (ids.length === 0) return;
    const i = ids.indexOf(latest.current.currentSong?.id ?? '');
    startTrack(ids[i <= 0 ? ids.length - 1 : i - 1]);
  }, [contextIds, startTrack]);

  const shuffle = useCallback((): void => {
    const ids = contextIds();
    if (ids.length === 0) return;
    const current = latest.current.currentSong?.id;
    let pick = ids[Math.floor(Math.random() * ids.length)];
    while (ids.length > 1 && pick === current) pick = ids[Math.floor(Math.random() * ids.length)];
    startTrack(pick);
  }, [contextIds, startTrack]);

  const play = useCallback((): void => {
    if (!latest.current.currentSong) return;
    safePlay(audioRef.current);
    setIsPlaying(true);
  }, []);

  const pause = useCallback((): void => {
    stopFade();
    gain.current = 1;
    applyVolume();
    audioRef.current?.pause();
    setIsPlaying(false);
  }, [applyVolume, stopFade]);

  const togglePlay = useCallback((): void => {
    if (latest.current.isPlaying) pause();
    else play();
  }, [play, pause]);

  const seek = useCallback((time: number): void => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = time;
    setCurrentTime(time);
  }, []);

  const getAudioTime = useCallback((): number => (audioRef.current?.currentTime ?? 0) * 1000, []);

  const enqueue = useCallback((id: string): void => {
    setQueueIds((q) => (q.includes(id) ? q : [...q, id]));
  }, []);

  const playNext = useCallback((id: string): void => {
    setQueueIds((q) => [id, ...q.filter((x) => x !== id)]);
  }, []);

  const removeFromQueue = useCallback((pos: number): void => {
    setQueueIds((q) => q.filter((_, i) => i !== pos));
  }, []);

  const clearQueue = useCallback((): void => setQueueIds([]), []);

  const playFromQueue = useCallback(
    (pos: number): void => {
      const id = latest.current.queueIds[pos];
      if (!id) return;
      setQueueIds((q) => q.filter((_, i) => i !== pos));
      startTrack(id);
    },
    [startTrack],
  );

  const playPlaylist = useCallback(
    (id: string, shuffle = false): void => {
      const { playlists: all, songsById: byId } = latest.current;
      const playlist = all.find((p) => p.id === id);
      if (!playlist) return;
      const available = playlist.songIds.filter((sid) => byId.has(sid));
      const ids = shuffle ? shuffled(available) : available;
      if (ids.length === 0) return;
      setContext(ids);
      startTrack(ids[0]);
    },
    [startTrack],
  );

  const downloadOwc = useCallback(
    (entry: OwcRow): void => {
      const url = owc ? packUrl(owc.packs, entry) : undefined;
      if (!url) return;
      const setId = entry.setId;
      const previewId = `owc:${setId}`;
      setDownloads((d) => ({ ...d, [setId]: 'loading' }));
      invoke<Song>('owc_download', { packUrl: url, setId, osuPath: osuPath ?? null })
        .then((song) => {
          setSongs((prev) => (prev.some((s) => s.id === song.id) ? prev : [...prev, song]));
          replaceLikeId(previewId, song.id);
          replaceSongId(previewId, song.id);
          const swap = (ids: string[]): string[] => ids.map((id) => (id === previewId ? song.id : id));
          setQueueIds(swap);
          setContext((ctx) => (ctx ? swap(ctx) : ctx));
          if (latest.current.currentSong?.id === previewId) {
            if (latest.current.isPlaying) startTrack(song.id);
            else setCurrentId(song.id);
          }
          setDownloads((d) => {
            const next = { ...d };
            delete next[setId];
            return next;
          });
        })
        .catch((error: unknown) => {
          console.error('[App] download failed', error);
          setDownloads((d) => ({ ...d, [setId]: 'error' }));
        });
    },
    [owc, osuPath, replaceLikeId, replaceSongId, startTrack],
  );

  const handleEnded = useCallback((): void => {
    const audio = audioRef.current;
    if (latest.current.repeat === 'one' && audio) {
      audio.currentTime = 0;
      safePlay(audio);
      return;
    }
    if (consumeQueue()) return;
    const ids = contextIds();
    const i = ids.indexOf(latest.current.currentSong?.id ?? '');
    if (ids.length === 0 || (latest.current.repeat === 'off' && i >= ids.length - 1)) {
      setIsPlaying(false);
      return;
    }
    startTrack(ids[(i + 1) % ids.length]);
  }, [consumeQueue, contextIds, startTrack]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const sync = (): void => {
      setCurrentTime(audio.currentTime);
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    };

    const onSeeked = (): void => setSeekCount((n) => n + 1);

    const events = ['timeupdate', 'loadedmetadata', 'durationchange', 'emptied'] as const;
    events.forEach((e) => audio.addEventListener(e, sync));
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('seeked', onSeeked);
    return () => {
      events.forEach((e) => audio.removeEventListener(e, sync));
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('seeked', onSeeked);
    };
  }, [handleEnded]);

  useEffect(() => {
    applyVolume();
  }, [volume, muted, applyVolume]);

  usePlaybackMod({ audioRef, mod, trackKey: currentSong?.id ?? '' });
  const accent = settings?.accent ?? 'auto';
  useAccentColor(currentSong ? coverUrl(currentSong.beatmapSetID, 'list@2x') : '', accent === 'auto' ? null : accent);

  const transparency = settings?.transparency;
  useEffect(() => {
    if (transparency === undefined) return;
    invoke('set_transparency', { enabled: transparency }).catch(console.error);
  }, [transparency]);

  useEffect(() => {
    if (discordEnabled === undefined) return;
    invoke('discord_set_enabled', { enabled: discordEnabled }).catch(console.error);
  }, [discordEnabled]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!discordEnabled || !currentSong || !audio) return;

    const timer = setTimeout(() => {
      invoke('discord_update', {
        presence: {
          title: currentSong.title,
          artist: currentSong.artist,
          beatmapSetID: currentSong.beatmapSetID,
          isPlaying,
          currentTime: audio.currentTime || 0,
          duration: audio.duration || 0,
          rate,
          modLabel: MOD_LABEL[mod],
          modShort: MOD_SHORT[mod],
        },
      }).catch(console.error);
    }, 300);

    return () => clearTimeout(timer);
  }, [discordEnabled, currentSong, isPlaying, mod, rate, duration, seekCount]);

  useMediaSession({
    song: currentSong,
    isPlaying,
    rate,
    audioRef,
    onPlay: play,
    onPause: pause,
    onPrevious: previous,
    onNext: next,
    onSeek: seek,
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowRight') {
        next();
      } else if (e.code === 'ArrowLeft') {
        previous();
      } else if (key === 'l') {
        const song = latest.current.currentSong;
        if (song) toggleLike(song.id);
      } else if (key === 'r') {
        cycleRepeat();
      } else if (key === 's') {
        shuffle();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [togglePlay, next, previous, toggleLike, cycleRepeat, shuffle]);

  const api = useMemo<PlayerApi>(
    () => ({
      songs,
      songsById,
      songsDir,
      isScanning,
      rescan,
      owc,
      downloads,
      downloadOwc,
      settings: settings ?? DEFAULT_SETTINGS,
      updateSettings,
      currentSong,
      isPlaying,
      volume,
      muted,
      mod,
      rate,
      repeat,
      queue,
      upNext,
      playSong,
      play,
      pause,
      togglePlay,
      next,
      previous,
      shuffle,
      seek,
      getAudioTime,
      setVolume,
      toggleMute,
      setMod,
      cycleRepeat,
      enqueue,
      playNext,
      removeFromQueue,
      clearQueue,
      playFromQueue,
      likedSongs,
      isLiked,
      toggleLike,
      playlists,
      createPlaylist,
      renamePlaylist,
      deletePlaylist,
      addToPlaylist,
      removeFromPlaylist,
      playPlaylist,
    }),
    [
      songs,
      songsById,
      songsDir,
      isScanning,
      rescan,
      owc,
      downloads,
      downloadOwc,
      settings,
      updateSettings,
      currentSong,
      isPlaying,
      volume,
      muted,
      mod,
      rate,
      repeat,
      queue,
      upNext,
      playSong,
      play,
      pause,
      togglePlay,
      next,
      previous,
      shuffle,
      seek,
      getAudioTime,
      setVolume,
      toggleMute,
      cycleRepeat,
      enqueue,
      playNext,
      removeFromQueue,
      clearQueue,
      playFromQueue,
      likedSongs,
      isLiked,
      toggleLike,
      playlists,
      createPlaylist,
      renamePlaylist,
      deletePlaylist,
      addToPlaylist,
      removeFromPlaylist,
      playPlaylist,
    ],
  );

  const time = useMemo(() => ({ currentTime, duration }), [currentTime, duration]);

  return (
    <PlayerContext.Provider value={api}>
      <TimeContext.Provider value={time}>
        <audio
          ref={audioRef}
          src={currentSong ? (currentSong.remote ? currentSong.audioPath : convertFileSrc(currentSong.audioPath)) : undefined}
          preload="auto"
        />
        {children}
      </TimeContext.Provider>
    </PlayerContext.Provider>
  );
}
