'use client';

import { useEffect, useState } from 'react';

const ACTIVITY = ['mousemove', 'mousedown', 'wheel', 'touchstart'] as const;

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

export function useAutoHide(delay: number, auto: boolean): boolean {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let overUi = false;

    const arm = (): void => {
      clearTimeout(timer);
      if (!auto) return;
      timer = setTimeout(() => {
        if (overUi || isTyping(document.activeElement)) arm();
        else setHidden(true);
      }, delay);
    };

    const wake = (e: Event): void => {
      overUi = e.target instanceof Element && e.target.closest('[data-keep-awake]') !== null;
      setHidden(false);
      arm();
    };

    const onKey = (e: KeyboardEvent): void => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.toLowerCase() === 'h') {
        clearTimeout(timer);
        setHidden((h) => !h);
        return;
      }
      setHidden(false);
      arm();
    };

    const onLeave = (): void => {
      overUi = false;
      arm();
    };

    ACTIVITY.forEach((name) => window.addEventListener(name, wake, { passive: true }));
    window.addEventListener('keydown', onKey);
    document.documentElement.addEventListener('mouseleave', onLeave);
    setHidden(false);
    arm();

    return () => {
      clearTimeout(timer);
      ACTIVITY.forEach((name) => window.removeEventListener(name, wake));
      window.removeEventListener('keydown', onKey);
      document.documentElement.removeEventListener('mouseleave', onLeave);
    };
  }, [delay, auto]);

  return hidden;
}
