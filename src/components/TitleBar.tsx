'use client';

import { useEffect, useState } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import {
  VscChromeClose,
  VscChromeMaximize,
  VscChromeMinimize,
  VscChromeRestore,
  VscEye,
  VscEyeClosed,
  VscLayoutSidebarLeft,
  VscLayoutSidebarLeftOff,
  VscLayoutSidebarRight,
  VscLayoutSidebarRightOff,
} from 'react-icons/vsc';

interface TitleBarProps {
  railOpen: boolean;
  libraryOpen: boolean;
  onToggleRail: () => void;
  onToggleLibrary: () => void;
  onToggleAll: () => void;
}

export function TitleBar({
  railOpen,
  libraryOpen,
  onToggleRail,
  onToggleLibrary,
  onToggleAll,
}: TitleBarProps): JSX.Element {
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
  const layout =
    'w-8 h-8 flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 rounded transition';
  const hidden = !railOpen && !libraryOpen;

  return (
    <div
      data-tauri-drag-region
      className="relative h-8 flex-shrink-0 flex items-center pl-4 select-none"
    >
      <span data-tauri-drag-region className="text-xs font-bold tracking-wide text-white/50">
        osu<span className="text-primary">!</span>radio
      </span>
      <div className="ml-auto flex items-center">
        <div className="flex items-center mr-2">
          <button
            onClick={onToggleRail}
            className={layout}
            title={railOpen ? 'Hide sidebar' : 'Show sidebar'}
          >
            {railOpen ? (
              <VscLayoutSidebarLeft className="w-4 h-4" />
            ) : (
              <VscLayoutSidebarLeftOff className="w-4 h-4" />
            )}
          </button>
          <button
            onClick={onToggleLibrary}
            className={layout}
            title={libraryOpen ? 'Hide library' : 'Show library'}
          >
            {libraryOpen ? (
              <VscLayoutSidebarRight className="w-4 h-4" />
            ) : (
              <VscLayoutSidebarRightOff className="w-4 h-4" />
            )}
          </button>
          <button
            onClick={onToggleAll}
            className={layout}
            title={hidden ? 'Show interface (H)' : 'Hide interface (H)'}
          >
            {hidden ? <VscEyeClosed className="w-4 h-4" /> : <VscEye className="w-4 h-4" />}
          </button>
        </div>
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
