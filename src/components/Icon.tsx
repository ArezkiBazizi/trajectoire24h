import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

// Icônes vectorielles fines, dessinées à la main (24×24, trait 1.6).
const P: Record<string, (c: string) => React.ReactNode> = {
  briefcase: () => (
    <>
      <Rect x="3" y="7" width="18" height="13" rx="2" />
      <Path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 12h18" />
    </>
  ),
  clock: () => (
    <>
      <Circle cx="12" cy="12" r="9" />
      <Path d="M12 7v5l3 2" />
    </>
  ),
  pot: () => <Path d="M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM2 10h2M20 10h2M9 6c0-1 1-1 1-2M13 6c0-1 1-1 1-2" />,
  burger: () => <Path d="M4 11a8 6 0 0 1 16 0zM3 14h18M5 17h14a2 2 0 0 1-2 3H7a2 2 0 0 1-2-3z" />,
  box: () => (
    <>
      <Rect x="4" y="8" width="16" height="11" rx="1.5" />
      <Path d="M3 8h18l-2-4H5zM10 12h4" />
    </>
  ),
  dumbbell: () => <Path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12" />,
  run: () => (
    <>
      <Circle cx="14" cy="4.5" r="1.8" />
      <Path d="M8 21l3-6 3 2v4M6 12l3-3 4 1 2 3 3 1M11 15l1-5" />
    </>
  ),
  bed: () => <Path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5M6 11.5a1.5 1.5 0 1 0 0-.01" />,
  lotus: () => <Path d="M12 20c-4 0-8-2-9-6 3 0 6 1 9 6 3-5 6-6 9-6-1 4-5 6-9 6zM12 20c-2-3-2-9 0-13 2 4 2 10 0 13z" />,
  tv: () => (
    <>
      <Rect x="3" y="6" width="18" height="12" rx="2" />
      <Path d="M8 21h8M9 2l3 4 3-4" />
    </>
  ),
  grad: () => <Path d="M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5M22 9v6" />,
  book: () => <Path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h7" />,
  laptop: () => (
    <>
      <Rect x="4" y="5" width="16" height="11" rx="1.5" />
      <Path d="M2 19h20M10 9l-2 2 2 2M14 9l2 2-2 2" />
    </>
  ),
  people: () => (
    <>
      <Circle cx="9" cy="8" r="3" />
      <Circle cx="17" cy="9" r="2.4" />
      <Path d="M3 20a6 6 0 0 1 12 0M15 15a5 5 0 0 1 6 5" />
    </>
  ),
  disco: () => (
    <>
      <Circle cx="12" cy="13" r="7" />
      <Path d="M12 2v4M5 13h14M12 6c-3 3-3 11 0 14M12 6c3 3 3 11 0 14" />
    </>
  ),
  bag: () => <Path d="M5 8h14l-1 13H6zM9 8V6a3 3 0 0 1 6 0v2" />,
  phone: () => (
    <>
      <Rect x="6" y="2" width="12" height="20" rx="2.5" />
      <Path d="M11 18h2M10 9.5c0-1.5 2-2 2 0 0-2 2-1.5 2 0 0 1.5-2 2.8-2 2.8s-2-1.3-2-2.8z" />
    </>
  ),
  heart: () => <Path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z" />,
  skull: () => (
    <>
      <Path d="M5 11a7 7 0 0 1 14 0v4l-2 1v3H7v-3l-2-1z" />
      <Circle cx="9" cy="11.5" r="1.5" />
      <Circle cx="15" cy="11.5" r="1.5" />
      <Path d="M11 19v-2M13 19v-2" />
    </>
  ),
  scooter: () => (
    <>
      <Circle cx="6" cy="17" r="2.5" />
      <Circle cx="18" cy="17" r="2.5" />
      <Path d="M8.5 17h7l2-8h-3M13 9h-6l-2 4" />
    </>
  ),
  bike: () => (
    <>
      <Circle cx="6" cy="16" r="3.5" />
      <Circle cx="18" cy="16" r="3.5" />
      <Path d="M6 16l4-7h6l2 7M10 9l3 7M14 6h3" />
    </>
  ),
  car: () => (
    <>
      <Path d="M3 16v-3l2-5h14l2 5v3zM3 16h18" />
      <Circle cx="7" cy="17" r="1.8" />
      <Circle cx="17" cy="17" r="1.8" />
    </>
  ),
  train: () => (
    <>
      <Rect x="5" y="3" width="14" height="14" rx="3" />
      <Path d="M5 11h14M8 21l2-4M16 21l-2-4" />
      <Circle cx="9" cy="14" r=".6" />
      <Circle cx="15" cy="14" r=".6" />
    </>
  ),
  wrench: () => <Path d="M14 6a4 4 0 0 0 5 5l-9 9a2 2 0 0 1-3-3l9-9a4 4 0 0 1-2-2z" />,
  rocket: () => <Path d="M12 2c4 3 5 8 3 13H9C7 10 8 5 12 2zM9 15l-3 3 1-5M15 15l3 3-1-5M12 9h.01" />,
  mail: () => (
    <>
      <Rect x="3" y="5" width="18" height="14" rx="2" />
      <Path d="M3 7l9 6 9-6" />
    </>
  ),
  target: () => (
    <>
      <Circle cx="12" cy="12" r="9" />
      <Circle cx="12" cy="12" r="5" />
      <Circle cx="12" cy="12" r="1" />
    </>
  ),
  drop: () => <Path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z" />,
  ring: () => (
    <>
      <Circle cx="12" cy="15" r="6" />
      <Path d="M9 4h6l-3 5z" />
    </>
  ),
  stetho: () => <Path d="M6 3v6a4 4 0 0 0 8 0V3M10 13v3a4 4 0 0 0 8 0v-2M18 12a2 2 0 1 0 0-.01" />,
  chartdown: () => <Path d="M3 4v16h18M6 8l4 4 3-3 6 7M19 12v4h-4" />,
  chart: () => <Path d="M3 4v16h18M6 15l4-4 3 3 6-7M19 7v4M19 7h-4" />,
  beer: () => <Path d="M6 7h10v13H6zM16 10h2a2 2 0 0 1 0 4h-2M6 7a3 3 0 0 1 5-2 3 3 0 0 1 5 2" />,
  door: () => <Path d="M5 21V3h11v18M3 21h18M13 12h.01M16 5l4 2v14" />,
  coin: () => (
    <>
      <Circle cx="12" cy="12" r="9" />
      <Path d="M15 9a3 3 0 1 0 0 6M8 11h5M8 13h5" />
    </>
  ),
  music: () => (
    <>
      <Path d="M9 18V5l11-2v13" />
      <Circle cx="6.5" cy="18" r="2.5" />
      <Circle cx="17.5" cy="16" r="2.5" />
    </>
  ),
  thermo: () => <Path d="M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0zM12 10v7" />,
  key: () => (
    <>
      <Circle cx="7.5" cy="15.5" r="4" />
      <Path d="M10.5 12.5L20 3M17 6l3 3M15 8l2 2" />
    </>
  ),
  home: () => <Path d="M3 11l9-7 9 7M5 9.5V20h14V9.5M10 20v-5h4v5" />,
  user: () => (
    <>
      <Circle cx="12" cy="8" r="4" />
      <Path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  moon: () => <Path d="M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z" />,
  bolt: () => <Path d="M13 2L4 14h7l-1 8 9-12h-7z" />,
  sound: () => <Path d="M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" />,
  mute: () => <Path d="M4 9h4l5-4v14l-5-4H4zM16 9l5 6M21 9l-5 6" />,
  menu: () => <Path d="M4 7h16M4 12h16M4 17h10" />,
  close: () => <Path d="M6 6l12 12M18 6L6 18" />,
  journal: () => <Path d="M6 3h12v18H6zM9 7h6M9 11h6M9 15h4M4 6h2M4 10h2M4 14h2M4 18h2" />,
};

export function Icon({ name, size = 20, color = '#fff', stroke = 1.6 }: { name: string; size?: number; color?: string; stroke?: number }) {
  const draw = P[name] ?? P.target;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      {draw(color)}
    </Svg>
  );
}
