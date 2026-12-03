import React, { memo } from 'react';
import Svg, { Defs, Ellipse, G, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { F } from '../../theme';
import type { Pose } from './Hero';

// Monde en pixel-art 2.5D : chaque lieu tient dans un écran (120 × H px logiques),
// rendu à une échelle entière. Parquet sombre, skyline violet-orangé, halos ambrés.
export const W = 120;

export type LocId = 'chambre' | 'sdb' | 'cuisine' | 'salon' | 'rue' | 'metro' | 'route' | 'bureau' | 'gym' | 'parc' | 'lounge' | 'ecole';

export interface SceneCtx {
  H: number;
  hour: number;
  housing: string;
  vehicle: string;
  dog: boolean;
  fonts: boolean;
}

export const floorTop = (H: number) => Math.round(H * 0.56);
export const feetY = (H: number) => floorTop(H) + Math.round((H - floorTop(H)) * 0.42);

const hash = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

type El = React.ReactElement;
let K = 0;
const px = (x: number, y: number, w: number, h: number, fill: string, op?: number): El => (
  <Rect key={K++} x={Math.round(x)} y={Math.round(y)} width={Math.round(w)} height={Math.round(h)} fill={fill} opacity={op} />
);
const txt = (x: number, y: number, s: string, size: number, fill: string, fonts: boolean, anchor: 'middle' | 'start' = 'middle'): El => (
  <SvgText key={K++} x={x} y={y} fill={fill} fontSize={size} fontFamily={fonts ? F.pixel : undefined} textAnchor={anchor}>
    {s}
  </SvgText>
);

export function skyBands(hour: number): string[] {
  if (hour >= 21 || hour < 6) return ['#0b0a1f', '#16133a', '#241a4f', '#3a2160', '#552a63'];
  if (hour < 10) return ['#5d4a8c', '#8a6aa8', '#c98fa8', '#f0b39a', '#ffd3a0'];
  if (hour < 17) return ['#4b4d9a', '#6c6bb8', '#9d88c9', '#d4a5c4', '#f3c6b0'];
  return ['#2b1d55', '#4d2a77', '#8a3f84', '#d9677a', '#ff9e5e'];
}
const isNight = (h: number) => h >= 20 || h < 7;

/** Ciel + skyline dans un rectangle (fenêtre ou extérieur). */
function sky(out: El[], x0: number, y0: number, w: number, h: number, hour: number, seed = 0) {
  const bands = skyBands(hour);
  const bh = h / bands.length;
  bands.forEach((c, i) => out.push(px(x0, y0 + i * bh, w, bh + 1, c)));
  const night = isNight(hour);
  if (hour >= 17 && hour < 21) out.push(px(x0 + w * 0.65, y0 + h * 0.62, 5, 3, '#ffd08a'));
  if (night) out.push(px(x0 + w * 0.25, y0 + 3, 2, 2, '#f5ecd2'));
  let x = x0;
  let i = seed;
  const base = y0 + h;
  while (x < x0 + w) {
    const bw = Math.min(4 + Math.floor(hash(i) * 6), x0 + w - x);
    const bhh = Math.min(h - 3, 4 + Math.floor(hash(i + 50) * h * 0.55));
    out.push(px(x, base - bhh, bw, bhh, night ? '#120f24' : '#2a2142'));
    for (let wy = base - bhh + 2; wy < base - 1; wy += 2)
      for (let wx = x + 1; wx < x + bw - 1; wx += 2) if (hash(wx * 13 + wy * 7 + seed) < (night ? 0.42 : 0.1)) out.push(px(wx, wy, 1, 1, night ? '#ffcf6e' : '#f3b77a'));
    x += bw;
    i++;
  }
}

function windowFrame(out: El[], x: number, y: number, w: number, h: number, hour: number, seed = 0, frame = '#3b3148') {
  sky(out, x, y, w, h, hour, seed);
  out.push(px(x - 1, y - 1, w + 2, 1, frame), px(x - 1, y + h, w + 2, 2, '#4a3d58'), px(x - 1, y, 1, h, frame), px(x + w, y, 1, h, frame));
  out.push(px(x + Math.floor(w / 2), y, 1, h, frame), px(x, y + Math.floor(h / 2), w, 1, frame));
}

function wallFor(out: El[], H: number, housing: string) {
  const ft = floorTop(H);
  if (housing === 'loft') {
    out.push(px(0, 0, W, ft, '#4a2c26'));
    for (let y = 1; y < ft; y += 3) for (let x = (y % 2) * 3; x < W; x += 6) out.push(px(x, y, 5, 2, (x + y) % 4 ? '#5a3328' : '#633a2d'));
  } else if (housing === 'proche') {
    out.push(px(0, 0, W, ft, '#2e2a3d'));
    out.push(px(0, ft - 9, W, 1, '#3c3650'));
  } else {
    out.push(px(0, 0, W, ft, '#272030'));
    out.push(px(70, 6, 6, 4, '#2d2536'), px(18, ft - 14, 8, 5, '#2b2333'));
  }
  out.push(px(0, ft - 2, W, 2, '#16121d'));
}

function parquet(out: El[], H: number, tone: 'wood' | 'gym' | 'tile' | 'street' | 'carpet' = 'wood') {
  const ft = floorTop(H);
  const pal = {
    wood: ['#3a281e', '#432f23', '#2a1c15', '#4f3829'],
    gym: ['#2f3a2c', '#36432f', '#222a1f', '#3f4b38'],
    tile: ['#b9c3cc', '#c9d2da', '#9aa6b1', '#d8e0e6'],
    street: ['#3b3a44', '#45444f', '#2c2b33', '#55545e'],
    carpet: ['#34304a', '#3a3552', '#2a2740', '#433d5c'],
  }[tone];
  for (let row = 0; row * 3 + ft < H; row++) {
    const y = ft + row * 3;
    out.push(px(0, y, W, 3, row % 2 ? pal[0] : pal[1]), px(0, y + 2, W, 1, pal[2]));
    const off = (row * 5) % 14;
    for (let x = off; x < W; x += tone === 'tile' ? 8 : 14) out.push(px(x, y, 1, 2, pal[2]));
    if (row % 3 === 0 && tone === 'wood') for (let x = off + 4; x < W; x += 28) out.push(px(x, y, 3, 1, pal[3]));
  }
}

function lamp(out: El[], x: number, H: number, warm: number) {
  const ft = floorTop(H);
  out.push(
    <Ellipse key={K++} cx={x + 2} cy={ft - 18} rx={18} ry={18} fill="url(#halo)" opacity={warm} />,
    <Ellipse key={K++} cx={x + 2} cy={feetY(H) + 2} rx={16} ry={5} fill="url(#halo)" opacity={warm * 0.8} />,
  );
  out.push(px(x, ft - 20, 5, 3, '#ffcf7a'), px(x + 1, ft - 21, 3, 1, '#d8a656'), px(x + 2, ft - 17, 1, feetY(H) - ft + 17, '#1b1622'), px(x, feetY(H), 5, 1, '#1b1622'));
}

// ——— Lieux ———
function chambre(c: SceneCtx): El[] {
  const o: El[] = [];
  const { H } = c;
  const ft = floorTop(H);
  wallFor(o, H, c.housing);
  windowFrame(o, 30, 8, c.housing === 'banlieue' ? 26 : 34, ft - 22, c.hour, 3);
  parquet(o, H);
  // poster
  o.push(px(74, 10, 14, 18, '#8b5cf6'), px(76, 12, 10, 8, '#ff9e5e'), px(76, 22, 10, 2, '#f1ecf7'));
  // armoire
  o.push(px(94, 12, 22, ft + 6 - 12, '#4a3426'), px(95, 13, 10, ft + 4 - 13, '#55402f'), px(106, 13, 9, ft + 4 - 13, '#55402f'), px(104, 30, 1, 3, '#d8a656'), px(107, 30, 1, 3, '#d8a656'));
  // tapis
  o.push(px(40, feetY(H) + 4, 40, 6, '#5a2e4a'), px(42, feetY(H) + 5, 36, 4, '#6d3a5a'));
  // lit
  const by = ft + 6;
  o.push(px(2, by - 8, 3, 22, '#3b2a1f'), px(4, by, 40, 12, '#3b2a1f'), px(4, by - 2, 40, 6, '#e8e2d6'), px(5, by - 3, 10, 4, '#f6efe3'), px(4, by + 12, 2, 3, '#2a1d15'), px(42, by + 12, 2, 3, '#2a1d15'));
  // table de nuit + réveil
  o.push(px(46, by + 1, 10, 11, '#4a3426'), px(47, by + 4, 8, 1, '#3b2a1f'), px(48, by - 3, 7, 4, '#1b1622'), px(49, by - 2, 5, 2, '#ff4d4d'));
  lamp(o, 60, H, isNight(c.hour) ? 0.6 : 0.25);
  return o;
}

function sdb(c: SceneCtx): El[] {
  const o: El[] = [];
  const { H } = c;
  const ft = floorTop(H);
  const tile = c.housing === 'loft' ? '#d9e3e8' : c.housing === 'proche' ? '#cfe0e6' : '#c0d0c8';
  o.push(px(0, 0, W, ft, tile));
  for (let y = 0; y < ft; y += 6) o.push(px(0, y, W, 1, '#a9b9bf'));
  for (let x = 0; x < W; x += 6) o.push(px(x, 0, 1, ft, '#a9b9bf'));
  if (c.housing === 'banlieue') o.push(px(12, 6, 5, 3, '#9fb0a6'), px(96, 20, 4, 6, '#9fb0a6'));
  parquet(o, H, 'tile');
  // miroir + lavabo
  o.push(px(44, 10, 22, 20, '#7e97a6'), px(45, 11, 20, 18, '#a7c3d1'), px(47, 12, 3, 14, '#d7ebf3'));
  o.push(px(42, ft - 6, 26, 5, '#f4f6f7'), px(44, ft - 1, 22, 2, '#dfe5e8'), px(52, ft + 1, 6, feetY(H) - ft, '#e9eef0'), px(54, ft - 9, 2, 3, '#9aa0ab'));
  o.push(px(60, ft - 8, 2, 2, '#38bdf8'), px(63, ft - 9, 2, 3, '#ff7ab6'));
  // douche
  o.push(px(86, 4, 30, ft + 14 - 4, '#e7eef2'), px(86, 4, 30, 2, '#9aa0ab'));
  for (let x = 88; x < 116; x += 4) o.push(px(x, 6, 3, ft + 6, '#7fb7c9', 0.9));
  // serviette
  o.push(px(10, 14, 12, 2, '#9aa0ab'), px(11, 16, 10, 14, '#ec4899'), px(11, 27, 10, 1, '#f9a8d4'));
  return o;
}

function cuisine(c: SceneCtx): El[] {
  const o: El[] = [];
  const { H } = c;
  const ft = floorTop(H);
  wallFor(o, H, c.housing);
  windowFrame(o, 10, 6, 30, ft - 28, c.hour, 7);
  parquet(o, H);
  // crédence + plan de travail
  o.push(px(0, ft - 18, 82, 4, '#3b3f4a'));
  for (let x = 0; x < 82; x += 4) o.push(px(x, ft - 18, 3, 3, '#4a505e'));
  o.push(px(0, ft - 14, 82, 3, '#d9cdb8'), px(0, ft - 11, 82, ft + 10 - ft + 11, '#5b4636'));
  for (let x = 4; x < 80; x += 14) o.push(px(x, ft - 8, 12, 16, '#664f3d'), px(x + 10, ft - 2, 1, 3, '#d8a656'));
  // plaques + casserole
  o.push(px(20, ft - 15, 14, 1, '#1b1622'), px(22, ft - 20, 9, 5, '#9aa0ab'), px(21, ft - 21, 11, 1, '#b9bec9'));
  // cafetière
  o.push(px(50, ft - 24, 8, 10, '#1b1622'), px(51, ft - 21, 6, 4, '#3b2a1f'), px(53, ft - 25, 2, 1, '#ff5a5f'));
  // frigo
  o.push(px(88, 8, 22, ft + 12 - 8, '#e6e9ee'), px(88, 26, 22, 1, '#b9bec9'), px(106, 14, 1, 8, '#9aa0ab'), px(106, 30, 1, 10, '#9aa0ab'), px(92, 12, 6, 6, '#ffd08a'), px(99, 13, 4, 5, '#8b5cf6'));
  // casseroles suspendues
  o.push(px(46, 4, 30, 1, '#6b6f7c'), px(50, 5, 1, 4, '#6b6f7c'), px(48, 9, 5, 4, '#b87333'), px(62, 5, 1, 3, '#6b6f7c'), px(60, 8, 5, 3, '#b87333'));
  // table
  o.push(px(58, feetY(H) - 6, 26, 3, '#7a5a3f'), px(60, feetY(H) - 3, 2, 9, '#4a3426'), px(80, feetY(H) - 3, 2, 9, '#4a3426'), px(66, feetY(H) - 8, 4, 2, '#f6efe3'));
  lamp(o, 112, H, isNight(c.hour) ? 0.55 : 0.2);
  return o;
}

function salon(c: SceneCtx): El[] {
  const o: El[] = [];
  const { H } = c;
  const ft = floorTop(H);
  const fy = feetY(H);
  wallFor(o, H, c.housing);
  windowFrame(o, 6, 6, c.housing === 'loft' ? 44 : 30, ft - 24, c.hour, 11);
  if (c.housing !== 'banlieue') windowFrame(o, 56, 6, c.housing === 'loft' ? 30 : 24, ft - 24, c.hour, 17);
  parquet(o, H);
  // bibliothèque
  const books = ['#c0504d', '#4f81bd', '#9bbb59', '#f79646', '#8064a2', '#e6c44a', '#4bacc6'];
  o.push(px(94, 6, 22, ft + 2 - 6, '#3b2a1f'));
  for (let r = 0; r < 5; r++) {
    const sy = 6 + r * 9 + 8;
    if (sy > ft) break;
    o.push(px(94, sy, 22, 1, '#2a1d15'));
    for (let i = 0; i < 8; i++) {
      if (hash(r * 10 + i) < 0.15) continue;
      const bh = 5 + Math.floor(hash(r * 3 + i) * 2);
      o.push(px(95 + i * 2.5, sy - bh, 2, bh, books[(r * 3 + i) % books.length]));
    }
  }
  // tapis
  o.push(px(12, fy + 4, 50, 8, '#5a2e4a'), px(14, fy + 5, 46, 6, '#6d3a5a'));
  // canapé orange
  o.push(px(10, fy - 14, 42, 8, '#c8642c'), px(8, fy - 9, 46, 9, '#e07a35'), px(8, fy - 10, 4, 12, '#c8642c'), px(50, fy - 10, 4, 12, '#c8642c'));
  o.push(px(13, fy - 8, 17, 1, '#f09450'), px(32, fy - 8, 17, 1, '#f09450'), px(10, fy + 1, 2, 2, '#2a1d15'), px(50, fy + 1, 2, 2, '#2a1d15'), px(16, fy - 13, 6, 5, '#8a5bd0'));
  // bureau + laptop
  o.push(px(70, fy - 10, 22, 2, '#5b4636'), px(71, fy - 8, 2, 10, '#3b2c22'), px(89, fy - 8, 2, 10, '#3b2c22'), px(76, fy - 15, 10, 5, '#14111b'), px(77, fy - 14, 8, 3, '#38bdf8'));
  // plante
  o.push(px(60, fy - 6, 6, 7, '#7a4a2a'), px(59, fy - 15, 3, 9, '#3f8f4a'), px(63, fy - 17, 3, 11, '#4fae5a'));
  lamp(o, 56, H, isNight(c.hour) ? 0.75 : 0.35);
  if (c.dog) o.push(px(36, fy + 6, 8, 4, '#c8a06a'), px(43, fy + 4, 3, 3, '#c8a06a'), px(44, fy + 5, 1, 1, '#1b1622'), px(36, fy + 10, 1, 1, '#8a6a40'), px(42, fy + 10, 1, 1, '#8a6a40'));
  return o;
}

function rue(c: SceneCtx): El[] {
  const o: El[] = [];
  const { H } = c;
  const ft = floorTop(H);
  sky(o, 0, 0, W, ft - 6, c.hour, 21);
  // façades
  const fac = ['#5a4a6a', '#6a4a4a', '#4a5a6a', '#5a5a4a'];
  for (let i = 0; i < 4; i++) {
    const x = i * 30;
    o.push(px(x, 8, 30, ft - 8, fac[i]));
    for (let wy = 12; wy < ft - 20; wy += 9) for (let wx = x + 4; wx < x + 26; wx += 8) o.push(px(wx, wy, 5, 6, isNight(c.hour) && hash(wx + wy) > 0.4 ? '#ffcf6e' : '#2a2142'));
  }
  // boulangerie
  o.push(px(30, ft - 16, 30, 16, '#2a1d15'), px(28, ft - 20, 34, 4, '#c0392b'));
  for (let x = 28; x < 62; x += 4) o.push(px(x, ft - 20, 2, 4, '#f6efe3'));
  o.push(px(33, ft - 13, 24, 10, '#ffcf6e'), c.fonts ? txt(45, ft - 22, 'BOULANGERIE', 2.4, '#f6efe3', c.fonts) : px(0, 0, 0, 0, '#000'));
  // trottoir + route
  o.push(px(0, ft, W, 6, '#6b6a74'), px(0, ft + 6, W, H - ft - 6, '#2c2b33'));
  for (let x = 4; x < W; x += 16) o.push(px(x, ft + 6 + Math.round((H - ft) / 2), 8, 1, '#e6e1d0'));
  for (let x = 0; x < W; x += 10) o.push(px(x, ft, 1, 6, '#5a5962'));
  lamp(o, 96, H, isNight(c.hour) ? 0.8 : 0.2);
  return o;
}

function metro(c: SceneCtx): El[] {
  const o: El[] = [];
  const { H } = c;
  const ft = floorTop(H);
  o.push(px(0, 0, W, ft + 4, '#c9c4b0'), px(0, 0, W, 4, '#e6e1d0'));
  // fenêtres sur le tunnel (les lumières défilent dans un calque animé)
  for (let x = 6; x < W; x += 38) o.push(px(x, 10, 28, ft - 26, '#0d0b14'), px(x - 1, 9, 30, 1, '#7a776b'), px(x - 1, ft - 16, 30, 2, '#7a776b'));
  // bande publicitaire
  o.push(px(0, 5, W, 3, '#2f6f8f'), c.fonts ? txt(60, 7.6, 'LIGNE 4 · PORTE DE CLIGNANCOURT', 2, '#f1ecf7', c.fonts) : px(0, 0, 0, 0, '#000'));
  // banquettes
  o.push(px(0, ft - 6, 40, 10, '#2e8b7a'), px(80, ft - 6, 40, 10, '#2e8b7a'), px(0, ft - 6, 40, 2, '#3fae99'), px(80, ft - 6, 40, 2, '#3fae99'));
  // passagers (silhouettes)
  const pass: [number, string][] = [
    [8, '#4f81bd'],
    [22, '#9bbb59'],
    [90, '#c0504d'],
    [104, '#8064a2'],
  ];
  pass.forEach(([x, col]) => o.push(px(x, ft - 18, 6, 6, '#d9a37a'), px(x - 1, ft - 19, 8, 3, '#3a2418'), px(x - 1, ft - 12, 8, 8, col)));
  // barre de maintien
  o.push(px(66, 4, 2, feetY(H) - 4, '#e6c44a'), px(60, 12, 14, 1, '#e6c44a'));
  parquet(o, H, 'street');
  return o;
}

function route(c: SceneCtx): El[] {
  const o: El[] = [];
  const { H } = c;
  const ft = floorTop(H);
  sky(o, 0, 0, W, ft + 4, c.hour, 31);
  o.push(px(0, ft + 4, W, 4, '#6b6a74'), px(0, ft + 8, W, H - ft - 8, '#2c2b33'));
  lamp(o, 12, H, isNight(c.hour) ? 0.6 : 0.1);
  return o;
}

function bureau(c: SceneCtx): El[] {
  const o: El[] = [];
  const { H } = c;
  const ft = floorTop(H);
  o.push(px(0, 0, W, ft, '#241d30'));
  windowFrame(o, 4, 6, 32, ft - 22, c.hour, 41);
  windowFrame(o, 84, 6, 32, ft - 22, c.hour, 43);
  parquet(o, H);
  // LE PLAN
  o.push(px(42, 6, 36, ft - 20, '#ddd8cf'), px(42, ft - 14, 36, 1, '#8e8778'));
  o.push(px(46, 16, 12, 1, '#3a6fd8'), px(46, 19, 8, 1, '#3a6fd8'), px(62, 14, 1, 8, '#d84a3a'), px(62, 21, 13, 1, '#d84a3a'), px(66, 17, 2, 2, '#d84a3a'), px(71, 16, 2, 2, '#2f9a55'));
  o.push(txt(60, 12, 'LE PLAN', 3, '#1d1a24', c.fonts));
  const fy = feetY(H);
  const desks: [number, string, string][] = [
    [4, 'CODE', '#38bdf8'],
    [44, 'DESIGN', '#ec4899'],
    [84, 'ANALYSE', '#a78bfa'],
  ];
  desks.forEach(([x, label, col]) => {
    o.push(px(x, fy - 10, 32, 3, '#5b4636'), px(x + 1, fy - 7, 2, 9, '#3b2c22'), px(x + 29, fy - 7, 2, 9, '#3b2c22'));
    o.push(px(x + 12, fy - 19, 14, 9, '#14111b'), px(x + 13, fy - 18, 12, 7, col), px(x + 14, fy - 17, 6, 1, '#ffffffaa'), px(x + 14, fy - 15, 9, 1, '#ffffff66'));
    o.push(txt(x + 16, fy + 8, label, 2.6, col, c.fonts));
  });
  // machine à café
  o.push(px(112, fy - 22, 7, 14, '#1b1622'), px(113, fy - 19, 5, 3, '#ff5a5f'), px(113, fy - 12, 5, 2, '#f6efe3'));
  lamp(o, 38, H, isNight(c.hour) ? 0.6 : 0.3);
  return o;
}

function gym(c: SceneCtx): El[] {
  const o: El[] = [];
  const { H } = c;
  const ft = floorTop(H);
  o.push(px(0, 0, W, ft, '#232027'));
  windowFrame(o, 4, 6, 32, ft - 24, c.hour, 51);
  parquet(o, H, 'gym');
  const fy = feetY(H);
  o.push(px(46, 6, 28, ft - 18, '#9fb6c6'), px(48, 8, 3, ft - 22, '#c8dbe6'));
  o.push(px(6, fy - 34, 2, 36, '#6b6f7c'), px(28, fy - 34, 2, 36, '#6b6f7c'), px(4, fy - 26, 28, 1, '#8a8f99'));
  o.push(px(48, fy - 6, 26, 3, '#b13a3a'), px(50, fy - 3, 2, 5, '#444'), px(70, fy - 3, 2, 5, '#444'));
  for (let i = 0; i < 5; i++) o.push(px(86 + i * 6, fy - 12, 4, 1, '#9aa0ab'), px(85 + i * 6, fy - 13, 1, 3, '#22252e'), px(90 + i * 6, fy - 13, 1, 3, '#22252e'));
  o.push(px(84, fy - 10, 32, 2, '#3b3f4a'), px(86, 8, 22, 12, '#ff5a5f'), px(88, 10, 18, 2, '#ffe0e0'), px(88, 14, 10, 1, '#ffe0e0'));
  return o;
}

function parc(c: SceneCtx): El[] {
  const o: El[] = [];
  const { H } = c;
  const ft = floorTop(H);
  sky(o, 0, 0, W, ft, c.hour, 61);
  o.push(px(0, ft - 4, W, H - ft + 4, '#2f5a34'));
  for (let i = 0; i < 40; i++) o.push(px(hash(i) * W, ft + hash(i + 9) * (H - ft), 1, 1, '#3f7a44'));
  // allée
  o.push(px(0, feetY(H) - 2, W, 8, '#b59a6a'), px(0, feetY(H) - 2, W, 1, '#c9b07f'));
  // étang
  o.push(px(70, ft + 4, 40, 8, '#3a6f9a'), px(74, ft + 6, 10, 1, '#7fb7d9'));
  // arbres
  [8, 46, 102].forEach((x, i) => {
    o.push(px(x + 4, ft - 22, 4, 24, '#4a3426'), px(x - 4, ft - 40, 20, 20, i % 2 ? '#2f7a3f' : '#3a8a48'), px(x, ft - 46, 12, 8, '#4fae5a'));
  });
  // banc
  o.push(px(28, feetY(H) - 8, 18, 2, '#7a5a3f'), px(28, feetY(H) - 12, 18, 2, '#7a5a3f'), px(29, feetY(H) - 6, 1, 4, '#3b2c22'), px(44, feetY(H) - 6, 1, 4, '#3b2c22'));
  lamp(o, 60, H, isNight(c.hour) ? 0.7 : 0.1);
  return o;
}

function lounge(c: SceneCtx): El[] {
  const o: El[] = [];
  const { H } = c;
  const ft = floorTop(H);
  const fy = feetY(H);
  o.push(px(0, 0, W, ft, '#1d1626'));
  windowFrame(o, 4, 8, 26, ft - 26, c.hour < 18 ? 21 : c.hour, 71);
  parquet(o, H);
  for (let x = 4; x < W; x += 6) o.push(px(x, 4 + (x % 12 === 4 ? 1 : 0), 1, 1, ['#ffcf6e', '#ff7ab6', '#7ad7ff'][x % 3]));
  o.push(txt(54, 20, 'LOUNGE', 5, '#ff7ab6', c.fonts));
  o.push(px(70, fy - 12, 46, 8, '#3a2a3e'), px(70, fy - 13, 46, 1, '#ff7ab6'));
  for (let i = 0; i < 6; i++) o.push(px(74 + i * 7, fy - 22, 2, 6, ['#c0504d', '#e6c44a', '#4bacc6'][i % 3]));
  o.push(px(70, fy - 24, 46, 1, '#5a4a5e'));
  for (let i = 0; i < 4; i++) o.push(px(74 + i * 11, fy - 2, 5, 2, '#c7a26a'), px(76 + i * 11, fy, 1, 6, '#2a2230'));
  lamp(o, 40, H, 0.8);
  return o;
}

function ecole(c: SceneCtx): El[] {
  const o: El[] = [];
  const { H } = c;
  const ft = floorTop(H);
  const fy = feetY(H);
  o.push(px(0, 0, W, ft, '#2a3330'));
  o.push(px(20, 6, 80, ft - 18, '#1f4a3a'), px(18, 5, 84, 1, '#7a5a3f'), px(18, ft - 12, 84, 2, '#7a5a3f'));
  o.push(txt(60, 16, 'CERTIF', 4, '#e8f1ea', c.fonts), px(28, 22, 30, 1, '#e8f1ea'), px(28, 26, 22, 1, '#e8f1ea'), px(64, 22, 1, 10, '#e8f1ea'), px(64, 31, 24, 1, '#e8f1ea'));
  parquet(o, H, 'carpet');
  for (let i = 0; i < 4; i++) o.push(px(6 + i * 30, fy - 6, 20, 2, '#a07a52'), px(8 + i * 30, fy - 4, 1, 8, '#4a3426'), px(24 + i * 30, fy - 4, 1, 8, '#4a3426'));
  lamp(o, 108, H, isNight(c.hour) ? 0.5 : 0.2);
  return o;
}

const BUILD: Record<LocId, (c: SceneCtx) => El[]> = { chambre, sdb, cuisine, salon, rue, metro, route, bureau, gym, parc, lounge, ecole };

function SceneInner({ loc, ctx }: { loc: LocId; ctx: SceneCtx }) {
  K = 0;
  const els = (BUILD[loc] ?? salon)(ctx);
  const night = isNight(ctx.hour);
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${ctx.H}`} preserveAspectRatio="none">
      <Defs>
        <RadialGradient id="halo" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#ffbf5e" stopOpacity="0.9" />
          <Stop offset="1" stopColor="#ffbf5e" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <G shapeRendering="crispEdges">
        {els}
        {night && loc !== 'lounge' && <Rect x={0} y={0} width={W} height={ctx.H} fill="#0a0820" opacity={0.22} />}
      </G>
    </Svg>
  );
}

export const Scene = memo(SceneInner, (a, b) => a.loc === b.loc && a.ctx.H === b.ctx.H && a.ctx.housing === b.ctx.housing && a.ctx.vehicle === b.ctx.vehicle && a.ctx.dog === b.ctx.dog && a.ctx.fonts === b.ctx.fonts && skyBands(a.ctx.hour)[0] === skyBands(b.ctx.hour)[0]);

// ——— Calques en mouvement (métro, route) ———
export function MovingLayer({ loc, H, vehicle, hour }: { loc: LocId; H: number; vehicle: string; hour: number }) {
  K = 0;
  const ft = floorTop(H);
  const o: El[] = [];
  if (loc === 'metro') {
    for (let i = 0; i < 8; i++) o.push(px(i * 30, 16, 10, 2, '#ffcf6e', 0.8), px(i * 30 + 15, ft - 24, 6, 1, '#7ad7ff', 0.6));
  } else if (loc === 'route') {
    let x = 0;
    let i = 0;
    while (x < W * 2) {
      const bw = 6 + Math.floor(hash(i + 300) * 10);
      const bh = 10 + Math.floor(hash(i + 400) * (ft - 14));
      o.push(px(x, ft + 4 - bh, bw, bh, isNight(hour) ? '#1a1530' : '#3a2f52'));
      for (let wy = ft + 6 - bh; wy < ft; wy += 3) if (hash(x + wy) > 0.55) o.push(px(x + 2, wy, 1, 1, isNight(hour) ? '#ffcf6e' : '#cfa0a0'));
      x += bw + 1;
      i++;
    }
    for (let k = 0; k < 16; k++) o.push(px(k * 16, ft + 8 + Math.round((H - ft - 8) / 2), 8, 1, '#e6e1d0'));
  }
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${W * 2} ${H}`} preserveAspectRatio="none">
      <G shapeRendering="crispEdges">{o}</G>
    </Svg>
  );
}

