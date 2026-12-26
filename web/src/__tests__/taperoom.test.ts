import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BreakDiagnosis } from '../components/BreakDiagnosis';
import { CoachBriefActions } from '../components/CoachBriefActions';
import { ChampionMedallion, RadialGauge, RoleIcon, TeamHexCrest, championInitials } from '../components/EsportsIcons';
import { FearlessPlanner } from '../components/FearlessPlanner';
import { GoldScrubber } from '../components/GoldScrubber';
import { QuickGuideModal } from '../components/QuickGuideModal';
import { RiftCanvas } from '../components/RiftCanvas';
import { TeamBreakMap } from '../components/TeamBreakMap';
import { TitleScreen } from '../components/TitleScreen';
import {
  BARON_COORDS,
  MAP_SIZE,
  computeFearlessPlan,
  formatClock,
  formatGoldShort,
  getPlayerTrails,
  interpolateFrame,
  projectRift,
} from '../data/interpolation';
import { computeLiftPp, formatLiftPp, pickTopLiftBreak, summarizePitSetup, timingWindowForSec } from '../lib/breakLift';
import { createCoachBrief, selectOpponentEvidence } from '../lib/coachBrief';
import {
  collectSelectableChampions,
  getActiveGameLocks,
  getHomeProfile,
  getSeriesLocks,
  toggleGameLock,
  trimLocksForSeriesLength,
} from '../lib/draft';
import { buildUrlSearch, parseUrlState } from '../lib/urlState';
import {
  analyzePitSetupGaps,
  buildPlainEnglishVerdict,
  buildPlayerTelemetry,
  distanceToPit,
  formatPitSetupGaps,
  getLiveTelemetrySummary,
  getRecentPlayerTrail,
  nearestObjectivePit,
  shortTeamTag,
} from '../lib/riftTelemetry';
import {
  dedupeObjectiveEvents,
  filterTurningPointClips,
  getFocusedClips,
  getLinkedFilmContext,
  getObjectiveSeekTime,
  getTimelineSeekTime,
  selectFocusClip,
  shouldResetChampionLocks,
} from '../lib/filmRoom';
import { activeLeadChange, findGoldZeroCrossings, findLeadChanges, replayMoments, timelineXAt, trailStrengthAt } from '../lib/replayVisuals';
import type { FearlessPlanResult } from '../data/interpolation';
import type { BreakBreakdown, ClipFrame, TeamProfile, TurningPointClip } from '../types';

const makeUiProfile = (teamId: string, name: string): TeamProfile => ({
  teamId,
  name,
  isLcs2026: true,
  events: ['LCS Split 3'],
  recentDate: '2026-10-01',
  games: 20,
  wins: 10,
  winRatePct: 50,
  blueWinRatePct: 50,
  redWinRatePct: 50,
  lead15ConversionPct: null,
  lead15Sample: 0,
  deficit15ComebackPct: null,
  deficit15Sample: 0,
  avgBaronPowerPlay: 0,
  baronSample: 0,
  avgEndVision: null,
  avgForwardPct: null,
  avgPitSetupDelta: -1.3,
  avgPitSetupDeltaWhenGaining: 1.0,
  outnumberedBreakPct: 40,
  leagueOutnumberedBreakPct: 25,
  pitBreakSample: 4,
  pitGainSample: 3,
  totalBreaksAgainst: 4,
  totalBreaksCaused: 3,
  breakBreakdown: [{
    breakType: 'BARON_SETUP_COLLAPSE',
    label: 'Baron setup collapse',
    short: 'Baron collapse',
    count: 2,
    sharePct: 50,
    leagueSharePct: 30,
    liftPp: 20,
    avgGoldSwing: -4200,
    counterArchetype: 'Long-range engage denial',
    draftAction: 'Prioritize disengage and objective control.',
  }],
  timingBreakdown: [
    { window: '14-22m', count: 1, sharePct: 25 },
    { window: '22-32m', count: 2, sharePct: 50 },
    { window: '32m+', count: 1, sharePct: 25 },
  ],
  topChampions: [{ champion: 'Azir', role: 'MID', picks: 8, wins: 5, winRatePct: 62.5, bansAgainst: 4 }],
  rosterPools: [],
});

const makeUiClip = (): TurningPointClip => ({
  clipId: 'ui-break',
  seriesId: 'series-ui',
  gameId: 'game-ui',
  gameNumber: 2,
  event: 'LCS Split 3',
  stage: 'Playoffs',
  date: '2026-10-01',
  patch: '16.1',
  durationSec: 3600,
  startSec: 1800,
  inflectionSec: 1825,
  endSec: 1860,
  impactScore: 0.9,
  leadFlip: true,
  breakType: 'BARON_SETUP_COLLAPSE',
  breakLabel: 'Baron setup collapse',
  counterArchetype: 'Long-range engage denial',
  draftAction: 'Prioritize disengage and objective control.',
  headline: 'Lost Baron control before the fight',
  eventSummary: 'Baron setup',
  diagnosis: ['Red arrived outnumbered at the river.'],
  blueTeam: { id: 'blue-ui', name: 'Blue Harbor', won: true },
  redTeam: { id: 'rival-ui', name: 'Rival Five', won: false },
  breakingTeamId: 'rival-ui',
  breakingTeamName: 'Rival Five',
  breakingSide: 'red',
  gainingTeamId: 'blue-ui',
  gainingTeamName: 'Blue Harbor',
  gainingSide: 'blue',
  goldBeforeBreaking: 32000,
  goldAfterBreaking: 27000,
  goldSwingBreaking: -5000,
  geoMeta: { focusPit: 'BARON', blueSetupCount: 2, redSetupCount: 1 },
  roster: [{ id: 'r1', name: 'Ace', champion: 'Azir', role: 'MID', side: 'red' }],
  towers: [],
  frames: [{
    t: 1800,
    bg: 32000,
    rg: 35000,
    bv: 42,
    rv: 37,
    bf: 31,
    rf: 28,
    p: [['r1', 'r', 4936, 10388, 1, 2, 1]],
  }],
  events: [{
    t: 1830,
    kind: 'BARON',
    teamId: 'blue-ui',
    side: 'blue',
    actorId: 'b1',
    actorName: 'Blue Harbor',
    x: 4936,
    y: 10388,
  }],
});

describe('TapeRoom 2D replay interpolation & Fearless counter math', () => {
  it('projects Blue base to bottom-left and Red base to top-right', () => {
    const blue = projectRift(0, -300);
    const red = projectRift(15000, 14700);
    expect(blue.sx).toBeCloseTo(0);
    expect(blue.sy).toBeCloseTo(MAP_SIZE);
    expect(red.sx).toBeCloseTo(MAP_SIZE);
    expect(red.sy).toBeCloseTo(0);
  });

  it('interpolates player positions smoothly and guards against base recall teleports', () => {
    const frames: ClipFrame[] = [
      {
        t: 1000,
        bg: 30000,
        rg: 28000,
        bv: 120,
        rv: 110,
        bf: 32,
        rf: 24,
        p: [
          ['p1', 'b', 4000, 8000, 1, 2, 0],
          ['p2', 'r', 12000, 12000, 1, 1, 1],
        ],
      },
      {
        t: 1010,
        bg: 30500,
        rg: 31500,
        bv: 122,
        rv: 115,
        bf: 30,
        rf: 28,
        p: [
          ['p1', 'b', 5000, 9000, 1, 2, 0],
          // Teleported back to fountain (> 5500 units)
          ['p2', 'r', 1000, 1000, 1, 1, 1],
        ],
      },
    ];

    const mid = interpolateFrame(frames, 1005);
    expect(mid.blueGold).toBe(30250);
    expect(mid.redGold).toBe(29750);
    expect(mid.goldDiffBlue).toBe(500);
    expect(mid.players[0].x).toBeCloseTo(4500);
    expect(mid.players[0].y).toBeCloseTo(8500);
    // Recall teleport should snap instead of flying across the map
    expect(mid.players[1].x).toBe(1000);
  });

  it('resets movement trails on large teleports and formats telemetry cleanly', () => {
    const frames: ClipFrame[] = [
      { t: 100, bg: 1000, rg: 1000, bv: null, rv: null, bf: null, rf: null, p: [['p1', 'b', 1000, 1000, 1, 0, 0]] },
      { t: 105, bg: 1000, rg: 1000, bv: null, rv: null, bf: null, rf: null, p: [['p1', 'b', 12000, 12000, 1, 0, 0]] },
    ];
    const trails = getPlayerTrails(frames, 105, 14);
    expect(trails.get('p1')?.points.length).toBe(1);
    expect(trails.get('p1')?.points[0].t).toBe(105);
    expect(formatClock(1628)).toBe('27:08');
    expect(formatGoldShort(-4230)).toBe('-4.2kG');
  });

  it('recomputes Fearless target bans and C9 role pools when champions are burned', () => {
    const opp: TeamProfile = {
      teamId: 'opp-1',
      name: 'Rival Five',
      isLcs2026: true,
      events: ['LCS - Split 3 2026'],
      recentDate: '2026-10-01',
      games: 20,
      wins: 12,
      winRatePct: 60,
      blueWinRatePct: 65,
      redWinRatePct: 55,
      lead15ConversionPct: 75,
      lead15Sample: 8,
      deficit15ComebackPct: 25,
      deficit15Sample: 8,
      avgBaronPowerPlay: 2100,
      baronSample: 14,
      avgEndVision: 210,
      avgForwardPct: 31,
      totalBreaksAgainst: 10,
      totalBreaksCaused: 12,
      breakBreakdown: [],
      topChampions: [
        { champion: 'Azir', role: 'MID', picks: 8, wins: 6, winRatePct: 75, bansAgainst: 5 },
        { champion: 'Vi', role: 'JGL', picks: 7, wins: 5, winRatePct: 71.4, bansAgainst: 4 },
      ],
      rosterPools: [],
    };
    const c9: TeamProfile = {
      ...opp,
      teamId: 'c9-1',
      name: 'Cloud9 Kia',
      rosterPools: [
        {
          playerId: 'p-mid',
          name: 'Loki',
          role: 'MID',
          games: 10,
          champions: [
            { champion: 'Azir', picks: 5, wins: 4, winRatePct: 80 },
            { champion: 'Syndra', picks: 4, wins: 3, winRatePct: 75 },
          ],
        },
      ],
    };

    const plan = computeFearlessPlan(opp, c9, new Set(['Azir']));
    expect(plan.targetBans.map((b) => b.champion)).toEqual(['Vi']);
    expect(plan.c9PicksByRole.MID.champions.map((c) => c.champion)).toEqual(['Syndra']);
    expect(plan.lockedCount).toBe(1);
    expect(plan.deniedOpponentPicks).toBe(8);
  });

  it('weights target bans with active break co-occurrence and flags pinched opponent roles', () => {
    const opp: TeamProfile = {
      ...makeUiProfile('opp-2', 'Rival Five'),
      topChampions: [
        {
          champion: 'Orianna',
          role: 'MID',
          picks: 6,
          wins: 4,
          winRatePct: 66.7,
          bansAgainst: 2,
          breakContexts: { BARON_SETUP_COLLAPSE: { caused: 0, suffered: 0 } },
        },
        {
          champion: 'Skarner',
          role: 'JGL',
          picks: 5,
          wins: 4,
          winRatePct: 80,
          bansAgainst: 2,
          breakContexts: { BARON_SETUP_COLLAPSE: { caused: 4, suffered: 1 } },
        },
      ],
      rosterPools: [
        {
          playerId: 'p-top',
          name: 'TopPro',
          role: 'TOP',
          games: 15,
          champions: [
            { champion: 'Rumble', picks: 5, wins: 4, winRatePct: 80 },
            { champion: 'Gnar', picks: 4, wins: 3, winRatePct: 75 },
            { champion: 'Sion', picks: 3, wins: 2, winRatePct: 66.7 },
          ],
        },
      ],
    };

    const g1Plan = computeFearlessPlan(opp, undefined, new Set(), 'BARON_SETUP_COLLAPSE');
    expect(g1Plan.targetBans[0].champion).toBe('Skarner');
    expect(g1Plan.targetBans[0].breakTag).toBe('4× Baron enabler');
    expect(g1Plan.hasBreakEvidence).toBe(true);
    expect(g1Plan.opponentPicksByRole.TOP.provenRemaining).toBe(3);
    expect(g1Plan.opponentPicksByRole.TOP.pinchLevel).toBe('thin');

    const g2Plan = computeFearlessPlan(opp, undefined, new Set(['Rumble']), 'BARON_SETUP_COLLAPSE');
    expect(g2Plan.opponentPicksByRole.TOP.provenRemaining).toBe(2);
    expect(g2Plan.opponentPicksByRole.TOP.pinchLevel).toBe('pinch');
    expect(g2Plan.pinchRoles).toContain('TOP');
  });
});

