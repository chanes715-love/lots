export type DrawMode = 'no-repeat' | 'with-replacement';

export type GachaponPhase = 'idle' | 'pulling' | 'tumbling' | 'dispensing' | 'revealed';

export interface CapsuleTheme {
  id: string;
  name: string;
  top: string;
  topLight: string;
  topDark: string;
  bottom: string;
  accent: string;
}

export interface DrawnRecord {
  id: string;
  drawIndex: number; // 1-based sequence
  number: number;
  theme: CapsuleTheme;
  timestamp: string;
}

export const CAPSULE_THEMES: CapsuleTheme[] = [
  {
    id: 'crimson',
    name: '郵筒紅',
    top: '#D32F2F',
    topLight: '#FF6B63',
    topDark: '#8E1714',
    bottom: '#FAF3E3',
    accent: '#DFB354',
  },
  {
    id: 'brass',
    name: '復古銅金',
    top: '#D99B26',
    topLight: '#F9CF6B',
    topDark: '#8E5E0C',
    bottom: '#FFF9EC',
    accent: '#C8231D',
  },
  {
    id: 'airmail',
    name: '航空藍',
    top: '#24669E',
    topLight: '#58A3DC',
    topDark: '#133A5C',
    bottom: '#F6F3EB',
    accent: '#DFB354',
  },
  {
    id: 'postal-green',
    name: '郵政綠',
    top: '#217A57',
    topLight: '#4EC292',
    topDark: '#104430',
    bottom: '#FAF5E8',
    accent: '#DFB354',
  },
  {
    id: 'vermilion',
    name: '硃砂橘',
    top: '#D95B26',
    topLight: '#F79263',
    topDark: '#8D330F',
    bottom: '#FBF5E9',
    accent: '#DFB354',
  },
  {
    id: 'plum',
    name: '封蠟酒紅',
    top: '#8F2947',
    topLight: '#C95779',
    topDark: '#521125',
    bottom: '#FAF2E6',
    accent: '#DFB354',
  },
];

export function getThemeForBall(ballNumber: number): CapsuleTheme {
  const idx = Math.abs(ballNumber - 1) % CAPSULE_THEMES.length;
  return CAPSULE_THEMES[idx];
}

export function formatBallNumber(num: number, maxNumber: number): string {
  const digits = Math.max(2, String(Math.abs(maxNumber)).length);
  return String(num).padStart(digits, '0');
}
