export interface TapeRoomUrlState {
  teamId?: string;
  clipId?: string;
  view?: 'brief' | 'planner';
  seriesLength?: 3 | 5;
  seriesGame?: number;
}

export function parseUrlState(search: string): TapeRoomUrlState {
  const params = new URLSearchParams(search);
  const teamId = params.get('team')?.trim() || undefined;
  const clipId = params.get('clip')?.trim() || undefined;
  const rawView = params.get('view');
  const view = rawView === 'brief' || rawView === 'planner' ? rawView : undefined;
  const rawLen = Number(params.get('len'));
  const seriesLength = rawLen === 3 || rawLen === 5 ? rawLen : undefined;
  const rawGame = Number(params.get('g'));
  const maxGame = seriesLength ?? 5;
  const seriesGame =
    Number.isInteger(rawGame) && rawGame >= 1 && rawGame <= maxGame ? rawGame : undefined;

  return { teamId, clipId, view, seriesLength, seriesGame };
}

export function buildUrlSearch(state: {
  teamId?: string;
  clipId?: string;
  view: 'brief' | 'planner';
  seriesLength: 3 | 5;
  seriesGame: number;
}): string {
  const params = new URLSearchParams();
  if (state.teamId) params.set('team', state.teamId);
  if (state.clipId) params.set('clip', state.clipId);
  if (state.view !== 'brief') params.set('view', state.view);
  if (state.seriesLength !== 5) params.set('len', String(state.seriesLength));
  if (state.seriesGame !== 1) params.set('g', String(state.seriesGame));
  const encoded = params.toString();
  return encoded ? `?${encoded}` : '';
}
