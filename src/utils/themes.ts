import type { NoteRecord, NoteThemeId, ShadowIntensity } from '../types/memospace';

export interface NoteThemeDefinition {
  id: NoteThemeId;
  name: string;
  background: string;
  headerBg: string;
  headerBorder: string;
  text: string;
  mutedText: string;
  border: string;
  accent: string;
  accentSoft: string;
  shadow: string;
  hoverShadow: string;
  isDark: boolean;
  swatch: string;
  backdropBlur?: boolean;
}

export const NOTE_THEMES: NoteThemeDefinition[] = [
  {
    id: 'classic-yellow',
    name: 'Classic Yellow',
    background: '#FBF0B9',
    headerBg: 'rgba(138, 108, 16, 0.045)',
    headerBorder: 'rgba(138, 108, 16, 0.11)',
    text: '#2B2412',
    mutedText: '#665831',
    border: 'rgba(161, 128, 22, 0.24)',
    accent: '#8F6200',
    accentSoft: 'rgba(143, 98, 0, 0.11)',
    shadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.6), 0 1px 2px rgba(24, 24, 27, 0.05), 0 10px 26px -10px rgba(105, 82, 12, 0.18)',
    hoverShadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.7), 0 2px 6px rgba(24, 24, 27, 0.06), 0 18px 36px -12px rgba(105, 82, 12, 0.25)',
    isDark: false,
    swatch: '#F3D66B',
  },
  {
    id: 'ocean-blue',
    name: 'Ocean Blue',
    background: '#DAE9F9',
    headerBg: 'rgba(29, 78, 137, 0.045)',
    headerBorder: 'rgba(29, 78, 137, 0.11)',
    text: '#13283F',
    mutedText: '#435F7D',
    border: 'rgba(59, 114, 184, 0.22)',
    accent: '#1D4E89',
    accentSoft: 'rgba(29, 78, 137, 0.10)',
    shadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.65), 0 1px 2px rgba(24, 24, 27, 0.05), 0 10px 26px -10px rgba(29, 78, 137, 0.16)',
    hoverShadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.75), 0 2px 6px rgba(24, 24, 27, 0.06), 0 18px 36px -12px rgba(29, 78, 137, 0.24)',
    isDark: false,
    swatch: '#9EC2EC',
  },
  {
    id: 'mint-green',
    name: 'Mint Green',
    background: '#D9F0E3',
    headerBg: 'rgba(18, 92, 62, 0.045)',
    headerBorder: 'rgba(18, 92, 62, 0.10)',
    text: '#132F22',
    mutedText: '#3E6553',
    border: 'rgba(26, 132, 88, 0.22)',
    accent: '#136C48',
    accentSoft: 'rgba(19, 108, 72, 0.10)',
    shadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.62), 0 1px 2px rgba(24, 24, 27, 0.05), 0 10px 26px -10px rgba(18, 92, 62, 0.15)',
    hoverShadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.72), 0 2px 6px rgba(24, 24, 27, 0.06), 0 18px 36px -12px rgba(18, 92, 62, 0.23)',
    isDark: false,
    swatch: '#93D4B3',
  },
  {
    id: 'soft-pink',
    name: 'Soft Pink',
    background: '#F7DEE5',
    headerBg: 'rgba(148, 42, 78, 0.042)',
    headerBorder: 'rgba(148, 42, 78, 0.10)',
    text: '#361A25',
    mutedText: '#724657',
    border: 'rgba(184, 78, 114, 0.22)',
    accent: '#9E2A55',
    accentSoft: 'rgba(158, 42, 85, 0.10)',
    shadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.62), 0 1px 2px rgba(24, 24, 27, 0.05), 0 10px 26px -10px rgba(148, 42, 78, 0.14)',
    hoverShadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.72), 0 2px 6px rgba(24, 24, 27, 0.06), 0 18px 36px -12px rgba(148, 42, 78, 0.22)',
    isDark: false,
    swatch: '#E6A9BD',
  },
  {
    id: 'lavender',
    name: 'Lavender',
    background: '#E7E1F7',
    headerBg: 'rgba(79, 55, 138, 0.045)',
    headerBorder: 'rgba(79, 55, 138, 0.10)',
    text: '#241B40',
    mutedText: '#5B4E7D',
    border: 'rgba(116, 88, 186, 0.22)',
    accent: '#5939A3',
    accentSoft: 'rgba(89, 57, 163, 0.10)',
    shadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.65), 0 1px 2px rgba(24, 24, 27, 0.05), 0 10px 26px -10px rgba(79, 55, 138, 0.15)',
    hoverShadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.75), 0 2px 6px rgba(24, 24, 27, 0.06), 0 18px 36px -12px rgba(79, 55, 138, 0.23)',
    isDark: false,
    swatch: '#BBAEE8',
  },
  {
    id: 'peach',
    name: 'Peach',
    background: '#FAE0CB',
    headerBg: 'rgba(154, 72, 24, 0.045)',
    headerBorder: 'rgba(154, 72, 24, 0.10)',
    text: '#392011',
    mutedText: '#724D35',
    border: 'rgba(196, 106, 52, 0.22)',
    accent: '#9E4412',
    accentSoft: 'rgba(158, 68, 18, 0.10)',
    shadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.62), 0 1px 2px rgba(24, 24, 27, 0.05), 0 10px 26px -10px rgba(154, 72, 24, 0.14)',
    hoverShadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.72), 0 2px 6px rgba(24, 24, 27, 0.06), 0 18px 36px -12px rgba(154, 72, 24, 0.22)',
    isDark: false,
    swatch: '#EDB286',
  },
  {
    id: 'sunset-orange',
    name: 'Sunset Orange',
    background: '#F6D1BC',
    headerBg: 'rgba(162, 54, 22, 0.05)',
    headerBorder: 'rgba(162, 54, 22, 0.11)',
    text: '#3B1A10',
    mutedText: '#78402E',
    border: 'rgba(194, 78, 42, 0.24)',
    accent: '#A63A19',
    accentSoft: 'rgba(166, 58, 25, 0.11)',
    shadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.55), 0 1px 2px rgba(24, 24, 27, 0.05), 0 10px 26px -10px rgba(162, 54, 22, 0.16)',
    hoverShadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.65), 0 2px 6px rgba(24, 24, 27, 0.06), 0 18px 36px -12px rgba(162, 54, 22, 0.24)',
    isDark: false,
    swatch: '#E39772',
  },
  {
    id: 'minimal-white',
    name: 'Minimal White',
    background: '#FFFFFF',
    headerBg: 'rgba(24, 24, 27, 0.022)',
    headerBorder: 'rgba(24, 24, 27, 0.075)',
    text: '#17171A',
    mutedText: '#5F6068',
    border: 'rgba(24, 24, 27, 0.11)',
    accent: '#27272A',
    accentSoft: 'rgba(24, 24, 27, 0.07)',
    shadow:
      'inset 0 1px 0 rgba(255, 255, 255, 1), 0 1px 2px rgba(24, 24, 27, 0.05), 0 10px 26px -10px rgba(24, 24, 27, 0.10)',
    hoverShadow:
      'inset 0 1px 0 rgba(255, 255, 255, 1), 0 2px 6px rgba(24, 24, 27, 0.06), 0 18px 36px -12px rgba(24, 24, 27, 0.16)',
    isDark: false,
    swatch: '#F4F4F5',
  },
  {
    id: 'midnight-blue',
    name: 'Midnight Blue',
    background: '#172235',
    headerBg: 'rgba(255, 255, 255, 0.035)',
    headerBorder: 'rgba(147, 197, 253, 0.12)',
    text: '#EBF1FA',
    mutedText: '#98AECB',
    border: 'rgba(147, 197, 253, 0.18)',
    accent: '#7EB2F5',
    accentSoft: 'rgba(126, 178, 245, 0.16)',
    shadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 12px 30px -10px rgba(4, 10, 24, 0.56), 0 2px 6px rgba(0, 0, 0, 0.28)',
    hoverShadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.10), 0 20px 42px -12px rgba(4, 10, 24, 0.72), 0 4px 12px rgba(0, 0, 0, 0.36)',
    isDark: true,
    swatch: '#22385E',
  },
  {
    id: 'forest-green',
    name: 'Forest Green',
    background: '#192E25',
    headerBg: 'rgba(255, 255, 255, 0.035)',
    headerBorder: 'rgba(134, 239, 172, 0.11)',
    text: '#E7F4EC',
    mutedText: '#91B8A2',
    border: 'rgba(110, 200, 152, 0.18)',
    accent: '#6FD19E',
    accentSoft: 'rgba(111, 209, 158, 0.16)',
    shadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 12px 30px -10px rgba(5, 20, 14, 0.54), 0 2px 6px rgba(0, 0, 0, 0.26)',
    hoverShadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.09), 0 20px 42px -12px rgba(5, 20, 14, 0.68), 0 4px 12px rgba(0, 0, 0, 0.34)',
    isDark: true,
    swatch: '#1E513B',
  },
  {
    id: 'dark-graphite',
    name: 'Dark Graphite',
    background: '#222328',
    headerBg: 'rgba(255, 255, 255, 0.035)',
    headerBorder: 'rgba(255, 255, 255, 0.08)',
    text: '#F0F0F2',
    mutedText: '#9FA1AB',
    border: 'rgba(255, 255, 255, 0.12)',
    accent: '#D4D4D8',
    accentSoft: 'rgba(255, 255, 255, 0.11)',
    shadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 12px 30px -10px rgba(0, 0, 0, 0.52), 0 2px 6px rgba(0, 0, 0, 0.26)',
    hoverShadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.09), 0 20px 42px -12px rgba(0, 0, 0, 0.68), 0 4px 12px rgba(0, 0, 0, 0.36)',
    isDark: true,
    swatch: '#32343C',
  },
  {
    id: 'transparent-glass',
    name: 'Transparent Glass',
    background: 'rgba(255, 255, 255, 0.60)',
    headerBg: 'rgba(24, 24, 27, 0.03)',
    headerBorder: 'rgba(24, 24, 27, 0.09)',
    text: '#17171A',
    mutedText: '#52535C',
    border: 'rgba(100, 106, 120, 0.28)',
    accent: '#2563EB',
    accentSoft: 'rgba(37, 99, 235, 0.10)',
    shadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.7), 0 10px 30px -10px rgba(24, 24, 27, 0.14)',
    hoverShadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.85), 0 18px 40px -12px rgba(24, 24, 27, 0.20)',
    isDark: false,
    swatch: 'rgba(218, 222, 230, 0.88)',
    backdropBlur: true,
  },
];

