import type { ClipFrame, Role, TeamChampionStat, TeamProfile } from '../types';

export const MAP_SIZE = 600;
export const BARON_COORDS = { x: 4936, y: 10388 };
export const DRAGON_COORDS = { x: 9956, y: 4542 };

export interface InterpolatedPlayer {
  id: string;
  side: 'blue' | 'red';
  x: number;
  y: number;
  alive: boolean;
  kills: number;
  deaths: number;
}

export interface InterpolatedState {
  t: number;
  blueGold: number;
  redGold: number;
  goldDiffBlue: number;
  blueVision: number | null;
  redVision: number | null;
  blueForward: number | null;
  redForward: number | null;
  players: InterpolatedPlayer[];
}

export function projectRift(x: number, y: number): { sx: number; sy: number } {
  const nx = Math.max(0, Math.min(1, x / 15000));
  const ny = Math.max(0, Math.min(1, (y + 300) / 15000));
  return {
    sx: nx * MAP_SIZE,
    sy: (1 - ny) * MAP_SIZE,
  };
}

export function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function formatGoldShort(val: number): string {
  const sign = val > 0 ? '+' : val < 0 ? '-' : '';
  const abs = Math.abs(val);
  if (abs >= 1000) {
    return `${sign}${(abs / 1000).toFixed(1)}kG`;
  }
  return `${sign}${Math.round(abs)}G`;
}

export function interpolateFrame(frames: ClipFrame[], t: number): InterpolatedState {
  if (frames.length === 0) {
    return {
      t,
      blueGold: 0,
      redGold: 0,
      goldDiffBlue: 0,
      blueVision: null,
      redVision: null,
      blueForward: null,
      redForward: null,
      players: [],
    };
  }
  if (t <= frames[0].t || frames.length === 1) {
    const f = frames[0];
    return {
      t,
      blueGold: f.bg,
      redGold: f.rg,
      goldDiffBlue: f.bg - f.rg,
      blueVision: f.bv,
      redVision: f.rv,
      blueForward: f.bf,
      redForward: f.rf,
      players: f.p.map(([id, sc, x, y, alive, kills, deaths]) => ({
        id,
        side: sc === 'b' ? 'blue' : 'red',
        x,
        y,
        alive: alive === 1,
        kills,
        deaths,
      })),
    };
  }
  const last = frames[frames.length - 1];
  if (t >= last.t) {
    return {
      t,
      blueGold: last.bg,
      redGold: last.rg,
      goldDiffBlue: last.bg - last.rg,
      blueVision: last.bv,
      redVision: last.rv,
      blueForward: last.bf,
      redForward: last.rf,
      players: last.p.map(([id, sc, x, y, alive, kills, deaths]) => ({
        id,
        side: sc === 'b' ? 'blue' : 'red',
        x,
        y,
        alive: alive === 1,
        kills,
        deaths,
      })),
    };
  }

  let idx = 0;
  for (let i = 0; i < frames.length - 1; i++) {
    if (frames[i].t <= t && t <= frames[i + 1].t) {
      idx = i;
      break;
    }
  }
  const a = frames[idx];
  const b = frames[idx + 1];
  const span = Math.max(0.001, b.t - a.t);
  const alpha = Math.max(0, Math.min(1, (t - a.t) / span));

  const mapB = new Map(b.p.map((entry) => [entry[0], entry]));
  const players: InterpolatedPlayer[] = a.p.map(([id, sc, ax, ay, aAlive, aKills, aDeaths]) => {
    const bp = mapB.get(id);
    if (!bp) {
      return { id, side: sc === 'b' ? 'blue' : 'red', x: ax, y: ay, alive: aAlive === 1, kills: aKills, deaths: aDeaths };
    }
    const bx = bp[2];
    const by = bp[3];
    // Avoid interpolating across a base recall/respawn teleport (> 5500 units in 1 step)
    const teleport = Math.hypot(bx - ax, by - ay) > 5500;
    const x = teleport ? (alpha < 0.5 ? ax : bx) : ax + (bx - ax) * alpha;
    const y = teleport ? (alpha < 0.5 ? ay : by) : ay + (by - ay) * alpha;
    return {
      id,
      side: sc === 'b' ? 'blue' : 'red',
      x,
      y,
      alive: (alpha < 0.5 ? aAlive : bp[4]) === 1,
      kills: alpha < 0.5 ? aKills : bp[5],
      deaths: alpha < 0.5 ? aDeaths : bp[6],
    };
  });

  const blueGold = Math.round(a.bg + (b.bg - a.bg) * alpha);
  const redGold = Math.round(a.rg + (b.rg - a.rg) * alpha);

  return {
    t,
    blueGold,
    redGold,
    goldDiffBlue: blueGold - redGold,
    blueVision: b.bv ?? a.bv,
    redVision: b.rv ?? a.rv,
    blueForward: b.bf ?? a.bf,
    redForward: b.rf ?? a.rf,
    players,
  };
}

