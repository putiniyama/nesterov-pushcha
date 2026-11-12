// Общая палитра игры. Все спрайты и карта рисуются только этими цветами.
export const P = {
  ink: '#14121c',
  ink2: '#24202f',
  ink3: '#3a3448',
  outline: '#1a1622',
  paper: '#e9e2cf',
  paperDark: '#c9bfa5',
  pencil: '#6d6a7a',
  white: '#f6f4ee',
  gold: '#f2c14e',
  goldDark: '#b8862a',
  red: '#c8463a',
  redDark: '#8a2c2a',

  skin: '#f1c49b',
  skinShade: '#d39a72',
  hair: '#c8602a',
  hairLight: '#e08245',
  hairDark: '#8c3a1a',
  coat: '#f3c33a',
  coatLight: '#fbe27a',
  coatShade: '#c98f1d',
  jeans: '#33406b',
  jeansDark: '#232c4d',
  boot: '#4a2e22',
  bag: '#7a5232',
  bagDark: '#55361f',
  eye: '#1c1a24',
  blush: '#e8917a',

  stork: '#f4f1ea',
  storkShade: '#c9c4b8',
  storkBlack: '#1d1c22',
  beak: '#d8452f',
  beakDark: '#a42f22',

  grass: '#5d8a3a',
  grass2: '#6f9a45',
  grass3: '#4c7631',
  field: '#b9b257',
  field2: '#a39b45',
  forest: '#2f5a2c',
  forest2: '#3f7034',
  forest3: '#1f3d22',
  water: '#3a6ea5',
  water2: '#5b8fc7',
  waterDark: '#2a4f7c',
  hill: '#8a7a4a',
  hill2: '#a8955c',
  rail: '#3b3540',
  tie: '#6b5b4b',
  roof: '#b5452f',
  roof2: '#8e3424',
  wall: '#d9cbb0',
  road: '#a89a7c',
  border: '#a03a3a',

  sky1: '#2b2547',
  sky2: '#4a3a66',
  sky3: '#8a4f6e',
  sky4: '#d9825b',
  sky5: '#f2b66a',
  fog: '#9a97a6',
  fogLight: '#c3c0cc',
  night: '#0f1424',
  night2: '#1a2340',
  moon: '#f3ecd0',
} as const;

export type Color = string;

/** '#rrggbb' -> 0xrrggbb для Phaser */
export const hex = (c: string): number => parseInt(c.slice(1), 16);

export function rgb(c: string): [number, number, number] {
  const n = hex(c);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