describe('replay visual calculations', () => {
  const goldFrame = (t: number, diff: number): ClipFrame => ({
    t, bg: 10000 + diff, rg: 10000, bv: null, rv: null, bf: null, rf: null, p: [],
  });

  it('finds interpolated and exact gold zeroes without duplicating a zero plateau', () => {
    expect(findGoldZeroCrossings([
      goldFrame(0, -1000),
      goldFrame(4, 1000),
      goldFrame(8, 0),
      goldFrame(9, 0),
      goldFrame(10, -500),
    ])).toEqual([2, 8]);
  });

  it('does not fabricate a gold flip for a clip that stays on one side', () => {
    expect(findGoldZeroCrossings([goldFrame(0, -1000), goldFrame(5, -250), goldFrame(10, -50)])).toEqual([]);
  });

  it('projects replay time into the padded chart and clamps both ends', () => {
    expect(timelineXAt(5, 0, 10, 1000, 12)).toBe(500);
    expect(timelineXAt(-5, 0, 10, 1000, 12)).toBe(12);
    expect(timelineXAt(15, 0, 10, 1000, 12)).toBe(988);
    expect(timelineXAt(5, 0, 0, 1000, 12)).toBe(500);
  });

  it('fades trail samples by replay age and excludes future or expired points', () => {
    expect(trailStrengthAt(100, 100, 14)).toBe(1);
    expect(trailStrengthAt(107, 114, 14)).toBeCloseTo(0.5);
    expect(trailStrengthAt(100, 114, 14)).toBe(0);
    expect(trailStrengthAt(101, 100, 14)).toBe(0);
    expect(trailStrengthAt(100, 101, 0)).toBe(0);
  });

  it('starts a new trail after a player disappears or is dead', () => {
    const makePlayerFrame = (t: number, players: ClipFrame['p']): ClipFrame => ({
      t, bg: 10000, rg: 10000, bv: null, rv: null, bf: null, rf: null, p: players,
    });
    const frames = [
      makePlayerFrame(1000, [['p1', 'b', 4000, 8000, 1, 0, 0]]),
      makePlayerFrame(1002, []),
      makePlayerFrame(1004, [['p1', 'b', 4200, 8100, 1, 0, 0]]),
      makePlayerFrame(1006, [['p1', 'b', 4300, 8200, 0, 0, 1]]),
      makePlayerFrame(1008, [['p1', 'b', 4400, 8300, 1, 1, 1]]),
    ];

    expect(getPlayerTrails(frames, 1004).get('p1')?.points.map((point) => point.t)).toEqual([1004]);
    expect(getPlayerTrails(frames, 1008).get('p1')?.points.map((point) => point.t)).toEqual([1008]);
  });

  it.each([[-709, 'red', '+709G'], [415, 'blue', '+415G'], [0, 'even', '0G']])(
    'reports one leader-relative amount for a difference of %i', (diff, side, amount) => {
      const clip = makeUiClip();
      const markup = renderToStaticMarkup(createElement(GoldScrubber, {
        clip: { ...clip, frames: [goldFrame(clip.startSec, diff)] },
        currentTime: clip.startSec, isPlaying: false, speed: 1,
        onSeek: () => undefined, onTogglePlay: () => undefined, onCycleSpeed: () => undefined, onStep: () => undefined,
      }));
      expect(markup.includes(`Current ${side} gold lead ${amount}`)).toBe(true);
    },
  );

  it('distinguishes touching zero, leaving a tie, and interpolated transfers on reverse seek', () => {
    const frames = [0, 100, 0, 100, 0, 0, -100, 300, 0].map((diff, i) => goldFrame(1800 + i, diff));
    const changes = findLeadChanges(frames);
    expect(changes).toEqual([{ time: 1805, side: 'red' }, { time: 1806.25, side: 'blue' }]);
    expect(activeLeadChange(changes, 1806.25)?.side).toBe('blue');
    expect(activeLeadChange(changes, 1805.5)?.side).toBe('red');
    expect(activeLeadChange(changes, 1804.9)).toBeUndefined();
    expect(activeLeadChange(changes, 1808.75)).toBeUndefined();
    expect(replayMoments({ ...makeUiClip(), frames, leadFlip: false }).changes).toEqual([]);
    expect(findLeadChanges([])).toEqual([]);
  });

  it('retains different simultaneous beats but drops duplicates and unsupported setup seeks', () => {
    const clip = makeUiClip();
    const event = { ...clip.events[0], t: clip.inflectionSec };
    const { beats } = replayMoments({ ...clip, events: [event, event, { ...event, t: clip.endSec + 1 }] });
    expect(beats.map(({ label }) => label)).toEqual(['Setup −15s', 'Break', 'Baron', 'End']);
    expect(beats[0].time).toBe(1810);
    expect(beats[1].time).toBe(beats[2].time);
    for (const partial of [{ startSec: 1811 }, { geoMeta: { ...clip.geoMeta, blueSetupCount: undefined } }]) {
      expect(replayMoments({ ...clip, ...partial }).beats.some(({ label }) => label.startsWith('Setup'))).toBe(false);
    }
  });

  it('keeps actual zero-crossing, inflection, and objective markers distinct', () => {
    const clip = makeUiClip();
    const crossingClip = {
      ...clip,
      frames: [goldFrame(1800, -1000), goldFrame(1810, 1000), goldFrame(1820, 0), goldFrame(1830, 0), goldFrame(1840, -500)],
    };
    const markup = renderToStaticMarkup(createElement(GoldScrubber, {
      clip: crossingClip, currentTime: 1830, isPlaying: false, speed: 1,
      onSeek: () => undefined, onTogglePlay: () => undefined, onCycleSpeed: () => undefined, onStep: () => undefined,
    }));

    expect(markup.match(/class="gold-zero-crossing"/g)).toHaveLength(2);
    expect(markup).toContain('class="inflection-marker"');
    expect(markup).toContain('class="objective-pin"');

    const noFlipMarkup = renderToStaticMarkup(createElement(GoldScrubber, {
      clip, currentTime: clip.startSec, isPlaying: false, speed: 1,
      onSeek: () => undefined, onTogglePlay: () => undefined, onCycleSpeed: () => undefined, onStep: () => undefined,
    }));
    expect(noFlipMarkup).not.toContain('gold-zero-crossing');
  });
});

