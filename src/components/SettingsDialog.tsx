'use client';

import { ReactNode, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { open } from '@tauri-apps/plugin-dialog';
import { IoClose, IoFolderOpenOutline, IoRefresh } from 'react-icons/io5';
import { ACCENTS } from '@/types';
import { usePlayer } from './PlayerProvider';

const MUTED = 'text-[#a7a7a7]';

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}): JSX.Element {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative w-11 h-6 flex-shrink-0 rounded-full transition ${checked ? 'bg-primary' : 'bg-white/20'}`}
    >
      <span
        className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : ''
        }`}
      />
    </button>
  );
}

function Row({
  title,
  description,
  children,
}: {
  title: string;
  description: ReactNode;
  children: ReactNode;
}): JSX.Element {
  return (
    <div className="flex items-center gap-6 py-4 border-b border-white/10 last:border-0">
      <div className="flex-1 min-w-0">
        <div className="font-semibold">{title}</div>
        <div className={`text-sm ${MUTED}`}>{description}</div>
      </div>
      {children}
    </div>
  );
}

export function SettingsDialog({ onClose }: { onClose: () => void }): JSX.Element | null {
  const p = usePlayer();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const browse = async (): Promise<void> => {
    const current = p.settings.osuPath ?? p.songsDir;
    const picked = await open({
      directory: true,
      title: 'Select your osu! folder',
      ...(current ? { defaultPath: current } : {}),
    });
    if (typeof picked === 'string') p.updateSettings({ osuPath: picked });
  };

  if (!mounted) return null;

  const btn = 'flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-semibold transition';

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-label="Settings"
        onMouseDown={(e) => e.stopPropagation()}
        className="w-[560px] max-w-[calc(100vw-32px)] rounded-xl bg-[#181818] text-white shadow-2xl shadow-black/60 border border-white/10"
      >
        <div className="flex items-center justify-between px-6 pt-5 pb-2">
          <h2 className="text-2xl font-extrabold tracking-tight">Settings</h2>
          <button
            onClick={onClose}
            className={`p-1.5 rounded-full ${MUTED} hover:text-white hover:bg-white/10`}
            aria-label="Close"
          >
            <IoClose className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pb-4">
          <div className="py-4 border-b border-white/10">
            <div className="font-semibold">osu! folder</div>
            <div className={`text-sm ${MUTED}`}>
              {p.settings.osuPath ? 'Chosen by you' : 'Detected automatically'}
              {p.songsDir && ` · ${p.songs.length} beatmaps`}
            </div>
            <div
              className={`mt-3 px-3 py-2 rounded-md bg-black/40 text-sm font-mono truncate ${p.songsDir ? '' : 'text-red-400'}`}
              title={p.songsDir ?? undefined}
            >
              {p.isScanning
                ? 'Scanning…'
                : (p.songsDir ?? 'Songs folder not found — pick your osu! folder')}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <button
                onClick={() => void browse()}
                className={`${btn} bg-white text-black hover:scale-105`}
              >
                <IoFolderOpenOutline className="w-4 h-4" /> Browse…
              </button>
              {p.settings.osuPath && (
                <button
                  onClick={() => p.updateSettings({ osuPath: null })}
                  className={`${btn} ${MUTED} hover:text-white hover:bg-white/10`}
                >
                  <IoRefresh className="w-4 h-4" /> Auto-detect
                </button>
              )}
            </div>
          </div>

          <Row
            title="Discord Rich Presence"
            description="Show what you're listening to on your Discord profile"
          >
            <Toggle
              checked={p.settings.discord}
              onChange={(discord) => p.updateSettings({ discord })}
              label="Discord Rich Presence"
            />
          </Row>

          <div className="py-4 border-b border-white/10">
            <div className="font-semibold">Accent color</div>
            <div className={`text-sm ${MUTED}`}>Auto follows the cover of the current map</div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                onClick={() => p.updateSettings({ accent: 'auto' })}
                className={`px-3 h-8 rounded-full text-sm font-semibold border transition ${
                  p.settings.accent === 'auto'
                    ? 'border-white text-white'
                    : `border-white/20 ${MUTED} hover:text-white`
                }`}
              >
                Auto
              </button>
              {ACCENTS.map((a) => (
                <button
                  key={a.value}
                  onClick={() => p.updateSettings({ accent: a.value })}
                  title={a.name}
                  aria-label={a.name}
                  className={`w-8 h-8 rounded-full transition hover:scale-110 ${
                    p.settings.accent === a.value
                      ? 'ring-2 ring-white ring-offset-2 ring-offset-[#181818]'
                      : ''
                  }`}
                  style={{ background: `hsl(${a.value})` }}
                />
              ))}
            </div>
          </div>

          <Row title="Transparent window" description="See your desktop blurred behind the app">
            <Toggle
              checked={p.settings.transparency}
              onChange={(transparency) => p.updateSettings({ transparency })}
              label="Transparent window"
            />
          </Row>

          <Row
            title="Background visuals"
            description="Play the map's storyboard, or its background, behind the app"
          >
            <Toggle
              checked={p.settings.backdrop}
              onChange={(backdrop) => p.updateSettings({ backdrop })}
              label="Background visuals"
            />
          </Row>

          <Row
            title="Auto-hide interface"
            description="Hide the controls after a few seconds without moving the mouse"
          >
            <Toggle
              checked={p.settings.autoHide}
              onChange={(autoHide) => p.updateSettings({ autoHide })}
              label="Auto-hide interface"
            />
          </Row>

          <Row
            title="Fade between tracks"
            description="Smoothly fade out and in when the track changes"
          >
            <Toggle
              checked={p.settings.fade}
              onChange={(fade) => p.updateSettings({ fade })}
              label="Fade between tracks"
            />
          </Row>
        </div>
      </div>
    </div>,
    document.body
  );
}
