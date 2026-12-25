import type { FearlessPlanResult } from '../data/interpolation';
import { formatClock, formatGoldShort } from '../data/interpolation';
import { formatLiftPp, pickTopLiftBreak, summarizePitSetup } from './breakLift';
import { formatBanBasis } from './draft';
import { analyzePitSetupGaps, formatPitSetupGaps } from './riftTelemetry';
import type { GameLockEntry } from './draft';
import type { Role, TeamProfile, TurningPointClip } from '../types';

export interface CoachBriefSection {
  heading: string;
  lines: string[];
}

export interface CoachBrief {
  focusLabel: string;
  opponentName: string;
  evidence: string;
  sections: CoachBriefSection[];
  markdown: string;
}

const ROLES: Role[] = ['TOP', 'JGL', 'MID', 'BOT', 'SUP'];
const LOW_SAMPLE = 5;

export function selectOpponentEvidence(
  clips: TurningPointClip[],
  opponentTeamId: string,
  preferredClipId?: string,
): TurningPointClip | null {
  const opponentClips = clips.filter((clip) => clip.breakingTeamId === opponentTeamId);
  return (
    opponentClips.find((clip) => clip.clipId === preferredClipId) ??
    [...opponentClips].sort((a, b) => b.impactScore - a.impactScore)[0] ??
    null
  );
}