// Curated distinct rotation sequence so consecutive new notes always feel fresh and varied
const ROTATION_SEQUENCE: NoteThemeId[] = [
  'classic-yellow',
  'ocean-blue',
  'mint-green',
  'soft-pink',
  'lavender',
  'peach',
  'sunset-orange',
  'midnight-blue',
  'forest-green',
  'dark-graphite',
  'minimal-white',
];

export function pickNextDistinctTheme(
  existingNotes: NoteRecord[],
  lastUsedTheme: NoteThemeId | null
): NoteThemeId {
  // Determine the most recently created note's theme from persisted records
  let anchorTheme: NoteThemeId | null = lastUsedTheme;
  if (!anchorTheme && existingNotes.length > 0) {
    const newest = existingNotes.reduce((latest, curr) =>
      new Date(curr.createdAt).getTime() >= new Date(latest.createdAt).getTime() ? curr : latest
    );
    anchorTheme = newest.theme;
  }

  // First try the next theme in the sequence immediately after anchorTheme
  if (anchorTheme) {
    const idx = ROTATION_SEQUENCE.indexOf(anchorTheme);
    if (idx !== -1) {
      const nextIdx = (idx + 1) % ROTATION_SEQUENCE.length;
      const candidate = ROTATION_SEQUENCE[nextIdx];
      // If candidate is already heavily over-represented compared to others, pick least-used != anchor
      const counts = new Map<NoteThemeId, number>();
      for (const id of ROTATION_SEQUENCE) counts.set(id, 0);
      for (const n of existingNotes) {
        if (counts.has(n.theme)) counts.set(n.theme, (counts.get(n.theme) ?? 0) + 1);
      }
      const minCount = Math.min(...Array.from(counts.values()));
      if ((counts.get(candidate) ?? 0) <= minCount + 1) {
        return candidate;
      }
      const leastUsed = ROTATION_SEQUENCE.find(
        (id) => id !== anchorTheme && (counts.get(id) ?? 0) === minCount
      );
      if (leastUsed) return leastUsed;
      return candidate;
    }
  }

  return ROTATION_SEQUENCE[existingNotes.length % ROTATION_SEQUENCE.length];
}

