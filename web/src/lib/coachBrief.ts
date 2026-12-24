import type { FearlessPlanResult } from '../data/interpolation';
import { formatClock, formatGoldShort } from '../data/interpolation';
import { formatLiftPp, pickTopLiftBreak, summarizePitSetup } from './breakLift';
import { formatBanBasis } from './draft';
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
  licenseNotice: string;
}): CoachBrief {
  const { opponent, plan, seriesGame, lockedChampions, licenseNotice } = input;
  const seriesLength = input.seriesLength ?? 5;
  const focusLabel = input.selfScout ? 'Self-scout' : 'Opponent';
  const clip = input.clip?.breakingTeamId === opponent.teamId ? input.clip : null;
  const evidence = clip
    ? `${clip.event} · Game ${clip.gameNumber} · Ref ${formatClock(clip.inflectionSec)} · ${clip.stage}`
    : input.selfScout ? 'No matching self-scout clip available' : 'No opponent-matched turning-point clip available';
  const currentBreak = clip?.breakType
    ? opponent.breakBreakdown.find((row) => row.breakType === clip.breakType)
    : undefined;
  const topLiftBreak = pickTopLiftBreak(opponent.breakBreakdown);
  const pitSetup = clip ? summarizePitSetup(clip) : null;
  const diagnosis = clip
    ? [
        `${clip.headline} (${clip.breakLabel})`,
        `${clip.breakingTeamName} gold diff ${clip.goldBeforeBreaking == null ? '—' : formatGoldShort(clip.goldBeforeBreaking)} → ${clip.goldAfterBreaking == null ? '—' : formatGoldShort(clip.goldAfterBreaking)}; 60-second gold swing: ${formatGoldShort(clip.goldSwingBreaking)} against ${clip.breakingTeamName}.`,
        ...clip.diagnosis,
        ...(clip.draftAction ? [`${input.selfScout ? 'Opponent threat' : 'Coaching call'}: ${clip.draftAction}`] : []),
      ]
    : [input.selfScout ? 'No turning-point diagnosis matched our team.' : 'No turning-point diagnosis matched this opponent.'];
  const totalBreaks = opponent.totalBreaksAgainst || 0;
  const sampleText = (count: number) =>
    `${count}/${totalBreaks || '—'} breaks${count < LOW_SAMPLE ? ', low sample' : ''}`;
  const pitSample = opponent.pitBreakSample;
  const leagueLines = [
    currentBreak?.liftPp !== undefined
      ? `Current break: ${currentBreak.sharePct.toFixed(1)}% (${sampleText(currentBreak.count)}) vs league ${currentBreak.leagueSharePct?.toFixed(1) ?? '—'}% · ${formatLiftPp(currentBreak.liftPp)}.`
      : 'Current-break league-relative lift: unavailable.',
    topLiftBreak?.liftPp !== undefined
      ? `Highest league-relative vulnerability: ${topLiftBreak.short} (${sampleText(topLiftBreak.count)}) · ${formatLiftPp(topLiftBreak.liftPp)}.`
      : 'Highest league-relative vulnerability: unavailable.',
    opponent.outnumberedBreakPct != null
      ? `Outnumbered at -15s in ${opponent.outnumberedBreakPct.toFixed(1)}% of pit breaks${opponent.leagueOutnumberedBreakPct != null ? ` vs league ${opponent.leagueOutnumberedBreakPct.toFixed(1)}%` : ''} (n=${pitSample ?? '—'}${pitSample != null && pitSample < LOW_SAMPLE ? ', low sample' : ''}).`
      : 'Outnumbered-at-setup rate: unavailable.',
    'Historical frequency in parsed games; descriptive, not a prediction.',
  ];
  const setupLine = pitSetup && clip
    ? `${formatClock(clip.inflectionSec - 15)} (-15s before the analysis reference) ${pitSetup.focusPit} setup: ${clip.breakingTeamName} ${pitSetup.teamCount} vs ${clip.gainingTeamName ?? 'Opponent'} ${pitSetup.oppCount} · ${pitSetup.delta > 0 ? `+${pitSetup.delta}` : pitSetup.delta} player(s) for the breaking team (map order: Blue ${clip.blueTeam?.name ?? 'Blue'} ${clip.geoMeta.blueSetupCount} v Red ${clip.redTeam?.name ?? 'Red'} ${clip.geoMeta.redSetupCount}).`
    : 'No -15s pit setup counts available for the matched clip.';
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
  const byGameNote =
    input.gameLocks && input.gameLocks.length > 0 && new Set(input.gameLocks.map((e) => e.game)).size > 1
      ? ` (${Array.from(new Set(input.gameLocks.map((e) => e.game)))
          .sort((a, b) => a - b)
          .map(
            (g) =>
              `G${g}: ${input.gameLocks!
                .filter((e) => e.game === g)
                .map((e) => e.champion)
                .join(', ')}`,
          )
          .join(' · ')})`
      : '';
  const sideSplitsLine = `Side & mid-game splits: Blue ${opponent.blueWinRatePct}% WR / Red ${opponent.redWinRatePct}% WR · 15m +1k conversion ${opponent.lead15ConversionPct != null ? `${opponent.lead15ConversionPct}% (n=${opponent.lead15Sample})` : '—'} · 15m deficit comeback ${opponent.deficit15ComebackPct != null ? `${opponent.deficit15ComebackPct}% (n=${opponent.deficit15Sample})` : '—'}.`;
  const sections: CoachBriefSection[] = [
    { heading: 'Turning-Point Diagnosis', lines: diagnosis },
    { heading: 'League-Relative Read', lines: leagueLines },
    { heading: '-15s Objective Setup', lines: [setupLine] },
    {
      heading: `Fearless G1–G${seriesLength} Plan · Active G${seriesGame}`,
      lines: [
        `Active series state: Game ${seriesGame} of ${seriesLength} (Bo${seriesLength}).`,
        sideSplitsLine,
        'Lock = picked earlier in this series and unavailable under Fearless; bans apply only to the current game.',
        `Manual · Burned champions: ${lockedChampions.length ? `${lockedChampions.join(', ')}${byGameNote}` : 'None'}.`,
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
    '',
    ...sections.flatMap((section) => [
      `## ${section.heading}`,
      ...section.lines.map((line) => `- ${line}`),
      '',
    ]),
  ].join('\n').trim();

  return { focusLabel, opponentName: opponent.name, evidence, sections, markdown };
}