export function createCoachBrief(input: {
  opponent: TeamProfile;
  clip: TurningPointClip | null;
  plan: FearlessPlanResult;
  seriesGame: number;
  seriesLength?: 3 | 5;
  lockedChampions: string[];
  gameLocks?: GameLockEntry[];
  simulatedChampions?: string[];
  selfScout?: boolean;
  hasHomePool?: boolean;
  shareUrl?: string;
  licenseNotice: string;
}): CoachBrief {
  const { opponent, plan, seriesGame, lockedChampions, licenseNotice } = input;
  const seriesLength = input.seriesLength ?? 5;
  const focusLabel = input.selfScout ? 'Self-scout' : 'Opponent';
  const clip = input.clip?.breakingTeamId === opponent.teamId ? input.clip : null;
  const topSeasonBreak = opponent.breakBreakdown[0];
  const evidence = clip
    ? `${clip.event} · Game ${clip.gameNumber} · Ref ${formatClock(clip.inflectionSec)} · ${clip.stage}`
    : `Aggregated ${opponent.seasonScope === '2026' ? '2026 ' : ''}season profile (${opponent.games}g, ${opponent.wins}W–${opponent.games - opponent.wins}L · ${opponent.winRatePct}% WR; no hosted 60s clip attached)`;
  const currentBreak = clip?.breakType
    ? opponent.breakBreakdown.find((row) => row.breakType === clip.breakType)
    : topSeasonBreak;
  const topLiftBreak = pickTopLiftBreak(opponent.breakBreakdown);
  const pitSetup = clip ? summarizePitSetup(clip) : null;
  const setupMissingLine = clip ? formatPitSetupGaps(analyzePitSetupGaps(clip)) : null;
  const hasPipelineGoldSwing = Boolean(clip?.diagnosis.some((line) => /^Gold swing:/i.test(line.trim())));
  const diagnosis = clip
    ? [
        `${clip.headline} (${clip.breakLabel})`,
        ...(hasPipelineGoldSwing
          ? []
          : [
              `${clip.breakingTeamName} gold diff ${clip.goldBeforeBreaking == null ? '—' : formatGoldShort(clip.goldBeforeBreaking)} → ${clip.goldAfterBreaking == null ? '—' : formatGoldShort(clip.goldAfterBreaking)}; 60-second gold swing: ${formatGoldShort(clip.goldSwingBreaking)} against ${clip.breakingTeamName}.`,
            ]),
        ...clip.diagnosis,
        ...(clip.draftAction ? [`${input.selfScout ? 'Opponent threat' : 'Coaching call'}: ${clip.draftAction}`] : []),
      ]
    : topSeasonBreak
      ? [
          `${input.selfScout ? 'Self-scout season profile' : 'Opponent season profile'} (${opponent.games}g · ${opponent.winRatePct}% WR; no hosted 60s turning-point clip matched).`,
          `Primary 14m+ vulnerability: ${topSeasonBreak.label} (${topSeasonBreak.count}/${opponent.totalBreaksAgainst || '—'} breaks, ${topSeasonBreak.sharePct}% share, avg ${formatGoldShort(topSeasonBreak.avgGoldSwing)}).`,
          `${input.selfScout ? 'Opponent threat' : 'Counter archetype'}: ${topSeasonBreak.counterArchetype} — ${topSeasonBreak.draftAction}`,
        ]
      : [input.selfScout ? 'No turning-point diagnosis matched our team.' : 'No turning-point diagnosis matched this opponent.'];
  const totalBreaks = opponent.totalBreaksAgainst || 0;
  const sampleText = (count: number) =>
    `${count}/${totalBreaks || '—'} breaks${count < LOW_SAMPLE ? ', low sample' : ''}`;
  const pitSample = opponent.pitBreakSample;
  const leagueLines = [
    currentBreak?.liftPp !== undefined
      ? `${clip ? 'Current break' : 'Primary break'}: ${currentBreak.sharePct.toFixed(1)}% (${sampleText(currentBreak.count)}) vs league ${currentBreak.leagueSharePct?.toFixed(1) ?? '—'}% · ${formatLiftPp(currentBreak.liftPp)}.`
      : 'Current-break league-relative lift: unavailable.',
    topLiftBreak?.liftPp !== undefined
      ? `Highest league-relative vulnerability: ${topLiftBreak.short} (${sampleText(topLiftBreak.count)}) · ${formatLiftPp(topLiftBreak.liftPp)}.`
      : 'Highest league-relative vulnerability: unavailable.',
    opponent.outnumberedBreakPct != null
      ? `Outnumbered at -15s in ${opponent.outnumberedBreakPct.toFixed(1)}% of pit breaks${opponent.leagueOutnumberedBreakPct != null ? ` vs league ${opponent.leagueOutnumberedBreakPct.toFixed(1)}%` : ''} (n=${pitSample ?? '—'}${pitSample != null && pitSample < LOW_SAMPLE ? ', low sample' : ''}).`
      : 'Outnumbered-at-setup rate: unavailable.',
    'Historical frequency in parsed games; descriptive, not a prediction.',
  ];
  const spatialSection: CoachBriefSection = pitSetup && clip
    ? {
        heading: '-15s Objective Setup',
        lines: [
          `${formatClock(clip.inflectionSec - 15)} (-15s before the analysis reference) ${pitSetup.focusPit} setup: ${clip.breakingTeamName} ${pitSetup.teamCount} vs ${clip.gainingTeamName ?? 'Opponent'} ${pitSetup.oppCount} · ${pitSetup.delta > 0 ? `+${pitSetup.delta}` : pitSetup.delta} player(s) for the breaking team (map order: Blue ${clip.blueTeam?.name ?? 'Blue'} ${clip.geoMeta.blueSetupCount} v Red ${clip.redTeam?.name ?? 'Red'} ${clip.geoMeta.redSetupCount}).`,
          ...(setupMissingLine ? [setupMissingLine] : []),
        ],
      }
    : clip
      ? {
          heading: 'Spatial & Window Context',
          lines: [
            clip.geoMeta.isolatedAt
              ? `Isolated ${clip.geoMeta.laneSide ?? (clip.geoMeta.isolatedAt[0] < clip.geoMeta.isolatedAt[1] ? 'TOP' : 'BOT')} side-lane catch (${clip.geoMeta.nearestAllyDist != null ? `${(clip.geoMeta.nearestAllyDist / 1000).toFixed(1)}k u to nearest ally` : '3.6k u isolation zone'}) · ${clip.eventSummary || 'Overextended catch'}.`
              : clip.geoMeta.towersFallen
                ? `Tower cascade: ${clip.geoMeta.towersFallen} ${clip.geoMeta.towersFallen === 1 ? 'tower' : 'towers'} fallen in the 60s window (${clip.eventSummary || 'Objective tempo collapse'}).`
                : `Window tempo: ${clip.eventSummary || 'Mid/late skirmish swing'} at ${formatClock(clip.inflectionSec)} (${formatGoldShort(clip.goldSwingBreaking)}).`,
          ],
        }
      : {
          heading: 'Season 2D Break Footprint',
          lines: [
            opponent.breakZones?.length
              ? `Top 14m+ break zones (n=${opponent.totalBreaksAgainst}): ${opponent.breakZones
                  .slice(0, 3)
                  .map((z) => `${z.label} ${z.sharePct.toFixed(1)}% (${z.count}x, avg ${formatGoldShort(z.avgGoldSwing)})`)
                  .join(' · ')}.`
              : opponent.breakBreakdown.length
                ? `Top 14m+ break patterns (n=${opponent.totalBreaksAgainst || opponent.breakBreakdown.reduce((acc, row) => acc + row.count, 0)}): ${opponent.breakBreakdown
                    .slice(0, 3)
                    .map((b) => `${b.short} ${b.sharePct.toFixed(1)}% (${b.count}x)`)
                    .join(' · ')}.`
                : 'Aggregated season break footprint unavailable.',
          ],
        };
  const banBasis = formatBanBasis(plan.activeBreakShort, plan.hasBreakEvidence);
  const banLine = plan.targetBans.length
    ? plan.targetBans
        .map((champion) =>
          `${champion.champion} (${champion.role}; ${champion.picks} picks, ${champion.winRatePct}% WR${champion.breakTag ? `; ${champion.breakTag}` : ''})`,
        )
        .join(', ')
    : 'No ban candidates available after the current locks.';
  const exploitLine = plan.exploitPicks?.length
    ? `${input.selfScout ? 'Vulnerability watch (suffered breaks / low WR)' : 'Leave open / exploit (low WR / suffered breaks)'}: ${plan.exploitPicks
        .map((c) => `${c.champion} (${c.role}; ${c.picks}g, ${c.winRatePct}% WR${c.breakTag ? `; ${c.breakTag}` : ''})`)
        .join(', ')}.`
    : null;
  const pinchBasis = plan.pinchBasis || 'winning comfort (≥3g & ≥50% WR)';
  const pinchSummary = opponent.rosterPools.length > 0 && plan.opponentPicksByRole
    ? plan.pinchRoles.length > 0
      ? `${input.selfScout ? 'Our Fearless pinch risks' : `${opponent.name} Fearless pinch targets`} (≤2 left · ${pinchBasis}): ${plan.pinchRoles
          .map((role) => `${role} · ${plan.opponentPicksByRole[role].player} (${plan.opponentPicksByRole[role].provenRemaining})`)
          .join(', ')}.`
      : `${input.selfScout ? 'Our role depth' : `${opponent.name} role depth`} (${pinchBasis}): all 5 roles hold ≥3 picks (thinnest: ${[...ROLES]
          .sort((a, b) => plan.opponentPicksByRole[a].provenRemaining - plan.opponentPicksByRole[b].provenRemaining)
          .slice(0, 2)
          .map((role) => `${role} ${plan.opponentPicksByRole[role].provenRemaining}`)
          .join(', ')}).`
    : null;
  const roleLines = ROLES.map((role) => {
    const slot = plan.c9PicksByRole[role];
    const champions = slot?.champions.map((champion) => `${champion.champion} (${champion.winRatePct}% WR)`).join(', ');
    return `${role} · ${slot?.player ?? 'C9 Roster'}: ${champions || 'flex required / no remaining pool'}`;
  });
  const multiGameSummary =
    input.gameLocks && input.gameLocks.length > 0 && new Set(input.gameLocks.map((e) => e.game)).size > 1
      ? Array.from(new Set(input.gameLocks.map((e) => e.game)))
          .sort((a, b) => a - b)
          .map(
            (g) =>
              `G${g}: ${input.gameLocks!
                .filter((e) => e.game === g)
                .map((e) => e.champion)
                .join(', ')}`,
          )
          .join(' · ')
      : '';
  const manualBurnLine = !lockedChampions.length
    ? 'Manual · Burned champions: None.'
    : multiGameSummary
      ? `Manual · Burned champions (${lockedChampions.length}): ${multiGameSummary}.`
      : `Manual · Burned champions: ${lockedChampions.join(', ')}.`;
  const sideSplitsLine = `Side & mid-game splits: Blue ${opponent.blueWinRatePct}% WR / Red ${opponent.redWinRatePct}% WR · 15m +1k conversion ${opponent.lead15ConversionPct != null ? `${opponent.lead15ConversionPct}% (n=${opponent.lead15Sample})` : '—'} · 15m deficit comeback ${opponent.deficit15ComebackPct != null ? `${opponent.deficit15ComebackPct}% (n=${opponent.deficit15Sample})` : '—'}.`;
  const sections: CoachBriefSection[] = [
    { heading: 'Turning-Point Diagnosis', lines: diagnosis },
    { heading: 'League-Relative Read', lines: leagueLines },
    spatialSection,
    {
      heading: `Fearless G1–G${seriesLength} Plan · Active G${seriesGame}`,
      lines: [
        `Active series state: Game ${seriesGame} of ${seriesLength} (Bo${seriesLength}).`,
        sideSplitsLine,
        'Lock = picked earlier in this series and unavailable under Fearless; bans apply only to the current game.',
        manualBurnLine,
        `Simulated only: ${input.simulatedChampions?.join(', ') || 'None'}.`,
        `${input.selfScout ? 'Likely bans against us' : 'Priority target bans'}: ${banLine}`,
        ...(exploitLine ? [exploitLine] : []),
        banBasis,
        ...(pinchSummary ? [pinchSummary] : []),
        ...(input.hasHomePool === false ? ['Cloud9 role pools unavailable.'] : ['Cloud9 role pools:', ...roleLines]),
      ],
    },
    { heading: 'Data Notice', lines: [licenseNotice] },
  ];
  const markdown = [
    '# TapeRoom Coach Brief',
    '',
    `**${focusLabel}:** ${opponent.name}`,
    `**Evidence:** ${evidence}`,
    ...(input.shareUrl ? [`**Live Link:** ${input.shareUrl}`] : []),
    '',
    ...sections.flatMap((section) => [
      `## ${section.heading}`,
      ...section.lines.map((line) => `- ${line}`),
      '',
    ]),
  ].join('\n').trim();

  return { focusLabel, opponentName: opponent.name, evidence, sections, markdown };
}