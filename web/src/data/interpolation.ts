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

export interface TargetBanCandidate extends TeamChampionStat {
  breakCaused: number;
  breakSuffered: number;
  breakTag?: string;
}

export interface RolePoolSlot {
  player: string;
  champions: { champion: string; picks: number; winRatePct: number }[];
  totalRemaining: number;
  provenRemaining: number;
  pinchLevel: 'pinch' | 'thin' | 'deep';
}

export interface FearlessPlanResult {
  targetBans: TargetBanCandidate[];
  exploitPicks: TargetBanCandidate[];
  activeBreakShort?: string;
  hasBreakEvidence: boolean;
  pinchBasis: string;
  c9PicksByRole: Record<Role, RolePoolSlot>;
  opponentPicksByRole: Record<Role, RolePoolSlot>;
  pinchRoles: Role[];
  lockedCount: number;
  deniedOpponentPicks: number;
}

const ALL_ROLES: Role[] = ['TOP', 'JGL', 'MID', 'BOT', 'SUP'];

const BREAK_TAG_NOUN: Record<string, string> = {
  BARON_SETUP_COLLAPSE: 'Baron',
  DRAGON_SOUL_THROW: 'Dragon',
  SIDE_LANE_OVEREXTENSION: 'Side-lane',
  TOWER_TEMPO_COLLAPSE: 'Tower',
  MID_GAME_SKIRMISH_FLIP: 'Fight',
};

function comfortRuleForTeam(profile: TeamProfile | undefined): {
  label: string;
  matches: (champ: { picks: number; winRatePct: number }) => boolean;
} {
  if (!profile || (profile.games >= 15 && profile.winRatePct >= 40)) {
    return {
      label: 'winning comfort (≥3g & ≥50% WR)',
      matches: (c) => c.picks >= 3 && c.winRatePct >= 50,
    };
  }
  if (profile.games >= 15) {
    return {
      label: 'active pool (≥3g · low-WR team)',
      matches: (c) => c.picks >= 3,
    };
  }
  if (profile.games >= 8) {
    return {
      label: 'played pool (≥2g · small sample)',
      matches: (c) => c.picks >= 2,
    };
  }
  return {
    label: 'played pool (≥1g · small sample)',
    matches: (c) => c.picks >= 1,
  };
}

function buildRolePoolMap(
  profile: TeamProfile | undefined,
  lockedChampions: Set<string>,
  fallbackName: string,
): Record<Role, RolePoolSlot> {
  const byRole = {} as Record<Role, RolePoolSlot>;
  const rule = comfortRuleForTeam(profile);
  for (const role of ALL_ROLES) {
    const pool = profile?.rosterPools.find((rp) => rp.role === role);
    if (!pool) {
      byRole[role] = {
        player: fallbackName,
        champions: [],
        totalRemaining: 0,
        provenRemaining: 0,
        pinchLevel: 'pinch',
      };
      continue;
    }
    const unlocked = pool.champions.filter((c) => !lockedChampions.has(c.champion));
    const provenRemaining = unlocked.filter(rule.matches).length;
    const pinchLevel: RolePoolSlot['pinchLevel'] =
      provenRemaining <= 2 ? 'pinch' : provenRemaining === 3 ? 'thin' : 'deep';
    byRole[role] = {
      player: pool.name,
      champions: unlocked
        .slice(0, 4)
        .map((c) => ({ champion: c.champion, picks: c.picks, winRatePct: c.winRatePct })),
      totalRemaining: unlocked.length,
      provenRemaining,
      pinchLevel,
    };
  }
  return byRole;
}

export function computeFearlessPlan(
  opponent: TeamProfile,
  c9Profile: TeamProfile | undefined,
  lockedChampions: Set<string>,
  activeBreakType?: string,
): FearlessPlanResult {
  const availableOppChamps = opponent.topChampions.filter((c) => !lockedChampions.has(c.champion));
  const deniedOpponentPicks = opponent.topChampions
    .filter((c) => lockedChampions.has(c.champion))
    .reduce((acc, c) => acc + c.picks, 0);

  const activeBreakShort = activeBreakType
    ? opponent.breakBreakdown.find((b) => b.breakType === activeBreakType)?.short ??
      BREAK_TAG_NOUN[activeBreakType]
    : undefined;
  const breakNoun = activeBreakType ? BREAK_TAG_NOUN[activeBreakType] ?? activeBreakShort : undefined;

  const enriched: TargetBanCandidate[] = availableOppChamps.map((c) => {
    const ctx = activeBreakType ? c.breakContexts?.[activeBreakType] : undefined;
    const breakCaused = ctx?.caused ?? 0;
    const breakSuffered = ctx?.suffered ?? 0;
    const breakTag = breakNoun && breakCaused > 0 ? `${breakCaused}× ${breakNoun} enabler` : undefined;
    return { ...c, breakCaused, breakSuffered, breakTag };
  });

  // Rank target bans by winning threat + bans against + enabler co-occurrence (never boost suffered breaks)
  const threatScore = (c: TargetBanCandidate) => {
    const wrAdj = c.winRatePct >= 55 ? 4 : c.winRatePct < 35 ? -6 : c.winRatePct < 45 ? -2 : 0;
    return (
      c.wins * 3.0 +
      c.picks * 0.6 +
      c.bansAgainst * 1.5 +
      wrAdj +
      c.breakCaused * 2.5 -
      c.breakSuffered * 0.4
    );
  };

  const targetBans = [...enriched]
    .sort((a, b) => threatScore(b) - threatScore(a))
    .slice(0, 6);

  const banNames = new Set(targetBans.map((b) => b.champion));
  const exploitPicks: TargetBanCandidate[] = enriched
    .filter(
      (c) =>
        !banNames.has(c.champion) &&
        c.picks >= 3 &&
        ((c.winRatePct < 45 && c.bansAgainst <= 8) ||
          (c.breakSuffered >= 3 && c.breakSuffered > c.breakCaused && c.winRatePct <= 55)),
    )
    .sort(
      (a, b) =>
        b.breakSuffered * 3 +
        (50 - b.winRatePct) * 0.25 +
        b.picks * 0.5 -
        (a.breakSuffered * 3 + (50 - a.winRatePct) * 0.25 + a.picks * 0.5),
    )
    .slice(0, 2)
    .map((c) => ({
      ...c,
      breakTag:
        breakNoun && c.breakSuffered >= 2
          ? `${c.breakSuffered}× ${breakNoun} breaks`
          : `${c.winRatePct}% WR`,
    }));

  const hasBreakEvidence = targetBans.some((b) => Boolean(b.breakTag));
  const c9PicksByRole = buildRolePoolMap(c9Profile, lockedChampions, 'C9 Roster');
  const opponentPicksByRole = buildRolePoolMap(opponent, lockedChampions, opponent.name);
  const pinchRoles = ALL_ROLES.filter((role) => opponentPicksByRole[role].pinchLevel === 'pinch');
  const pinchBasis = comfortRuleForTeam(opponent).label;

  return {
    targetBans,
    exploitPicks,
    activeBreakShort,
    hasBreakEvidence,
    pinchBasis,
    c9PicksByRole,
    opponentPicksByRole,
    pinchRoles,
    lockedCount: lockedChampions.size,
    deniedOpponentPicks,
  };
}
