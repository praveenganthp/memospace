import { motion } from 'framer-motion';
import { RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import type { NoteRecord, NoteThemeId, ShadowIntensity } from '../../types/memospace';
import { getShadowValue, getThemeDefinition, hexToRgba, isColorDark, NOTE_THEMES } from '../../utils/themes';

interface ThemeCustomizerPopoverProps {
  note: NoteRecord;
  onApply: (patch: {
    theme: NoteThemeId;
    customBackground: string | null;
    customTextColor: string | null;
    customOpacity: number | null;
    customBorderRadius: number | null;
    customShadowIntensity: ShadowIntensity | null;
  }) => void;
  onClose: () => void;
}

const SHADOW_OPTIONS: Array<{ id: ShadowIntensity; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'soft', label: 'Soft' },
  { id: 'medium', label: 'Medium' },
  { id: 'strong', label: 'Strong' },
];

export function ThemeCustomizerPopover({ note, onApply, onClose }: ThemeCustomizerPopoverProps) {
  const [draftTheme, setDraftTheme] = useState<NoteThemeId>(note.theme);
  const [customBg, setCustomBg] = useState<string | null>(note.customBackground);
  const [customText, setCustomText] = useState<string | null>(note.customTextColor);
  const [opacity, setOpacity] = useState<number>(note.customOpacity ?? 1);
  const [borderRadius, setBorderRadius] = useState<number>(note.customBorderRadius ?? 16);
  const [shadowIntensity, setShadowIntensity] = useState<ShadowIntensity>(
    note.customShadowIntensity ?? 'medium'
  );
  const [showAdvanced, setShowAdvanced] = useState(
    Boolean(
      note.customBackground ||
        note.customTextColor ||
        note.customOpacity !== null ||
        note.customBorderRadius !== null ||
        note.customShadowIntensity !== null
    )
  );

  const def = getThemeDefinition(draftTheme);
  const previewBgRaw = customBg ?? def.background;
  const previewBg = opacity < 1 ? hexToRgba(previewBgRaw, opacity) : previewBgRaw;
  const previewText = customText ?? def.text;
  const previewIsDark = customBg ? isColorDark(customBg) : def.isDark;
  const previewShadow = getShadowValue(def, shadowIntensity, false);

  const handleResetCustom = () => {
    setCustomBg(null);
    setCustomText(null);
    setOpacity(1);
    setBorderRadius(16);
    setShadowIntensity('medium');
  };

  const handleApply = () => {
    onApply({
      theme: draftTheme,
      customBackground: customBg,
      customTextColor: customText,
      customOpacity: opacity < 1 ? Number(opacity.toFixed(2)) : null,
      customBorderRadius: borderRadius !== 16 ? borderRadius : null,
      customShadowIntensity: shadowIntensity !== 'medium' ? shadowIntensity : null,
    });
    onClose();
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, y: 4 }}
      transition={{ duration: 0.14 }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="fixed left-1/2 top-1/2 z-[2000] w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[var(--ms-border-strong)] bg-[var(--ms-surface)] p-4 text-[var(--ms-text)] shadow-2xl shadow-black/25 dark:shadow-black/60"
    >
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold">Note Theme & Style</h3>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-[var(--ms-text-muted)] transition hover:bg-black/5 hover:text-[var(--ms-text)] dark:hover:bg-white/10"
          aria-label="Close theme picker"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Live Preview */}
      <div
        className="mb-3 workspace-canvas flex items-center justify-center rounded-xl border border-[var(--ms-border)] p-3"
      >
        <div
          className="w-full px-3.5 py-2.5 transition-all duration-200"
          style={{
            background: previewBg,
            color: previewText,
            border: `1px solid ${def.border}`,
            borderRadius: `${borderRadius}px`,
            boxShadow: previewShadow,
            backdropFilter: def.backdropBlur || opacity < 0.95 ? 'blur(12px)' : undefined,
          }}
        >
          <div className="text-xs font-semibold truncate">
            {note.title || 'Theme preview'}
          </div>
          <div
            className="mt-1 line-clamp-2 text-[11px] leading-relaxed"
            style={{ color: previewIsDark ? 'rgba(255,255,255,0.75)' : 'rgba(0,0,0,0.65)' }}
          >
            {note.content || 'Changes preview here before applying to your sticky note.'}
          </div>
        </div>
      </div>

      {/* 12 Theme Presets */}
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ms-text-muted)]">
          12 Curated Themes
        </span>
        <span className="text-[11px] text-[var(--ms-text-muted)]">{def.name}</span>
      </div>
      <div className="grid grid-cols-4 gap-2 mb-3">
        {NOTE_THEMES.map((theme) => {
          const active = draftTheme === theme.id;
          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => {
                setDraftTheme(theme.id);
                setCustomBg(null);
                setCustomText(null);
              }}
              title={theme.name}
              className={`flex flex-col items-center gap-1 rounded-lg border px-1 py-1.5 transition ${
                active
                  ? 'border-[var(--ms-accent)] bg-[var(--ms-accent-soft)] ring-1 ring-[var(--ms-accent)]'
                  : 'border-transparent hover:bg-black/5 dark:hover:bg-white/5'
              }`}
            >
              <span
                className="h-6 w-6 rounded-full border border-black/15 shadow-sm"
                style={{ background: theme.swatch }}
              />
              <span className="w-full truncate text-center text-[10px] leading-tight text-[var(--ms-text-muted)]">
                {theme.name.split(' ')[0]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Toggle Customize */}
      <div className="border-t border-[var(--ms-border)] pt-2.5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="text-xs font-medium text-[var(--ms-accent)] hover:underline"
          >
            {showAdvanced ? 'Hide customization' : 'Customize colors, opacity & shape'}
          </button>
          {showAdvanced && (
            <button
              type="button"
              onClick={handleResetCustom}
              className="flex items-center gap-1 text-[11px] text-[var(--ms-text-muted)] hover:text-[var(--ms-text)]"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>

        {showAdvanced && (
          <div className="mt-3 space-y-2.5 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center justify-between rounded-lg border border-[var(--ms-border)] px-2.5 py-1.5">
                <span className="text-[var(--ms-text-muted)]">Background</span>
                <input
                  type="color"
                  value={customBg && customBg.startsWith('#') ? customBg : def.background.startsWith('#') ? def.background : '#FEF3B5'}
                  onChange={(e) => setCustomBg(e.target.value)}
                  className="h-5 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                />
              </label>
              <label className="flex items-center justify-between rounded-lg border border-[var(--ms-border)] px-2.5 py-1.5">
                <span className="text-[var(--ms-text-muted)]">Text</span>
                <input
                  type="color"
                  value={customText && customText.startsWith('#') ? customText : def.text.startsWith('#') ? def.text : '#111827'}
                  onChange={(e) => setCustomText(e.target.value)}
                  className="h-5 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                />
              </label>
            </div>

            <label className="block">
              <div className="mb-1 flex justify-between text-[11px] text-[var(--ms-text-muted)]">
                <span>Opacity</span>
                <span className="tabular-nums">{Math.round(opacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.35}
                max={1}
                step={0.05}
                value={opacity}
                onChange={(e) => setOpacity(parseFloat(e.target.value))}
                className="w-full"
              />
            </label>

            <label className="block">
              <div className="mb-1 flex justify-between text-[11px] text-[var(--ms-text-muted)]">
                <span>Border radius</span>
                <span className="tabular-nums">{borderRadius}px</span>
              </div>
              <input
                type="range"
                min={4}
                max={28}
                step={2}
                value={borderRadius}
                onChange={(e) => setBorderRadius(parseInt(e.target.value, 10))}
                className="w-full"
              />
            </label>

            <div>
              <div className="mb-1 text-[11px] text-[var(--ms-text-muted)]">Shadow intensity</div>
              <div className="grid grid-cols-4 gap-1">
                {SHADOW_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setShadowIntensity(opt.id)}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                      shadowIntensity === opt.id
                        ? 'border-[var(--ms-primary)] bg-[var(--ms-primary)] text-[var(--ms-primary-text)]'
                        : 'border-[var(--ms-border)] text-[var(--ms-text-muted)] hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-[var(--ms-border)] px-3 py-1.5 text-xs font-medium text-[var(--ms-text-muted)] transition hover:bg-black/5 dark:hover:bg-white/5"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleApply}
          className="btn-primary rounded-lg px-3.5 py-1.5 text-xs font-semibold transition active:scale-[0.98]"
        >
          Apply Theme
        </button>
      </div>
    </motion.div>
  );
}
