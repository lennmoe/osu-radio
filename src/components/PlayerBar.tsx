'use client';

import { openUrl, revealItemInDir } from '@tauri-apps/plugin-opener';
import {
  IoAddCircleOutline,
  IoFilmOutline,
  IoFolderOpenOutline,
  IoHeart,
  IoHeartOutline,
  IoList,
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
import { MOD_LABEL, MOD_RATE, MOD_SHORT, PlaybackMod } from '@/types';
import { formatTime } from '@/lib/songs';
import { usePlaybackTime, usePlayer } from './PlayerProvider';
import { PlaylistMenuButton } from './PlaylistMenuButton';
import { MapImage } from './MapImage';

const MUTED = 'text-white/55';
const MOD_CHOICES: PlaybackMod[] = ['ht', 'none', 'dt', 'nc'];
const ICON_BTN = `p-2 rounded-md ${MUTED} hover:text-white hover:bg-white/10 transition`;

function SeekRow(): JSX.Element {
  const { seek, rate } = usePlayer();
  const { currentTime, duration } = usePlaybackTime();
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
  return (
    <div className={`w-full flex items-center gap-3 text-[11px] tabular-nums ${MUTED}`}>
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
    <div className="flex items-center gap-1.5">
      <button onClick={p.toggleMute} className={ICON_BTN} aria-label={p.muted ? 'Unmute' : 'Mute'}>
        {level === 0 ? (
          <IoVolumeMute className="w-[18px] h-[18px]" />
        ) : (
          <IoVolumeHigh className="w-[18px] h-[18px]" />
        )}
      </button>
      <div className="relative w-24 h-4 flex items-center group">
        <div className="h-1 w-full rounded-full bg-white/20 overflow-hidden">
          <div
            className="h-full bg-white group-hover:bg-primary"
            style={{ width: `${level * 100}%` }}
          />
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

function ModPicker(): JSX.Element {
  const p = usePlayer();
  return (
    <div className="flex items-center rounded-md bg-white/[0.06] p-0.5">
      {MOD_CHOICES.map((m) => (
        <button
          key={m}
          onClick={() => p.setMod(m)}
          className={`px-2 py-0.5 rounded text-[11px] font-bold transition ${
            p.mod === m ? 'bg-white text-black' : `${MUTED} hover:text-white`
          }`}
          title={m === 'none' ? 'Normal speed' : `${MOD_LABEL[m]} · ${MOD_RATE[m]}x`}
        >
          {m === 'none' ? '1x' : MOD_SHORT[m]}
        </button>
      ))}
    </div>
  );
}

function NowPlaying(): JSX.Element {
  const p = usePlayer();
  const song = p.currentSong;
  const liked = song ? p.isLiked(song.id) : false;

  if (!song) {
    return (
      <div className={`text-sm ${MUTED}`}>{p.isScanning ? 'Scanning…' : 'Nothing playing'}</div>
    );
  }

  return (
    <div className="flex items-center gap-3 min-w-0">
      <MapImage
        key={`bar-${song.id}`}
        song={song}
        kinds={['list@2x', 'list']}
        className="w-12 h-12 rounded-md object-cover flex-shrink-0 bg-white/5"
      />
      <div className="min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-semibold truncate" title={song.title}>
            {song.title}
          </span>
          {song.remote && (
            <span className="px-1.5 py-px rounded bg-primary/20 text-primary text-[10px] font-bold uppercase flex-shrink-0">
              Preview
            </span>
          )}
        </div>
        <div className={`text-xs truncate ${MUTED}`}>
          {song.artist}
          {song.creator && <span className="text-white/35"> · {song.creator}</span>}
          {song.bpm > 0 && (
            <span className="text-white/35 tabular-nums">
              {' '}
              · {Math.round(song.bpm * p.rate)} bpm
            </span>
          )}
        </div>
      </div>
      <div className="flex items-center flex-shrink-0">
        <button
          onClick={() => p.toggleLike(song.id)}
          className={`${ICON_BTN} ${liked ? '!text-primary' : ''}`}
          aria-label={liked ? 'Unlike' : 'Like'}
        >
          {liked ? (
            <IoHeart className="w-[18px] h-[18px]" />
          ) : (
            <IoHeartOutline className="w-[18px] h-[18px]" />
          )}
        </button>
        <PlaylistMenuButton songId={song.id} className={ICON_BTN}>
          <IoAddCircleOutline className="w-[18px] h-[18px]" />
        </PlaylistMenuButton>
      </div>
    </div>
  );
}

function Transport(): JSX.Element {
  const p = usePlayer();
  const next = p.upNext;
  return (
    <div className="flex flex-col items-center gap-1 min-w-0">
      <div className="flex items-center gap-1">
        <button onClick={p.shuffle} className={ICON_BTN} aria-label="Shuffle">
          <IoShuffle className="w-[18px] h-[18px]" />
        </button>
        <button onClick={p.previous} className={ICON_BTN} aria-label="Previous">
          <IoPlaySkipBackSharp className="w-5 h-5" />
        </button>
        <button
          onClick={p.togglePlay}
          className="mx-1 w-10 h-10 rounded-full bg-white text-black flex items-center justify-center hover:bg-white/90 active:scale-95 transition"
          aria-label={p.isPlaying ? 'Pause' : 'Play'}
        >
          {p.isPlaying ? (
            <IoPauseSharp className="w-5 h-5" />
          ) : (
            <IoPlaySharp className="w-5 h-5 ml-0.5" />
          )}
        </button>
        <button
          onClick={p.next}
          className={ICON_BTN}
          aria-label="Next"
          title={next ? `Next: ${next.title} · ${next.artist}` : 'Next'}
        >
          <IoPlaySkipForwardSharp className="w-5 h-5" />
        </button>
        <button
          onClick={p.cycleRepeat}
          className={`${ICON_BTN} relative ${p.repeat !== 'off' ? '!text-primary' : ''}`}
          aria-label={`Repeat: ${p.repeat}`}
          title={`Repeat: ${p.repeat}`}
        >
          <IoRepeat className="w-[18px] h-[18px]" />
          {p.repeat === 'one' && (
            <span className="absolute top-0.5 right-0.5 text-[8px] font-bold">1</span>
          )}
        </button>
      </div>
      <SeekRow />
    </div>
  );
}

interface PlayerBarProps {
  libraryOpen: boolean;
  onToggleLibrary: () => void;
  hasStoryboard: boolean;
  storyboardOn: boolean;
  onToggleStoryboard: () => void;
}

export function PlayerBar({
  libraryOpen,
  onToggleLibrary,
  hasStoryboard,
  storyboardOn,
  onToggleStoryboard,
}: PlayerBarProps): JSX.Element {
  const p = usePlayer();
  const song = p.currentSong;

  return (
    <footer
      data-keep-awake
      className="panel rounded-xl px-4 py-2.5 grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)] items-center gap-6"
    >
      <NowPlaying />
      <Transport />
      <div className="flex items-center justify-end gap-1 min-w-0">
        <ModPicker />
        <VolumeControl />
        {hasStoryboard && (
          <button
            onClick={onToggleStoryboard}
            className={`${ICON_BTN} ${storyboardOn ? '!text-primary' : ''}`}
            title={storyboardOn ? 'Hide storyboard' : 'Show storyboard'}
          >
            <IoFilmOutline className="w-[18px] h-[18px]" />
          </button>
        )}
        {song && (
          <button
            onClick={() => void openUrl(`https://osu.ppy.sh/beatmapsets/${song.beatmapSetID}`)}
            className={`${ICON_BTN} hidden lg:block`}
            title="Open on osu!"
          >
            <IoOpenOutline className="w-[18px] h-[18px]" />
          </button>
        )}
        {song && !song.remote && (
          <button
            onClick={() => void revealItemInDir(song.audioPath)}
            className={`${ICON_BTN} hidden lg:block`}
            title="Show folder"
          >
            <IoFolderOpenOutline className="w-[18px] h-[18px]" />
          </button>
        )}
        <button
          onClick={onToggleLibrary}
          className={`${ICON_BTN} ${libraryOpen ? '!text-primary' : ''}`}
          title={libraryOpen ? 'Hide library' : 'Show library'}
        >
          <IoList className="w-5 h-5" />
        </button>
      </div>
    </footer>
  );
}
