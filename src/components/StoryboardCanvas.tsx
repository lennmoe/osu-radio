'use client';

import { useEffect, useRef, useState } from 'react';
import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import { Song } from '@/types';
import { flagAt, framePath, parseStoryboard, Storyboard, valueAt } from '@/lib/storyboard';

const WIDTH = 854;
const HEIGHT = 480;
const WIDE_OFFSET = (WIDTH - 640) / 2;
const MAX_CANVAS_WIDTH = 1280;
const MAX_TINT_PIXELS = 1024 * 1024;

interface Files {
  osb: string | null;
  events: string | null;
}

export interface MapVisuals {
  storyboard: Storyboard | null;
  background: string | null;
}

const NO_VISUALS: MapVisuals = { storyboard: null, background: null };

export function useMapVisuals(song: Song | undefined, osuPath: string | null): MapVisuals {
  const [state, setState] = useState<{ id: string; sb: Storyboard | null } | null>(null);

  useEffect(() => {
    if (!song || song.remote || !song.folderPath) return;
    let cancelled = false;
    invoke<Files>('read_storyboard', { folder: song.folderPath, osuPath })
      .then((files) => {
        if (cancelled) return;
        const texts = [files.osb, files.events].filter((t): t is string => Boolean(t));
        setState({ id: song.id, sb: texts.length ? parseStoryboard(texts) : null });
      })
      .catch(() => {
        if (!cancelled) setState({ id: song.id, sb: null });
      });
    return () => {
      cancelled = true;
    };
  }, [song, osuPath]);

  if (!song || state?.id !== song.id || !state.sb) return NO_VISUALS;
  return {
    storyboard: state.sb.sprites.length > 0 ? state.sb : null,
    background: state.sb.backgroundFile,
  };
}

interface StoryboardCanvasProps {
  storyboard: Storyboard;
  folder: string;
  getTime: () => number;
  fit?: 'contain' | 'cover';
  className?: string;
}

export function StoryboardCanvas({
  storyboard,
  folder,
  getTime,
  fit = 'contain',
  className,
}: StoryboardCanvasProps): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    let dirty = true;
    let lastTime = Number.NaN;
    const images = new Map<string, HTMLImageElement | null>();
    const image = (path: string): HTMLImageElement | null => {
      const key = path.toLowerCase();
      if (images.has(key)) {
        const img = images.get(key) ?? null;
        return img && img.complete && img.naturalWidth > 0 ? img : null;
      }
      const img = new Image();
      img.onload = () => {
        dirty = true;
      };
      img.onerror = () => images.set(key, null);
      img.src = convertFileSrc(`${folder}/${path}`);
      images.set(key, img);
      return null;
    };

    const tints = new Map<string, HTMLCanvasElement>();
    const tinted = (
      img: HTMLImageElement,
      key: string,
      r: number,
      g: number,
      b: number
    ): HTMLCanvasElement | HTMLImageElement => {
      const id = `${key}|${r}|${g}|${b}`;
      let out = tints.get(id);
      if (!out) {
        if (img.naturalWidth * img.naturalHeight > MAX_TINT_PIXELS) return img;
        if (tints.size > 256) tints.clear();
        out = document.createElement('canvas');
        out.width = img.naturalWidth;
        out.height = img.naturalHeight;
        const tctx = out.getContext('2d');
        if (!tctx) return img;
        tctx.drawImage(img, 0, 0);
        tctx.globalCompositeOperation = 'multiply';
        tctx.fillStyle = `rgb(${r},${g},${b})`;
        tctx.fillRect(0, 0, out.width, out.height);
        tctx.globalCompositeOperation = 'destination-in';
        tctx.drawImage(img, 0, 0);
        tints.set(id, out);
      }
      return out;
    };
    const channel = (v: number): number => Math.min(255, Math.max(0, Math.round(v / 8) * 8));

    const resize = (): void => {
      const cssWidth = Math.max(1, canvas.clientWidth);
      const ratio = Math.min(window.devicePixelRatio || 1, MAX_CANVAS_WIDTH / cssWidth);
      canvas.width = Math.round(cssWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      dirty = true;
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    let frame = 0;
    const draw = (): void => {
      frame = requestAnimationFrame(draw);
      const t = getTime();
      if (t === lastTime && !dirty) return;
      lastTime = t;
      dirty = false;
      const w = canvas.width;
      const h = canvas.height;
      const scale =
        fit === 'cover' ? Math.max(w / WIDTH, h / HEIGHT) : Math.min(w / WIDTH, h / HEIGHT);
      const ox = (w - WIDTH * scale) / 2;
      const oy = (h - HEIGHT * scale) * (fit === 'cover' ? 0.5 : 0.3);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.beginPath();
      ctx.rect(ox, oy, WIDTH * scale, HEIGHT * scale);
      ctx.clip();

      if (storyboard.background) {
        const bg = image(storyboard.background);
        if (bg) {
          const s = (HEIGHT / bg.naturalHeight) * scale;
          ctx.drawImage(
            bg,
            w / 2 - (bg.naturalWidth * s) / 2,
            oy,
            bg.naturalWidth * s,
            bg.naturalHeight * s
          );
        }
      }

      for (const sprite of storyboard.sprites) {
        if (t < sprite.start || t > sprite.end) continue;
        const alpha = valueAt(sprite, 'F', t, 1);
        if (alpha <= 0.001) continue;
        const path = framePath(sprite, t);
        const img = image(path);
        if (!img) continue;
        const r = channel(valueAt(sprite, 'CR', t, 255));
        const g = channel(valueAt(sprite, 'CG', t, 255));
        const b = channel(valueAt(sprite, 'CB', t, 255));
        const source = r === 255 && g === 255 && b === 255 ? img : tinted(img, path, r, g, b);

        const size = valueAt(sprite, 'S', t, 1);
        const sx = valueAt(sprite, 'VX', t, 1) * size * (flagAt(sprite.flags.H, t) ? -1 : 1);
        const sy = valueAt(sprite, 'VY', t, 1) * size * (flagAt(sprite.flags.V, t) ? -1 : 1);
        if (sx === 0 || sy === 0) continue;
        const x = valueAt(sprite, 'MX', t, sprite.x);
        const y = valueAt(sprite, 'MY', t, sprite.y);

        ctx.setTransform(scale, 0, 0, scale, ox + (x + WIDE_OFFSET) * scale, oy + y * scale);
        ctx.rotate(valueAt(sprite, 'R', t, 0));
        ctx.scale(sx, sy);
        ctx.globalAlpha = Math.min(1, alpha);
        ctx.globalCompositeOperation = flagAt(sprite.flags.A, t) ? 'lighter' : 'source-over';
        ctx.drawImage(
          source,
          -sprite.originX * img.naturalWidth,
          -sprite.originY * img.naturalHeight
        );
      }
      ctx.restore();
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [storyboard, folder, getTime, fit]);

  return <canvas ref={canvasRef} className={className} />;
}