/** Véhicule dessiné autour du héros sur la route. */
export function Vehicle({ kind }: { kind: string }) {
  K = 0;
  const o: El[] = [];
  if (kind === 'voiture') {
    o.push(px(0, 8, 34, 8, '#8b1e2d'), px(6, 2, 20, 7, '#a7283a'), px(8, 3, 7, 5, '#7fb4d8'), px(17, 3, 7, 5, '#7fb4d8'), px(10, 4, 3, 3, '#e8b98f'), px(10, 3, 3, 1, '#3a2418'));
    o.push(px(3, 15, 7, 6, '#111'), px(24, 15, 7, 6, '#111'), px(33, 10, 2, 2, '#ffe28a'));
  } else if (kind === 'scooter') {
    o.push(px(0, 16, 7, 7, '#111'), px(24, 16, 7, 7, '#111'), px(4, 12, 22, 5, '#2f7fd1'), px(22, 3, 3, 10, '#2f7fd1'), px(20, 2, 7, 1, '#ddd'));
  } else if (kind === 'velo') {
    o.push(px(0, 16, 8, 1, '#ddd'), px(0, 22, 8, 1, '#ddd'), px(22, 16, 8, 1, '#ddd'), px(22, 22, 8, 1, '#ddd'), px(4, 13, 22, 1, '#3fbf7f'), px(12, 13, 1, 6, '#3fbf7f'));
  }
  return (
    <Svg width="100%" height="100%" viewBox="0 0 36 24">
      <G shapeRendering="crispEdges">{o}</G>
    </Svg>
  );
}

