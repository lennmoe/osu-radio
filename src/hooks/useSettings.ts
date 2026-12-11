'use client';

import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_SETTINGS, Settings } from '@/types';

const SETTINGS_KEY = 'osu-radio-settings';

export function useSettings() {
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as Partial<Settings>;
      setSettings({ ...DEFAULT_SETTINGS, ...stored });
    } catch (error) {
      console.error('Failed to parse settings:', error);
      setSettings(DEFAULT_SETTINGS);
    }
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>): void => {
    setSettings((prev) => {
      const next = { ...(prev ?? DEFAULT_SETTINGS), ...patch };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  return { settings, updateSettings };
}
