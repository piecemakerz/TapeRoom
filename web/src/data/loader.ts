import type { TapeRoomPack } from '../types';

export async function loadTapeRoomPack(): Promise<TapeRoomPack> {
  // In local dev server mode, try loading the full gitignored 1,682-valid-game index first
  if (import.meta.env.DEV) {
    try {
      const res = await fetch('/api/full-pack.json', { cache: 'no-store' });
      if (res.ok) {
        return (await res.json()) as TapeRoomPack;
      }
    } catch {
      // Fall back cleanly to hosted §4(b) demo pack
    }
  }

  const demoRes = await fetch('./demo-pack.json', { cache: 'no-store' });
  if (!demoRes.ok) {
    throw new Error(`Failed to load TapeRoom pack (HTTP ${demoRes.status})`);
  }
  return (await demoRes.json()) as TapeRoomPack;
}
