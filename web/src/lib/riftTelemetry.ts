import { BARON_COORDS, DRAGON_COORDS, getPlayerTrails } from '../data/interpolation';
import type { InterpolatedPlayer, InterpolatedState } from '../data/interpolation';
import type { ClipFrame, Role, RosterPlayer, TurningPointClip } from '../types';

export type ObjectivePit = 'BARON' | 'DRAGON';

export const PIT_SETUP_RADIUS = 4200;

export interface PitSetupGap {
  id: string;
  role: Role | '—';
  player: string;
  champion: string;
  alive: boolean;
  distanceToPit: number;
}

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

export function analyzePitSetupGaps(clip: TurningPointClip): PitSetupGap[] | null {
  const focusPit = clip.geoMeta.focusPit;
  if (focusPit !== 'BARON' && focusPit !== 'DRAGON') return null;

  const targetSec = clip.inflectionSec - 15;
  const setupFrame = (clip.frames ?? []).reduce<ClipFrame | null>((nearest, frame) =>
    nearest === null || Math.abs(frame.t - targetSec) < Math.abs(nearest.t - targetSec) ? frame : nearest,
  null);
  if (!setupFrame) return [];

  const rosterById = new Map((clip.roster ?? []).map((player) => [player.id, player]));
  const breakingSideCode = clip.breakingSide === 'blue' ? 'b' : 'r';
  return setupFrame.p
    .filter(([, sideCode]) => sideCode === breakingSideCode)
    .flatMap(([id, , x, y, aliveValue]) => {
      const alive = aliveValue === 1;
      const distance = distanceToPit({ x, y }, focusPit);
      if (alive && distance <= PIT_SETUP_RADIUS) return [];

      const player = rosterById.get(id);
      const role: Role | '—' = player?.role ?? '—';
      return [{
        id,
        role,
        player: player?.name ?? id,
        champion: player?.champion ?? id,
        alive,
        distanceToPit: distance,
      }];
    })
    .sort((a, b) => {
      if (a.alive !== b.alive) return Number(a.alive) - Number(b.alive);
      if (!a.alive && !b.alive) return Number(b.role === 'JGL') - Number(a.role === 'JGL');
      return b.distanceToPit - a.distanceToPit;
    });
}

export function formatPitSetupGaps(gaps: PitSetupGap[] | null): string | null {
  if (!gaps?.length) return null;
  const summary = gaps.map((gap) => {
    const identity = `${gap.role} ${gap.champion}`;
    if (!gap.alive) return `${identity} (${gap.role === 'JGL' ? 'DEAD · no Smite' : 'DEAD'})`;
    return `${identity} (${(gap.distanceToPit / 1000).toFixed(1)}k)`;
  }).join(' · ');
  return `Missing @ −15s: ${summary}`;
}