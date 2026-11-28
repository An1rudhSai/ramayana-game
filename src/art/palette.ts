/** Palette inspired by Indian miniature painting and temple murals. */
export const PALETTE = {
  saffron: 0xf4a300,
  vermilion: 0xd7263d,
  indigo: 0x2e3a87,
  teal: 0x0f7173,
  leaf: 0x5b8c2a,
  ivory: 0xf6efd9,
  gold: 0xd4af37,
  night: 0x1b1035,

  // Derived / supporting tones
  ramaSkin: 0x4f7fd1,
  ramaSkinDark: 0x2f5aa8,
  fairSkin: 0xe7b98a,
  sitaRed: 0xb3122c,
  outline: 0x1a1020,
  darkLeaf: 0x3c6b1c,
  paleLeaf: 0x8fc14a,
  earth: 0x7a5230,
  earthDark: 0x4e331b,
  bark: 0x5a3a24,
  river: 0x2f7fa8,
  riverLight: 0x6fb7d6,
  sky: 0x9fd0e8,
  skyWarm: 0xf7d9a5,
  hills: 0x6e9e7c,
  rakshasaPurple: 0x4b2156,
  rakshasaRed: 0x8a1c2b,
  glowEye: 0xffd04a,
  shadow: 0x15081f,
  smoke: 0x3a2a46,
  white: 0xffffff,
  dusk: 0x52307a,
  purpleNight: 0x2a1a4a,
};

export const CSS = Object.fromEntries(
  Object.entries(PALETTE).map(([k, v]) => [k, '#' + v.toString(16).padStart(6, '0')]),
) as Record<keyof typeof PALETTE, string>;
