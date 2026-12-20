import type { FearlessPlanResult } from '../data/interpolation';
import { formatClock, formatGoldShort } from '../data/interpolation';
import { formatLiftPp, pickTopLiftBreak, summarizePitSetup } from './breakLift';
import type { Role, TeamProfile, TurningPointClip } from '../types';

export interface CoachBriefSection {
  heading: string;
  lines: string[];
}

export interface CoachBrief {
  opponentName: string;
  evidence: string;
  sections: CoachBriefSection[];
  markdown: string;
}

const ROLES: Role[] = ['TOP', 'JGL', 'MID', 'BOT', 'SUP'];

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
  lockedChampions: string[];
  licenseNotice: string;
}): CoachBrief {
  const { opponent, plan, seriesGame, lockedChampions, licenseNotice } = input;
  const clip = input.clip?.breakingTeamId === opponent.teamId ? input.clip : null;
  const evidence = clip
    ? `${clip.event} · Game ${clip.gameNumber} · ${formatClock(clip.inflectionSec)} · ${clip.stage}`
    : 'No opponent-matched turning-point clip available';
  const currentBreak = clip?.breakType
    ? opponent.breakBreakdown.find((row) => row.breakType === clip.breakType)
    : undefined;
  const topLiftBreak = pickTopLiftBreak(opponent.breakBreakdown);
  const pitSetup = clip ? summarizePitSetup(clip) : null;
  const diagnosis = clip
    ? [
        `${clip.headline} (${clip.breakLabel})`,
        `60-second gold swing: ${formatGoldShort(clip.goldSwingBreaking)} against ${clip.breakingTeamName}.`,
        ...clip.diagnosis,
      ]
    : ['No turning-point diagnosis matched this opponent.'];
  const leagueLines = [
    currentBreak?.liftPp !== undefined
      ? `Current break: ${currentBreak.sharePct.toFixed(1)}% vs league ${currentBreak.leagueSharePct?.toFixed(1) ?? '—'}% · ${formatLiftPp(currentBreak.liftPp)}.`
      : 'Current-break league-relative lift: unavailable.',
    topLiftBreak?.liftPp !== undefined
      ? `Highest league-relative vulnerability: ${topLiftBreak.short} · ${formatLiftPp(topLiftBreak.liftPp)}.`
      : 'Highest league-relative vulnerability: unavailable.',
  ];
  const setupLine = pitSetup
    ? `-15s ${pitSetup.focusPit} setup: ${clip?.breakingTeamName ?? 'Breaking team'} ${pitSetup.teamCount} vs ${clip?.gainingTeamName ?? 'Opponent'} ${pitSetup.oppCount} · ${pitSetup.delta > 0 ? `+${pitSetup.delta}` : pitSetup.delta} player(s) for the breaking team.`
    : 'No -15s pit setup counts available for the matched clip.';
  const banLine = plan.targetBans.length
    ? plan.targetBans
        .map((champion) => `${champion.champion} (${champion.role}; ${champion.picks} picks, ${champion.winRatePct}% WR)`)
        .join(', ')
    : 'No target bans available after the current locks.';
  const roleLines = ROLES.map((role) => {
    const slot = plan.c9PicksByRole[role];
    const champions = slot?.champions.map((champion) => `${champion.champion} (${champion.winRatePct}% WR)`).join(', ');
    return `${role} · ${slot?.player ?? 'C9 Roster'}: ${champions || 'flex required / no remaining pool'}`;
  });
  const sections: CoachBriefSection[] = [
    { heading: 'Turning-Point Diagnosis', lines: diagnosis },
    { heading: 'League-Relative Read', lines: leagueLines },
    { heading: '-15s Objective Setup', lines: [setupLine] },
    {
      heading: `Fearless G1–G5 Plan · Active G${seriesGame}`,
      lines: [
        `Active series state: Game ${seriesGame} of 5.`,
        `Burned champions: ${lockedChampions.length ? lockedChampions.join(', ') : 'None'}.`,
        `Priority target bans: ${banLine}`,
        ...roleLines,
      ],
    },
    { heading: 'Data Notice', lines: [licenseNotice] },
  ];
  const markdown = [
    '# TapeRoom Coach Brief',
    '',
    `**Opponent:** ${opponent.name}`,
    `**Evidence:** ${evidence}`,
    '',
    ...sections.flatMap((section) => [
      `## ${section.heading}`,
      ...section.lines.map((line) => `- ${line}`),
      '',
    ]),
  ].join('\n').trim();

  return { opponentName: opponent.name, evidence, sections, markdown };
}