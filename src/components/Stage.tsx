'use client';

import { useState } from 'react';
import { openUrl, revealItemInDir } from '@tauri-apps/plugin-opener';
import {
  IoAddCircleOutline,
  IoFolderOpenOutline,
  IoHeart,
  IoHeartOutline,
  IoOpenOutline,
  IoPauseSharp,
  IoPlaySharp,
  IoPlaySkipBackSharp,
  IoPlaySkipForwardSharp,
  IoRepeat,
  IoSettingsOutline,
  IoShuffle,
  IoVolumeHigh,
  IoVolumeMute,
} from 'react-icons/io5';
import { MOD_LABEL, MOD_RATE, MOD_SHORT, PlaybackMod, Song } from '@/types';
import { coverUrl, CoverKind, FALLBACK_COVER, formatTime } from '@/lib/songs';
import { usePlaybackTime, usePlayer } from './PlayerProvider';
import { PlaylistMenuButton } from './PlaylistMenuButton';

const MUTED = 'text-[#a7a7a7]';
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
    <div className="w-full">
      <div className="relative h-4 flex items-center group">
        <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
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
      <div className={`flex justify-between text-xs tabular-nums mt-1 ${MUTED}`}>
        <span>{formatTime(currentTime / rate)}</span>
        <span>{formatTime(duration / rate)}</span>
      </div>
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
  onOpenSettings: () => void;
  onOpenQueue: () => void;
}

export function Stage({ onOpenSettings, onOpenQueue }: StageProps): JSX.Element {
  const p = usePlayer();
  const song = p.currentSong;
  const liked = song ? p.isLiked(song.id) : false;
  const next = p.upNext;
  const iconBtn = `p-2 rounded-full ${MUTED} hover:text-white hover:bg-white/10 transition`;
  const ctrl = `p-2 ${MUTED} hover:text-white transition`;

  return (
    <section className="relative w-[40%] min-w-[380px] max-w-[620px] flex-shrink-0 rounded-lg bg-[#121212] overflow-hidden flex flex-col">
      {song && (
        <MapImage
          key={`bg-${song.id}`}
          song={song}
          kinds={['cover@2x', 'raw']}
          className="absolute inset-0 w-full h-full object-cover scale-125 blur-3xl opacity-30 pointer-events-none"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-[#121212]/60 to-[#121212] pointer-events-none" />

      <header className="relative flex items-center justify-between px-5 h-14 flex-shrink-0">
        <span className="text-xl font-extrabold tracking-tight">
          osu<span className="text-primary">!</span>radio
        </span>
        <button onClick={onOpenSettings} className={iconBtn} title="Settings">
          <IoSettingsOutline className="w-5 h-5" />
        </button>
      </header>

      <div className="relative cover-fit flex-1 min-h-0 mx-8 my-2 flex items-center justify-center">
        {song ? (
          <MapImage
            key={`art-${song.id}`}
            song={song}
            kinds={['list@2x', 'raw']}
            className="rounded-xl object-cover bg-[#282828] shadow-[0_24px_70px_hsl(var(--primary)/0.35)] transition-shadow duration-700"
          />
        ) : (
          <div className="rounded-xl bg-[#1f1f1f]" />
        )}
      </div>

      <div className="relative px-8 pt-4 pb-5 space-y-4 flex-shrink-0">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="text-3xl font-black tracking-tight leading-tight truncate" title={song?.title}>
              {song?.title ?? (p.isScanning ? 'Scanning…' : 'No track')}
            </h2>
            <p className={`truncate ${MUTED}`}>
              {song?.remote && (
                <span className="mr-2 px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-bold uppercase tracking-wider text-white/70 align-middle">
                  Preview
                </span>
              )}
              {song?.artist ?? '—'}
            </p>
          </div>
          {song && (
            <>
              <button
                onClick={() => p.toggleLike(song.id)}
                className={`${iconBtn} ${liked ? '!text-primary' : ''}`}
                aria-label={liked ? 'Unlike' : 'Like'}
              >
                {liked ? <IoHeart className="w-5 h-5" /> : <IoHeartOutline className="w-5 h-5" />}
              </button>
              <PlaylistMenuButton songId={song.id} className={iconBtn}>
                <IoAddCircleOutline className="w-5 h-5" />
              </PlaylistMenuButton>
            </>
          )}
        </div>

        {song && (
          <div className={`flex items-center gap-3 text-xs ${MUTED}`}>
            <span className="truncate">
              mapped by <span className="text-white/90 font-semibold">{song.creator || '—'}</span>
            </span>
            {song.bpm > 0 && <span className="tabular-nums">{Math.round(song.bpm * p.rate)} BPM</span>}
            <span className="ml-auto flex items-center gap-1 flex-shrink-0">
              <button
                onClick={() => void openUrl(`https://osu.ppy.sh/beatmapsets/${song.beatmapSetID}`)}
                className="p-1 hover:text-white"
                title="Open on osu!"
              >
                <IoOpenOutline className="w-4 h-4" />
              </button>
              {!song.remote && (
                <button onClick={() => void revealItemInDir(song.audioPath)} className="p-1 hover:text-white" title="Show folder">
                  <IoFolderOpenOutline className="w-4 h-4" />
                </button>
              )}
            </span>
          </div>
        )}

        <SeekRow />

        <div className="flex items-center justify-between">
          <button onClick={p.shuffle} className={ctrl} aria-label="Shuffle">
            <IoShuffle className="w-5 h-5" />
          </button>
          <button onClick={p.previous} className={ctrl} aria-label="Previous">
            <IoPlaySkipBackSharp className="w-6 h-6" />
          </button>
          <button
            onClick={p.togglePlay}
            className="w-16 h-16 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 active:scale-95 transition shadow-xl"
            aria-label={p.isPlaying ? 'Pause' : 'Play'}
          >
            {p.isPlaying ? <IoPauseSharp className="w-7 h-7" /> : <IoPlaySharp className="w-7 h-7 ml-1" />}
          </button>
          <button onClick={p.next} className={ctrl} aria-label="Next">
            <IoPlaySkipForwardSharp className="w-6 h-6" />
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

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/10">
          <div className="flex items-center gap-1">
            {MOD_CHOICES.map((m) => (
              <button
                key={m}
                onClick={() => p.setMod(m)}
                className={`px-2.5 py-1 rounded-md text-xs font-bold transition ${
                  p.mod === m ? 'bg-primary/20 text-primary' : `${MUTED} hover:text-white hover:bg-white/10`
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
          className="w-full flex items-center gap-3 p-2 rounded-lg bg-white/5 hover:bg-white/10 text-left transition"
        >
          {next ? (
            <>
              <img
                src={coverUrl(next.beatmapSetID, 'list')}
                alt=""
                onError={(e) => {
                  e.currentTarget.src = FALLBACK_COVER;
                }}
                className="w-10 h-10 rounded object-cover flex-shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className={`text-[11px] uppercase tracking-wider ${MUTED}`}>Up next</div>
                <div className="text-sm truncate">
                  {next.title} <span className={MUTED}>· {next.artist}</span>
                </div>
              </div>
            </>
          ) : (
            <span className={`text-sm px-1 py-2 ${MUTED}`}>Nothing up next. Open the queue</span>
          )}
        </button>
      </div>
    </section>
  );
}
