import type { ClipEvent, TurningPointClip } from '../types';

export interface ClipQuickFilters {
  teamId: string;
  leadFlipsOnly: boolean;
  breakType: string;
}

export interface LinkedFilmContext {
  clipId: string;
  breakingTeamId: string;
  breakingTeamName: string;
  event: string;
  gameNumber: number;
  headline: string;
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

export function getFocusedClips(clips: TurningPointClip[], breakingTeamId: string): TurningPointClip[] {
  return clips.filter((clip) => clip.breakingTeamId === breakingTeamId);
}

export function selectFocusClip(
  clips: TurningPointClip[],
  breakingTeamId: string,
  selectedClipId: string,
): TurningPointClip | null {
  return (
    clips.find((clip) => clip.clipId === selectedClipId && clip.breakingTeamId === breakingTeamId) ??
    clips.find((clip) => clip.breakingTeamId === breakingTeamId) ??
    null
  );
}

export function shouldResetChampionLocks(currentTeamId: string, nextTeamId: string): boolean {
  return currentTeamId !== nextTeamId;
}

export function dedupeObjectiveEvents(events: ClipEvent[]): ClipEvent[] {
  const elderTimes = events.filter((event) => event.kind === 'ELDER_DRAGON').map((event) => event.t);
  return events.filter(
    (event) =>
      event.kind !== 'DRAGON' || !elderTimes.some((elderTime) => Math.abs(elderTime - event.t) <= 3),
  );
}

export function getTimelineSeekTime(
  pointerOffsetX: number,
  trackWidth: number,
  clipStart: number,
  clipEnd: number,
  padding = 12,
): number {
  if (trackWidth <= 0 || clipEnd <= clipStart) return clipStart;
  const usableWidth = Math.max(0, trackWidth - padding * 2);
  if (usableWidth === 0) return clipStart;
  const progress = Math.max(0, Math.min(1, (pointerOffsetX - padding) / usableWidth));
  return clipStart + progress * (clipEnd - clipStart);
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
    event: clip.event,
    gameNumber: clip.gameNumber,
    headline: clip.headline,
    breakLabel: clip.breakLabel,
    inflectionSec: clip.inflectionSec,
    goldSwingBreaking: clip.goldSwingBreaking,
  };
}