import { useEffect } from 'react';
import { useMemoSpaceStore } from '../stores/useMemoSpaceStore';

export function useThemeEffect() {
  const appearanceMode = useMemoSpaceStore((s) => s.settings.appearanceMode);

  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');

    const apply = () => {
      const dark =
        appearanceMode === 'dark' || (appearanceMode === 'system' && mq.matches);
      root.classList.toggle('dark', dark);
    };

    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [appearanceMode]);
}
