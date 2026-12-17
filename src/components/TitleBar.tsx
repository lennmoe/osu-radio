'use client';

import { useEffect, useState } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import {
  VscChromeClose,
  VscChromeMaximize,
  VscChromeMinimize,
  VscChromeRestore,
  VscSettingsGear,
} from 'react-icons/vsc';

export function TitleBar({ onOpenSettings }: { onOpenSettings: () => void }): JSX.Element {
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    try {
      const win = getCurrentWindow();
      void win.isMaximized().then(setMaximized);
      void win
        .onResized(() => {
          void win.isMaximized().then(setMaximized);
        })
        .then((off) => {
          unlisten = off;
        });
    } catch (error) {
      console.error('[App] window controls unavailable', error);
    }
    return () => unlisten?.();
  }, []);

  const btn = 'w-11 h-8 flex items-center justify-center text-white/60 hover:text-white transition';

  return (
    <div
      data-tauri-drag-region
      data-keep-awake
      className="relative h-8 flex-shrink-0 flex items-center pl-4 select-none"
    >
      <span data-tauri-drag-region className="text-xs font-bold tracking-wide text-white/50">
        osu<span className="text-primary">!</span>radio
      </span>
      <div className="ml-auto flex items-center">
        <button
          onClick={onOpenSettings}
          className={`${btn} hover:bg-white/10 mr-1`}
          aria-label="Settings"
          title="Settings"
        >
          <VscSettingsGear className="w-4 h-4" />
        </button>
        <button
          onClick={() => void getCurrentWindow().minimize()}
          className={`${btn} hover:bg-white/10`}
          aria-label="Minimize"
        >
          <VscChromeMinimize className="w-4 h-4" />
        </button>
        <button
          onClick={() => void getCurrentWindow().toggleMaximize()}
          className={`${btn} hover:bg-white/10`}
          aria-label={maximized ? 'Restore' : 'Maximize'}
        >
          {maximized ? (
            <VscChromeRestore className="w-4 h-4" />
          ) : (
            <VscChromeMaximize className="w-4 h-4" />
          )}
        </button>
        <button
          onClick={() => void getCurrentWindow().close()}
          className={`${btn} hover:bg-red-600`}
          aria-label="Close"
        >
          <VscChromeClose className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
