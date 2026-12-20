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

  it('assigns exact 14m+, 22m, and 32m timing boundaries', () => {
    expect([1319, 1320, 1919, 1920].map(timingWindowForSec)).toEqual([
      '14-22m',
      '22-32m',
      '22-32m',
      '32m+',
    ]);
  });
});
