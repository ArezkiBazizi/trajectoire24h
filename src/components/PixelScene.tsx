import React, { memo } from 'react';
import { View } from 'react-native';
import Svg, { Defs, Ellipse, G, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { F } from '../theme';

export type SceneId = 'home' | 'office' | 'gym' | 'lounge' | 'garage';

const W = 120;
const H = 56;
const WALL_BOTTOM = 31;

// Petit générateur déterministe pour les fenêtres allumées.
const hash = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

function skyBands(hour: number): string[] {
  if (hour >= 21 || hour < 6) return ['#0b0a1f', '#16133a', '#241a4f', '#3a2160', '#552a63'];
  if (hour < 10) return ['#5d4a8c', '#8a6aa8', '#c98fa8', '#f0b39a', '#ffd3a0'];
  if (hour < 17) return ['#4b4d9a', '#6c6bb8', '#9d88c9', '#d4a5c4', '#f3c6b0'];
  return ['#2b1d55', '#4d2a77', '#8a3f84', '#d9677a', '#ff9e5e']; // crépuscule
}

const px = (x: number, y: number, w: number, h: number, fill: string, key?: string | number) => (
  <Rect key={key ?? `${x}-${y}-${w}-${h}-${fill}`} x={x} y={y} width={w} height={h} fill={fill} />
);

function Sky({ hour }: { hour: number }) {
  const bands = skyBands(hour);
  const night = hour >= 20 || hour < 7;
  const out: React.ReactNode[] = [];
  const top = 3;
  const bh = 4;
  bands.forEach((c, i) => out.push(px(0, top + i * bh, W, bh, c, `sky${i}`)));
  // soleil / lune
  if (hour >= 17 && hour < 21) out.push(px(78, 15, 6, 4, '#ffd08a', 'sun'));
  if (night) out.push(px(30, 6, 3, 3, '#f5ecd2', 'moon'));
  // skyline
  let x = 0;
  let i = 0;
  while (x < W) {
    const w = 5 + Math.floor(hash(i) * 7);
    const h = 5 + Math.floor(hash(i + 50) * 11);
    const y = 23 - h;
    out.push(px(x, y, w, h + 1, night ? '#120f24' : '#2a2142', `b${i}`));
    for (let wy = y + 2; wy < 22; wy += 2) {
      for (let wx = x + 1; wx < x + w - 1; wx += 2) {
        const lit = hash(wx * 13 + wy * 7) < (night ? 0.45 : 0.12);
        if (lit) out.push(px(wx, wy, 1, 1, night ? '#ffcf6e' : '#f3b77a', `w${wx}-${wy}`));
      }
    }
    if (hash(i + 99) > 0.75) out.push(px(x + Math.floor(w / 2), y - 2, 1, 2, '#1c1733', `ant${i}`));
    x += w;
    i++;
  }
  return <G>{out}</G>;
}

function Wall({ windows }: { windows: [number, number][] }) {
  // murs autour des ouvertures de fenêtres (y 3..23)
  const out: React.ReactNode[] = [];
  const wall = '#241d30';
  out.push(px(0, 0, W, 3, wall, 'wt'));
  out.push(px(0, 23, W, WALL_BOTTOM - 23, wall, 'wb'));
  let cursor = 0;
  windows.forEach(([x, w], i) => {
    if (x > cursor) out.push(px(cursor, 3, x - cursor, 20, wall, `wg${i}`));
    // cadre
    out.push(px(x - 1, 2, w + 2, 1, '#3b3148', `ft${i}`));
    out.push(px(x - 1, 23, w + 2, 1, '#4a3d58', `fb${i}`));
    out.push(px(x - 1, 3, 1, 20, '#3b3148', `fl${i}`));
    out.push(px(x + w, 3, 1, 20, '#3b3148', `fr${i}`));
    out.push(px(x + Math.floor(w / 2), 3, 1, 20, '#3b3148', `fm${i}`));
    out.push(px(x, 12, w, 1, '#3b3148', `fh${i}`));
    cursor = x + w + 1;
  });
  if (cursor < W) out.push(px(cursor, 3, W - cursor, 20, wall, 'wend'));
  // briques subtiles
  for (let y = 25; y < WALL_BOTTOM; y += 3)
    for (let x = (y % 2) * 4; x < W; x += 8) out.push(px(x, y, 1, 1, '#2c2439', `br${x}-${y}`));
  out.push(px(0, WALL_BOTTOM - 1, W, 1, '#16121d', 'plinth'));
  return <G>{out}</G>;
}

function Floor({ tone = 0 }: { tone?: number }) {
  const out: React.ReactNode[] = [];
  const a = tone ? '#2f3a2c' : '#3a281e';
  const b = tone ? '#36432f' : '#432f23';
  const seam = tone ? '#222a1f' : '#2a1c15';
  for (let row = 0; row * 3 + WALL_BOTTOM < H; row++) {
    const y = WALL_BOTTOM + row * 3;
    out.push(px(0, y, W, 3, row % 2 ? a : b, `fl${row}`));
    out.push(px(0, y + 2, W, 1, seam, `fs${row}`));
    const off = (row * 5) % 14;
    for (let x = off; x < W; x += 14) out.push(px(x, y, 1, 2, seam, `fv${row}-${x}`));
    if (row % 3 === 0) for (let x = off + 4; x < W; x += 28) out.push(px(x, y, 3, 1, '#4f3829', `hl${row}-${x}`));
  }
  return <G>{out}</G>;
}

function Lamp({ x, warm = 0.55 }: { x: number; warm?: number }) {
  return (
    <G>
      <Ellipse cx={x + 2} cy={14} rx={16} ry={16} fill="url(#halo)" opacity={warm} />
      <Ellipse cx={x + 2} cy={WALL_BOTTOM + 10} rx={14} ry={5} fill="url(#halo)" opacity={warm * 0.8} />
      {px(x, 12, 5, 3, '#ffcf7a', `lh${x}`)}
      {px(x + 1, 11, 3, 1, '#d8a656', `lt${x}`)}
      {px(x + 2, 15, 1, WALL_BOTTOM + 6 - 15, '#1b1622', `lp${x}`)}
      {px(x, WALL_BOTTOM + 6, 5, 1, '#1b1622', `lb${x}`)}
    </G>
  );
}

function Hero({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <G>
      {px(x - 1, y + 10, 6, 1, 'rgba(0,0,0,0.35)', 'hs')}
      {px(x + 1, y, 3, 3, '#e8b98f', 'hh')}
      {px(x + 1, y, 3, 1, '#2a1a12', 'hair')}
      {px(x, y + 3, 5, 4, color, 'hb')}
      {px(x + 1, y + 7, 1, 3, '#1f2333', 'hl1')}
      {px(x + 3, y + 7, 1, 3, '#1f2333', 'hl2')}
    </G>
  );
}

function Home() {
  const books = ['#c0504d', '#4f81bd', '#9bbb59', '#f79646', '#8064a2', '#e6c44a', '#4bacc6'];
  const out: React.ReactNode[] = [];
  // bibliothèque
  out.push(px(92, 9, 20, 30, '#3b2a1f', 'shelf'));
  for (let r = 0; r < 4; r++) {
    out.push(px(92, 9 + r * 7 + 6, 20, 1, '#2a1d15', `sh${r}`));
    for (let i = 0; i < 8; i++) {
      if (hash(r * 10 + i) < 0.15) continue;
      const h = 4 + Math.floor(hash(r * 3 + i) * 2);
      out.push(px(93 + i * 2.3, 9 + r * 7 + 6 - h, 2, h, books[(r * 3 + i) % books.length], `bk${r}-${i}`));
    }
  }
  // tapis
  out.push(px(16, 46, 44, 7, '#5a2e4a', 'rug'));
  out.push(px(18, 47, 40, 5, '#6d3a5a', 'rug2'));
  // canapé orange
  out.push(px(14, 33, 40, 7, '#c8642c', 'sb'));
  out.push(px(12, 37, 44, 8, '#e07a35', 'ss'));
  out.push(px(12, 36, 4, 9, '#c8642c', 'sa1'));
  out.push(px(52, 36, 4, 9, '#c8642c', 'sa2'));
  out.push(px(17, 38, 16, 1, '#f09450', 'shl1'));
  out.push(px(35, 38, 16, 1, '#f09450', 'shl2'));
  out.push(px(14, 45, 2, 2, '#2a1d15', 'sf1'));
  out.push(px(52, 45, 2, 2, '#2a1d15', 'sf2'));
  out.push(px(20, 34, 6, 5, '#8a5bd0', 'cush'));
  // plante
  out.push(px(80, 40, 6, 6, '#7a4a2a', 'pot'));
  out.push(px(79, 33, 3, 7, '#3f8f4a', 'pl1'));
  out.push(px(83, 31, 3, 9, '#4fae5a', 'pl2'));
  out.push(px(81, 30, 2, 3, '#4fae5a', 'pl3'));
  return <G>{out}</G>;
}

function Office({ fs }: { fs: number }) {
  const out: React.ReactNode[] = [];
  // tableau blanc LE PLAN
  out.push(px(44, 5, 32, 17, '#ddd8cf', 'wb'));
  out.push(px(44, 21, 32, 1, '#8e8778', 'wbt'));
  out.push(px(47, 13, 10, 1, '#3a6fd8', 'm1'));
  out.push(px(47, 15, 7, 1, '#3a6fd8', 'm2'));
  out.push(px(60, 12, 1, 6, '#d84a3a', 'm3'));
  out.push(px(60, 17, 12, 1, '#d84a3a', 'm4'));
  out.push(px(63, 14, 2, 2, '#d84a3a', 'm5'));
  out.push(px(68, 13, 2, 2, '#2f9a55', 'm6'));
  const desks: [number, string, string][] = [
    [6, 'CODE', '#38bdf8'],
    [44, 'DESIGN', '#ec4899'],
    [82, 'ANALYSE', '#a78bfa'],
  ];
  const labels = desks.map(([x, label, c]) => {
    out.push(px(x, 38, 32, 3, '#5b4636', `d${x}`));
    out.push(px(x + 1, 41, 2, 9, '#3b2c22', `dl${x}`));
    out.push(px(x + 29, 41, 2, 9, '#3b2c22', `dr${x}`));
    out.push(px(x + 9, 29, 14, 9, '#14111b', `mon${x}`));
    out.push(px(x + 10, 30, 12, 7, c, `scr${x}`));
    out.push(px(x + 11, 31, 6, 1, '#ffffffaa', `sl${x}`));
    out.push(px(x + 11, 33, 9, 1, '#ffffff66', `sl2${x}`));
    out.push(px(x + 15, 37, 2, 1, '#14111b', `st${x}`));
    out.push(px(x + 10, 50, 10, 3, '#2b2b3a', `ch${x}`));
    return (
      <SvgText key={`t${x}`} x={x + 16} y={47} fill={c} fontSize={2.6} fontFamily={fs ? F.pixel : undefined} textAnchor="middle">
        {label}
      </SvgText>
    );
  });
  return (
    <G>
      {out}
      <SvgText x={60} y={10} fill="#1d1a24" fontSize={3} fontFamily={fs ? F.pixel : undefined} textAnchor="middle">
        LE PLAN
      </SvgText>
      {labels}
    </G>
  );
}

function Gym() {
  const out: React.ReactNode[] = [];
  out.push(px(0, 44, W, 12, '#253226', 'mat'));
  out.push(px(46, 6, 28, 17, '#9fb6c6', 'mirror'));
  out.push(px(48, 8, 3, 13, '#c8dbe6', 'mref'));
  // rack
  out.push(px(10, 18, 2, 30, '#6b6f7c', 'r1'));
  out.push(px(30, 18, 2, 30, '#6b6f7c', 'r2'));
  out.push(px(6, 26, 30, 1, '#b9bec9', 'bar'));
  out.push(px(4, 23, 3, 7, '#22252e', 'p1'));
  out.push(px(35, 23, 3, 7, '#22252e', 'p2'));
  // banc
  out.push(px(48, 40, 26, 3, '#b13a3a', 'bench'));
  out.push(px(50, 43, 2, 5, '#444', 'bl1'));
  out.push(px(70, 43, 2, 5, '#444', 'bl2'));
  // haltères
  for (let i = 0; i < 5; i++) {
    out.push(px(86 + i * 6, 36, 4, 1, '#9aa0ab', `db${i}`));
    out.push(px(85 + i * 6, 35, 1, 3, '#22252e', `dl${i}`));
    out.push(px(90 + i * 6, 35, 1, 3, '#22252e', `dr${i}`));
  }
  out.push(px(84, 38, 32, 2, '#3b3f4a', 'drack'));
  out.push(px(86, 8, 22, 12, '#ff5a5f', 'poster'));
  out.push(px(88, 10, 18, 2, '#ffe0e0', 'pl1'));
  out.push(px(88, 14, 10, 1, '#ffe0e0', 'pl2'));
  return <G>{out}</G>;
}

function Lounge({ vehicle, fs }: { vehicle: string; fs: number }) {
  const out: React.ReactNode[] = [];
  out.push(px(0, 0, W, WALL_BOTTOM, 'rgba(10,5,25,0.35)', 'dim'));
  // guirlande
  for (let x = 4; x < W; x += 6) out.push(px(x, 4 + (x % 12 === 4 ? 1 : 0), 1, 1, ['#ffcf6e', '#ff7ab6', '#7ad7ff'][x % 3], `g${x}`));
  // comptoir
  out.push(px(70, 34, 46, 6, '#3a2a3e', 'bar'));
  out.push(px(70, 33, 46, 1, '#ff7ab6', 'barlight'));
  for (let i = 0; i < 4; i++) {
    out.push(px(74 + i * 11, 42, 5, 2, '#c7a26a', `stool${i}`));
    out.push(px(76 + i * 11, 44, 1, 6, '#2a2230', `sl${i}`));
  }
  // véhicule
  if (vehicle === 'voiture') {
    out.push(px(8, 38, 46, 8, '#8b1e2d', 'car'));
    out.push(px(16, 32, 26, 7, '#a7283a', 'cab'));
    out.push(px(19, 33, 9, 5, '#7fb4d8', 'win1'));
    out.push(px(30, 33, 9, 5, '#7fb4d8', 'win2'));
    out.push(px(12, 45, 8, 6, '#111', 'w1'));
    out.push(px(42, 45, 8, 6, '#111', 'w2'));
    out.push(px(52, 40, 2, 2, '#ffe28a', 'hl'));
  } else if (vehicle === 'scooter') {
    out.push(px(14, 44, 7, 7, '#111', 'sw1'));
    out.push(px(38, 44, 7, 7, '#111', 'sw2'));
    out.push(px(18, 39, 22, 6, '#2f7fd1', 'sbody'));
    out.push(px(36, 30, 3, 10, '#2f7fd1', 'sstem'));
    out.push(px(34, 29, 7, 1, '#ddd', 'sbar'));
    out.push(px(20, 36, 12, 3, '#1d1d24', 'seat'));
  } else if (vehicle === 'velo') {
    out.push(px(12, 42, 1, 8, '#ddd', 'v1'));
    out.push(px(14, 40, 18, 1, '#3fbf7f', 'vf'));
    out.push(px(10, 44, 8, 1, '#ddd', 'vw1'));
    out.push(px(28, 44, 8, 1, '#ddd', 'vw2'));
    out.push(px(9, 41, 10, 7, 'none', 'x'));
  }
  return (
    <G>
      {out}
      <SvgText x={44} y={17} fill="#ff7ab6" fontSize={4} fontFamily={fs ? F.pixel : undefined} textAnchor="middle" opacity={0.95}>
        LOUNGE
      </SvgText>
    </G>
  );
}

interface Props {
  scene: SceneId;
  hour: number;
  vehicle: string;
  shirt?: string;
  fontsLoaded: boolean;
}

function PixelSceneInner({ scene, hour, vehicle, shirt = '#8b5cf6', fontsLoaded }: Props) {
  const fs = fontsLoaded ? 1 : 0;
  const windows: [number, number][] =
    scene === 'office' ? [[4, 34], [82, 34]] : scene === 'gym' ? [[4, 34]] : scene === 'home' ? [[4, 30], [50, 30]] : [[4, 26]];
  const night = hour >= 20 || hour < 7;
  const heroPos: Record<SceneId, [number, number]> = {
    home: [62, 35],
    office: [39, 37],
    gym: [19, 35],
    lounge: [62, 36],
    garage: [60, 36],
  };
  const [hx, hy] = heroPos[scene];
  return (
    <View style={{ width: '100%', aspectRatio: W / H, backgroundColor: '#120f18' }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
        <G shapeRendering="crispEdges">
        <Defs>
          <RadialGradient id="halo" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#ffbf5e" stopOpacity="0.9" />
            <Stop offset="1" stopColor="#ffbf5e" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Sky hour={hour} />
        <Wall windows={windows} />
        <Floor tone={scene === 'gym' ? 1 : 0} />
        {scene === 'home' && <Home />}
        {scene === 'office' && <Office fs={fs} />}
        {scene === 'gym' && <Gym />}
        {(scene === 'lounge' || scene === 'garage') && <Lounge vehicle={vehicle} fs={fs} />}
        {scene !== 'gym' && <Lamp x={scene === 'office' ? 40 : 40 + (scene === 'home' ? 30 : 20)} warm={night ? 0.75 : 0.4} />}
        <Hero x={hx} y={hy} color={shirt} />
        {night && <Rect x={0} y={0} width={W} height={H} fill="#0a0820" opacity={0.25} />}
        </G>
      </Svg>
    </View>
  );
}

export const PixelScene = memo(PixelSceneInner);
