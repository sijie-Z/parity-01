export type SectorThemeId = 'space' | 'violet' | 'emerald' | 'copper';
export type GridTexture = 'dots' | 'diagonal' | 'lattice' | 'rings';

export interface SectorTheme {
  id: SectorThemeId;
  name: string;
  nameEn: string;
  code: string;
  accent: string;
  accentRgb: string;
  wallFill: string;
  wallEdge: string;
  wallHighlight: string;
  floorRgb: string;
  backdrop: string;
  frameTop: string;
  frameBottom: string;
  texture: GridTexture;
}

/** Every sector theme lasts three floors before the next one begins. */
export const SECTOR_THEME_FLOORS = 3;

export const SECTOR_THEMES: readonly SectorTheme[] = [
  {
    id: 'space',
    name: '深空',
    nameEn: 'Deep Space',
    code: 'SPACE',
    accent: '#6ea8ff',
    accentRgb: '110, 168, 255',
    wallFill: '#101c34',
    wallEdge: 'rgba(126, 160, 220, 0.18)',
    wallHighlight: 'rgba(255, 255, 255, 0.06)',
    floorRgb: '190, 212, 255',
    backdrop: '#060a14',
    frameTop: 'rgba(20, 34, 62, 0.92)',
    frameBottom: 'rgba(6, 10, 20, 0.96)',
    texture: 'dots',
  },
  {
    id: 'violet',
    name: '紫晶',
    nameEn: 'Violet',
    code: 'VIOLET',
    accent: '#b18cff',
    accentRgb: '177, 140, 255',
    wallFill: '#171334',
    wallEdge: 'rgba(177, 140, 255, 0.2)',
    wallHighlight: 'rgba(255, 255, 255, 0.07)',
    floorRgb: '206, 190, 255',
    backdrop: '#090616',
    frameTop: 'rgba(33, 24, 68, 0.94)',
    frameBottom: 'rgba(8, 6, 20, 0.98)',
    texture: 'diagonal',
  },
  {
    id: 'emerald',
    name: '翡翠',
    nameEn: 'Emerald',
    code: 'EMERALD',
    accent: '#3ddc97',
    accentRgb: '61, 220, 151',
    wallFill: '#0e2a24',
    wallEdge: 'rgba(100, 230, 180, 0.18)',
    wallHighlight: 'rgba(255, 255, 255, 0.07)',
    floorRgb: '170, 242, 212',
    backdrop: '#04110e',
    frameTop: 'rgba(16, 48, 40, 0.94)',
    frameBottom: 'rgba(4, 14, 12, 0.98)',
    texture: 'lattice',
  },
  {
    id: 'copper',
    name: '熔金',
    nameEn: 'Copper',
    code: 'COPPER',
    accent: '#ff8a5c',
    accentRgb: '255, 138, 92',
    wallFill: '#2e1a12',
    wallEdge: 'rgba(255, 160, 110, 0.18)',
    wallHighlight: 'rgba(255, 255, 255, 0.07)',
    floorRgb: '255, 210, 180',
    backdrop: '#120a07',
    frameTop: 'rgba(54, 32, 22, 0.94)',
    frameBottom: 'rgba(18, 9, 6, 0.98)',
    texture: 'rings',
  },
];

export function sectorThemeIndex(floorNumber: number): number {
  const safe = Number.isFinite(floorNumber) ? Math.floor(floorNumber) : 1;
  const floor = Math.max(1, safe);
  return Math.floor((floor - 1) / SECTOR_THEME_FLOORS) % SECTOR_THEMES.length;
}

export function sectorThemeFor(floorNumber: number): SectorTheme {
  return SECTOR_THEMES[sectorThemeIndex(floorNumber)]!;
}

export function sectorThemeById(id: SectorThemeId): SectorTheme {
  return SECTOR_THEMES.find((theme) => theme.id === id) ?? SECTOR_THEMES[0]!;
}
