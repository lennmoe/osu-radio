'use client';

import { useState } from 'react';
import { Song } from '@/types';
import { coverUrl, CoverKind, FALLBACK_COVER } from '@/lib/songs';

export function MapImage({ song, kinds, className }: { song: Song; kinds: CoverKind[]; className: string }): JSX.Element {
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
