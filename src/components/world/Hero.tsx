import React, { memo, useEffect, useState } from 'react';
import Svg, { G, Rect } from 'react-native-svg';

// Sprite du héros dessiné en rectangles SVG (12 × 22 px logiques) : net à toute échelle entière.
// Marche : 3 dessins joués sur 4 temps (A-B-A-C), 150–180 ms par image. Idle : 2 images.
export const HERO_W = 12;
export const HERO_H = 22;

type R = [number, number, number, number, string];

export interface HeroLook {
  shirt: string;
  hair?: string;
  skin?: string;
  pants?: string;
  longHair?: boolean;
}

const shade = (hex: string, f: number) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `#${((c((n >> 16) & 255) << 16) | (c((n >> 8) & 255) << 8) | c(n & 255)).toString(16).padStart(6, '0')}`;
};

function palette(l: HeroLook) {
  const skin = l.skin ?? '#e8b98f';
  const pants = l.pants ?? '#2b3046';
  return {
    hair: l.hair ?? '#3a2418',
    skin,
    skinD: shade(skin, 0.8),
    shirt: l.shirt,
    shirtD: shade(l.shirt, 0.72),
    shirtL: shade(l.shirt, 1.2),
    pants,
    pantsD: shade(pants, 0.7),
    shoe: '#16121c',
    eye: '#1b1622',
  };
}

// ——— Vue de face ———
function front(p: ReturnType<typeof palette>, o: { armL?: number; armR?: number; bob?: number; sit?: boolean; cross?: boolean; head?: number; prop?: string }): R[] {
  const b = o.bob ?? 0;
  const h = (o.head ?? 0) + b;
  const r: R[] = [
    // tête
    [3, 0 + h, 6, 2, p.hair],
    [2, 1 + h, 8, 2, p.hair],
    [3, 2 + h, 6, 5, p.skin],
    [2, 2 + h, 1, 3, p.hair],
    [9, 2 + h, 1, 2, p.hair],
    [4, 4 + h, 1, 1, p.eye],
    [7, 4 + h, 1, 1, p.eye],
    [5, 6 + h, 2, 1, p.skinD],
    [5, 7 + b, 2, 1, p.skinD],
    // torse
    [3, 8 + b, 6, 6, p.shirt],
    [5, 8 + b, 2, 1, p.shirtL],
    [8, 9 + b, 1, 5, p.shirtD],
    [3, 14 + b, 6, 1, '#1b1622'],
  ];
  // bras : 0 = le long du corps, 1 = levé à mi-hauteur, 2 = levé haut
  const arm = (x: number, lvl: number) => {
    if (lvl === 2) r.push([x, 3 + b, 1, 5, p.shirtD], [x, 2 + b, 1, 1, p.skin]);
    else if (lvl === 1) r.push([x, 8 + b, 1, 3, p.shirtD], [x, 7 + b, 1, 1, p.skin]);
    else r.push([x, 8 + b, 1, 5, p.shirtD], [x, 13 + b, 1, 1, p.skin]);
  };
  arm(2, o.armL ?? 0);
  arm(9, o.armR ?? 0);
  if (o.sit) {
    r.push([3, 15 + b, 6, 2, p.pants], [3, 17 + b, 2, 3, p.pantsD], [7, 17 + b, 2, 3, p.pantsD], [2, 20, 3, 2, p.shoe], [7, 20, 3, 2, p.shoe]);
  } else if (o.cross) {
    r.push([1, 17, 10, 2, p.pants], [2, 19, 8, 1, p.pantsD], [1, 19, 2, 1, p.shoe], [9, 19, 2, 1, p.shoe]);
  } else {
    r.push([3, 15 + b, 2, 5, p.pants], [7, 15 + b, 2, 5, p.pants], [5, 15 + b, 2, 2, p.pantsD], [2, 20, 3, 2, p.shoe], [7, 20, 3, 2, p.shoe]);
  }
  if (o.prop === 'phone') r.push([9, o.armR === 2 ? 3 + b : 7 + b, 2, 2, '#6fd3ff']);
  if (o.prop === 'book') r.push([4, 10 + b, 4, 3, '#c0504d'], [4, 10 + b, 4, 1, '#f1ecf7']);
  if (o.prop === 'bar') r.push([0, (o.armL === 2 ? 1 : 7) + b, 12, 1, '#b9bec9'], [0, (o.armL === 2 ? 0 : 6) + b, 1, 3, '#22252e'], [11, (o.armL === 2 ? 0 : 6) + b, 1, 3, '#22252e']);
  if (o.prop === 'cup') r.push([9, (o.armR === 1 ? 6 : 12) + b, 2, 2, '#f6efe3']);
  if (o.prop === 'brush') r.push([9, (o.armR === 1 ? 5 : 6) + b, 2, 1, '#38bdf8']);
  return r;
}