// ——— Positions du héros par lieu ———
export interface Spot {
  x: number;
  pose: Pose;
  facing?: 1 | -1;
  dy?: number;
  top?: (H: number) => number; // position verticale absolue du sprite (lit, sol)
}

export const SPOTS: Record<LocId, { enter: number; exit: number; acts: Record<string, Spot> }> = {
  chambre: { enter: 104, exit: 112, acts: { sleep: { x: 3, pose: 'sleep', top: (H) => floorTop(H) - 9 }, wake: { x: 46, pose: 'idle' }, idle: { x: 64, pose: 'idle' }, collapse: { x: 40, pose: 'collapse', top: (H) => feetY(H) - 20 } } },
  sdb: { enter: 4, exit: 112, acts: { brush: { x: 49, pose: 'brush' }, idle: { x: 49, pose: 'idle' } } },
  cuisine: { enter: 4, exit: 112, acts: { cook: { x: 20, pose: 'cook' }, drink: { x: 50, pose: 'drink' }, eat: { x: 64, pose: 'eat' }, idle: { x: 40, pose: 'idle' } } },
  salon: {
    enter: 112,
    exit: 112,
    acts: {
      sit: { x: 24, pose: 'sit' },
      read: { x: 36, pose: 'read' },
      type: { x: 72, pose: 'type' },
      phone: { x: 62, pose: 'phone' },
      meditate: { x: 30, pose: 'meditate', dy: 2 },
      eat: { x: 24, pose: 'eat' },
      idle: { x: 64, pose: 'idle' },
      walk: { x: 64, pose: 'idle' },
      sleep: { x: 14, pose: 'sit' },
      collapse: { x: 40, pose: 'collapse', top: (H) => feetY(H) - 20 },
    },
  },
  rue: { enter: -12, exit: 120, acts: { walk: { x: 60, pose: 'walk' }, idle: { x: 60, pose: 'idle' } } },
  metro: { enter: 58, exit: 58, acts: { commute: { x: 58, pose: 'commute' }, idle: { x: 58, pose: 'commute' } } },
  route: { enter: 40, exit: 40, acts: { commute: { x: 40, pose: 'ride' }, idle: { x: 40, pose: 'ride' } } },
  bureau: { enter: 112, exit: 112, acts: { type: { x: 8, pose: 'type' }, plan: { x: 54, pose: 'commute' }, drink: { x: 100, pose: 'drink' }, idle: { x: 60, pose: 'idle' } } },
  gym: { enter: 112, exit: 112, acts: { lift: { x: 12, pose: 'lift' }, idle: { x: 60, pose: 'idle' } } },
  parc: { enter: -12, exit: 120, acts: { run: { x: 60, pose: 'run' }, drink: { x: 34, pose: 'idle' }, idle: { x: 60, pose: 'idle' } } },
  lounge: { enter: 4, exit: 4, acts: { drink: { x: 82, pose: 'drink' }, dance: { x: 46, pose: 'dance' }, idle: { x: 60, pose: 'idle' } } },
  ecole: { enter: 112, exit: 112, acts: { type: { x: 38, pose: 'type' }, idle: { x: 60, pose: 'idle' } } },
};
