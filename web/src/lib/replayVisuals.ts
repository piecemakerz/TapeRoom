import { summarizePitSetup } from './breakLift';
import { dedupeObjectiveEvents } from './filmRoom';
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
  const beats = [
    ...(setupTime != null ? [{ time: setupTime, label: 'Setup −15s' }] : []),
    { time: clip.inflectionSec, label: 'Break' },
    ...events.filter(({ kind }) => ['BARON', 'DRAGON', 'ELDER_DRAGON'].includes(kind))
      .map(({ t, kind }) => ({ time: t, label: kind === 'ELDER_DRAGON' ? 'Elder' : kind === 'BARON' ? 'Baron' : 'Dragon' })),
    ...changes.map(({ time, side }) => ({ time, label: side === 'blue' ? 'Flip → Blue' : 'Flip → Red' })),
    { time: clip.endSec, label: 'End' },
  ].filter(({ time }) => inRange(time)).sort((a, b) => a.time - b.time);
  return {
    changes, events, setupTime,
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