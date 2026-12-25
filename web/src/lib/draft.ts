import type { TeamProfile } from '../types';

export const BAN_BASIS = 'Ranked by 2026 wins, bans against, and win rate — not this clip.';

export function formatBanBasis(activeBreakShort?: string, hasBreakEvidence?: boolean): string {
  if (hasBreakEvidence && activeBreakShort) {
    return `Ranked by 2026 wins, bans, WR + ${activeBreakShort} enabler co-occurrence (descriptive, not single-clip causality).`;
  }
  return BAN_BASIS;
}

export function getHomeProfile(teams: TeamProfile[]) {
  return teams.find((team) => team.name === 'Cloud9 Kia') ?? teams.find((team) => team.name === 'Cloud9');
}

export interface GameLockEntry {
  champion: string;
  game: number;
}

export type LocksByGame = Record<number, string[]>;

export function getActiveGameLocks(locksByGame: LocksByGame, seriesGame: number): GameLockEntry[] {
  const seen = new Set<string>();
  const entries: GameLockEntry[] = [];
  for (let g = 1; g <= seriesGame; g += 1) {
    for (const champion of locksByGame[g] ?? []) {
      if (!seen.has(champion)) {
        seen.add(champion);
        entries.push({ champion, game: g });
      }
    }
  }
  return entries;
}

export function toggleGameLock(locksByGame: LocksByGame, champion: string, seriesGame: number): LocksByGame {
  const next: LocksByGame = {};
  let removed = false;
  for (const [key, list] of Object.entries(locksByGame)) {
    const gameNum = Number(key);
    if (gameNum <= seriesGame && list.includes(champion)) {
      removed = true;
      const filtered = list.filter((c) => c !== champion);
      if (filtered.length > 0) next[gameNum] = filtered;
    } else if (list.length > 0) {
      next[gameNum] = [...list];
    }
  }
  if (!removed) {
    next[seriesGame] = [...(next[seriesGame] ?? []), champion];
  }
  return next;
}

export function trimLocksForSeriesLength(locksByGame: LocksByGame, length: 3 | 5): LocksByGame {
  const next: LocksByGame = {};
  for (const [key, list] of Object.entries(locksByGame)) {
    const gameNum = Number(key);
    if (gameNum >= 1 && gameNum <= length && list.length > 0) {
      next[gameNum] = [...list];
    }
  }
  return next;
}

export function collectSelectableChampions(
  opponent: TeamProfile,
  home: TeamProfile | undefined,
  lockedChampions: Set<string>,
): string[] {
  const names = new Set<string>();
  for (const team of [opponent, home]) {
    if (!team) continue;
    for (const c of team.topChampions) names.add(c.champion);
    for (const rp of team.rosterPools) {
      for (const c of rp.champions) names.add(c.champion);
    }
  }
  return [...names].filter((name) => !lockedChampions.has(name)).sort((a, b) => a.localeCompare(b));
}

const ROLE_ORDER = ['TOP', 'JGL', 'MID', 'BOT', 'SUP'] as const;

export function getSeriesLocks(
  focus: TeamProfile,
  home: TeamProfile | undefined,
  manual: string[],
  game: number,
  simulate: boolean,
) {
  const limit = Math.max(0, game - 1) * 4;
  if (!simulate || limit === 0) {
    return { simulated: [] as string[], effective: [...manual] };
  }

  const manualSet = new Set(manual);
  const picked = new Set<string>(manual);
  const simulated: string[] = [];
  const teams = home && home.teamId !== focus.teamId ? [focus, home] : [focus];

  const tryAdd = (champion: string | undefined): boolean => {
    if (!champion || picked.has(champion) || simulated.length >= limit) return false;
    picked.add(champion);
    simulated.push(champion);
    return true;
  };

  // Pass 1: Role-balanced round-robin across prior games (alternating opponent and Cloud9 across TOP->SUP)
  for (let depth = 0; depth < 6 && simulated.length < limit; depth += 1) {
    let progressed = false;
    for (const role of ROLE_ORDER) {
      for (const team of teams) {
        if (simulated.length >= limit) break;
        const slot = team.rosterPools.find((rp) => rp.role === role);
        const candidate = slot?.champions.find((c) => !picked.has(c.champion))?.champion;
        if (tryAdd(candidate)) progressed = true;
      }
    }
    if (!progressed) break;
  }

  // Pass 2: Interleaved topChampions fallback when rosterPools are empty or sparse
  const maxTop = Math.max(...teams.map((t) => t.topChampions.length), 0);
  for (let idx = 0; idx < maxTop && simulated.length < limit; idx += 1) {
    for (const team of teams) {
      if (simulated.length >= limit) break;
      tryAdd(team.topChampions[idx]?.champion);
    }
  }

  const finalSimulated = simulated.filter((name) => !manualSet.has(name));
  return { simulated: finalSimulated, effective: [...manual, ...finalSimulated] };
}