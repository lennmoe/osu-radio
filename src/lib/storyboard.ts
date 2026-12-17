export type Prop = 'F' | 'MX' | 'MY' | 'S' | 'VX' | 'VY' | 'R' | 'CR' | 'CG' | 'CB';

export interface Segment {
  start: number;
  end: number;
  easing: number;
  from: number;
  to: number;
}

export interface Flag {
  start: number;
  end: number;
}

type Tracks = Partial<Record<Prop, Segment[]>>;

export interface Loop {
  start: number;
  count: number;
  length: number;
  props: Tracks;
}

export interface SbSprite {
  layer: number;
  originX: number;
  originY: number;
  path: string;
  x: number;
  y: number;
  frames: number;
  delay: number;
  loopOnce: boolean;
  props: Tracks;
  loops: Loop[];
  flags: { H: Flag[]; V: Flag[]; A: Flag[] };
  start: number;
  end: number;
}

export interface Storyboard {
  sprites: SbSprite[];
  background: string | null;
  backgroundFile: string | null;
}

const LAYERS = ['Background', 'Fail', 'Pass', 'Foreground', 'Overlay'];
const DRAWN_LAYERS = [0, 2, 3, 4];
const ORIGINS: Record<string, [number, number]> = {
  TopLeft: [0, 0],
  Centre: [0.5, 0.5],
  CentreLeft: [0, 0.5],
  TopRight: [1, 0],
  BottomCentre: [0.5, 1],
  TopCentre: [0.5, 0],
  Custom: [0, 0],
  CentreRight: [1, 0.5],
  BottomLeft: [0, 1],
  BottomRight: [1, 1],
};
const ORIGIN_NAMES = Object.keys(ORIGINS);

