import { BARON_COORDS, DRAGON_COORDS, formatGoldShort, getPlayerTrails } from '../data/interpolation';
import type { InterpolatedPlayer, InterpolatedState } from '../data/interpolation';
import type { ClipFrame, Role, RosterPlayer, TurningPointClip } from '../types';

export type ObjectivePit = 'BARON' | 'DRAGON';

export const PIT_SETUP_RADIUS = 4200;

const TEAM_SHORT_TAGS: Record<string, string> = {
  'Team Liquid Alienware': 'TL',
  'Team Liquid': 'TL',
  'Cloud9 Kia': 'C9',
  Cloud9: 'C9',
  FlyQuest: 'FLY',
  'Shopify Rebellion': 'SR',
  LYON: 'LYON',
  Disguised: 'DSG',
  Sentinels: 'SEN',
  Dignitas: 'DIG',
  'Maryville University': 'MU',
  'Cupid Esports': 'CUP',
  Fuego: 'FUE',
  'Zeu5 Esports': 'ZEU',
  'Gen.G Esports': 'GEN',
  'Hanwha Life Esports': 'HLE',
  'Dplus KIA': 'DK',
  'KT Rolster': 'KT',
  'NONGSHIM RED FORCE': 'NS',
  'DN FREECS': 'DNF',
  'Movistar KOI': 'MKOI',
  'Team Vitality': 'VIT',
};

export function shortTeamTag(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'TEAM';
  if (TEAM_SHORT_TAGS[cleaned]) return TEAM_SHORT_TAGS[cleaned];
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 4).toUpperCase();
  if (words[0].length <= 4 && words[0] === words[0].toUpperCase()) return words[0];
  return words.slice(0, 3).map((w) => w[0]).join('').toUpperCase();
}

const COMPACT_TEAM_NAMES: Record<string, string> = {
  'Team Liquid Alienware': 'Liquid',
  'Team Liquid': 'Liquid',
  'Cloud9 Kia': 'Cloud9',
  'Shopify Rebellion': 'Shopify',
  'Maryville University': 'Maryville',
  'Hanwha Life Esports': 'Hanwha Life',
  'NONGSHIM RED FORCE': 'Nongshim',
};

export function compactTeamName(name: string): string {
  const cleaned = name.trim();
  return COMPACT_TEAM_NAMES[cleaned] ?? cleaned;
}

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

export function formatWalkTime(distanceUnits: number): string {
  const sec = Math.max(1, Math.round(distanceUnits / 390));
  return `~${sec}s away`;
}

export function formatWalkTimeShort(distanceUnits: number): string {
  const sec = Math.max(1, Math.round(distanceUnits / 390));
  return `~${sec}s`;
}

export function buildPlainEnglishVerdict(clip: TurningPointClip, gaps: PitSetupGap[] | null): string {
  const gainer = compactTeamName(clip.gainingTeamName);
  const breaker = compactTeamName(clip.breakingTeamName);
  const swing = formatGoldShort(Math.abs(clip.goldSwingBreaking)).replace(/^\+/, '');
  const pit = clip.geoMeta.focusPit;

  if (pit && clip.geoMeta.blueSetupCount != null && clip.geoMeta.redSetupCount != null) {
    const pitLabel = pit === 'BARON' ? 'Baron' : 'Dragon';
    const bCnt = clip.breakingSide === 'blue' ? clip.geoMeta.blueSetupCount : clip.geoMeta.redSetupCount;
    const gCnt = clip.breakingSide === 'blue' ? clip.geoMeta.redSetupCount : clip.geoMeta.blueSetupCount;
    const deadJgl = gaps?.find((g) => !g.alive && g.role === 'JGL');
    if (deadJgl) {
      return `${gainer} took ${pitLabel} ${gCnt}v${bCnt} while ${breaker}'s jungler ${deadJgl.champion} was dead (no Smite), swinging ${swing}.`;
    }
    const lateAlive = (gaps ?? []).filter((g) => g.alive).slice(0, 2);
    if (gCnt > bCnt && lateAlive.length > 0) {
      const who = lateAlive.map((g) => `${g.champion} (${formatWalkTime(g.distanceToPit)})`).join(' & ');
      return `${gainer} controlled ${pitLabel} ${gCnt}v${bCnt} early — ${breaker}'s ${who} arrived too late.`;
    }
    return `${gainer} won the ${pitLabel} setup (${gCnt}v${bCnt}) for a ${swing} swing over ${breaker}.`;
  }

  if (clip.geoMeta.isolatedAt) {
    const lane = clip.geoMeta.laneSide ?? (clip.geoMeta.isolatedAt[0] < clip.geoMeta.isolatedAt[1] ? 'TOP' : 'BOT');
    const walkNote = clip.geoMeta.nearestAllyDist != null
      ? ` — nearest teammate was ${formatWalkTime(clip.geoMeta.nearestAllyDist)}`
      : '';
    return `${breaker} got caught isolated on ${lane.toLowerCase()} lane${walkNote}, letting ${gainer} snowball ${swing}.`;
  }

  if (clip.geoMeta.towersFallen) {
    return `${gainer} converted ${clip.eventSummary || `${clip.geoMeta.towersFallen} towers`} into a ${swing} swing against ${breaker}.`;
  }

  const verb = clip.leadFlip ? 'flipped the lead' : 'extended the gap';
  return `${gainer} ${verb} by ${swing} via ${clip.eventSummary || 'a mid/late teamfight'} against ${breaker}.`;
}
