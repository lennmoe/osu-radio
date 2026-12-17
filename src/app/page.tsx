'use client';

import { CSSProperties, ReactNode, useCallback, useEffect, useState } from 'react';
import {
  IoPlaySharp,
  IoShuffle,
  IoHeart,
  IoHeartOutline,
  IoAdd,
  IoRefresh,
  IoTrashOutline,
  IoAddCircleOutline,
  IoRemoveCircleOutline,
  IoPlayForwardOutline,
  IoList,
  IoLibrary,
  IoAlbums,
  IoSearch,
  IoMusicalNotes,
  IoTimeOutline,
  IoChevronBack,
  IoTrophy,
  IoFilmOutline,
} from 'react-icons/io5';
import { usePlayer } from '@/components/PlayerProvider';
import { VirtualList } from '@/components/VirtualList';
import { NameInput } from '@/components/NameInput';
import { PlaylistMenuButton } from '@/components/PlaylistMenuButton';
import { SettingsDialog } from '@/components/SettingsDialog';
import { PlayerBar } from '@/components/PlayerBar';
import { MapImage } from '@/components/MapImage';
import { useAutoHide } from '@/hooks/useAutoHide';
import { OwcView } from '@/components/OwcView';
import { Backdrop } from '@/components/Backdrop';
import { TitleBar } from '@/components/TitleBar';
import { useMapVisuals } from '@/components/StoryboardCanvas';
import { LibraryView, playlistView, SORT_OPTIONS, useLibraryView } from '@/hooks/useLibraryView';
import { coverUrl, FALLBACK_COVER, formatTime, shuffled } from '@/lib/songs';
import { Playlist, Song, SortKey, SORT_LABEL } from '@/types';

type Lib = ReturnType<typeof useLibraryView>;

const MUTED = 'text-[#a7a7a7]';

function Mosaic({ playlist, className }: { playlist: Playlist; className: string }): JSX.Element {
  const { songsById } = usePlayer();
  const sets = playlist.songIds
    .map((id) => songsById.get(id)?.beatmapSetID)
    .filter((s): s is string => Boolean(s))
    .slice(0, 4);

  if (sets.length >= 4) {
    return (
      <div className={`${className} grid grid-cols-2 overflow-hidden`}>
        {sets.map((id, i) => (
          <img
            key={i}
            src={coverUrl(id, 'list')}
            alt=""
            loading="lazy"
            className="w-full h-full object-cover"
          />
        ))}
      </div>
    );
  }
  return sets[0] ? (
    <img
      src={coverUrl(sets[0], 'list@2x')}
      alt=""
      loading="lazy"
      className={`${className} object-cover`}
    />
  ) : (
    <div className={`${className} bg-[#282828] flex items-center justify-center`}>
      <IoMusicalNotes className="w-1/3 h-1/3 text-[#7a7a7a]" />
    </div>
  );
}

function EqBars({ playing }: { playing: boolean }): JSX.Element {
  return (
    <span className="inline-flex items-end gap-[2px] h-3.5">
      {[0, 0.25, 0.5].map((delay) => (
        <span
          key={delay}
          className="w-[3px] h-full bg-primary origin-bottom rounded-sm"
          style={{
            animation: `eq-bar 0.9s ease-in-out ${delay}s infinite`,
            animationPlayState: playing ? 'running' : 'paused',
          }}
        />
      ))}
    </span>
  );
}

const NAV: { view: LibraryView; label: string; icon: ReactNode }[] = [
  { view: 'all', label: 'Library', icon: <IoLibrary className="w-4 h-4" /> },
  { view: 'liked', label: 'Liked', icon: <IoHeart className="w-4 h-4" /> },
  { view: 'queue', label: 'Queue', icon: <IoList className="w-4 h-4" /> },
  { view: 'playlists', label: 'Playlists', icon: <IoAlbums className="w-4 h-4" /> },
  { view: 'owc', label: 'OWC', icon: <IoTrophy className="w-4 h-4" /> },
];