// ——— Vue de profil (vers la droite) ———
function side(p: ReturnType<typeof palette>, o: { leg: 'A' | 'B' | 'C'; bob?: number; head?: number; armFwd?: boolean; seated?: boolean }): R[] {
  const b = o.bob ?? 0;
  const h = (o.head ?? 0) + b;
  const r: R[] = [
    [4, 0 + h, 5, 2, p.hair],
    [3, 1 + h, 6, 3, p.hair],
    [5, 2 + h, 5, 5, p.skin],
    [3, 2 + h, 3, 3, p.hair],
    [10, 4 + h, 1, 1, p.skin],
    [8, 4 + h, 1, 1, p.eye],
    [8, 6 + h, 2, 1, p.skinD],
    [6, 7 + b, 2, 1, p.skinD],
    [4, 8 + b, 5, 6, p.shirt],
    [4, 8 + b, 1, 6, p.shirtD],
    [4, 14 + b, 5, 1, '#1b1622'],
  ];
  // bras
  if (o.armFwd) r.push([7, 9 + b, 4, 2, p.shirtD], [11, 9 + b, 1, 2, p.skin]);
  else if (o.leg === 'B') r.push([7, 9 + b, 2, 4, p.shirtD], [8, 13 + b, 1, 1, p.skin]);
  else if (o.leg === 'C') r.push([5, 9 + b, 2, 4, p.shirtD], [5, 13 + b, 1, 1, p.skin]);
  else r.push([6, 9 + b, 2, 5, p.shirtD], [6, 14 + b, 1, 1, p.skin]);
  if (o.seated) {
    r.push([4, 15, 7, 2, p.pants], [9, 17, 2, 3, p.pantsD], [9, 20, 3, 1, p.shoe]);
    return r;
  }
  // jambes
  if (o.leg === 'A') r.push([5, 15 + b, 3, 5, p.pants], [5, 20, 4, 2, p.shoe]);
  if (o.leg === 'B')
    r.push([7, 15 + b, 2, 3, p.pants], [8, 18 + b, 2, 2, p.pants], [8, 20, 3, 2, p.shoe], [4, 15 + b, 2, 3, p.pantsD], [3, 18 + b, 2, 2, p.pantsD], [2, 20, 3, 1, p.shoe]);
  if (o.leg === 'C')
    r.push([4, 15 + b, 2, 3, p.pants], [3, 18 + b, 2, 2, p.pants], [2, 20, 3, 2, p.shoe], [7, 15 + b, 2, 3, p.pantsD], [8, 18 + b, 2, 2, p.pantsD], [8, 20, 3, 1, p.shoe]);
  return r;
}

// ——— Allongé (lit, effondrement) ———
function lying(p: ReturnType<typeof palette>, blanket: string | null): R[] {
  const r: R[] = [
    [0, 15, 3, 4, p.hair],
    [3, 15, 4, 4, p.skin],
    [5, 16, 1, 1, p.eye],
  ];
  if (blanket) r.push([7, 14, 15, 7, blanket], [7, 14, 15, 1, shade(blanket, 1.2)]);
  else r.push([7, 15, 7, 4, p.shirt], [14, 15, 6, 4, p.pants], [20, 15, 2, 4, p.shoe]);
  return r;
}

export type Pose =
  | 'idle'
  | 'walk'
  | 'run'
  | 'brush'
  | 'eat'
  | 'drink'
  | 'cook'
  | 'type'
  | 'lift'
  | 'phone'
  | 'read'
  | 'sit'
  | 'meditate'
  | 'dance'
  | 'commute'
  | 'ride'
  | 'sleep'
  | 'collapse';

const FRAMES: Record<Pose, { n: number; ms: number }> = {
  idle: { n: 2, ms: 520 },
  walk: { n: 4, ms: 165 },
  run: { n: 4, ms: 110 },
  brush: { n: 2, ms: 200 },
  eat: { n: 2, ms: 420 },
  drink: { n: 2, ms: 600 },
  cook: { n: 2, ms: 300 },
  type: { n: 2, ms: 160 },
  lift: { n: 2, ms: 550 },
  phone: { n: 2, ms: 700 },
  read: { n: 2, ms: 900 },
  sit: { n: 2, ms: 800 },
  meditate: { n: 2, ms: 1100 },
  dance: { n: 2, ms: 260 },
  commute: { n: 2, ms: 700 },
  ride: { n: 2, ms: 200 },
  sleep: { n: 2, ms: 1200 },
  collapse: { n: 1, ms: 1000 },
};