export const THEME_MAP: Record<NoteThemeId, NoteThemeDefinition> = NOTE_THEMES.reduce(
  (acc, theme) => {
    acc[theme.id] = theme;
    return acc;
  },
  {} as Record<NoteThemeId, NoteThemeDefinition>
);

export function getThemeDefinition(id: NoteThemeId): NoteThemeDefinition {
  return THEME_MAP[id] ?? THEME_MAP['classic-yellow'];
}

export function getShadowValue(
  theme: NoteThemeDefinition,
  intensity: ShadowIntensity | null,
  hovered = false
): string {
  if (intensity === 'none') return 'none';
  if (intensity === 'soft') {
    return theme.isDark
      ? 'inset 0 1px 0 rgba(255,255,255,0.05), 0 4px 12px -4px rgba(0, 0, 0, 0.34)'
      : 'inset 0 1px 0 rgba(255,255,255,0.6), 0 4px 12px -4px rgba(24, 24, 27, 0.08)';
  }
  if (intensity === 'medium') {
    return hovered ? theme.hoverShadow : theme.shadow;
  }
  if (intensity === 'strong') {
    return theme.isDark
      ? 'inset 0 1px 0 rgba(255,255,255,0.08), 0 24px 52px -10px rgba(0, 0, 0, 0.72), 0 8px 18px rgba(0, 0, 0, 0.42)'
      : 'inset 0 1px 0 rgba(255,255,255,0.7), 0 24px 52px -10px rgba(24, 24, 27, 0.24), 0 8px 18px rgba(24, 24, 27, 0.12)';
  }
  return hovered ? theme.hoverShadow : theme.shadow;
}

export function isColorDark(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6 && clean.length !== 3) return false;
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return false;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.5;
}

export function hexToRgba(color: string, opacity: number): string {
  const clamped = Math.max(0.15, Math.min(1, opacity));
  if (color.startsWith('rgba(')) {
    const inner = color.slice(5, -1).split(',').map((s) => s.trim());
    if (inner.length === 4) {
      const baseAlpha = parseFloat(inner[3]) || 1;
      const finalAlpha = Math.max(0.12, Math.min(1, baseAlpha * clamped));
      return `rgba(${inner[0]}, ${inner[1]}, ${inner[2]}, ${finalAlpha.toFixed(2)})`;
    }
  }
  if (color.startsWith('#')) {
    const clean = color.slice(1);
    const full =
      clean.length === 3
        ? clean
            .split('')
            .map((c) => c + c)
            .join('')
        : clean;
    if (full.length === 6) {
      const r = parseInt(full.slice(0, 2), 16);
      const g = parseInt(full.slice(2, 4), 16);
      const b = parseInt(full.slice(4, 6), 16);
      return `rgba(${r}, ${g}, ${b}, ${clamped.toFixed(2)})`;
    }
  }
  return color;
}
