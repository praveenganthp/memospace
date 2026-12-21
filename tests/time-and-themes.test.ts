import { describe, expect, it } from 'vitest';
import {
  getThemeDefinition,
  hexToRgba,
  isColorDark,
  NOTE_THEMES,
  pickNextDistinctTheme,
} from '../src/utils/themes';
import type { NoteRecord } from '../src/types/memospace';
import { formatRelativeTimestamp, formatRemainingRecovery } from '../src/utils/time';

describe('Themes & Time Formatting Utilities', () => {
  it('provides all 12 curated sticky note themes with unique ids', () => {
    expect(NOTE_THEMES).toHaveLength(12);
    const ids = new Set(NOTE_THEMES.map((t) => t.id));
    expect(ids.size).toBe(12);
    expect(getThemeDefinition('transparent-glass').backdropBlur).toBe(true);
    expect(getThemeDefinition('midnight-blue').isDark).toBe(true);
  });

  it('cycles distinct colors across consecutive newly created notes', () => {
    const first = pickNextDistinctTheme([], null);
    const second = pickNextDistinctTheme([], first);
    const third = pickNextDistinctTheme([], second);
    expect(first).not.toBe(second);
    expect(second).not.toBe(third);
    expect(first).not.toBe(third);

    // Falls back to persisted latest note theme across restarts
    const existing = [
      {
        id: 'n1',
        title: '',
        content: '',
        theme: 'classic-yellow',
        category: 'general',
        customBackground: null,
        customTextColor: null,
        customOpacity: null,
        customBorderRadius: null,
        customShadowIntensity: null,
        positionX: 0,
        positionY: 0,
        width: 290,
        height: 260,
        zIndex: 1,
        isPinned: false,
        createdAt: '2026-12-21T10:00:00.000Z',
        updatedAt: '2026-12-21T10:00:00.000Z',
        reminderAt: null,
        reminderNotifiedAt: null,
        deletedAt: null,
        expiresAt: null,
      },
    ] as NoteRecord[];
    expect(pickNextDistinctTheme(existing, null)).not.toBe('classic-yellow');
  });

  it('detects color brightness and applies opacity cleanly', () => {
    expect(isColorDark('#111827')).toBe(true);
    expect(isColorDark('#FEF3B5')).toBe(false);
    expect(hexToRgba('#ffffff', 0.5)).toBe('rgba(255, 255, 255, 0.50)');
  });

  it('formats relative note timestamps and 24-hour trash countdowns accurately', () => {
    const now = new Date('2026-12-21T15:00:00.000Z');
    expect(formatRelativeTimestamp('2026-12-21T14:59:45.000Z', now)).toBe('Just now');
    expect(formatRelativeTimestamp('2026-12-21T14:55:00.000Z', now)).toBe('5 minutes ago');
    expect(formatRelativeTimestamp('2026-12-21T13:00:00.000Z', now)).toBe('2 hours ago');
    expect(formatRelativeTimestamp('2026-12-18T12:00:00.000Z', now)).toBe('3 days ago');

    expect(formatRemainingRecovery('2026-12-22T13:00:00.000Z', now)).toBe('22 hours remaining');
    expect(formatRemainingRecovery('2026-12-21T15:25:00.000Z', now)).toBe('25 minutes remaining');
    expect(formatRemainingRecovery('2026-12-21T14:59:00.000Z', now)).toBe('Expired');
  });
});
