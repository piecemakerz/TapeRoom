import { summarizePitSetup } from './breakLift';
import { dedupeObjectiveEvents } from './filmRoom';
import { shortTeamTag } from './riftTelemetry';
import type { ClipFrame, Side, TurningPointClip } from '../types';

export interface LeadChange {
  time: number;
  side: Side;
}

// A touch is not a transfer. A tied interval ends at its last zero sample.
export function findLeadChanges(frames: ClipFrame[]): LeadChange[] {
  const changes: LeadChange[] = [];
  let lastLeader = 0;
  let previous: ClipFrame | undefined;
  for (const frame of frames) {
    const diff = frame.bg - frame.rg;
    if (diff !== 0) {
      if (previous && lastLeader && Math.sign(diff) !== lastLeader) {
        const before = Math.abs(previous.bg - previous.rg);
        const time = previous.t + (frame.t - previous.t) * before / (before + Math.abs(diff));
        changes.push({ time, side: diff > 0 ? 'blue' : 'red' });
      }
      lastLeader = Math.sign(diff);
    }
    previous = frame;
  }
  return changes;
}

export function replayMoments(clip: TurningPointClip) {
  const inRange = (time: number) => time >= clip.startSec && time <= clip.endSec;
  const changes = clip.leadFlip ? findLeadChanges(clip.frames).filter(({ time }) => inRange(time)) : [];
  const events = dedupeObjectiveEvents(clip.events.filter(({ t }) => inRange(t)));
  const setupTime = summarizePitSetup(clip) && inRange(clip.inflectionSec - 15) ? clip.inflectionSec - 15 : null;
  const objectiveBeats = events
    .filter(({ kind }) => ['BARON', 'DRAGON', 'ELDER_DRAGON'].includes(kind))
    .map(({ t, kind }) => ({ time: t, label: kind === 'ELDER_DRAGON' ? 'Elder' : kind === 'BARON' ? 'Baron' : 'Dragon' }));
  const catchEvent = !clip.geoMeta?.focusPit && clip.geoMeta?.isolatedAt
    ? events.find((ev) => ev.kind === 'KILL' && ev.t >= clip.inflectionSec - 5 && ev.side !== clip.breakingSide) ??
      events.find((ev) => ev.kind === 'KILL' && ev.t >= clip.inflectionSec - 5)
    : undefined;
  const catchTime = catchEvent ? catchEvent.t : null;
  const nonPitBeats: { time: number; label: string }[] = [];
  if (objectiveBeats.length === 0) {
    if (catchTime != null) {
      nonPitBeats.push({ time: catchTime, label: 'Catch' });
    } else if (changes.length <= 1) {
      const firstKill = events.find((ev) => ev.kind === 'KILL' && ev.t >= clip.inflectionSec - 5 && ev.t !== clip.inflectionSec);
      const firstTower = events.find((ev) => ev.kind === 'TOWER' && ev.t >= clip.inflectionSec && ev.t !== clip.inflectionSec);
      if (firstKill) nonPitBeats.push({ time: firstKill.t, label: 'Pick' });
      if (firstTower) nonPitBeats.push({ time: firstTower.t, label: 'Tower' });
    }
  }
  const blueTag = shortTeamTag(clip.blueTeam?.name ?? 'Blue');
  const redTag = shortTeamTag(clip.redTeam?.name ?? 'Red');
  const beats = [
    ...(setupTime != null ? [{ time: setupTime, label: 'Setup −15s' }] : []),
    { time: clip.inflectionSec, label: 'Break' },
    ...objectiveBeats,
    ...nonPitBeats,
    ...changes.map(({ time, side }) => ({ time, label: `Flip → ${side === 'blue' ? blueTag : redTag}` })),
    { time: clip.endSec, label: 'End' },
  ].filter(({ time }) => inRange(time)).sort((a, b) => a.time - b.time);
  return {
    changes, events, setupTime, catchTime,
    beats: beats.filter((beat, index) => beats.findIndex((b) => b.time === beat.time && b.label === beat.label) === index),
  };
}

export function activeLeadChange(changes: LeadChange[], now: number) {
  return changes.filter(({ time }) => time <= now && now - time < 2.5).at(-1);
}

export function findGoldZeroCrossings(frames: ClipFrame[]): number[] {
  const crossings: number[] = [];
  let previous: { t: number; diff: number } | null = null;
  let wasZero = false;

  for (const frame of frames) {
    const diff = frame.bg - frame.rg;
    if (diff === 0) {
      if (!wasZero) crossings.push(frame.t);
      previous = null;
      wasZero = true;
      continue;
    }

    wasZero = false;
    if (previous && Math.sign(previous.diff) !== Math.sign(diff)) {
      const progress = Math.abs(previous.diff) / (Math.abs(previous.diff) + Math.abs(diff));
      crossings.push(previous.t + (frame.t - previous.t) * progress);
    }
    previous = { t: frame.t, diff };
  }

  return crossings;
}

export function timelineXAt(
  time: number,
  start: number,
  end: number,
  width: number,
  padding: number,
): number {
  if (width <= 0) return 0;
  const inset = Math.max(0, Math.min(width / 2, padding));
  if (end <= start || width <= inset * 2) return width / 2;
  const progress = Math.max(0, Math.min(1, (time - start) / (end - start)));
  return inset + progress * (width - inset * 2);
}

export function trailStrengthAt(sampleTime: number, currentTime: number, windowSec: number): number {
  if (windowSec <= 0 || sampleTime > currentTime) return 0;
  const age = currentTime - sampleTime;
  if (age >= windowSec) return 0;
  return Math.max(0, Math.min(1, 1 - age / windowSec));
}