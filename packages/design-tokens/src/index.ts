export type Theme = 'light' | 'dark';
export const palettes = {
  light: { background: '#f8f7f3', surface: '#ffffff', soft: '#eeede7', text: '#202521', muted: '#62665e', accent: '#304dcc', onAccent: '#ffffff', border: '#d7d9d0', controlBorder: '#7a8076', danger: '#a82d32', success: '#25644b' },
  dark: { background: '#171d1b', surface: '#222b27', soft: '#2b352f', text: '#f5f4ec', muted: '#b9c3b9', accent: '#aebcff', onAccent: '#17224a', border: '#526055', controlBorder: '#7d8e82', danger: '#ffb3b7', success: '#94d8b6' },
} as const;
export const tokens = {
  color: palettes.light,
  spacing: { xs: 4, sm: 8, md: 12, section: 16, page: 24, lg: 32, xl: 48, xxl: 72 },
  radius: { sm: 8, card: 20, panel: 28, pill: 999 },
  type: { small: 13, body: 16, title: 24, heading: 36, display: 56 },
  touch: 48,
} as const;

// Home composition extends the existing system without changing other screens.
export const homeTokens = {
  inset:20, gap:12, section:28, cardRadius:20, controlRadius:16,
  heroSize:34, sectionSize:22, nameSize:18, captionSize:13,
  cardWidth:280, maxWidth:720, photoRatio:1.55, categoryWidth:84,
  assistant:palettes.light.accent, onAssistant:palettes.light.onAccent,
  assistantSoft:'#dfe5ff',
} as const;

export const iconPaths = {
  home: 'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',
  search: 'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  calendar: 'M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2ZM7 2v5m10-5v5M3 10h18m-13 4h2m4 0h2m-8 3h2',
  user: 'M20 21a8 8 0 0 0-16 0m13-14a5 5 0 1 1-10 0 5 5 0 0 1 10 0',
  heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z',
  arrow: 'M5 12h14m-6-6 6 6-6 6', back: 'm15 5-7 7 7 7',
  spark: 'm12 2 2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8Z',
  check: 'm5 12 4 4L19 6', pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  sun: 'M12 3V1m0 22v-2M3 12H1m22 0h-2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0',
  moon: 'M21 14a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z',
  menu: 'M3 6h18M3 12h18M3 18h18', close: 'm6 6 12 12M6 18 18 6',
  hair: 'm4 3 16 18M4 21 20 3M8 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0m0-10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  fitness: 'M3 8v8m4-11v14m10-14v14m4-11v8M7 12h10',
  learning: 'M2 5c4-2 7-2 10 1 3-3 6-3 10-1v15c-4-2-7-2-10 0-3-2-6-2-10 0Zm10 1v14',
  pets: 'M8 14c-7 9 15 9 8 0l-4-4Zm-1-7a2 3 0 1 1-4 0 2 3 0 0 1 4 0m14 0a2 3 0 1 1-4 0 2 3 0 0 1 4 0m-10-4a2 3 0 1 1-4 0 2 3 0 0 1 4 0m6 0a2 3 0 1 1-4 0 2 3 0 0 1 4 0',
  chart: 'M4 3v18h18M8 17v-5m5 5V8m5 9V4', settings: 'M4 7h16M4 17h16M8 3v8m8 2v8',
  clock: 'M12 7v5l4 2m6-2a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
  mark: 'M5 21V3h7a6 6 0 0 1 0 12H5m7-6 8 12',
} as const;
export type IconName = keyof typeof iconPaths;