describe('film-room quick filters and linked context', () => {
  const clips = [
    {
      clipId: 'flip-baron',
      blueTeam: { id: 'blue' },
      redTeam: { id: 'rival' },
      breakingTeamId: 'rival',
      leadFlip: true,
      breakType: 'BARON_SETUP_COLLAPSE',
    },
    {
      clipId: 'flip-dragon',
      blueTeam: { id: 'blue' },
      redTeam: { id: 'other' },
      breakingTeamId: 'blue',
      leadFlip: true,
      breakType: 'DRAGON_SETUP_LOSS',
    },
    {
      clipId: 'baron-no-flip',
      blueTeam: { id: 'other' },
      redTeam: { id: 'rival' },
      breakingTeamId: 'other',
      leadFlip: false,
      breakType: 'BARON_SETUP_COLLAPSE',
    },
  ] as TurningPointClip[];

  it('combines lead-flip, break-type, and team filters and reports empty combinations', () => {
    expect(
      filterTurningPointClips(clips, {
        teamId: 'rival',
        leadFlipsOnly: true,
        breakType: 'BARON_SETUP_COLLAPSE',
      }).map((clip) => clip.clipId),
    ).toEqual(['flip-baron']);
    expect(
      filterTurningPointClips(clips, {
        teamId: 'rival',
        leadFlipsOnly: true,
        breakType: 'DRAGON_SETUP_LOSS',
      }),
    ).toEqual([]);
  });

  it('keeps opponent focus separate from a match filter that can match either side', () => {
    expect(
      filterTurningPointClips(clips, { teamId: 'rival', leadFlipsOnly: false, breakType: 'ALL' }),
    ).toHaveLength(2);
    expect(getFocusedClips(clips, 'rival').map((clip) => clip.clipId)).toEqual([
      'flip-baron',
    ]);
  });

  it('retains the selected opponent clip, then falls back only to that opponent or none', () => {
    expect(selectFocusClip(clips, 'rival', 'baron-no-flip')?.clipId).toBe('flip-baron');
    expect(selectFocusClip(clips, 'other-team', 'flip-baron')).toBeNull();
  });

  it('preserves manual champion locks between same-opponent tapes and clears them across opponents', () => {
    expect(shouldResetChampionLocks('rival', 'rival')).toBe(false);
    expect(shouldResetChampionLocks('rival', 'another-team')).toBe(true);
  });

  it('seeks two seconds before an objective event while clamping to the clip bounds', () => {
    expect(getObjectiveSeekTime(125, 100, 160)).toBe(123);
    expect(getObjectiveSeekTime(101, 100, 160)).toBe(100);
    expect(getObjectiveSeekTime(200, 100, 160)).toBe(160);
  });

  it('deduplicates Dragon labels near Elder Dragon while retaining separate dragon objectives', () => {
    const events = [
      { kind: 'DRAGON', t: 120, side: 'blue' },
      { kind: 'ELDER_DRAGON', t: 122, side: 'blue' },
      { kind: 'DRAGON', t: 130, side: 'red' },
    ] as TurningPointClip['events'];
    expect(dedupeObjectiveEvents(events).map((event) => event.kind)).toEqual([
      'ELDER_DRAGON',
      'DRAGON',
    ]);
  });

  it('maps timeline pointer positions to clamped clip times', () => {
    expect(getTimelineSeekTime(12, 512, 100, 200)).toBe(100);
    expect(getTimelineSeekTime(256, 512, 100, 200)).toBe(150);
    expect(getTimelineSeekTime(600, 512, 100, 200)).toBe(200);
    expect(getTimelineSeekTime(80, 512, 100, 100)).toBe(100);
  });

  it('creates linked-film context only for the matching breaking team', () => {
    const clip = {
      clipId: 'linked-clip',
      breakingTeamId: 'rival',
      breakingTeamName: 'Rival Five',
      event: 'Spring Split · Round 1',
      gameNumber: 2,
      headline: 'Lost Baron control before the fight',
      breakLabel: 'Baron setup collapse',
      inflectionSec: 1800,
      goldSwingBreaking: -3200,
    } as TurningPointClip;
    expect(getLinkedFilmContext(clip, 'rival')).toMatchObject({
      clipId: 'linked-clip',
      breakingTeamName: 'Rival Five',
      event: 'Spring Split · Round 1',
      gameNumber: 2,
      headline: 'Lost Baron control before the fight',
      breakLabel: 'Baron setup collapse',
      inflectionSec: 1800,
      goldSwingBreaking: -3200,
    });
    expect(getLinkedFilmContext(clip, 'another-team')).toBeNull();
  });
});

describe('live map telemetry summary', () => {
  it('counts alive players and preserves null vision and forward values', () => {
    expect(
      getLiveTelemetrySummary({
        players: [
          { id: 'b1', side: 'blue', x: 0, y: 0, alive: true, kills: 0, deaths: 0 },
          { id: 'b2', side: 'blue', x: 0, y: 0, alive: false, kills: 0, deaths: 1 },
          { id: 'r1', side: 'red', x: 0, y: 0, alive: true, kills: 1, deaths: 0 },
        ],
        blueVision: null,
        redVision: 0,
        blueForward: 32,
        redForward: null,
      }),
    ).toEqual({ alive: '1v1', vision: '—', forward: '—' });
    expect(
      getLiveTelemetrySummary({
        players: [],
        blueVision: 0,
        redVision: 0,
        blueForward: 0,
        redForward: 0,
      }),
    ).toEqual({ alive: '0v0', vision: '0 vs 0', forward: '0% vs 0%' });
  });
});

describe('−15s objective setup gap diagnosis', () => {
  it('uses the nearest single frame and sorts alive late players by distance', () => {
    const clip = makeUiClip();
    const withinPit: ClipFrame['p'][number] = ['setup', 'r', BARON_COORDS.x, BARON_COORDS.y, 1, 0, 0];
    const analyzedClip: TurningPointClip = {
      ...clip,
      roster: [
        { id: 'late-mid', name: 'Mid', champion: 'Lissandra', role: 'MID', side: 'red' },
        { id: 'late-jgl', name: 'Jungle', champion: 'Pantheon', role: 'JGL', side: 'red' },
        { id: 'setup', name: 'Support', champion: 'Braum', role: 'SUP', side: 'red' },
      ],
      frames: [
        {
          ...clip.frames[0],
          t: 1809,
          p: [
            ['late-mid', 'r', BARON_COORDS.x, BARON_COORDS.y - 10300, 1, 0, 0],
            ['late-jgl', 'r', BARON_COORDS.x, BARON_COORDS.y - 5000, 1, 0, 0],
            withinPit,
          ],
        },
        { ...clip.frames[0], t: 1812, p: [withinPit] },
      ],
    };
    const gaps = analyzePitSetupGaps(analyzedClip);

    expect(formatPitSetupGaps(gaps)).toBe('Missing @ −15s: MID Lissandra (10.3k) · JGL Pantheon (5.0k)');
  });

  it('puts dead junglers first and calls out their missing Smite', () => {
    const clip = makeUiClip();
    const analyzedClip: TurningPointClip = {
      ...clip,
      roster: [
        { id: 'late-mid', name: 'Mid', champion: 'Lissandra', role: 'MID', side: 'red' },
        { id: 'dead-mid', name: 'Mid', champion: 'Azir', role: 'MID', side: 'red' },
        { id: 'dead-jgl', name: 'Jungle', champion: 'Wukong', role: 'JGL', side: 'red' },
      ],
      frames: [{
        ...clip.frames[0],
        t: 1810,
        p: [
          ['late-mid', 'r', BARON_COORDS.x, BARON_COORDS.y - 5000, 1, 0, 0],
          ['dead-mid', 'r', BARON_COORDS.x, BARON_COORDS.y, 0, 0, 1],
          ['dead-jgl', 'r', BARON_COORDS.x, BARON_COORDS.y, 0, 0, 1],
        ],
      }],
    };

    expect(formatPitSetupGaps(analyzePitSetupGaps(analyzedClip))).toBe(
      'Missing @ −15s: JGL Wukong (DEAD · no Smite) · MID Azir (DEAD) · MID Lissandra (5.0k)',
    );
  });

  it('returns null for clips without a focused pit', () => {
    const clip = makeUiClip();
    expect(analyzePitSetupGaps({ ...clip, geoMeta: { ...clip.geoMeta, focusPit: null } })).toBeNull();
  });
});

describe('league-relative break diagnostics', () => {
  it('calculates and formats percentage-point lift, then ranks highest-lift breaks', () => {
    const breakdown = [
      { breakType: 'BARON_SETUP_COLLAPSE', sharePct: 60, leagueSharePct: 70, liftPp: -10 },
      { breakType: 'DRAGON_SOUL_THROW', sharePct: 30, leagueSharePct: 15, liftPp: 15 },
    ] as BreakBreakdown[];

    expect(computeLiftPp(42.2, 33.8)).toBe(8.4);
    expect(formatLiftPp(8.4)).toBe('+8.4pp vs avg');
    expect(formatLiftPp(-3.1)).toBe('-3.1pp vs avg');
    expect(pickTopLiftBreak(breakdown)?.breakType).toBe('DRAGON_SOUL_THROW');
  });

  it('summarizes the breaking team headcount at the pre-pit setup frame', () => {
    const clip = {
      breakingSide: 'blue',
      geoMeta: { focusPit: 'BARON', blueSetupCount: 2, redSetupCount: 4 },
    } as TurningPointClip;

    expect(summarizePitSetup(clip)).toEqual({
      focusPit: 'BARON',
      teamCount: 2,
      oppCount: 4,
      delta: -2,
      outnumbered: true,
    });
  });

  it('keeps zero-player pit counts and reports missing setup counts as unavailable', () => {
    const zeroCountClip = {
      breakingSide: 'red',
      geoMeta: { focusPit: 'DRAGON', blueSetupCount: 0, redSetupCount: 2 },
    } as TurningPointClip;
    const missingClip = {
      breakingSide: 'red',
      geoMeta: { focusPit: 'BARON', blueSetupCount: 2 },
    } as TurningPointClip;

    expect(summarizePitSetup(zeroCountClip)?.teamCount).toBe(2);
    expect(summarizePitSetup(zeroCountClip)?.oppCount).toBe(0);
    expect(summarizePitSetup(missingClip)).toBeNull();
  });

  it('assigns exact 14m+, 22m, and 32m timing boundaries', () => {
    expect([1319, 1320, 1919, 1920].map(timingWindowForSec)).toEqual([
      '14-22m',
      '22-32m',
      '22-32m',
      '32m+',
    ]);
  });
});

