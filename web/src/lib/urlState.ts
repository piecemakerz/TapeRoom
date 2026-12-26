import type { LocksByGame } from './draft';

export type WorkspaceView = 'brief' | 'planner' | 'season';

export interface TapeRoomUrlState {
  teamId?: string;
  clipId?: string;
  view?: WorkspaceView;
  seriesLength?: 3 | 5;
  seriesGame?: number;
  locksByGame?: LocksByGame;
}

function parseLocksParam(raw: string | null, maxGame: number): LocksByGame | undefined {
  if (!raw) return undefined;
  const parsed: LocksByGame = {};
  const seen = new Set<string>();
  for (const token of raw.split(',')) {
    const idx = token.indexOf(':');
    if (idx <= 0) continue;
    const gameNum = Number(token.slice(0, idx).trim());
    const champ = token.slice(idx + 1).trim();
    if (!Number.isInteger(gameNum) || gameNum < 1 || gameNum > maxGame || !champ) continue;
    const dedupeKey = champ.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    parsed[gameNum] = [...(parsed[gameNum] ?? []), champ];
  }
  return Object.keys(parsed).length > 0 ? parsed : undefined;
}

function serializeLocksParam(locksByGame: LocksByGame | undefined, maxGame: number): string {
  if (!locksByGame) return '';
  const tokens: string[] = [];
  for (let g = 1; g <= maxGame; g += 1) {
    for (const champ of locksByGame[g] ?? []) {
      const cleaned = champ.trim();
      if (cleaned) tokens.push(`${g}:${cleaned}`);
    }
  }
  return tokens.join(',');
}

export function parseUrlState(search: string): TapeRoomUrlState {
  const params = new URLSearchParams(search);
  const teamId = params.get('team')?.trim() || undefined;
  const clipId = params.get('clip')?.trim() || undefined;
  const rawView = params.get('view');
  const view: WorkspaceView | undefined =
    rawView === 'brief' || rawView === 'planner' || rawView === 'season' ? rawView : undefined;
  const rawLen = Number(params.get('len'));
  const seriesLength = rawLen === 3 || rawLen === 5 ? rawLen : undefined;
  const rawGame = Number(params.get('g'));
  const maxGame = seriesLength ?? 5;
  const seriesGame =
    Number.isInteger(rawGame) && rawGame >= 1 && rawGame <= maxGame ? rawGame : undefined;
  const locksByGame = parseLocksParam(params.get('locks'), maxGame);

  return { teamId, clipId, view, seriesLength, seriesGame, locksByGame };
}

export function buildUrlSearch(state: {
  teamId?: string;
  clipId?: string;
  view: WorkspaceView;
  seriesLength: 3 | 5;
  seriesGame: number;
  locksByGame?: LocksByGame;
}): string {
  const params = new URLSearchParams();
  if (state.teamId) params.set('team', state.teamId);
  if (state.clipId) params.set('clip', state.clipId);
  if (state.view !== 'brief') params.set('view', state.view);
  if (state.seriesLength !== 5) params.set('len', String(state.seriesLength));
  if (state.seriesGame !== 1) params.set('g', String(state.seriesGame));
  const locksEncoded = serializeLocksParam(state.locksByGame, state.seriesLength);
  if (locksEncoded) params.set('locks', locksEncoded);
  const encoded = params.toString();
  return encoded ? `?${encoded}` : '';
}
