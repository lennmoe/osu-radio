'use client';

import { useState } from 'react';
import { IoClose, IoHeart, IoHeartOutline, IoAddCircleOutline, IoOpenOutline, IoFolderOpenOutline } from 'react-icons/io5';
import { openUrl, revealItemInDir } from '@tauri-apps/plugin-opener';
import { Song } from '@/types';
import { coverUrl, CoverKind, FALLBACK_COVER, formatTime } from '@/lib/songs';
import { usePlayer } from './PlayerProvider';
import { PlaylistMenuButton } from './PlaylistMenuButton';

const MUTED = 'text-[#a7a7a7]';

/** Tries each cover kind in order — not every map has a raw background. */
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

function Stat({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <div>
      <div className={`text-[11px] uppercase tracking-wider ${MUTED}`}>{label}</div>
      <div className="text-sm font-semibold tabular-nums truncate">{value}</div>
    </div>
  );
}

interface NowPlayingPanelProps {
  onClose: () => void;
  onOpenQueue: () => void;
}

export function NowPlayingPanel({ onClose, onOpenQueue }: NowPlayingPanelProps): JSX.Element | null {
  const p = usePlayer();
  const song = p.currentSong;
  if (!song) return null;

  const liked = p.isLiked(song.id);
  const next = p.upNext;
  const iconBtn = `p-2 rounded-full ${MUTED} hover:text-white hover:bg-white/10 transition`;
  const pill =
    'flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full border border-white/25 text-xs font-semibold hover:border-white hover:scale-[1.03] transition';

  return (
    <aside className="hidden lg:flex w-[340px] flex-shrink-0 rounded-lg bg-[#121212] flex-col min-h-0">
      <div className="flex items-center justify-between px-4 h-14 flex-shrink-0">
        <span className="font-bold truncate">Now playing</span>
        <button onClick={onClose} className={iconBtn} title="Hide now playing view">
          <IoClose className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-4">
        <MapImage
          key={`art-${song.id}`}
          song={song}
          kinds={['raw', 'list@2x']}
          className="w-full aspect-square rounded-lg object-cover shadow-[0_8px_30px_rgba(0,0,0,.5)] bg-[#282828]"
        />

        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="text-2xl font-bold leading-tight line-clamp-2 break-words" title={song.title}>
              {song.title}
            </h2>
            <p className={`truncate ${MUTED}`}>{song.artist}</p>
          </div>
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
        </div>

        <section className="rounded-lg bg-[#1f1f1f] overflow-hidden">
          <div className="relative h-36">
            <MapImage
              key={`banner-${song.id}`}
              song={song}
              kinds={['cover@2x', 'raw']}
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-[#1f1f1f]" />
            <span className="absolute top-3 left-4 font-bold drop-shadow">About the map</span>
          </div>
          <div className="px-4 pb-4 space-y-4">
            <div>
              <div className={`text-xs ${MUTED}`}>Mapped by</div>
              <div className="font-bold text-lg truncate">{song.creator || '—'}</div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Stat label="BPM" value={song.bpm > 0 ? String(Math.round(song.bpm * p.rate)) : '—'} />
              <Stat label="Length" value={song.duration > 0 ? formatTime(song.duration / p.rate) : '—'} />
              <Stat label="Set" value={`#${song.beatmapSetID}`} />
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => void openUrl(`https://osu.ppy.sh/beatmapsets/${song.beatmapSetID}`)}
                className={pill}
              >
                <IoOpenOutline className="w-3.5 h-3.5" /> osu! page
              </button>
              <button onClick={() => void revealItemInDir(song.audioPath)} className={pill}>
                <IoFolderOpenOutline className="w-3.5 h-3.5" /> Show folder
              </button>
            </div>
          </div>
        </section>

        <section className="rounded-lg bg-[#1f1f1f] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold">Next in queue</span>
            <button onClick={onOpenQueue} className={`text-xs font-semibold ${MUTED} hover:text-white hover:underline`}>
              Open queue
            </button>
          </div>
          {next ? (
            <button
              onClick={p.next}
              className="w-full flex items-center gap-3 p-2 -m-2 rounded-md hover:bg-white/10 text-left transition"
            >
              <img
                src={coverUrl(next.beatmapSetID, 'list')}
                alt=""
                onError={(e) => {
                  e.currentTarget.src = FALLBACK_COVER;
                }}
                className="w-12 h-12 rounded object-cover flex-shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-sm truncate">{next.title}</div>
                <div className={`text-xs truncate ${MUTED}`}>{next.artist}</div>
              </div>
              {next.duration > 0 && (
                <span className={`text-xs tabular-nums ${MUTED}`}>{formatTime(next.duration / p.rate)}</span>
              )}
            </button>
          ) : (
            <p className={`text-sm ${MUTED}`}>Nothing up next.</p>
          )}
        </section>
      </div>
    </aside>
  );
}
