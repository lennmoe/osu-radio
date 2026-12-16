'use client';

import { useEffect, useState } from 'react';
import { openUrl, revealItemInDir } from '@tauri-apps/plugin-opener';
import {
  IoAddCircleOutline,
  IoFilmOutline,
  IoFolderOpenOutline,
  IoHeart,
  IoHeartOutline,
  IoOpenOutline,
  IoPauseSharp,
  IoPlaySharp,
  IoPlaySkipBackSharp,
  IoPlaySkipForwardSharp,
  IoRepeat,
  IoShuffle,
  IoVolumeHigh,
  IoVolumeMute,
} from 'react-icons/io5';
import { MOD_LABEL, MOD_RATE, MOD_SHORT, PlaybackMod, Song } from '@/types';
import { coverUrl, CoverKind, FALLBACK_COVER, formatTime } from '@/lib/songs';
import { usePlaybackTime, usePlayer } from './PlayerProvider';
import { PlaylistMenuButton } from './PlaylistMenuButton';
import { StoryboardCanvas, useStoryboard } from './StoryboardCanvas';

const MUTED = 'text-[#a7a7a7]';
const STORYBOARD_KEY = 'osu-radio-storyboard';
const MOD_CHOICES: PlaybackMod[] = ['ht', 'none', 'dt', 'nc'];

function MapImage({ song, kinds, className }: { song: Song; kinds: CoverKind[]; className: string }): JSX.Element {
  const [i, setI] = useState(0);
  return (
    <img
      src={i < kinds.length ? coverUrl(song.beatmapSetID, kinds[i]) : FALLBACK_COVER}
      alt=""
      onError={() => setI((n) => (n <= kinds.length ? n + 1 : n))}
      className={className}
    />
  );
}

function SeekRow(): JSX.Element {
  const { seek, rate } = usePlayer();
  const { currentTime, duration } = usePlaybackTime();
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
  return (
    <div className={`w-full flex items-center gap-3 text-xs tabular-nums ${MUTED}`}>
      <span className="w-9 text-right">{formatTime(currentTime / rate)}</span>
      <div className="relative flex-1 h-4 flex items-center group">
        <div className="h-1 w-full rounded-full bg-white/15 overflow-hidden">
          <div className="h-full bg-primary" style={{ width: `${progress}%` }} />
        </div>
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={currentTime}
          onChange={(e) => seek(parseFloat(e.target.value))}
          className="radio-range absolute inset-0 opacity-0 group-hover:opacity-100"
          aria-label="Seek"
        />
      </div>
      <span className="w-9">{formatTime(duration / rate)}</span>
    </div>
  );
}

function VolumeControl(): JSX.Element {
  const p = usePlayer();
  const level = p.muted ? 0 : p.volume;
  return (
    <div className="flex items-center gap-2">
      <button onClick={p.toggleMute} className={`p-1.5 ${MUTED} hover:text-white`} aria-label={p.muted ? 'Unmute' : 'Mute'}>
        {level === 0 ? <IoVolumeMute className="w-[18px] h-[18px]" /> : <IoVolumeHigh className="w-[18px] h-[18px]" />}
      </button>
      <div className="relative w-28 h-4 flex items-center group">
        <div className="h-1 w-full rounded-full bg-white/20 overflow-hidden">
          <div className="h-full bg-white group-hover:bg-primary" style={{ width: `${level * 100}%` }} />
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={level}
          onChange={(e) => p.setVolume(parseFloat(e.target.value))}
          className="radio-range absolute inset-0 opacity-0 group-hover:opacity-100"
          aria-label="Volume"
        />
      </div>
    </div>
  );
}

interface StageProps {
  onOpenQueue: () => void;
}