function splitCsv(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (const ch of line) {
    if (ch === '"') quoted = !quoted;
    else if (ch === ',' && !quoted) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

function cleanPath(path: string): string {
  return path.trim().replace(/\\/g, '/');
}

function layerIndex(value: string): number {
  const named = LAYERS.indexOf(value);
  if (named >= 0) return named;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n < LAYERS.length ? n : 0;
}

function origin(value: string): [number, number] {
  const byName = ORIGINS[value];
  if (byName) return byName;
  const name = ORIGIN_NAMES[Number(value)];
  return (name && ORIGINS[name]) || [0.5, 0.5];
}

function makeSprite(parts: string[], animated: boolean): SbSprite | null {
  const [, layer = '', org = '', path = '', x = '0', y = '0', frames = '1', delay = '0', loop = ''] = parts;
  if (!path) return null;
  const [originX, originY] = origin(org.trim());
  return {
    layer: layerIndex(layer.trim()),
    originX,
    originY,
    path: cleanPath(path),
    x: Number(x) || 0,
    y: Number(y) || 0,
    frames: animated ? Math.max(1, Number(frames) || 1) : 1,
    delay: animated ? Math.max(1, Number(delay) || 1) : 1,
    loopOnce: loop.trim() === 'LoopOnce' || loop.trim() === '1',
    props: {},
    loops: [],
    flags: { H: [], V: [], A: [] },
    start: Infinity,
    end: -Infinity,
  };
}

const ARITY: Record<string, Prop[]> = {
  F: ['F'],
  S: ['S'],
  R: ['R'],
  MX: ['MX'],
  MY: ['MY'],
  M: ['MX', 'MY'],
  V: ['VX', 'VY'],
  C: ['CR', 'CG', 'CB'],
};

function addCommand(sprite: SbSprite, tracks: Tracks, parts: string[], offset: number): { start: number; end: number } | null {
  const [event = '', easingRaw = '0', startRaw = '', endRaw = '', ...values] = parts;
  const start = Number(startRaw) + offset;
  if (!Number.isFinite(start)) return null;
  const end = (endRaw.trim() === '' ? Number(startRaw) : Number(endRaw)) + offset;
  const easing = Number(easingRaw) || 0;
  const duration = end - start;
  const ev = event.trim();

  if (ev === 'P') {
    const kind = values[0]?.trim();
    if (kind === 'H' || kind === 'V' || kind === 'A') sprite.flags[kind].push({ start, end });
    return { start, end };
  }

  const props = ARITY[ev];
  if (!props) return null;
  const nums = values.map(Number);
  const groups: number[][] = [];
  for (let i = 0; i + props.length <= nums.length; i += props.length) groups.push(nums.slice(i, i + props.length));
  if (groups.length === 0) return null;
  if (groups.length === 1) groups.push(groups[0] ?? []);

  for (let g = 0; g < groups.length - 1; g++) {
    const s = start + g * duration;
    const e = end + g * duration;
    props.forEach((prop, k) => {
      const list = (tracks[prop] ??= []);
      list.push({ start: s, end: e, easing, from: groups[g]?.[k] ?? 0, to: groups[g + 1]?.[k] ?? 0 });
    });
  }
  return { start, end: end + (groups.length - 2) * duration };
}

function extend(sprite: SbSprite, span: { start: number; end: number } | null): void {
  if (!span) return;
  sprite.start = Math.min(sprite.start, span.start);
  sprite.end = Math.max(sprite.end, span.end);
}

function commandEnd(parts: string[]): number {
  const start = Number(parts[2]);
  const end = parts[3]?.trim() ? Number(parts[3]) : start;
  return Number.isFinite(end) ? end : 0;
}

export function parseStoryboard(texts: string[]): Storyboard {
  const sprites: SbSprite[] = [];
  let background: string | null = null;

  for (const text of texts) {
    const vars: [string, string][] = [];
    let section = '';
    let current: SbSprite | null = null;
    let loop: { start: number; count: number; cmds: string[][] } | null = null;
    let skipping = false;

    const flushLoop = (): void => {
      if (loop && current && loop.cmds.length > 0) {
        let length = 0;
        for (const cmd of loop.cmds) length = Math.max(length, commandEnd(cmd));
        const group: Loop = { start: loop.start, count: loop.count, length, props: {} };
        let first = Infinity;
        for (const cmd of loop.cmds) {
          const span = addCommand(current, group.props, cmd, 0);
          if (span) first = Math.min(first, span.start);
        }
        if (Number.isFinite(first)) {
          current.loops.push(group);
          extend(current, { start: loop.start + first, end: loop.start + (loop.count - 1) * length + length });
        }
      }
      loop = null;
    };

    for (const raw of text.split(/\r?\n/)) {
      const trimmed = raw.trim();
      if (!trimmed || trimmed.startsWith('//')) continue;
      if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
        flushLoop();
        section = trimmed;
        current = null;
        if (section === '[Variables]') vars.length = 0;
        continue;
      }
      if (section === '[Variables]') {
        const eq = trimmed.indexOf('=');
        if (trimmed.startsWith('$') && eq > 1) {
          vars.push([trimmed.slice(0, eq), trimmed.slice(eq + 1)]);
          vars.sort((a, b) => b[0].length - a[0].length);
        }
        continue;
      }
      if (section !== '[Events]') continue;

      let line = raw.replace(/\s+$/, '');
      if (line.includes('$')) for (const [k, v] of vars) line = line.split(k).join(v);
      const body = line.replace(/^[ _]+/, '');
      const depth = line.length - body.length;
      const parts = splitCsv(body);
      const kind = parts[0]?.trim() ?? '';

      if (depth === 0) {
        flushLoop();
        skipping = false;
        current = null;
        if (kind === 'Sprite' || kind === '4') current = makeSprite(parts, false);
        else if (kind === 'Animation' || kind === '6') current = makeSprite(parts, true);
        else if ((kind === '0' || kind === 'Background') && parts[2] && !background) background = cleanPath(parts[2]);
        if (current) sprites.push(current);
        continue;
      }
      if (!current) continue;

      if (depth === 1) {
        flushLoop();
        skipping = false;
        if (kind === 'L') {
          loop = { start: Number(parts[1]) || 0, count: Math.max(1, Number(parts[2]) || 1), cmds: [] };
        } else if (kind === 'T') {
          skipping = true;
        } else {
          extend(current, addCommand(current, current.props, parts, 0));
        }
      } else if (loop && !skipping) {
        (loop as { cmds: string[][] }).cmds.push(parts);
      }
    }
    flushLoop();
  }

  const drawn = sprites.filter((s) => DRAWN_LAYERS.includes(s.layer) && Number.isFinite(s.start));
  const byStart = (a: Segment, b: Segment): number => a.start - b.start;
  for (const s of drawn) {
    for (const list of Object.values(s.props)) list?.sort(byStart);
    for (const l of s.loops) for (const list of Object.values(l.props)) list?.sort(byStart);
  }
  drawn.sort((a, b) => DRAWN_LAYERS.indexOf(a.layer) - DRAWN_LAYERS.indexOf(b.layer));
  const usesBackground =
    background !== null && drawn.some((s) => s.path.toLowerCase() === background?.toLowerCase());
  return { sprites: drawn, background: usesBackground ? null : background, backgroundFile: background };
}

const { PI, sin, cos, pow, sqrt } = Math;
const outBounce = (t: number): number => {
  if (t < 1 / 2.75) return 7.5625 * t * t;
  if (t < 2 / 2.75) return 7.5625 * (t -= 1.5 / 2.75) * t + 0.75;
  if (t < 2.5 / 2.75) return 7.5625 * (t -= 2.25 / 2.75) * t + 0.9375;
  return 7.5625 * (t -= 2.625 / 2.75) * t + 0.984375;
};
const inOut = (fIn: (t: number) => number) => (t: number): number =>
  t < 0.5 ? fIn(2 * t) / 2 : 1 - fIn(2 - 2 * t) / 2;
const inQuad = (t: number): number => t * t;
const inCubic = (t: number): number => t * t * t;
const inQuart = (t: number): number => t ** 4;
const inQuint = (t: number): number => t ** 5;
const inSine = (t: number): number => 1 - cos((t * PI) / 2);
const inExpo = (t: number): number => (t === 0 ? 0 : pow(2, 10 * (t - 1)));
const inCirc = (t: number): number => 1 - sqrt(1 - t * t);
const inElastic = (t: number): number => (t === 0 || t === 1 ? t : -pow(2, 10 * (t - 1)) * sin(((t - 1.075) * 2 * PI) / 0.3));
const outElastic = (period: number) => (t: number): number =>
  t === 0 || t === 1 ? t : pow(2, -10 * t) * sin(((t - 0.075) * 2 * PI) / period) + 1;
const inBack = (t: number): number => t * t * (2.70158 * t - 1.70158);
const inBounce = (t: number): number => 1 - outBounce(1 - t);
const out = (f: (t: number) => number) => (t: number): number => 1 - f(1 - t);

const EASINGS: ((t: number) => number)[] = [
  (t) => t,
  out(inQuad),
  inQuad,
  inQuad,
  out(inQuad),
  inOut(inQuad),
  inCubic,
  out(inCubic),
  inOut(inCubic),
  inQuart,
  out(inQuart),
  inOut(inQuart),
  inQuint,
  out(inQuint),
  inOut(inQuint),
  inSine,
  out(inSine),
  inOut(inSine),
  inExpo,
  out(inExpo),
  inOut(inExpo),
  inCirc,
  out(inCirc),
  inOut(inCirc),
  inElastic,
  outElastic(0.3),
  outElastic(0.6),
  outElastic(1.2),
  inOut(inElastic),
  inBack,
  out(inBack),
  inOut(inBack),
  inBounce,
  outBounce,
  inOut(inBounce),
];

function lastStartingBefore(list: Segment[], t: number): number {
  if ((list[0] as Segment).start > t) return -1;
  let lo = 0;
  let hi = list.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if ((list[mid] as Segment).start <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export function valueAt(sprite: SbSprite, prop: Prop, t: number, fallback: number): number {
  let best: Segment | null = null;
  let bestOffset = 0;
  let bestStart = -Infinity;
  let earliest: Segment | null = null;
  let earliestStart = Infinity;

  const list = sprite.props[prop];
  if (list && list.length > 0) {
    const first = list[0] as Segment;
    earliest = first;
    earliestStart = first.start;
    const i = lastStartingBefore(list, t);
    if (i >= 0) {
      best = list[i] as Segment;
      bestStart = best.start;
    }
  }

  for (const loop of sprite.loops) {
    const ll = loop.props[prop];
    if (!ll || ll.length === 0) continue;
    const first = ll[0] as Segment;
    const firstAbs = loop.start + first.start;
    if (firstAbs < earliestStart) {
      earliest = first;
      earliestStart = firstAbs;
    }
    if (t < firstAbs) continue;
    let iter = loop.length > 0 ? Math.min(loop.count - 1, Math.floor((t - loop.start) / loop.length)) : loop.count - 1;
    let j = lastStartingBefore(ll, t - loop.start - iter * loop.length);
    if (j < 0) {
      iter -= 1;
      j = ll.length - 1;
    }
    if (iter < 0) continue;
    const offset = loop.start + iter * loop.length;
    const seg = ll[j] as Segment;
    if (offset + seg.start >= bestStart) {
      best = seg;
      bestOffset = offset;
      bestStart = offset + seg.start;
    }
  }

  if (!best) return earliest ? earliest.from : fallback;
  const start = best.start + bestOffset;
  const end = best.end + bestOffset;
  if (t >= end) return best.to;
  const k = (t - start) / (end - start);
  const ease = EASINGS[best.easing] ?? EASINGS[0];
  return best.from + (best.to - best.from) * (ease ? ease(k) : k);
}

export function flagAt(list: Flag[], t: number): boolean {
  return list.some((f) => t >= f.start && (t <= f.end || f.start === f.end));
}

export function framePath(sprite: SbSprite, t: number): string {
  if (sprite.frames <= 1) return sprite.path;
  const step = Math.max(0, Math.floor((t - sprite.start) / sprite.delay));
  const frame = sprite.loopOnce ? Math.min(step, sprite.frames - 1) : step % sprite.frames;
  const dot = sprite.path.lastIndexOf('.');
  return dot < 0 ? `${sprite.path}${frame}` : `${sprite.path.slice(0, dot)}${frame}${sprite.path.slice(dot)}`;
}