function NavTabs({ lib }: { lib: Lib }): JSX.Element {
  const p = usePlayer();
  const activeFor = (view: LibraryView): boolean => {
    if (view === 'playlists') return lib.view === 'playlists' || Boolean(lib.playlist);
    if (view === 'owc') return lib.view.startsWith('owc');
    return lib.view === view;
  };
  const countFor = (view: LibraryView): number =>
    view === 'liked' ? p.likedSongs.size : view === 'queue' ? p.queue.length : 0;

  return (
    <nav className="flex items-center gap-1 px-3 pt-3 flex-shrink-0">
      {NAV.map(({ view, label, icon }) => {
        const active = activeFor(view);
        const count = countFor(view);
        return (
          <button
            key={view}
            onClick={() => lib.setView(view)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition ${
              active ? 'bg-white/10 text-white' : `${MUTED} hover:text-white hover:bg-white/[0.05]`
            }`}
          >
            {icon}
            {label}
            {count > 0 && (
              <span className="text-[10px] tabular-nums text-white/40">
                {count > 999 ? '999+' : count}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}

function Header({ lib, onCreate }: { lib: Lib; onCreate: () => void }): JSX.Element {
  const p = usePlayer();
  const [renaming, setRenaming] = useState(false);
  const pl = lib.playlist;
  const ids = lib.items.map((s) => s.id);
  const round = `p-2 rounded-full ${MUTED} hover:text-white hover:bg-white/10 transition`;

  const playAll = (): void => {
    if (pl) p.playPlaylist(pl.id);
    else lib.playAt(0);
  };
  const shuffleAll = (): void => {
    if (pl) {
      p.playPlaylist(pl.id, true);
      return;
    }
    const order = shuffled(ids);
    if (order[0]) p.playSong(order[0], order);
  };

  let title: ReactNode =
    lib.view === 'liked'
      ? 'Liked Songs'
      : lib.view === 'queue'
        ? 'Queue'
        : lib.view === 'playlists'
          ? 'Playlists'
          : 'Library';
  if (pl) {
    title = renaming ? (
      <NameInput
        initial={pl.name}
        onSubmit={(name) => {
          p.renamePlaylist(pl.id, name);
          setRenaming(false);
        }}
        onCancel={() => setRenaming(false)}
        className="w-full bg-transparent outline-none border-b border-white/30"
      />
    ) : (
      <button
        onClick={() => setRenaming(true)}
        className="text-left hover:underline decoration-2 truncate max-w-full"
        title="Rename"
      >
        {pl.name}
      </button>
    );
  }
  const count = lib.view === 'playlists' ? p.playlists.length : lib.items.length;

  return (
    <div className="px-5 pt-3 pb-3 space-y-3 flex-shrink-0">
      <div className="flex items-center gap-3">
        {pl && (
          <button
            onClick={() => lib.setView('playlists')}
            className={round}
            title="Back to playlists"
          >
            <IoChevronBack className="w-5 h-5" />
          </button>
        )}
        <h1 className="text-2xl font-black tracking-tight min-w-0 flex items-baseline gap-3">
          <span className="truncate">{title}</span>
          <span className={`text-sm font-semibold tabular-nums ${MUTED}`}>
            {count.toLocaleString()}
          </span>
        </h1>

        <div className="ml-auto flex items-center gap-1">
          {lib.isSortable && (
            <select
              value={lib.sortKey}
              onChange={(e) => lib.setSortKey(e.target.value as SortKey)}
              className={`bg-transparent text-sm font-semibold ${MUTED} hover:text-white outline-none cursor-pointer mr-1`}
            >
              {SORT_OPTIONS.map((k) => (
                <option key={k} value={k} className="bg-[#282828] text-white">
                  {SORT_LABEL[k]}
                </option>
              ))}
            </select>
          )}
          {lib.view === 'all' && (
            <button
              onClick={p.rescan}
              disabled={p.isScanning}
              className={round}
              title="Rescan library"
            >
              <IoRefresh className={`w-4 h-4 ${p.isScanning ? 'animate-spin' : ''}`} />
            </button>
          )}
          {pl && (
            <button
              onClick={() => {
                if (confirm(`Delete playlist "${pl.name}"?`)) p.deletePlaylist(pl.id);
              }}
              className={`${round} hover:!text-red-400`}
              title="Delete playlist"
            >
              <IoTrashOutline className="w-4 h-4" />
            </button>
          )}
          {lib.view === 'queue' && p.queue.length > 0 && (
            <button
              onClick={p.clearQueue}
              className={`px-3 py-1.5 text-sm font-semibold ${MUTED} hover:text-white`}
            >
              Clear queue
            </button>
          )}
          {lib.view === 'playlists' && (
            <button
              onClick={onCreate}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white text-black text-sm font-bold hover:scale-105 transition"
            >
              <IoAdd className="w-4 h-4" /> New playlist
            </button>
          )}
          {lib.view !== 'playlists' && lib.items.length > 0 && (
            <>
              {lib.view !== 'queue' && (
                <button onClick={shuffleAll} className={round} title="Shuffle play">
                  <IoShuffle className="w-5 h-5" />
                </button>
              )}
              <button
                onClick={playAll}
                className="ml-1 w-10 h-10 rounded-full bg-primary text-black flex items-center justify-center hover:scale-105 active:scale-95 transition"
                aria-label="Play"
              >
                <IoPlaySharp className="w-5 h-5 ml-0.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {lib.isSearchable && (
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <IoSearch className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 ${MUTED}`} />
            <input
              value={lib.query}
              onChange={(e) => lib.setQuery(e.target.value)}
              placeholder={pl ? 'Search in playlist' : 'Song, artist or mapper'}
              className="w-full pl-10 pr-3 py-2.5 rounded-lg bg-white/[0.06] border border-white/10 text-sm outline-none focus:border-primary/60 placeholder-[#8a8a8a]"
            />
          </div>
          <button
            onClick={() => lib.setStoryboardOnly(!lib.storyboardOnly)}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-lg border text-sm font-semibold transition ${
              lib.storyboardOnly
                ? 'bg-primary/20 border-primary/50 text-primary'
                : `bg-white/[0.06] border-white/10 ${MUTED} hover:text-white`
            }`}
            title="Only show maps with a storyboard"
          >
            <IoFilmOutline className="w-4 h-4" />
            <span className="hidden 2xl:inline">Storyboard</span>
          </button>
        </div>
      )}
    </div>
  );
}

const TABLE_COLS = 'grid grid-cols-[28px_minmax(0,1fr)_36px_88px_40px] gap-3 items-center';

function TrackRow({
  song,
  index,
  active,
  onPlay,
  onRemove,
}: {
  song: Song;
  index: number;
  active: boolean;
  onPlay: (i: number) => void;
  onRemove?: () => void;
}): JSX.Element {
  const p = usePlayer();
  const liked = p.isLiked(song.id);
  const btn = `p-1.5 rounded-full ${MUTED} hover:text-white`;

  return (
    <div
      onClick={() => onPlay(index)}
      className={`${TABLE_COLS} mx-3 px-3 h-14 rounded-md cursor-pointer group transition ${
        active ? 'bg-primary/10' : 'hover:bg-white/[0.07]'
      }`}
    >
      <div className={`text-xs tabular-nums text-right ${active ? 'text-primary' : MUTED}`}>
        {active ? (
          <EqBars playing={p.isPlaying} />
        ) : (
          <>
            <span className="group-hover:hidden">{index + 1}</span>
            <IoPlaySharp className="w-4 h-4 hidden group-hover:inline text-white" />
          </>
        )}
      </div>
      <div className="flex items-center gap-3 min-w-0">
        <img
          src={coverUrl(song.beatmapSetID, 'list')}
          alt=""
          loading="lazy"
          onError={(e) => {
            e.currentTarget.src = FALLBACK_COVER;
          }}
          className="w-10 h-10 rounded object-cover flex-shrink-0 bg-[#282828]"
        />
        <div className="min-w-0">
          <div
            className={`flex items-center gap-1.5 font-semibold ${active ? 'text-primary' : 'text-white'}`}
          >
            <span className="truncate">{song.title}</span>
            {song.hasStoryboard && (
              <IoFilmOutline
                className="w-3.5 h-3.5 flex-shrink-0 text-white/40"
                title="Has a storyboard"
              />
            )}
          </div>
          <div className={`text-sm truncate ${MUTED}`}>
            {song.artist}
            {song.creator && <span className="text-white/35"> · {song.creator}</span>}
          </div>
        </div>
      </div>
      <div className={`text-sm tabular-nums ${MUTED}`}>{song.bpm > 0 ? song.bpm : '—'}</div>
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
        {onRemove ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            className={`${btn} opacity-0 group-hover:opacity-100`}
            title="Remove"
          >
            <IoRemoveCircleOutline className="w-4 h-4" />
          </button>
        ) : (
          <PlaylistMenuButton
            songId={song.id}
            className={`${btn} opacity-0 group-hover:opacity-100`}
          >
            <IoAddCircleOutline className="w-4 h-4" />
          </PlaylistMenuButton>
        )}
      </div>
      <div className={`text-sm tabular-nums text-right ${MUTED}`}>
        {song.duration > 0 ? formatTime(song.duration) : '—'}
      </div>
    </div>
  );
}

function PlaylistGrid({
  lib,
  creating,
  onDoneCreating,
}: {
  lib: Lib;
  creating: boolean;
  onDoneCreating: () => void;
}): JSX.Element {
  const p = usePlayer();
  return (
    <div className="flex-1 overflow-y-auto px-4 pb-6">
      {creating && (
        <div className="px-2 pb-3">
          <NameInput
            placeholder="My playlist #1"
            onSubmit={(name) => {
              onDoneCreating();
              lib.setView(playlistView(p.createPlaylist(name)));
            }}
            onCancel={onDoneCreating}
            className="w-full px-3 py-2.5 rounded-lg bg-white/[0.06] border border-white/10 text-sm outline-none focus:border-primary/60 placeholder-[#7a7a7a]"
          />
        </div>
      )}
      {p.playlists.length === 0 && !creating ? (
        <div className={`py-16 text-center ${MUTED}`}>
          No playlists yet. Hit “New playlist” to make one.
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-2">
          {p.playlists.map((pl) => (
            <div
              key={pl.id}
              onClick={() => lib.setView(playlistView(pl.id))}
              className="relative p-3 rounded-md hover:bg-white/[0.06] cursor-pointer group transition"
            >
              <div className="relative">
                <Mosaic playlist={pl} className="w-full aspect-square rounded-md" />
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    p.playPlaylist(pl.id);
                  }}
                  className="absolute right-2 bottom-2 w-11 h-11 rounded-full bg-primary text-black flex items-center justify-center opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition"
                  aria-label={`Play ${pl.name}`}
                >
                  <IoPlaySharp className="w-5 h-5 ml-0.5" />
                </button>
              </div>
              <div className="mt-3 font-semibold truncate">{pl.name}</div>
              <div className={`text-sm ${MUTED}`}>{pl.songIds.length} tracks</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TrackList({ lib }: { lib: Lib }): JSX.Element {
  const p = usePlayer();
  const pl = lib.playlist;

  return (
    <>
      <div
        className={`${TABLE_COLS} mx-3 px-3 h-8 border-b border-white/10 text-[11px] uppercase tracking-wider flex-shrink-0 ${MUTED}`}
      >
        <span className="text-right">#</span>
        <span>Title</span>
        <span>BPM</span>
        <span />
        <IoTimeOutline className="w-4 h-4 justify-self-end" title="Duration" />
      </div>
      {lib.items.length === 0 ? (
        <div className={`flex-1 flex items-center justify-center text-center px-6 ${MUTED}`}>
          {lib.view === 'queue'
            ? 'Your queue is empty.'
            : pl
              ? 'Nothing here yet. Hover a track and hit ⊕ to add it.'
              : p.isScanning
                ? 'Scanning your osu! Songs folder…'
                : lib.view === 'all' && !p.songsDir
                  ? 'osu! Songs folder not found. Set it in Settings (gear icon).'
                  : 'Nothing here.'}
        </div>
      ) : (
        <VirtualList
          items={lib.items}
          estimateSize={56}
          getKey={(s, i) => (lib.view === 'queue' ? `${s.id}-${i}` : s.id)}
          resetKey={lib.view}
          paddingStart={6}
          paddingEnd={16}
          className="flex-1 overflow-y-auto"
          renderItem={(song, i) => (
            <TrackRow
              song={song}
              index={i}
              active={song.id === p.currentSong?.id}
              onPlay={lib.playAt}
              {...(lib.view === 'queue'
                ? { onRemove: () => p.removeFromQueue(i) }
                : pl
                  ? { onRemove: () => p.removeFromPlaylist(pl.id, song.id) }
                  : {})}
            />
          )}
        />
      )}
    </>
  );
}

function Browser({ lib }: { lib: Lib }): JSX.Element {
  return (
    <aside
      data-keep-awake
      className="w-[clamp(420px,38vw,600px)] flex-shrink-0 rounded-xl panel overflow-hidden flex flex-col"
    >
      <NavTabs lib={lib} />
      {lib.view.startsWith('owc') ? (
        <OwcView view={lib.view} setView={lib.setView} />
      ) : (
        <BrowserBody lib={lib} />
      )}
    </aside>
  );
}

function BrowserBody({ lib }: { lib: Lib }): JSX.Element {
  const [creating, setCreating] = useState(false);

  return (
    <>
      <Header
        lib={lib}
        onCreate={() => {
          lib.setView('playlists');
          setCreating(true);
        }}
      />
      {lib.view === 'playlists' ? (
        <PlaylistGrid lib={lib} creating={creating} onDoneCreating={() => setCreating(false)} />
      ) : (
        <TrackList lib={lib} />
      )}
    </>
  );
}

const STORYBOARD_KEY = 'osu-radio-storyboard';
const LIBRARY_KEY = 'osu-radio-library';
const AUTO_HIDE_MS = 3000;

function useStoredFlag(key: string): [boolean, (next: boolean) => void] {
  const [value, setValue] = useState(true);

  useEffect(() => {
    setValue(localStorage.getItem(key) !== '0');
  }, [key]);

  const set = useCallback(
    (next: boolean): void => {
      setValue(next);
      localStorage.setItem(key, next ? '1' : '0');
    },
    [key]
  );

  return [value, set];
}

function CoverArt(): JSX.Element | null {
  const { currentSong } = usePlayer();
  if (!currentSong) return null;
  return (
    <div className="absolute inset-0 -z-10 flex items-center justify-center pb-24 pointer-events-none">
      <MapImage
        key={`art-${currentSong.id}`}
        song={currentSong}
        kinds={['list@2x', 'cover@2x', 'list']}
        className="w-[min(36vw,52vh)] aspect-square rounded-xl object-cover"
      />
    </div>
  );
}

export default function Home(): JSX.Element {
  const p = usePlayer();
  const lib = useLibraryView();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const visuals = useMapVisuals(p.currentSong, p.settings.osuPath);
  const [storyboardOn, setStoryboardOn] = useStoredFlag(STORYBOARD_KEY);
  const [libraryOpen, setLibraryOpen] = useStoredFlag(LIBRARY_KEY);
  const { transparency, backdrop, autoHide } = p.settings;
  const hidden = useAutoHide(AUTO_HIDE_MS, autoHide && p.isPlaying && !settingsOpen);
  const fade = `transition-opacity duration-500 ${hidden ? 'opacity-0 pointer-events-none' : ''}`;
  const shellStyle = {
    '--panel-alpha': transparency || backdrop ? 0.78 : 1,
  } as CSSProperties;

  return (
    <div
      className={`relative isolate h-screen flex flex-col text-white overflow-hidden ${
        transparency ? 'bg-black/25' : 'bg-black'
      } ${hidden ? 'cursor-none' : ''}`}
      style={shellStyle}
    >
      {backdrop ? (
        <Backdrop
          storyboard={storyboardOn ? visuals.storyboard : null}
          background={visuals.background}
        />
      ) : (
        <CoverArt />
      )}
      <div className={fade}>
        <TitleBar onOpenSettings={() => setSettingsOpen(true)} />
      </div>
      <div className={`flex-1 min-h-0 flex justify-end px-3 pb-3 ${fade}`}>
        {libraryOpen && <Browser lib={lib} />}
      </div>
      <div className={`px-3 pb-3 ${fade}`}>
        <PlayerBar
          libraryOpen={libraryOpen}
          onToggleLibrary={() => setLibraryOpen(!libraryOpen)}
          hasStoryboard={backdrop && visuals.storyboard !== null}
          storyboardOn={storyboardOn}
          onToggleStoryboard={() => setStoryboardOn(!storyboardOn)}
        />
      </div>
      {settingsOpen && <SettingsDialog onClose={closeSettings} />}
    </div>
  );
}