export function Stage({ onOpenQueue }: StageProps): JSX.Element {
  const p = usePlayer();
  const song = p.currentSong;
  const liked = song ? p.isLiked(song.id) : false;
  const next = p.upNext;
  const storyboard = useStoryboard(song, p.settings.osuPath);
  const [storyboardOn, setStoryboardOn] = useState(true);

  useEffect(() => {
    setStoryboardOn(localStorage.getItem(STORYBOARD_KEY) !== '0');
  }, []);

  const toggleStoryboard = (): void => {
    setStoryboardOn((on) => {
      localStorage.setItem(STORYBOARD_KEY, on ? '0' : '1');
      return !on;
    });
  };

  const glass = 'p-2 rounded-lg bg-black/40 backdrop-blur-md text-white/80 hover:text-white hover:bg-black/60 transition';
  const ctrl = `p-2 rounded-lg ${MUTED} hover:text-white hover:bg-white/10 transition`;

  return (
    <section className="relative w-[38%] min-w-[360px] max-w-[580px] flex-shrink-0 rounded-lg bg-[#101014] overflow-hidden flex flex-col">
      <div className="relative flex-1 min-h-[220px]">
        {song && storyboard && storyboardOn ? (
          <StoryboardCanvas
            storyboard={storyboard}
            folder={song.folderPath}
            getTime={p.getAudioTime}
            className="absolute inset-0 w-full h-full"
          />
        ) : song ? (
          <MapImage
            key={`poster-${song.id}`}
            song={song}
            kinds={['raw', 'cover@2x', 'list@2x']}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,hsl(var(--primary)/0.25),transparent_60%)]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-[#101014]" />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#101014] via-[#101014]/70 to-transparent" />

        {song && (
          <div className="absolute top-3 right-3 flex items-center gap-1.5">
            {storyboard && (
              <button
                onClick={toggleStoryboard}
                className={`${glass} ${storyboardOn ? '!text-primary' : ''}`}
                title={storyboardOn ? 'Show cover' : 'Show storyboard'}
              >
                <IoFilmOutline className="w-[18px] h-[18px]" />
              </button>
            )}
            <button
              onClick={() => p.toggleLike(song.id)}
              className={`${glass} ${liked ? '!text-primary' : ''}`}
              aria-label={liked ? 'Unlike' : 'Like'}
            >
              {liked ? <IoHeart className="w-[18px] h-[18px]" /> : <IoHeartOutline className="w-[18px] h-[18px]" />}
            </button>
            <PlaylistMenuButton songId={song.id} className={glass}>
              <IoAddCircleOutline className="w-[18px] h-[18px]" />
            </PlaylistMenuButton>
            <button
              onClick={() => void openUrl(`https://osu.ppy.sh/beatmapsets/${song.beatmapSetID}`)}
              className={glass}
              title="Open on osu!"
            >
              <IoOpenOutline className="w-[18px] h-[18px]" />
            </button>
            {!song.remote && (
              <button onClick={() => void revealItemInDir(song.audioPath)} className={glass} title="Show folder">
                <IoFolderOpenOutline className="w-[18px] h-[18px]" />
              </button>
            )}
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 px-7 pb-1">
          {song && (
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
              {song.remote && <span className="px-1.5 py-0.5 rounded bg-primary/20">Preview</span>}
              <span className="truncate">mapped by {song.creator || '—'}</span>
              {song.bpm > 0 && <span className="text-white/50 tabular-nums">· {Math.round(song.bpm * p.rate)} bpm</span>}
            </div>
          )}
          <h2 className="mt-1 text-4xl font-black tracking-tight leading-[1.05] line-clamp-2 break-words" title={song?.title}>
            {song?.title ?? (p.isScanning ? 'Scanning…' : 'No track')}
          </h2>
          <p className="mt-1 text-lg text-white/70 truncate">{song?.artist ?? '—'}</p>
        </div>
      </div>

      <div className="relative px-7 pt-4 pb-6 space-y-5 flex-shrink-0">
        <SeekRow />

        <div className="flex items-center gap-2">
          <button onClick={p.previous} className={ctrl} aria-label="Previous">
            <IoPlaySkipBackSharp className="w-6 h-6" />
          </button>
          <button
            onClick={p.togglePlay}
            className="w-14 h-14 rounded-2xl bg-primary text-black flex items-center justify-center hover:brightness-110 active:scale-95 transition shadow-[0_10px_30px_hsl(var(--primary)/0.35)]"
            aria-label={p.isPlaying ? 'Pause' : 'Play'}
          >
            {p.isPlaying ? <IoPauseSharp className="w-7 h-7" /> : <IoPlaySharp className="w-7 h-7 ml-1" />}
          </button>
          <button onClick={p.next} className={ctrl} aria-label="Next">
            <IoPlaySkipForwardSharp className="w-6 h-6" />
          </button>
          <div className="ml-auto flex items-center gap-1">
            <button onClick={p.shuffle} className={ctrl} aria-label="Shuffle">
              <IoShuffle className="w-5 h-5" />
            </button>
            <button
              onClick={p.cycleRepeat}
              className={`${ctrl} relative ${p.repeat !== 'off' ? '!text-primary' : ''}`}
              aria-label={`Repeat: ${p.repeat}`}
              title={`Repeat: ${p.repeat}`}
            >
              <IoRepeat className="w-5 h-5" />
              {p.repeat === 'one' && <span className="absolute top-0.5 right-0.5 text-[8px] font-bold">1</span>}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center p-1 rounded-full bg-white/[0.06]">
            {MOD_CHOICES.map((m) => (
              <button
                key={m}
                onClick={() => p.setMod(m)}
                className={`px-3 py-1 rounded-full text-xs font-bold transition ${
                  p.mod === m ? 'bg-white text-black' : `${MUTED} hover:text-white`
                }`}
                title={m === 'none' ? 'Normal speed' : `${MOD_LABEL[m]} · ${MOD_RATE[m]}x`}
              >
                {m === 'none' ? '1x' : MOD_SHORT[m]}
              </button>
            ))}
          </div>
          <VolumeControl />
        </div>

        <button
          onClick={next ? p.next : onOpenQueue}
          className={`w-full flex items-center gap-2 text-sm text-left ${MUTED} hover:text-white transition`}
        >
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/40 flex-shrink-0">Next</span>
          {next ? (
            <>
              <img
                src={coverUrl(next.beatmapSetID, 'list')}
                alt=""
                onError={(e) => {
                  e.currentTarget.src = FALLBACK_COVER;
                }}
                className="w-6 h-6 rounded object-cover flex-shrink-0"
              />
              <span className="truncate">
                <span className="text-white/90">{next.title}</span> · {next.artist}
              </span>
            </>
          ) : (
            <span>Nothing queued. Open the queue</span>
          )}
        </button>
      </div>
    </section>
  );
}
