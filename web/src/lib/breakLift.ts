import type { BreakBreakdown, TurningPointClip } from '../types';

export interface PitSetupSummary {
  focusPit: 'BARON' | 'DRAGON';
  teamCount: number;
  oppCount: number;
  delta: number;
  outnumbered: boolean;
}

export function computeLiftPp(teamSharePct: number, leagueSharePct: number): number {
  return Math.round((teamSharePct - leagueSharePct) * 10) / 10;
}

export function formatLiftPp(liftPp: number): string {
  const sign = liftPp > 0 ? '+' : '';
  return `${sign}${liftPp.toFixed(1)}pp vs avg`;
}

export function pickTopLiftBreak(breakdown: BreakBreakdown[]): BreakBreakdown | null {
  return (
    [...breakdown]
      .filter((row) => row.liftPp !== undefined)
      .sort((a, b) => (b.liftPp ?? 0) - (a.liftPp ?? 0) || b.count - a.count || a.breakType.localeCompare(b.breakType))[0] ??
    null
  );
}

export function timingWindowForSec(seconds: number): '14-22m' | '22-32m' | '32m+' {
  if (seconds < 1320) return '14-22m';
  if (seconds < 1920) return '22-32m';
  return '32m+';
}

export function summarizePitSetup(clip: TurningPointClip): PitSetupSummary | null {
  const { focusPit, blueSetupCount, redSetupCount } = clip.geoMeta;
  if (
    (focusPit !== 'BARON' && focusPit !== 'DRAGON') ||
    blueSetupCount === undefined ||
    redSetupCount === undefined
  ) {
    return null;
  }

  const teamCount = clip.breakingSide === 'blue' ? blueSetupCount : redSetupCount;
  const oppCount = clip.breakingSide === 'blue' ? redSetupCount : blueSetupCount;
  return {
    focusPit,
    teamCount,
    oppCount,
    delta: teamCount - oppCount,
    outnumbered: teamCount < oppCount,
  };
}