'use client';

import { useMemo, useState } from 'react';
import { openUrl } from '@tauri-apps/plugin-opener';
import {
  IoAlertCircleOutline,
  IoChevronBack,
  IoCloudDownloadOutline,
  IoReload,
  IoHeart,
  IoHeartOutline,
  IoOpenOutline,
  IoPlayForwardOutline,
  IoPlaySharp,
  IoSearch,
  IoShuffle,
  IoTrophy,
} from 'react-icons/io5';
import { coverUrl, FALLBACK_COVER, formatTime, matchesQuery, shuffled } from '@/lib/songs';
import { editionName, MOD_COLOR, OwcEntry, packUrl } from '@/lib/owc';
import { LibraryView, owcView } from '@/hooks/useLibraryView';
import { usePlayer } from './PlayerProvider';
import { VirtualList } from './VirtualList';

const MUTED = 'text-[#a7a7a7]';
const ROW_COLS = 'grid grid-cols-[52px_minmax(0,1fr)_88px_48px] gap-3 items-center';

function Editions({ onOpen }: { onOpen: (year: number) => void }): JSX.Element {
  const { owc } = usePlayer();
  const groups = useMemo(() => {
    if (!owc) return [];
    return owc.years.map((year) => {
      const list = owc.entries.filter((e) => e.year === year);
      const banner = list.find((e) => e.mod === 'TB') ?? list[0];
      return { year, total: list.length, owned: list.filter((e) => e.local).length, banner };
    });
  }, [owc]);

  if (!owc)
    return (
      <div className={`flex-1 flex items-center justify-center ${MUTED}`}>Loading tournaments…</div>
    );

  return (
    <div className="flex-1 overflow-y-auto px-6 pb-6">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-3">
        {groups.map((g) => (
          <button
            key={g.year}
            onClick={() => onOpen(g.year)}
            className="group relative h-32 rounded-lg overflow-hidden text-left bg-[#1f1f1f] hover:ring-2 hover:ring-primary/70 transition"
          >
            {g.banner && (
              <img
                src={coverUrl(String(g.banner.setId), 'cover')}
                alt=""
                loading="lazy"
                className="absolute inset-0 w-full h-full object-cover opacity-60 group-hover:opacity-80 group-hover:scale-105 transition duration-500"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
            <div className="absolute left-4 bottom-3 right-4">
              <div className="text-xl font-black tracking-tight">{editionName(g.year)}</div>
              <div className="text-xs text-white/70 tabular-nums">
                {g.total} maps · {g.owned} on disk
              </div>
            </div>
          </button>
        ))}
      </div>
      <p className={`mt-6 text-xs ${MUTED}`}>
        Mappools from the osu! wiki (CC BY-NC 4.0), compiled by osu!wave. Maps you don&apos;t have
        play as 30 s previews.
      </p>
    </div>
  );
}

function ModBadge({ entry }: { entry: OwcEntry }): JSX.Element {
  const color = MOD_COLOR[entry.mod];
  return (
    <span
      className="inline-flex items-center justify-center w-11 py-0.5 rounded text-[11px] font-black tabular-nums"
      style={{ color, background: `${color}1f` }}
      title={entry.custom ? 'Custom map' : undefined}
    >
      {entry.mod}
      {entry.mod === 'TB' ? '' : entry.slot}
    </span>
  );
}

function OwcRow({
  entry,
  index,
  showStage,
  onPlay,
}: {
  entry: OwcEntry;
  index: number;
  showStage: boolean;
  onPlay: (i: number) => void;
}): JSX.Element {
  const p = usePlayer();
  const song = entry.song;
  const active = song.id === p.currentSong?.id;
  const liked = p.isLiked(song.id);
  const btn = `p-1.5 rounded-full ${MUTED} hover:text-white`;
  const downloadable = !entry.local && p.owc !== null && packUrl(p.owc.packs, entry) !== undefined;
  const download = p.downloads[entry.setId];

  return (
    <div
      onClick={() => onPlay(index)}
      className={`${ROW_COLS} mx-3 px-3 h-14 rounded-md cursor-pointer group transition ${
        active ? 'bg-primary/10' : 'hover:bg-white/[0.07]'
      }`}
    >
      <ModBadge entry={entry} />
      <div className="flex items-center gap-3 min-w-0">
        <img
          src={coverUrl(song.beatmapSetID, 'list')}
          alt=""
          loading="lazy"
          onError={(e) => {
            e.currentTarget.src = FALLBACK_COVER;
          }}
          className={`w-10 h-10 rounded object-cover flex-shrink-0 bg-[#282828] ${entry.local ? '' : 'opacity-60'}`}
        />
        <div className="min-w-0">
          <div className={`truncate font-semibold ${active ? 'text-primary' : 'text-white'}`}>
            {song.title}
          </div>
          <div className={`text-sm truncate ${MUTED}`}>
            {song.artist}
            <span className="text-white/35">
              {' · '}
              {entry.mapper}
              {showStage && ` · ${entry.stage}`}
            </span>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-end gap-0.5">
        <button
          onClick={(e) => {
            e.stopPropagation();
            p.toggleLike(song.id);
          }}
          className={`${btn} ${liked ? '!text-primary' : 'opacity-0 group-hover:opacity-100'}`}
          aria-label={liked ? 'Unlike' : 'Like'}
        >
          {liked ? <IoHeart className="w-4 h-4" /> : <IoHeartOutline className="w-4 h-4" />}
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            p.playNext(song.id);
          }}
          className={`${btn} opacity-0 group-hover:opacity-100`}
          title="Play next"
        >
          <IoPlayForwardOutline className="w-4 h-4" />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            void openUrl(`https://osu.ppy.sh/beatmapsets/${entry.setId}#osu/${entry.mapId}`);
          }}
          className={`${btn} opacity-0 group-hover:opacity-100`}
          title="Open on osu!"
        >
          <IoOpenOutline className="w-4 h-4" />
        </button>
      </div>
      <div className="flex items-center justify-end">
        {download === 'loading' ? (
          <IoReload className="w-4 h-4 animate-spin text-primary" title="Downloading…" />
        ) : downloadable ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              p.downloadOwc(entry);
            }}
            className={`p-1.5 rounded-full hover:bg-white/10 ${download === 'error' ? 'text-red-400' : 'text-white/80 hover:text-primary'}`}
            title={
              download === 'error'
                ? 'Download failed. Click to retry'
                : 'Download to your Songs folder'
            }
          >
            {download === 'error' ? (
              <IoAlertCircleOutline className="w-5 h-5" />
            ) : (
              <IoCloudDownloadOutline className="w-5 h-5" />
            )}
          </button>
        ) : entry.local ? (
          <span className={`text-sm tabular-nums ${MUTED}`}>
            {song.duration > 0 ? formatTime(song.duration) : '—'}
          </span>
        ) : (
          <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-bold uppercase tracking-wider text-white/70">
            Preview
          </span>
        )}
      </div>
    </div>
  );
}

