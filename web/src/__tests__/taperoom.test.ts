import { describe, expect, it } from 'vitest';
import {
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
  buildPlayerTelemetry,
  distanceToPit,
  getLiveTelemetrySummary,
  getRecentPlayerTrail,
  nearestObjectivePit,
} from '../lib/riftTelemetry';
import { filterTurningPointClips, getLinkedFilmContext, getObjectiveSeekTime } from '../lib/filmRoom';
import type { FearlessPlanResult } from '../data/interpolation';
import type { BreakBreakdown, ClipFrame, TeamProfile, TurningPointClip } from '../types';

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
});

describe('film-room quick filters and linked context', () => {
  const clips = [
    {
      clipId: 'flip-baron',
      blueTeam: { id: 'blue' },
      redTeam: { id: 'rival' },
      leadFlip: true,
      breakType: 'BARON_SETUP_COLLAPSE',
    },
    {
      clipId: 'flip-dragon',
      blueTeam: { id: 'blue' },
      redTeam: { id: 'other' },
      leadFlip: true,
      breakType: 'DRAGON_SETUP_LOSS',
    },
    {
      clipId: 'baron-no-flip',
      blueTeam: { id: 'other' },
      redTeam: { id: 'rival' },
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

  it('seeks two seconds before an objective event while clamping to the clip bounds', () => {
    expect(getObjectiveSeekTime(125, 100, 160)).toBe(123);
    expect(getObjectiveSeekTime(101, 100, 160)).toBe(100);
    expect(getObjectiveSeekTime(200, 100, 160)).toBe(160);
  });

  it('creates linked-film context only for the matching breaking team', () => {
    const clip = {
      clipId: 'linked-clip',
      breakingTeamId: 'rival',
      breakingTeamName: 'Rival Five',
      breakLabel: 'Baron setup collapse',
      inflectionSec: 1800,
      goldSwingBreaking: -3200,
    } as TurningPointClip;
    expect(getLinkedFilmContext(clip, 'rival')).toMatchObject({
      clipId: 'linked-clip',
      breakingTeamName: 'Rival Five',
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
  const plan = {
    targetBans: [],
    c9PicksByRole: {
      TOP: { player: 'Top Player', champions: [{ champion: 'Gnar', picks: 4, winRatePct: 75 }] },
      JGL: { player: 'Jungle Player', champions: [] },
      MID: { player: 'Mid Player', champions: [] },
      BOT: { player: 'Bot Player', champions: [] },
      SUP: { player: 'Support Player', champions: [] },
    },
    lockedCount: 1,
    deniedOpponentPicks: 4,
  } as FearlessPlanResult;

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
    expect(brief.markdown).toContain('No turning-point diagnosis matched this opponent.');
    expect(brief.markdown).not.toContain('Rival Five split before Baron');
  });
});
