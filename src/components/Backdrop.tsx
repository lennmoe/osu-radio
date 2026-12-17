'use client';

import { useState } from 'react';
import { convertFileSrc } from '@tauri-apps/api/core';
import { Song } from '@/types';
import { Storyboard } from '@/lib/storyboard';
import { usePlayer } from './PlayerProvider';
import { MapImage } from './MapImage';
import { StoryboardCanvas } from './StoryboardCanvas';

function LocalBackground({ song, file }: { song: Song; file: string }): JSX.Element {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <MapImage
        song={song}
        kinds={['raw', 'cover@2x', 'list@2x']}
        className="w-full h-full object-cover"
      />
    );
  }
  return (
    <img
      src={convertFileSrc(`${song.folderPath}/${file}`)}
      alt=""
      onError={() => setFailed(true)}
      className="w-full h-full object-cover"
    />
  );
}

interface BackdropProps {
  storyboard: Storyboard | null;
  background: string | null;
}

export function Backdrop({ storyboard, background }: BackdropProps): JSX.Element | null {
  const p = usePlayer();
  const song = p.currentSong;
  if (!song) return null;

  return (
    <div className="absolute inset-0 -z-10 overflow-hidden pointer-events-none">
      {storyboard ? (
        <StoryboardCanvas
          storyboard={storyboard}
          folder={song.folderPath}
          getTime={p.getAudioTime}
          fit="cover"
          className="w-full h-full"
        />
      ) : background && !song.remote ? (
        <LocalBackground key={`bg-${song.id}`} song={song} file={background} />
      ) : (
        <MapImage
          key={`backdrop-${song.id}`}
          song={song}
          kinds={['raw', 'cover@2x', 'list@2x']}
          className="w-full h-full object-cover"
        />
      )}
      <div className="absolute inset-0 bg-black/15" />
    </div>
  );
}