export function getPlayerTrails(
  frames: ClipFrame[],
  t: number,
  windowSec = 14,
): Map<string, { side: 'blue' | 'red'; points: { sx: number; sy: number; t: number }[] }> {
  const trails = new Map<string, { side: 'blue' | 'red'; points: { sx: number; sy: number; t: number }[] }>();
  const minT = t - windowSec;
  for (const fr of frames) {
    if (fr.t < minT) continue;
    if (fr.t > t) break;
    const present = new Set<string>();
    for (const [id, sc, x, y, alive] of fr.p) {
      present.add(id);
      if (alive !== 1) {
        trails.delete(id);
        continue;
      }
      let entry = trails.get(id);
      if (!entry) {
        entry = { side: sc === 'b' ? 'blue' : 'red', points: [] };
        trails.set(id, entry);
      }
      const pt = { ...projectRift(x, y), t: fr.t };
      const prev = entry.points[entry.points.length - 1];
      // Reset trail if player teleported/recalled
      if (prev && Math.hypot(pt.sx - prev.sx, pt.sy - prev.sy) > 160) {
        entry.points = [pt];
      } else {
        entry.points.push(pt);
      }
    }
    for (const id of trails.keys()) {
      if (!present.has(id)) trails.delete(id);
    }
  }
  return trails;
}

export interface FearlessPlanResult {
  targetBans: TeamChampionStat[];
  c9PicksByRole: Record<Role, { player: string; champions: { champion: string; picks: number; winRatePct: number }[] }>;
  lockedCount: number;
  deniedOpponentPicks: number;
}

const ALL_ROLES: Role[] = ['TOP', 'JGL', 'MID', 'BOT', 'SUP'];

export function computeFearlessPlan(
  opponent: TeamProfile,
  c9Profile: TeamProfile | undefined,
  lockedChampions: Set<string>,
): FearlessPlanResult {
  const availableOppChamps = opponent.topChampions.filter((c) => !lockedChampions.has(c.champion));
  const deniedOpponentPicks = opponent.topChampions
    .filter((c) => lockedChampions.has(c.champion))
    .reduce((acc, c) => acc + c.picks, 0);

  // Rank target bans by combination of picks + winRate + bansAgainst
  const targetBans = [...availableOppChamps]
    .sort((a, b) => {
      const scoreA = a.picks * 2.2 + a.bansAgainst * 1.4 + (a.winRatePct >= 55 ? 4 : 0);
      const scoreB = b.picks * 2.2 + b.bansAgainst * 1.4 + (b.winRatePct >= 55 ? 4 : 0);
      return scoreB - scoreA;
    })
    .slice(0, 6);

  const c9PicksByRole = {} as FearlessPlanResult['c9PicksByRole'];
  for (const role of ALL_ROLES) {
    const pool = c9Profile?.rosterPools.find((rp) => rp.role === role);
    if (!pool) {
      c9PicksByRole[role] = { player: 'C9 Roster', champions: [] };
      continue;
    }
    const avail = pool.champions
      .filter((c) => !lockedChampions.has(c.champion))
      .slice(0, 4)
      .map((c) => ({ champion: c.champion, picks: c.picks, winRatePct: c.winRatePct }));
    c9PicksByRole[role] = { player: pool.name, champions: avail };
  }

  return {
    targetBans,
    c9PicksByRole,
    lockedCount: lockedChampions.size,
    deniedOpponentPicks,
  };
}