describe('interactive player telemetry', () => {
  it('uses the focused pit, falls back to the nearest pit, and resolves a player by string ID', () => {
    const player = {
      id: 'player-1',
      side: 'blue',
      x: 4936,
      y: 10388,
      alive: false,
      kills: 4,
      deaths: 2,
    } as const;
    const roster = [{ id: 'player-1', name: 'Rook', champion: 'Azir', role: 'MID', side: 'blue' }] as const;

    expect(distanceToPit(player, 'BARON')).toBe(0);
    expect(nearestObjectivePit(player.x, player.y)).toBe('BARON');
    expect(buildPlayerTelemetry(player, [...roster], 'DRAGON')).toMatchObject({
      role: 'MID',
      player: 'Rook',
      champion: 'Azir',
      kills: 4,
      deaths: 2,
      status: 'Dead',
      pit: 'DRAGON',
    });
  });

  it('keeps only the selected player movement points from the trailing 15 seconds', () => {
    const frameAt = (t: number, x: number): ClipFrame => ({
      t,
      bg: 0,
      rg: 0,
      bv: null,
      rv: null,
      bf: null,
      rf: null,
      p: [['player-1', 'b', x, 8000, 1, 0, 0]],
    });
    const frames = [frameAt(80, 1000), frameAt(95, 2000), frameAt(100, 3000), frameAt(110, 4000)];
    const trail = getRecentPlayerTrail(frames, 'player-1', 110);

    expect(trail).toHaveLength(3);
    expect(trail[0].sx).toBeCloseTo(projectRift(2000, 8000).sx);
  });
});

describe('opponent coach brief', () => {
  const opponent = {
    teamId: 'rival-id',
    name: 'Rival Five',
    isLcs2026: true,
    events: ['LCS Split 3'],
    recentDate: '2026-10-01',
    games: 20,
    wins: 10,
    winRatePct: 50,
    blueWinRatePct: 50,
    redWinRatePct: 50,
    lead15ConversionPct: null,
    lead15Sample: 0,
    deficit15ComebackPct: null,
    deficit15Sample: 0,
    avgBaronPowerPlay: 0,
    baronSample: 0,
    avgEndVision: null,
    avgForwardPct: null,
    totalBreaksAgainst: 0,
    totalBreaksCaused: 0,
    breakBreakdown: [
      {
        breakType: 'BARON_SETUP_COLLAPSE',
        label: 'Baron setup collapse',
        short: 'Baron setup',
        count: 4,
        sharePct: 40,
        leagueSharePct: 25,
        liftPp: 15,
        avgGoldSwing: -3000,
        counterArchetype: 'Pick comp',
        draftAction: 'Deny setup access',
      },
    ],
    topChampions: [],
    rosterPools: [],
  } satisfies TeamProfile;
  const otherOpponent = { ...opponent, teamId: 'other-id', name: 'Other Five' } as TeamProfile;
  const clip = {
    clipId: 'rival-clip',
    event: 'LCS Split 3',
    stage: 'Playoffs',
    gameNumber: 2,
    inflectionSec: 1800,
    impactScore: 90,
    breakingTeamId: 'rival-id',
    breakingTeamName: 'Rival Five',
    gainingTeamName: 'Cloud9 Kia',
    breakingSide: 'red',
    breakType: 'BARON_SETUP_COLLAPSE',
    breakLabel: 'Baron setup collapse',
    headline: 'Rival Five split before Baron',
    diagnosis: ['Rival Five entered the river late.'],
    goldSwingBreaking: -3200,
    geoMeta: { focusPit: 'BARON', blueSetupCount: 0, redSetupCount: 2 },
  } as TurningPointClip;
  const emptySlot = (player: string) => ({
    player,
    champions: [] as { champion: string; picks: number; winRatePct: number }[],
    totalRemaining: 0,
    provenRemaining: 0,
    pinchLevel: 'pinch' as const,
  });
  const plan: FearlessPlanResult = {
    targetBans: [],
    exploitPicks: [],
    hasBreakEvidence: false,
    pinchBasis: 'winning comfort (≥3g & ≥50% WR)',
    c9PicksByRole: {
      TOP: { player: 'Top Player', champions: [{ champion: 'Gnar', picks: 4, winRatePct: 75 }], totalRemaining: 1, provenRemaining: 1, pinchLevel: 'pinch' },
      JGL: emptySlot('Jungle Player'),
      MID: emptySlot('Mid Player'),
      BOT: emptySlot('Bot Player'),
      SUP: emptySlot('Support Player'),
    },
    opponentPicksByRole: {
      TOP: emptySlot('Rival Top'),
      JGL: emptySlot('Rival Jgl'),
      MID: emptySlot('Rival Mid'),
      BOT: emptySlot('Rival Bot'),
      SUP: emptySlot('Rival Sup'),
    },
    pinchRoles: ['TOP', 'JGL', 'MID', 'BOT', 'SUP'],
    lockedCount: 1,
    deniedOpponentPicks: 4,
  };

  it('builds Markdown with a team-matched diagnosis, league lift, setup counts, and active G1–G5 plan', () => {
    const selectedClip = selectOpponentEvidence([clip], opponent.teamId, clip.clipId);
    const brief = createCoachBrief({
      opponent,
      clip: selectedClip,
      plan,
      seriesGame: 2,
      lockedChampions: ['Azir'],
      licenseNotice: 'Match data provided by GRID. Not endorsed by Riot Games.',
    });

    expect(brief.markdown).toContain('**Opponent:** Rival Five');
    expect(brief.markdown).toContain('Rival Five split before Baron');
    expect(brief.markdown).toContain('+15.0pp vs avg');
    expect(brief.markdown).toContain('Rival Five 2 vs Cloud9 Kia 0');
    expect(brief.markdown).toContain('Fearless G1–G5 Plan · Active G2');
    expect(brief.markdown).toContain('Burned champions: Azir.');
    expect(brief.markdown).toContain('TOP · Top Player: Gnar (75% WR)');
  });

  it('selects only evidence for the selected opponent and rejects a mismatched clip', () => {
    const unrelatedClip = { ...clip, clipId: 'other-clip', breakingTeamId: 'other-id', impactScore: 100 };

    expect(selectOpponentEvidence([unrelatedClip, clip], opponent.teamId)?.clipId).toBe(clip.clipId);
    expect(selectOpponentEvidence([clip], otherOpponent.teamId)).toBeNull();

    const brief = createCoachBrief({
      opponent: otherOpponent,
      clip,
      plan,
      seriesGame: 1,
      lockedChampions: [],
      licenseNotice: 'GRID notice',
    });
    expect(brief.markdown).toContain('Opponent season profile');
    expect(brief.markdown).toContain('Season 2D Break Footprint');
    expect(brief.markdown).not.toContain('No -15s pit setup counts');
    expect(brief.markdown).not.toContain('Rival Five split before Baron');
  });
});

