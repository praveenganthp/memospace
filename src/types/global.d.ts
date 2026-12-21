import type { MemoSpaceAPI } from '../types/memospace';

declare global {
  interface Window {
    memoSpace: MemoSpaceAPI;
  }
}

export {};
