import type { TurningPointClip } from '../types';

export interface ClipQuickFilters {
  teamId: string;
  leadFlipsOnly: boolean;
  breakType: string;
}

export interface LinkedFilmContext {
  clipId: string;
  breakingTeamId: string;
  breakingTeamName: string;
  breakLabel: string;
  inflectionSec: number;
  goldSwingBreaking: number;
}

export function filterTurningPointClips(
  clips: TurningPointClip[],
  filters: ClipQuickFilters,
): TurningPointClip[] {
  return clips.filter((clip) => {
    const matchesTeam =
      filters.teamId === 'ALL' ||
      clip.blueTeam.id === filters.teamId ||
      clip.redTeam.id === filters.teamId;
    const matchesLeadFlip = !filters.leadFlipsOnly || clip.leadFlip;
    const matchesBreakType = filters.breakType === 'ALL' || clip.breakType === filters.breakType;
    return matchesTeam && matchesLeadFlip && matchesBreakType;
  });
}

export function getObjectiveSeekTime(eventTime: number, clipStart: number, clipEnd: number): number {
  return Math.max(clipStart, Math.min(clipEnd, eventTime - 2));
}

export function getLinkedFilmContext(
  clip: TurningPointClip | undefined,
  selectedTeamId: string,
): LinkedFilmContext | null {
  if (!clip || clip.breakingTeamId !== selectedTeamId) return null;
  return {
    clipId: clip.clipId,
    breakingTeamId: clip.breakingTeamId,
    breakingTeamName: clip.breakingTeamName,
    breakLabel: clip.breakLabel,
    inflectionSec: clip.inflectionSec,
    goldSwingBreaking: clip.goldSwingBreaking,
  };
}