describe('editorial studio rendering', () => {
  const opponent = makeUiProfile('rival-ui', 'Rival Five');
  const c9Profile: TeamProfile = {
    ...makeUiProfile('c9-ui', 'Cloud9 Kia'),
    rosterPools: [{
      playerId: 'c9-mid',
      name: 'Loki',
      role: 'MID',
      games: 8,
      champions: [{ champion: 'Syndra', picks: 4, wins: 3, winRatePct: 75 }],
    }],
  };
  const clip = makeUiClip();
  const plan = computeFearlessPlan(opponent, c9Profile, new Set());
  const simulationOff = { simulateLocks: false, simulatedChampions: [], onSimulateChange: () => undefined };

  it('keeps manual locks separate when changing games, previewing or disabling simulated burns', () => {
    const manual = ['Syndra'];
    expect(getSeriesLocks(opponent, c9Profile, manual, 1, true).effective).toEqual(manual);
    expect(getSeriesLocks(opponent, c9Profile, manual, 5, false).effective).toEqual(manual);
    const preview = getSeriesLocks(opponent, c9Profile, manual, 3, true);
    expect(preview).toEqual({ simulated: ['Azir'], effective: ['Syndra', 'Azir'] });
    expect(getSeriesLocks(opponent, c9Profile, ['Azir'], 2, true).simulated).toEqual(['Syndra']);
    expect(getSeriesLocks(opponent, c9Profile, ['Azir', 'Syndra'], 2, true).simulated).toEqual([]);
    expect(manual).toEqual(['Syndra']);
    expect(getHomeProfile([opponent])).toBeUndefined();
    expect(computeFearlessPlan(opponent, c9Profile, new Set(preview.effective)).targetBans).toEqual([]);
  });

  it('exports ban risk, not a counter order, and distinguishes simulated locks from manual locks', () => {
    const brief = createCoachBrief({
      opponent: c9Profile, clip: null, selfScout: true, seriesGame: 2,
      plan: computeFearlessPlan(c9Profile, c9Profile, new Set(['Azir'])),
      lockedChampions: [], simulatedChampions: ['Azir'], licenseNotice: 'GRID',
    });
    expect(brief.markdown).toContain('**Self-scout:** Cloud9 Kia');
    expect(brief.markdown).toContain('Aggregated season profile');
    expect(brief.markdown).toContain('Simulated only: Azir');
    expect(brief.markdown).toContain('Likely bans against us');
    expect(brief.markdown).not.toContain('Priority target bans');
  });

  it('renders the Counter-Macro ban preview and both collapsible evidence drawers', () => {
    const markup = renderToStaticMarkup(createElement(BreakDiagnosis, {
      clip,
      breakingProfile: opponent,
      targetBans: plan.targetBans,
      onJumpToEvent: () => undefined,
      onOpenFearlessPlan: () => undefined,
    }));

    expect(markup).toContain('Counter-Macro Draft Lever');
    expect(markup).toContain('Open Fearless Draft');
    expect(markup).toContain('Azir');
    expect(markup).toContain('Team break share compared with league baseline');
    expect(markup).toContain('Outnumbered at −15s');
    expect(markup).toContain('metric-bar-fill baseline');
    expect(markup).toContain('Window event feed');
    expect(markup).toContain('Inferred lineups · 5v5');
    expect(markup).toContain('Lost Baron control before the fight');
    expect(markup).toContain('Why it broke');
    expect(markup).toContain('Supporting metrics');
    expect(markup.indexOf('Why it broke')).toBeLessThan(markup.indexOf('Counter-Macro Draft Lever'));
    expect(markup.indexOf('Open Fearless Draft')).toBeLessThan(markup.indexOf('Supporting metrics'));
    expect(markup).toContain('not this clip');
  });

  it('shows the same missing −15s setup summary in the diagnosis tile and coach brief', () => {
    const missingLine = 'Missing @ −15s: MID Lissandra (10.3k)';
    const missingClip: TurningPointClip = {
      ...clip,
      geoMeta: { ...clip.geoMeta, redSetupCount: 0 },
      roster: [{ ...clip.roster[0], champion: 'Lissandra', role: 'MID' }],
      frames: [{
        ...clip.frames[0],
        t: 1810,
        p: [['r1', 'r', BARON_COORDS.x, BARON_COORDS.y - 10300, 1, 0, 0]],
      }],
    };
    const diagnosisMarkup = renderToStaticMarkup(createElement(BreakDiagnosis, {
      clip: missingClip,
      breakingProfile: opponent,
      targetBans: plan.targetBans,
      onJumpToEvent: () => undefined,
      onOpenFearlessPlan: () => undefined,
    }));
    const brief = createCoachBrief({
      opponent,
      clip: missingClip,
      plan,
      seriesGame: 1,
      lockedChampions: [],
      licenseNotice: 'GRID notice',
    });

    expect(diagnosisMarkup).toContain(missingLine);
    expect(brief.markdown).toContain(missingLine);
  });

  it('distinguishes self-scouting from a counter draft in the planner', () => {
    const markup = renderToStaticMarkup(createElement(FearlessPlanner, {
      ...simulationOff,
      teams: [opponent, c9Profile], clips: [], selectedTeamId: c9Profile.teamId,
      plan: computeFearlessPlan(c9Profile, c9Profile, new Set()),
      seriesGame: 1, lockedChampions: [], onWatchClip: () => undefined,
      onLockedChampionsChange: () => undefined, onSeriesGameChange: () => undefined,
    }));
    expect(markup).not.toContain('Counter Cloud9 Kia');
    expect(markup).toContain('Self-scout');
    expect(markup).toContain('Likely bans against us');
    expect(markup).toContain('Syndra');
  });

  it('limits the Bo3 planner and brief to three games and leaves missing samples unknown', () => {
    const markup = renderToStaticMarkup(createElement(FearlessPlanner, {
      ...simulationOff, teams: [opponent, c9Profile], clips: [clip], selectedTeamId: opponent.teamId,
      plan, seriesLength: 3, seriesGame: 3, lockedChampions: [], onWatchClip: () => undefined,
      onLockedChampionsChange: () => undefined, onSeriesGameChange: () => undefined,
      linkedFilmContext: getLinkedFilmContext(clip, opponent.teamId),
    }));
    expect(markup).toContain('G3');
    expect(markup).not.toContain('G4');
    expect(markup).not.toContain('G5');
    expect(markup).toContain(clip.draftAction);
    const { markdown } = createCoachBrief({
      opponent: { ...opponent, pitBreakSample: undefined }, clip, plan, seriesGame: 3, seriesLength: 3,
      lockedChampions: ['Azir'], licenseNotice: 'GRID',
    });
    expect(markdown).toContain('Game 3 of 3 (Bo3)');
    expect(markdown).toContain('n=—');
    expect(markdown).not.toContain('n=0');
  });

  it('names both brief actions in the command row', () => {
    const brief = createCoachBrief({ opponent, clip, plan, seriesGame: 1, lockedChampions: [], licenseNotice: 'GRID' });
    const markup = renderToStaticMarkup(createElement(CoachBriefActions, { brief }));
    expect(markup).toContain('Copy Brief');
    expect(markup).toContain('Print Brief');
  });

  it('renders linked Fearless series controls, target bans, role pools, and live map telemetry', () => {
    const plannerMarkup = renderToStaticMarkup(createElement(FearlessPlanner, {
      ...simulationOff,
      teams: [opponent, c9Profile],
      clips: [clip],
      selectedTeamId: opponent.teamId,
      onWatchClip: () => undefined,
      lockedChampions: [],
      seriesGame: 2,
      plan,
      linkedFilmContext: getLinkedFilmContext(clip, opponent.teamId),
      onBackToLinkedClip: () => undefined,
      onLockedChampionsChange: () => undefined,
      onSeriesGameChange: () => undefined,
    }));
    const stageMarkup = renderToStaticMarkup(createElement(RiftCanvas, {
      clip,
      currentTime: clip.startSec,
      showTrails: true,
      showNames: true,
      showZones: true,
      onToggleTrails: () => undefined,
      onToggleNames: () => undefined,
      onToggleZones: () => undefined,
    }));

    expect(plannerMarkup).toContain('LINKED FROM 60S FILM');
    expect(plannerMarkup).toContain('G1');
    expect(plannerMarkup).toContain('G5');
    expect(plannerMarkup).toContain('Priority Target Bans');
    expect(plannerMarkup).toContain('Cloud9 Kia Proven Pool Remaining');
    expect(plannerMarkup).toContain('Opponent');
    expect(stageMarkup).toContain('ALIVE');
    expect(stageMarkup).toContain('VISION');
    expect(stageMarkup).toContain('FWD');
    expect(stageMarkup).toContain('BARON PIT');
    expect(stageMarkup).toContain('class="terrain-canopy"');
    expect(stageMarkup).toContain('class="role-glyph role-mid"');
    expect(stageMarkup).toContain('class="champion-label"');
    expect(stageMarkup).toContain('SETUP −25s');
  });

  it('shows pit presence only at the -15s setup time and restores event state when scrubbing backward', () => {
    const renderStage = (currentTime: number) => renderToStaticMarkup(createElement(RiftCanvas, {
      clip, currentTime, showTrails: true, showNames: false, showZones: true,
      onToggleTrails: () => undefined, onToggleNames: () => undefined, onToggleZones: () => undefined,
    }));

    const setupMarkup = renderStage(clip.inflectionSec - 15);
    expect(setupMarkup).toContain('class="setup-callout"');
    expect(setupMarkup).toContain('class="pit-setup-radius"');
    expect(setupMarkup).toContain('4.2k SETUP ZONE');
    expect(setupMarkup).toContain('2v1 @ -15s');
    expect(renderStage(clip.startSec)).not.toContain('class="setup-callout"');
    expect(renderStage(clip.startSec)).not.toContain('class="pit-setup-radius"');

    const killClip = {
      ...clip,
      events: [{
        t: 1830,
        kind: 'KILL' as const,
        teamId: 'blue-ui',
        side: 'blue',
        actorId: 'b1',
        actorName: 'APA',
        actorChamp: 'Annie',
        targetId: 'r1',
        targetName: 'Quad',
        targetChamp: 'Ryze',
        x: 6800,
        y: 7800,
      }],
    };
    const killMarkup = renderToStaticMarkup(createElement(RiftCanvas, {
      clip: killClip, currentTime: 1831, showTrails: false, showNames: false, showZones: true,
      onToggleTrails: () => undefined, onToggleNames: () => undefined, onToggleZones: () => undefined,
    }));
    expect(killMarkup).toContain('Annie ⚔ Ryze');
    expect(killMarkup).not.toContain('KILL Annie');

    const afterCapture = renderStage(1830);
    const beforeCapture = renderStage(1829.4);
    expect(afterCapture).toContain('class="match-event"');
    expect(beforeCapture).not.toContain('class="match-event"');
    expect(renderStage(1830)).toBe(afterCapture);
  });

  it('keeps all player controls when labels collide and prioritizes a single Elder event', () => {
    const crowded = {
      ...clip,
      roster: ['r1', 'r2', 'r3'].map((id) => ({ ...clip.roster[0], id })),
      frames: clip.frames.map((frame) => ({
        ...frame,
        p: ['r1', 'r2', 'r3'].map((id): ClipFrame['p'][number] => [id, 'r', 4936, 10388, 1, 2, 1]),
      })),
      events: [
        { ...clip.events[0], kind: 'DRAGON' as const },
        { ...clip.events[0], kind: 'ELDER_DRAGON' as const },
      ],
    };
    const markup = renderToStaticMarkup(createElement(RiftCanvas, {
      clip: crowded, currentTime: 1830, showTrails: false, showNames: true, showZones: true,
      onToggleTrails: () => undefined, onToggleNames: () => undefined, onToggleZones: () => undefined,
    }));
    expect(markup.match(/class="player-token"/g)).toHaveLength(3);
    expect((markup.match(/class="champion-label"/g) ?? []).length).toBeLessThan(3);
    expect(markup).toContain('>ELDER DRAGON</text>');
    expect(markup).not.toContain('>DRAGON</text>');
  });

  it('does not render a linked-film chip when there is no matched tape context', () => {
    const markup = renderToStaticMarkup(createElement(FearlessPlanner, {
      ...simulationOff,
      teams: [opponent, c9Profile],
      clips: [],
      selectedTeamId: opponent.teamId,
      onWatchClip: () => undefined,
      lockedChampions: [],
      seriesGame: 1,
      plan,
      linkedFilmContext: getLinkedFilmContext(undefined, opponent.teamId),
      onLockedChampionsChange: () => undefined,
      onSeriesGameChange: () => undefined,
    }));

    expect(markup).not.toContain('LINKED FROM 60S FILM');
  });

  it('never rewards breakSuffered in target bans, routes low-WR suffered picks to exploitPicks, and adapts Pinch Radar for low-WR teams', () => {
    const flyStyle: TeamProfile = {
      ...makeUiProfile('fly-style', 'FlyQuest Test'),
      games: 30,
      wins: 14,
      winRatePct: 46.7,
      topChampions: [
        { champion: 'Ambessa', role: 'JGL', picks: 7, wins: 5, winRatePct: 71.4, bansAgainst: 21, breakContexts: { TOWER_TEMPO_COLLAPSE: { caused: 3, suffered: 1 } } },
        { champion: 'Karma', role: 'SUP', picks: 7, wins: 5, winRatePct: 71.4, bansAgainst: 17, breakContexts: { TOWER_TEMPO_COLLAPSE: { caused: 2, suffered: 1 } } },
        { champion: 'Jayce', role: 'TOP', picks: 7, wins: 5, winRatePct: 71.4, bansAgainst: 9, breakContexts: { TOWER_TEMPO_COLLAPSE: { caused: 3, suffered: 2 } } },
        { champion: 'Orianna', role: 'MID', picks: 5, wins: 4, winRatePct: 80.0, bansAgainst: 14, breakContexts: { TOWER_TEMPO_COLLAPSE: { caused: 0, suffered: 1 } } },
        { champion: 'Ezreal', role: 'BOT', picks: 9, wins: 6, winRatePct: 66.7, bansAgainst: 3, breakContexts: { TOWER_TEMPO_COLLAPSE: { caused: 3, suffered: 3 } } },
        { champion: 'Aurora', role: 'MID', picks: 5, wins: 3, winRatePct: 60.0, bansAgainst: 2, breakContexts: { TOWER_TEMPO_COLLAPSE: { caused: 2, suffered: 0 } } },
        { champion: 'Sion', role: 'TOP', picks: 9, wins: 2, winRatePct: 22.2, bansAgainst: 0, breakContexts: { TOWER_TEMPO_COLLAPSE: { caused: 0, suffered: 3 } } },
        { champion: 'Rumble', role: 'TOP', picks: 8, wins: 2, winRatePct: 25.0, bansAgainst: 7, breakContexts: { TOWER_TEMPO_COLLAPSE: { caused: 0, suffered: 2 } } },
      ],
    };
    const res = computeFearlessPlan(flyStyle, c9Profile, new Set(), 'TOWER_TEMPO_COLLAPSE');
    const banChamps = res.targetBans.map((b) => b.champion);
    expect(banChamps).not.toContain('Sion');
    expect(banChamps).not.toContain('Rumble');
    expect(res.targetBans.every((b) => !b.breakTag || b.breakTag.includes('enabler'))).toBe(true);
    expect(res.exploitPicks.map((e) => e.champion)).toEqual(['Sion', 'Rumble']);
    expect(res.exploitPicks[0].breakTag).toBe('3× Tower breaks');

    const lowWrTeam: TeamProfile = {
      ...makeUiProfile('low-wr', 'Rebellion Test'),
      games: 30,
      wins: 6,
      winRatePct: 20.0,
      rosterPools: [
        {
          playerId: 'p-top',
          name: 'Fudge',
          role: 'TOP',
          games: 30,
          champions: [
            { champion: 'Rumble', picks: 6, wins: 2, winRatePct: 33.3 },
            { champion: 'Gnar', picks: 4, wins: 1, winRatePct: 25.0 },
            { champion: 'Sion', picks: 4, wins: 1, winRatePct: 25.0 },
            { champion: "K'Sante", picks: 4, wins: 1, winRatePct: 25.0 },
          ],
        },
      ],
    };
    const lowPlan = computeFearlessPlan(lowWrTeam, c9Profile, new Set());
    expect(lowPlan.pinchBasis).toContain('low-WR team');
    expect(lowPlan.opponentPicksByRole.TOP.provenRemaining).toBe(4);
    expect(lowPlan.opponentPicksByRole.TOP.pinchLevel).toBe('deep');
  });

  it('reserves the 4.2k setup-zone label area so overlapping champion labels yield cleanly', () => {
    // Place Lulu right above the bottom rim of Baron's 4.2k setup zone (sx≈197, labelY≈331 -> y≈6725)
    const setupOverlapClip = {
      ...clip,
      roster: [{ ...clip.roster[0], id: 'lulu-1', side: 'blue' as const, champion: 'Lulu', role: 'SUP' as const }],
      frames: clip.frames.map((frame) => ({
        ...frame,
        p: [['lulu-1', 'b', 4936, 7250, 1, 0, 0]] as ClipFrame['p'],
      })),
    };
    const markup = renderToStaticMarkup(createElement(RiftCanvas, {
      clip: setupOverlapClip,
      currentTime: clip.inflectionSec - 15,
      showTrails: false,
      showNames: true,
      showZones: true,
      onToggleTrails: () => undefined,
      onToggleNames: () => undefined,
      onToggleZones: () => undefined,
    }));
    expect(markup).toContain('4.2k SETUP ZONE · −15s');
    // Champion label either shifted above token (y < 300) or yielded, never sitting on labelY (~331)
    const luluMatch = markup.match(/<text[^>]*y="([^"]+)"[^>]*class="champion-label"[^>]*>Lulu<\/text>/);
    if (luluMatch) {
      expect(Math.abs(Number(luluMatch[1]) - 331)).toBeGreaterThan(20);
    }
  });

  it('renders the 12-team aggregated 2D season break map and isolated side-lane catch overlays', () => {
    const profileMapMarkup = renderToStaticMarkup(createElement(TeamBreakMap, {
      team: {
        ...opponent,
        totalBreaksAgainst: 12,
        breakZones: [
          { zone: 'BARON_PIT', label: 'Baron Pit', count: 7, sharePct: 58.3, avgGoldSwing: -3900 },
          { zone: 'TOP_SIDE', label: 'Top Side', count: 5, sharePct: 41.7, avgGoldSwing: -3100 },
        ],
      },
      teamsWithClips: [opponent],
      allClips: [clip],
      clipCountByTeam: new Map([[opponent.teamId, 1]]),
      validGames: 1682,
      onJumpTeam: () => undefined,
    }));
    expect(profileMapMarkup).toContain('LOW n=12');
    expect(profileMapMarkup).toContain('BARON');
    expect(profileMapMarkup).toContain('TOP SIDE');
    expect(profileMapMarkup).toContain('AGGREGATED 14M+ SEASON BREAK FOOTPRINT');
    expect(profileMapMarkup).toContain('HOSTED §4(B) EXCERPT BOUNDARY');

    const isoClip: TurningPointClip = {
      ...clip,
      breakType: 'SIDE_LANE_OVEREXTENSION',
      breakLabel: 'Side-Lane Catch & Cascade',
      geoMeta: { focusPit: null, isolatedAt: [2744, 12613], laneSide: 'TOP', nearestAllyDist: 5100 },
    };
    const isoCanvas = renderToStaticMarkup(createElement(RiftCanvas, {
      clip: isoClip,
      currentTime: isoClip.inflectionSec,
      showTrails: false,
      showNames: false,
      showZones: true,
      onToggleTrails: () => undefined,
      onToggleNames: () => undefined,
      onToggleZones: () => undefined,
    }));
    expect(isoCanvas).toContain('3.6k ISOLATED CATCH');

    const isoDiag = renderToStaticMarkup(createElement(BreakDiagnosis, {
      clip: isoClip,
      breakingProfile: opponent,
      targetBans: plan.targetBans,
      onJumpToEvent: () => undefined,
      onOpenFearlessPlan: () => undefined,
    }));
    expect(isoDiag).toContain('ISOLATED CATCH · TOP SIDE');
    expect(isoDiag).toContain('5.1k u to ally');
    expect(isoDiag).not.toContain('No −15s pit setup counts');
  });

  it('tracks cumulative per-game Fearless locks, full-pool quick lock, side splits, and URL state sync', () => {
    let locks = toggleGameLock({}, 'Azir', 1);
    locks = toggleGameLock(locks, 'Ryze', 2);
    locks = toggleGameLock(locks, 'Orianna', 4);
    expect(getActiveGameLocks(locks, 1)).toEqual([{ champion: 'Azir', game: 1 }]);
    expect(getActiveGameLocks(locks, 2)).toEqual([
      { champion: 'Azir', game: 1 },
      { champion: 'Ryze', game: 2 },
    ]);
    expect(getActiveGameLocks(locks, 4).map((e) => e.champion)).toEqual(['Azir', 'Ryze', 'Orianna']);

    // Unlocking G1 champion from G2 removes it cleanly
    const unlocked = toggleGameLock(locks, 'Azir', 2);
    expect(getActiveGameLocks(unlocked, 2)).toEqual([{ champion: 'Ryze', game: 2 }]);

    // Bo5 -> Bo3 trims G4/G5 locks
    const trimmed = trimLocksForSeriesLength(locks, 3);
    expect(getActiveGameLocks(trimmed, 3).map((e) => e.champion)).toEqual(['Azir', 'Ryze']);

    const selectable = collectSelectableChampions(opponent, c9Profile, new Set(['Azir']));
    expect(selectable).toContain('Syndra');
    expect(selectable).not.toContain('Azir');

    const parsed = parseUrlState('?team=47351&clip=3000374-g4-tp1&view=planner&len=3&g=2&locks=1:Ambessa,2:Jayce,5:Ignored');
    expect(parsed).toEqual({
      teamId: '47351',
      clipId: '3000374-g4-tp1',
      view: 'planner',
      seriesLength: 3,
      seriesGame: 2,
      locksByGame: { 1: ['Ambessa'], 2: ['Jayce'] },
    });
    expect(buildUrlSearch({
      teamId: '47351',
      clipId: 'c1',
      view: 'planner',
      seriesLength: 3,
      seriesGame: 2,
      locksByGame: { 1: ['Ambessa'], 2: ['Jayce'], 4: ['OutOfRange'] },
    })).toBe('?team=47351&clip=c1&view=planner&len=3&g=2&locks=1%3AAmbessa%2C2%3AJayce');

    const plannerHtml = renderToStaticMarkup(createElement(FearlessPlanner, {
      ...simulationOff,
      teams: [opponent, c9Profile],
      clips: [clip],
      selectedTeamId: opponent.teamId,
      plan,
      seriesGame: 2,
      lockedChampions: ['Azir', 'Ryze'],
      gameLocks: [
        { champion: 'Azir', game: 1 },
        { champion: 'Ryze', game: 2 },
      ],
      onWatchClip: () => undefined,
      onLockedChampionsChange: () => undefined,
      onSeriesGameChange: () => undefined,
    }));
    expect(plannerHtml).toContain('Blue vs Red Side WR');
    expect(plannerHtml).toContain('Deficit comeback:');
    expect(plannerHtml).toContain('Quick lock any champion for G2');
    expect(plannerHtml).toContain('lock-game-tag">G1</span>');

    const brief = createCoachBrief({
      opponent,
      clip,
      plan,
      seriesGame: 2,
      lockedChampions: ['Azir', 'Ryze'],
      gameLocks: [
        { champion: 'Azir', game: 1 },
        { champion: 'Ryze', game: 2 },
      ],
      shareUrl: 'https://piecemakerz.github.io/TapeRoom/?team=rival-ui&view=planner&g=2&locks=1%3AAzir',
      licenseNotice: 'GRID',
    });
    expect(brief.markdown).toContain('G1: Azir · G2: Ryze');
    expect(brief.markdown).toContain('Blue 50% WR / Red 50% WR');
    expect(brief.markdown).toContain('**Live Link:** https://piecemakerz.github.io/TapeRoom/');
  });

  it('populates non-pit spatial Coach Brief context, non-pit Beats, and truthful preview ban basis', () => {
    const isoClip: TurningPointClip = {
      ...clip,
      leadFlip: false,
      breakType: 'SIDE_LANE_OVEREXTENSION',
      breakLabel: 'Side-Lane Catch & Cascade',
      eventSummary: '2-0 fight',
      geoMeta: { focusPit: null, isolatedAt: [2744, 12613], laneSide: 'TOP', nearestAllyDist: 7328 },
      events: [{
        t: 1844,
        kind: 'KILL',
        teamId: 'blue-ui',
        side: 'blue',
        actorId: 'b1',
        actorName: 'Loki',
        actorChamp: 'Akali',
        targetId: 'r1',
        targetName: 'Zinie',
        targetChamp: 'Orianna',
        x: 2744,
        y: 12613,
      }],
    };
    const moments = replayMoments(isoClip);
    expect(moments.catchTime).toBe(1844);
    expect(moments.beats.map((b) => b.label)).toEqual(['Break', 'Catch', 'End']);

    const isoBrief = createCoachBrief({
      opponent,
      clip: isoClip,
      plan,
      seriesGame: 1,
      lockedChampions: [],
      licenseNotice: 'GRID',
    });
    expect(isoBrief.markdown).toContain('## Spatial & Window Context');
    expect(isoBrief.markdown).toContain('Isolated TOP side-lane catch (7.3k u to nearest ally)');
    expect(isoBrief.markdown).not.toContain('No -15s pit setup counts');

    const towerClip: TurningPointClip = {
      ...clip,
      geoMeta: { focusPit: null, towersFallen: 4 },
      eventSummary: '4 Towers + 5-0 fight',
    };
    const towerBrief = createCoachBrief({
      opponent,
      clip: towerClip,
      plan,
      seriesGame: 1,
      lockedChampions: [],
      licenseNotice: 'GRID',
    });
    expect(towerBrief.markdown).toContain('Tower cascade: 4 towers fallen');

    // Only ban #4 has a breakTag; top-3 preview in BreakDiagnosis must not claim enabler co-occurrence
    const previewBansWithoutTag = [
      { champion: 'Annie', role: 'MID' as const, picks: 4, wins: 2, winRatePct: 50, bansAgainst: 3, breakCaused: 0, breakSuffered: 0 },
      { champion: 'Rumble', role: 'TOP' as const, picks: 6, wins: 2, winRatePct: 33.3, bansAgainst: 5, breakCaused: 0, breakSuffered: 0 },
      { champion: 'Neeko', role: 'SUP' as const, picks: 7, wins: 2, winRatePct: 28.6, bansAgainst: 3, breakCaused: 0, breakSuffered: 0 },
      { champion: 'Nami', role: 'SUP' as const, picks: 6, wins: 2, winRatePct: 33.3, bansAgainst: 1, breakCaused: 1, breakSuffered: 0, breakTag: '1× Side-lane enabler' },
    ];
    const diagMarkup = renderToStaticMarkup(createElement(BreakDiagnosis, {
      clip: isoClip,
      breakingProfile: opponent,
      targetBans: previewBansWithoutTag,
      activeBreakShort: 'Side Overextend',
      hasBreakEvidence: true,
      onJumpToEvent: () => undefined,
      onOpenFearlessPlan: () => undefined,
    }));
    expect(diagMarkup).not.toContain('Side Overextend enabler co-occurrence');
    expect(diagMarkup).toContain('not this clip');
  });

  it('deduplicates pipeline gold-swing lines and multi-game burn names in Coach Briefs', () => {
    const pipelineClip: TurningPointClip = {
      ...clip,
      diagnosis: [
        'Gold swing: +3,177G → -3,915G (-7,092G in 60s for Rival Five).',
        'Window trigger: 4 Towers + 5-0 fight.',
      ],
    };
    const brief = createCoachBrief({
      opponent,
      clip: pipelineClip,
      plan,
      seriesGame: 2,
      lockedChampions: ['Ambessa', 'Jayce'],
      gameLocks: [
        { champion: 'Ambessa', game: 1 },
        { champion: 'Jayce', game: 2 },
      ],
      licenseNotice: 'GRID',
    });
    expect(brief.markdown).toContain('Gold swing: +3,177G → -3,915G');
    expect(brief.markdown).not.toContain('60-second gold swing:');
    expect(brief.markdown).toContain('Manual · Burned champions (2): G1: Ambessa · G2: Jayce.');
    expect(brief.markdown).not.toContain('Ambessa, Jayce (G1:');
  });

  it('balances simulated prior-game burns across roles and both teams, and renders 2026 starter scope + Season 2D Map toggles', () => {
    const richOpp: TeamProfile = {
      ...opponent,
      seasonScope: '2026',
      rosterPools: [
        { playerId: 'o1', name: 'OTop', role: 'TOP', games: 10, champions: [{ champion: 'Rumble', picks: 5, wins: 3, winRatePct: 60 }] },
        { playerId: 'o2', name: 'OJgl', role: 'JGL', games: 10, champions: [{ champion: 'Vi', picks: 5, wins: 3, winRatePct: 60 }] },
        { playerId: 'o3', name: 'OMid', role: 'MID', games: 10, champions: [{ champion: 'Azir', picks: 5, wins: 3, winRatePct: 60 }] },
      ],
    };
    const richHome: TeamProfile = {
      ...c9Profile,
      seasonScope: '2026',
      rosterPools: [
        { playerId: 'h1', name: 'HTop', role: 'TOP', games: 10, champions: [{ champion: 'Gnar', picks: 5, wins: 4, winRatePct: 80 }] },
        { playerId: 'h2', name: 'HJgl', role: 'JGL', games: 10, champions: [{ champion: 'Skarner', picks: 5, wins: 4, winRatePct: 80 }] },
        { playerId: 'h3', name: 'HMid', role: 'MID', games: 10, champions: [{ champion: 'Syndra', picks: 5, wins: 4, winRatePct: 80 }] },
      ],
    };

    const g2Sim = getSeriesLocks(richOpp, richHome, [], 2, true);
    expect(g2Sim.simulated).toEqual(['Rumble', 'Gnar', 'Vi', 'Skarner']);

    const stageWithToggle = renderToStaticMarkup(createElement(RiftCanvas, {
      clip,
      currentTime: clip.startSec,
      showTrails: true,
      showNames: false,
      showZones: true,
      seasonBreakCount: 50,
      onShowSeasonMap: () => undefined,
      onToggleTrails: () => undefined,
      onToggleNames: () => undefined,
      onToggleZones: () => undefined,
    }));
    expect(stageWithToggle).toContain('Season 2D Map (50)');

    const mapWithReturn = renderToStaticMarkup(createElement(TeamBreakMap, {
      team: richOpp,
      teamsWithClips: [richOpp],
      allClips: [clip],
      clipCountByTeam: new Map([[richOpp.teamId, 1]]),
      validGames: 1682,
      onJumpTeam: () => undefined,
      onBackToReplay: () => undefined,
    }));
    expect(mapWithReturn).toContain('Back to 60s Replay');
    expect(mapWithReturn).toContain('LIVE REPLAY AVAILABLE');

    const planner2026 = renderToStaticMarkup(createElement(FearlessPlanner, {
      ...simulationOff,
      teams: [richOpp, richHome],
      clips: [clip],
      selectedTeamId: richOpp.teamId,
      plan,
      seriesGame: 1,
      lockedChampions: [],
      onWatchClip: () => undefined,
      onLockedChampionsChange: () => undefined,
      onSeriesGameChange: () => undefined,
    }));
    expect(planner2026).toContain('Latest 2026 starters');
  });

  it('delivers D20 intuitive UX: team tags, plain-English verdicts, letter tokens, unified scrubber, and G2 burn guidance', () => {
    expect(shortTeamTag('Team Liquid Alienware')).toBe('TL');
    expect(shortTeamTag('Cloud9 Kia')).toBe('C9');
    expect(shortTeamTag('FlyQuest')).toBe('FLY');
    expect(shortTeamTag('Shopify Rebellion')).toBe('SR');
    expect(shortTeamTag('LYON')).toBe('LYON');

    const deadJglClip: TurningPointClip = {
      ...clip,
      blueTeam: { id: 'c9-id', name: 'Cloud9 Kia', won: true },
      redTeam: { id: 'lyon-id', name: 'LYON', won: false },
      gainingTeamId: 'c9-id',
      gainingTeamName: 'Cloud9 Kia',
      breakingTeamId: 'lyon-id',
      breakingTeamName: 'LYON',
      geoMeta: { focusPit: 'BARON', blueSetupCount: 4, redSetupCount: 2 },
      roster: [
        { id: 'r-jgl', name: 'Oddie', champion: 'Wukong', role: 'JGL', side: 'red' },
        { id: 'r-mid', name: 'Saint', champion: 'Lissandra', role: 'MID', side: 'red' },
      ],
      frames: [{
        ...clip.frames[0],
        t: 1810,
        bg: 35000,
        rg: 32000,
        p: [
          ['r-jgl', 'r', BARON_COORDS.x, BARON_COORDS.y, 0, 1, 2],
          ['r-mid', 'r', BARON_COORDS.x, BARON_COORDS.y - 8400, 1, 2, 0],
        ],
      }],
    };
    const gaps = analyzePitSetupGaps(deadJglClip);
    const verdict = buildPlainEnglishVerdict(deadJglClip, gaps);
    expect(verdict).toContain('Cloud9 took Baron 4v2');
    expect(verdict).toContain('Wukong was dead (no Smite)');

    const stageHtml = renderToStaticMarkup(createElement(RiftCanvas, {
      clip: deadJglClip,
      currentTime: 1810,
      showTrails: false,
      showNames: false,
      showZones: true,
      seasonBreakCount: 22,
      onShowSeasonMap: () => undefined,
      onToggleTrails: () => undefined,
      onToggleNames: () => undefined,
      onToggleZones: () => undefined,
    }));
    expect(stageHtml).toContain('>J</text>');
    expect(stageHtml).toContain('>M</text>');
    expect(stageHtml).toContain('NO SMITE');
    expect(stageHtml).toContain('~22s LATE');
    expect(stageHtml).toContain('stage-mode-switch');

    const scrubberHtml = renderToStaticMarkup(createElement(GoldScrubber, {
      clip: {
        ...deadJglClip,
        frames: [
          { ...deadJglClip.frames[0], t: 1800, bg: 30000, rg: 31000 },
          { ...deadJglClip.frames[0], t: 1820, bg: 33000, rg: 31000 },
        ],
      },
      currentTime: 1810,
      isPlaying: false,
      speed: 1,
      onSeek: () => undefined,
      onTogglePlay: () => undefined,
      onCycleSpeed: () => undefined,
      onStep: () => undefined,
    }));
    expect(scrubberHtml).not.toContain('<input type="range"');
    expect(scrubberHtml).toContain('▲ C9 Ahead');
    expect(scrubberHtml).toContain('▼ LYON Ahead');
    expect(scrubberHtml).toContain('Flip → C9');

    const diagHtml = renderToStaticMarkup(createElement(BreakDiagnosis, {
      clip: deadJglClip,
      breakingProfile: opponent,
      targetBans: plan.targetBans,
      onJumpToEvent: () => undefined,
      onOpenFearlessPlan: () => undefined,
    }));
    expect(diagHtml).toContain('class="verdict-headline"');
    expect(diagHtml).toContain('Wukong was dead (no Smite)');
    expect(diagHtml).toContain('class="info-popover"');
    expect(diagHtml).toContain('Historical shares, not a prediction.');

    const oppWithPools = { ...opponent, rosterPools: c9Profile.rosterPools };
    const plannerG2Html = renderToStaticMarkup(createElement(FearlessPlanner, {
      ...simulationOff,
      teams: [oppWithPools, c9Profile],
      clips: [deadJglClip],
      selectedTeamId: oppWithPools.teamId,
      plan,
      seriesGame: 2,
      lockedChampions: [],
      onWatchClip: () => undefined,
      onLockedChampionsChange: () => undefined,
      onSeriesGameChange: () => undefined,
    }));
    expect(plannerG2Html).toContain('Used in this series');
    expect(plannerG2Html).toContain('Preview G1 burns');
    expect(plannerG2Html).toContain('Priority Target Bans (G2)');
    expect(plannerG2Html).toContain('+G2');
    expect(plannerG2Html).toContain('pinch-cell');

    expect(championInitials('Lee Sin')).toBe('LS');
    expect(championInitials('Jarvan IV')).toBe('JI');
    expect(championInitials('Seraphine')).toBe('SE');
    expect(renderToStaticMarkup(createElement(TeamHexCrest, { tag: 'TL' }))).toContain('>TL</text>');
    expect(renderToStaticMarkup(createElement(RoleIcon, { role: 'JGL' }))).toContain('role-emblem');
    expect(renderToStaticMarkup(createElement(ChampionMedallion, { champion: 'Ryze', role: 'MID' }))).toContain('>RY</span>');
    expect(renderToStaticMarkup(createElement(RadialGauge, {
      pct: 61.8, stroke: '#38bdf8', label: 'Win Rate', valueText: '61.8%', subText: '34W–21L',
    }))).toContain('61.8%');
    expect(parseUrlState('?team=47351&view=season').view).toBe('season');

    const titleHtml = renderToStaticMarkup(createElement(TitleScreen, {
      pack: {
        mode: 'hosted-demo-excerpt',
        generatedAt: '2026-12-26T00:00:00Z',
        licenseNotice: 'Match data provided by GRID. Not endorsed by Riot Games.',
        mapBounds: { minX: 0, maxX: 15000, minY: -300, maxY: 14700 },
        summary: {
          seriesParsed: 745,
          validGames: 1682,
          totalTurningPoints: 3363,
          leadFlipTurningPoints: 812,
          teamsProfiled: 44,
          pipelineSeconds: 32,
          roleVerification: {
            totalPlayerSlots: 16820,
            firstScuttleByJunglerPct: 99.0,
            firstScuttleSampleCount: 1682,
            supportLowestCsPct: 98.5,
            rawMatchesCanonicalRolePct: 99.1,
          },
          backtest: {
            splitDescription: 'LCS Split 3 Playoffs holdout',
            playoffSeriesCount: 10,
            evaluatedPlayoffBreaks: 50,
            teamTop1MatchPct: 48,
            teamTop2MatchPct: 78,
            globalTop2BaselinePct: 68,
          },
        },
        teams: [opponent, c9Profile],
        clips: [clip],
      },
      featuredClip: clip,
      teamsWithClips: [opponent],
      licenseNotice: 'Match data provided by GRID. Not endorsed by Riot Games.',
      onEnterWorkspace: () => undefined,
      onJumpTeam: () => undefined,
    }));
    expect(titleHtml).toContain('Enter Film Room');
    expect(titleHtml).toContain('60s 2D Replay');
    expect(titleHtml).toContain('Fearless Draft');
    expect(titleHtml).toContain('Season Break Map');
    expect(titleHtml).toContain('Match data provided by GRID. Not endorsed by Riot Games.');

    const guideHtml = renderToStaticMarkup(createElement(QuickGuideModal, {
      open: true,
      onClose: () => undefined,
      onSelectView: () => undefined,
    }));
    expect(guideHtml).toContain('How to use TapeRoom in 3 steps');
    expect(guideHtml).toContain('Play / Pause');
  });
});
