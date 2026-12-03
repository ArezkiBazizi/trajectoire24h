export const C = {
  bg: '#0e0c13',
  panel: '#17141f',
  panel2: '#1f1b29',
  line: '#2c2738',
  text: '#f1ecf7',
  muted: '#8f86a0',
  dim: '#5d566b',
  amber: '#ffb54a',
  violet: '#8b5cf6',
  pink: '#ec4899',
  green: '#4ade80',
  red: '#ff5a5f',
  blue: '#60a5fa',
  cream: '#f6efe3',
};

/** La police pixel n'a pas de majuscules accentuées : on les retire. */
export const pxText = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export const F = {
  pixel: 'PressStart2P_400Regular',
  ui: 'SpaceGrotesk_500Medium',
  uiBold: 'SpaceGrotesk_700Bold',
  uiLight: 'SpaceGrotesk_400Regular',
};
