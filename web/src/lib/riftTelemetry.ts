import { BARON_COORDS, DRAGON_COORDS, getPlayerTrails } from '../data/interpolation';
import type { InterpolatedPlayer, InterpolatedState } from '../data/interpolation';
import type { ClipFrame, Role, RosterPlayer } from '../types';

export type ObjectivePit = 'BARON' | 'DRAGON';

export interface PlayerTelemetry {
  role: Role | '—';
  player: string;
  champion: string;
  kills: number;
  deaths: number;
  status: 'Alive' | 'Dead';
  pit: ObjectivePit;
  distanceToPit: number;
}

export interface LiveTelemetrySummary {
  alive: string;
  vision: string;
  forward: string;
}

export function getLiveTelemetrySummary(
  state: Pick<InterpolatedState, 'players' | 'blueVision' | 'redVision' | 'blueForward' | 'redForward'>,
): LiveTelemetrySummary {
  const blueAlive = state.players.filter((player) => player.side === 'blue' && player.alive).length;
  const redAlive = state.players.filter((player) => player.side === 'red' && player.alive).length;
  const vision =
    state.blueVision === null || state.redVision === null
      ? '—'
      : `${Math.round(state.blueVision)} vs ${Math.round(state.redVision)}`;
  const forward =
    state.blueForward === null || state.redForward === null
      ? '—'
      : `${Math.round(state.blueForward)}% vs ${Math.round(state.redForward)}%`;
  return { alive: `${blueAlive}v${redAlive}`, vision, forward };
}

export function distanceToPit(point: { x: number; y: number }, pit: ObjectivePit): number {
  const target = pit === 'BARON' ? BARON_COORDS : DRAGON_COORDS;
  return Math.hypot(point.x - target.x, point.y - target.y);
}

export function nearestObjectivePit(x: number, y: number, focusPit?: ObjectivePit | null): ObjectivePit {
  if (focusPit) return focusPit;
  return distanceToPit({ x, y }, 'BARON') <= distanceToPit({ x, y }, 'DRAGON') ? 'BARON' : 'DRAGON';
}

export function buildPlayerTelemetry(
  player: InterpolatedPlayer,
  roster: RosterPlayer[],
  focusPit?: ObjectivePit | null,
): PlayerTelemetry {
  const meta = roster.find((candidate) => candidate.id === player.id);
  const pit = nearestObjectivePit(player.x, player.y, focusPit);
  return {
    role: meta?.role ?? '—',
    player: meta?.name ?? player.id,
    champion: meta?.champion ?? '—',
    kills: player.kills,
    deaths: player.deaths,
    status: player.alive ? 'Alive' : 'Dead',
    pit,
    distanceToPit: distanceToPit(player, pit),
  };
}

export function getRecentPlayerTrail(
  frames: ClipFrame[],
  playerId: string,
  currentTime: number,
): { sx: number; sy: number }[] {
  return getPlayerTrails(frames, currentTime, 15).get(playerId)?.points ?? [];
}