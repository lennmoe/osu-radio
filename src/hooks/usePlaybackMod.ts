'use client';

import { RefObject, useEffect } from 'react';
import { MOD_PITCH, MOD_RATE, PlaybackMod } from '@/types';

interface Options {
  audioRef: RefObject<HTMLAudioElement>;
  mod: PlaybackMod;
  trackKey: string | number;
}

export function usePlaybackMod({ audioRef, mod, trackKey }: Options): void {
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const rate = MOD_RATE[mod];
    const keep = MOD_PITCH[mod];

    const apply = (): void => {
      audio.playbackRate = rate;
      audio.preservesPitch = keep;
      (audio as unknown as { mozPreservesPitch?: boolean }).mozPreservesPitch = keep;
      (audio as unknown as { webkitPreservesPitch?: boolean }).webkitPreservesPitch = keep;
    };

    apply();
    audio.addEventListener('loadedmetadata', apply);
    return () => audio.removeEventListener('loadedmetadata', apply);
  }, [audioRef, mod, trackKey]);
}
