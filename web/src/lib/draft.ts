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

export function getSeriesLocks(
  focus: TeamProfile,
  home: TeamProfile | undefined,
  manual: string[],
  game: number,
  simulate: boolean,
) {
  const pool = [focus, home].flatMap((team) => team?.topChampions.slice(0, 10).map((row) => row.champion) ?? []);
  const simulated = simulate
    ? [...new Set(pool)].slice(0, Math.max(0, game - 1) * 4).filter((name) => !manual.includes(name))
    : [];
  return { simulated, effective: [...manual, ...simulated] };
}