'use client';

import { Storyboard } from '@/lib/storyboard';
import { usePlayer } from './PlayerProvider';
import { MapImage } from './MapImage';
import { StoryboardCanvas } from './StoryboardCanvas';

export function Backdrop({ storyboard }: { storyboard: Storyboard | null }): JSX.Element | null {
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
      ) : (
        <MapImage
          key={`backdrop-${song.id}`}
          song={song}
          kinds={['raw', 'cover@2x', 'list@2x']}
          className="w-full h-full object-cover scale-105 blur-[3px] opacity-80"
        />
      )}
      <div className="absolute inset-0 bg-black/30" />
    </div>
  );
}