export function heroRects(pose: Pose, f: number, look: HeroLook, tired: boolean, blanket: string | null = null): R[] {
  const r = baseRects(pose, f, look, tired, blanket);
  if (look.longHair && !['walk', 'run', 'cook', 'type', 'ride', 'sleep', 'collapse'].includes(pose)) {
    const hair = look.hair ?? '#3a2418';
    r.splice(3, 0, [2, 2, 1, 8, hair], [9, 2, 1, 8, hair], [1, 4, 1, 5, hair], [10, 4, 1, 5, hair]);
  }
  return r;
}

function baseRects(pose: Pose, f: number, look: HeroLook, tired: boolean, blanket: string | null): R[] {
  const p = palette(look);
  const head = tired ? 1 : 0;
  const legs: ('A' | 'B' | 'C')[] = ['A', 'B', 'A', 'C'];
  switch (pose) {
    case 'walk':
      return side(p, { leg: legs[f % 4], head });
    case 'run':
      return side(p, { leg: legs[f % 4], bob: f % 2 ? -1 : 0, head });
    case 'cook':
      return side(p, { leg: 'A', armFwd: true, bob: f % 2 ? 0 : 0, head: head + (f % 2) });
    case 'type':
      return side(p, { leg: 'A', armFwd: true, seated: true, head: head + (f % 2 ? 0 : 0), bob: 0 }).map((x, i) => (i === 11 || i === 12 ? ([x[0] + (f % 2), x[1], x[2], x[3], x[4]] as R) : x));
    case 'ride':
      return side(p, { leg: 'A', armFwd: true, seated: true, bob: f % 2 ? -1 : 0, head });
    case 'brush':
      return front(p, { armR: 1, head, prop: 'brush', bob: 0 }).map((x) => (f % 2 && x[4] === '#38bdf8' ? ([x[0] - 1, x[1], x[2], x[3], x[4]] as R) : x));
    case 'eat':
      return front(p, { armR: f % 2 ? 1 : 0, head, sit: true });
    case 'drink':
      return front(p, { armR: f % 2 ? 1 : 0, head, prop: 'cup' });
    case 'lift':
      return front(p, { armL: f % 2 ? 2 : 1, armR: f % 2 ? 2 : 1, prop: 'bar', bob: f % 2 ? 0 : 1 });
    case 'phone':
      return front(p, { armR: f % 2 ? 2 : 1, head, prop: 'phone' });
    case 'read':
      return front(p, { armL: 1, armR: 1, head: head + (f % 2), sit: true, prop: 'book' });
    case 'sit':
      return front(p, { head: head + (f % 2 ? 1 : 0), sit: true });
    case 'meditate':
      return front(p, { armL: 1, armR: 1, cross: true, bob: f % 2 });
    case 'dance':
      return front(p, { armL: f % 2 ? 2 : 0, armR: f % 2 ? 0 : 2, bob: f % 2 ? -1 : 0 });
    case 'commute':
      return front(p, { armR: 2, head: head + (f % 2 ? 1 : 0) });
    case 'sleep':
      return lying(p, blanket);
    case 'collapse':
      return lying(p, null);
    default:
      return front(p, { head: head + (f % 2 && !tired ? 0 : 0), bob: f % 2 ? 1 : 0 });
  }
}

interface Props {
  pose: Pose;
  look: HeroLook;
  scale: number;
  facing: 1 | -1;
  tired: boolean;
  twitch: boolean;
  speed: number;
  blanket?: string | null;
}

/** Le héros animé. Seul ce petit composant se re-rend à chaque image (6–9 i/s). */
function HeroInner({ pose, look, scale, facing, tired, twitch, speed, blanket = null }: Props) {
  const [f, setF] = useState(0);
  const def = FRAMES[pose];
  useEffect(() => {
    setF(0);
    if (def.n < 2) return;
    const ms = (def.ms * (tired && (pose === 'walk' || pose === 'idle') ? 1.35 : 1)) / speed;
    const id = setInterval(() => setF((x) => x + 1), ms);
    return () => clearInterval(id);
  }, [pose, def.n, def.ms, speed, tired]);
  const lyingPose = pose === 'sleep' || pose === 'collapse';
  const w = lyingPose ? 22 : HERO_W;
  const jitter = twitch && f % 7 === 3 ? 1 : 0;
  const rects = heroRects(pose, f, look, tired, blanket);
  return (
    <Svg width={w * scale} height={HERO_H * scale} viewBox={`0 0 ${w} ${HERO_H}`}>
      <G shapeRendering="crispEdges" transform={facing === -1 ? `translate(${w},0) scale(-1,1)` : jitter ? `translate(${jitter},0)` : undefined}>
        {!lyingPose && <Rect x={1} y={21} width={10} height={1} fill="rgba(0,0,0,0.35)" />}
        {rects.map(([x, y, rw, rh, c], i) => (
          <Rect key={i} x={x} y={y} width={rw} height={rh} fill={c} />
        ))}
      </G>
    </Svg>
  );
}

export const Hero = memo(HeroInner);