function Edition({ year, onBack }: { year: number; onBack: () => void }): JSX.Element {
  const p = usePlayer();
  const [stage, setStage] = useState<string | null>(null);
  const [onDisk, setOnDisk] = useState(false);
  const [query, setQuery] = useState('');

  const all = useMemo(
    () => (p.owc ? p.owc.entries.filter((e) => e.year === year) : []),
    [p.owc, year]
  );
  const stages = useMemo(() => Array.from(new Set(all.map((e) => e.stage))).reverse(), [all]);
  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter(
      (e) =>
        (!stage || e.stage === stage) && (!onDisk || e.local) && (!q || matchesQuery(e.song, q))
    );
  }, [all, stage, onDisk, query]);
  const ids = useMemo(() => items.map((e) => e.song.id), [items]);
  const owned = all.filter((e) => e.local).length;

  const playAt = (i: number): void => {
    const entry = items[i];
    if (entry) p.playSong(entry.song.id, ids);
  };
  const shuffleAll = (): void => {
    const order = shuffled(ids);
    if (order[0]) p.playSong(order[0], order);
  };

  const chip = (active: boolean): string =>
    `px-3 py-1 rounded-full text-sm font-semibold whitespace-nowrap transition ${
      active ? 'bg-primary/20 text-primary' : `${MUTED} hover:text-white hover:bg-white/10`
    }`;
  const round = `p-2 rounded-full ${MUTED} hover:text-white hover:bg-white/10 transition`;

  return (
    <>
      <div className="px-6 pt-5 pb-3 space-y-4 flex-shrink-0">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className={round} title="All editions">
            <IoChevronBack className="w-5 h-5" />
          </button>
          <h1 className="text-3xl font-black tracking-tight flex items-baseline gap-3 min-w-0">
            <span className="truncate">{editionName(year)}</span>
            <span className={`text-sm font-semibold tabular-nums ${MUTED}`}>
              {all.length} maps · {owned} on disk
            </span>
          </h1>
          {items.length > 0 && (
            <div className="ml-auto flex items-center gap-1">
              <button onClick={shuffleAll} className={round} title="Shuffle play">
                <IoShuffle className="w-5 h-5" />
              </button>
              <button
                onClick={() => playAt(0)}
                className="ml-1 w-10 h-10 rounded-full bg-primary text-black flex items-center justify-center hover:scale-105 active:scale-95 transition"
                aria-label="Play"
              >
                <IoPlaySharp className="w-5 h-5 ml-0.5" />
              </button>
            </div>
          )}
        </div>

        <div className="relative">
          <IoSearch className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 ${MUTED}`} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Song, artist or mapper"
            className="w-full pl-10 pr-3 py-2.5 rounded-lg bg-white/[0.06] border border-white/10 text-sm outline-none focus:border-primary/60 placeholder-[#8a8a8a]"
          />
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-1">
          <button onClick={() => setStage(null)} className={chip(stage === null)}>
            All
          </button>
          {stages.map((s) => (
            <button key={s} onClick={() => setStage(s)} className={chip(stage === s)}>
              {s}
            </button>
          ))}
          <span className="mx-2 h-5 w-px bg-white/15 flex-shrink-0" />
          <button onClick={() => setOnDisk((v) => !v)} className={chip(onDisk)}>
            On disk
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className={`flex-1 flex items-center justify-center ${MUTED}`}>No maps match.</div>
      ) : (
        <VirtualList
          items={items}
          estimateSize={56}
          getKey={(e, i) => `${e.mapId}-${i}`}
          resetKey={`${year}-${stage ?? ''}`}
          paddingStart={6}
          paddingEnd={16}
          className="flex-1 overflow-y-auto"
          renderItem={(entry, i) => (
            <OwcRow entry={entry} index={i} showStage={stage === null} onPlay={playAt} />
          )}
        />
      )}
    </>
  );
}

export function OwcView({
  view,
  setView,
}: {
  view: LibraryView;
  setView: (v: LibraryView) => void;
}): JSX.Element {
  const year = view.startsWith('owc:') ? Number(view.slice(4)) : null;

  if (year !== null) return <Edition year={year} onBack={() => setView('owc')} />;

  return (
    <>
      <div className="px-6 pt-5 pb-4 flex items-center gap-3 flex-shrink-0">
        <IoTrophy className="w-7 h-7 text-primary" />
        <h1 className="text-3xl font-black tracking-tight">osu! World Cup</h1>
      </div>
      <Editions onOpen={(y) => setView(owcView(y))} />
    </>
  );
}
