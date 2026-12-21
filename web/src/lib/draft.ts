import type { TeamProfile } from '../types';

export const BAN_BASIS = 'Ranked by historical picks, bans against and win rate, not this clip.';

export function formatBanBasis(activeBreakShort?: string, hasBreakEvidence?: boolean): string {
  if (hasBreakEvidence && activeBreakShort) {
    return `Ranked by 2026 picks, bans, WR + co-occurrence in ${activeBreakShort} breaks (descriptive, not single-clip causality).`;
  }
  return BAN_BASIS;
}

export function getHomeProfile(teams: TeamProfile[]) {
  return teams.find((team) => team.name === 'Cloud9 Kia') ?? teams.find((team) => team.name === 'Cloud9');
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