import { motion } from 'framer-motion';
import { Bell, CalendarPlus, Clock, Layers, Pin, X } from 'lucide-react';
import { useMemoSpaceStore, type FilterMode } from '../../stores/useMemoSpaceStore';
import { NOTE_CATEGORIES } from '../../types/memospace';
import { NOTE_THEMES } from '../../utils/themes';

const VIEW_TABS: Array<{ id: FilterMode; label: string; icon: typeof Layers }> = [
  { id: 'all', label: 'All', icon: Layers },
  { id: 'pinned', label: 'Pinned', icon: Pin },
  { id: 'recent', label: 'Edited', icon: Clock },
  { id: 'created', label: 'Created', icon: CalendarPlus },
  { id: 'reminders', label: 'Reminders', icon: Bell },
];

export function FilterBar({ totalShown, totalActive }: { totalShown: number; totalActive: number }) {
  const filterMode = useMemoSpaceStore((s) => s.filterMode);
  const setFilterMode = useMemoSpaceStore((s) => s.setFilterMode);
  const categoryFilter = useMemoSpaceStore((s) => s.categoryFilter);
  const setCategoryFilter = useMemoSpaceStore((s) => s.setCategoryFilter);
  const themeFilter = useMemoSpaceStore((s) => s.themeFilter);
  const setThemeFilter = useMemoSpaceStore((s) => s.setThemeFilter);
  const compactMode = useMemoSpaceStore((s) => s.settings.compactMode);
  const animationsEnabled = useMemoSpaceStore((s) => s.settings.animationsEnabled);

  const hasFilters =
    filterMode !== 'all' || categoryFilter !== 'all' || themeFilter !== 'all';

  return (
    <div
      className={`flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--ms-border)] bg-[var(--ms-surface-elevated)] px-3.5 backdrop-blur-md ${
        compactMode ? 'py-1.5' : 'py-2'
      }`}
    >
      {/* Segmented view tabs */}
      <div
        className="flex items-center gap-0.5 overflow-x-auto rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface-subtle)] p-0.5"
        role="tablist"
        aria-label="Filter notes view"
      >
        {VIEW_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = filterMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilterMode(tab.id)}
              className={`relative flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                active
                  ? 'text-[var(--ms-text)]'
                  : 'text-[var(--ms-text-muted)] hover:text-[var(--ms-text)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="activeFilterPill"
                  transition={
                    animationsEnabled
                      ? { type: 'spring', stiffness: 460, damping: 34 }
                      : { duration: 0 }
                  }
                  className="absolute inset-0 rounded-md border border-[var(--ms-border)] bg-[var(--ms-surface)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                />
              )}
              <Icon className="relative z-10 h-3 w-3" />
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Category & Theme filter controls */}
      <div className="flex items-center gap-2">
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as typeof categoryFilter)}
          aria-label="Filter by category"
          className="h-7 rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface)] px-2 text-xs font-medium text-[var(--ms-text)] transition hover:border-[var(--ms-border-strong)]"
        >
          <option value="all">All categories</option>
          {NOTE_CATEGORIES.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.label}
            </option>
          ))}
        </select>

        <select
          value={themeFilter}
          onChange={(e) => setThemeFilter(e.target.value as typeof themeFilter)}
          aria-label="Filter by theme"
          className="h-7 rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface)] px-2 text-xs font-medium text-[var(--ms-text)] transition hover:border-[var(--ms-border-strong)]"
        >
          <option value="all">All colors</option>
          {NOTE_THEMES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setFilterMode('all');
              setCategoryFilter('all');
              setThemeFilter('all');
            }}
            className="flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium text-[var(--ms-accent)] transition hover:bg-[var(--ms-accent-soft)]"
          >
            <X className="h-3 w-3" />
            Reset
          </button>
        )}

        <span className="hidden pl-1 text-[11px] font-medium tabular-nums text-[var(--ms-text-muted)] lg:inline">
          {totalShown === totalActive
            ? `${totalActive} note${totalActive === 1 ? '' : 's'}`
            : `${totalShown} of ${totalActive}`}
        </span>
      </div>
    </div>
  );
}
