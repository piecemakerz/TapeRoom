export type Side = 'blue' | 'red';
export type Role = 'TOP' | 'JGL' | 'MID' | 'BOT' | 'SUP';

/** [playerId, sideChar('b'|'r'), x, y, alive(1|0), kills, deaths] */
export type CompactPlayerFrame = [string, string, number, number, number, number, number];

export interface ClipFrame {
  t: number;
  bg: number;
  rg: number;
  bv: number | null;
  rv: number | null;
  bf: number | null;
  rf: number | null;
  p: CompactPlayerFrame[];
}

export interface ClipEvent {
  t: number;
  kind: 'KILL' | 'BARON' | 'DRAGON' | 'ELDER_DRAGON' | 'HERALD' | 'VOID_GRUB' | 'TOWER';
  teamId: string;
  side: string;
  actorId: string;
  actorName: string;
  actorChamp?: string;
  targetId?: string;
  targetName?: string;
  targetChamp?: string;
  x: number;
  y: number;
}

export interface TowerInfo {
  id: string;
  type: string;
  side: string;
  x: number;
  y: number;
  destroyedAt: number | null;
}

export interface RosterPlayer {
  id: string;
  name: string;
  champion: string;
  role: Role;
  side: Side;
}

export interface TurningPointClip {
  clipId: string;
  seriesId: string;
  gameId: string;
  gameNumber: number;
  event: string;
  stage: string;
  date: string;
  patch: string;
  durationSec: number;
  startSec: number;
  inflectionSec: number;
  endSec: number;
  impactScore: number;
  leadFlip: boolean;
  breakType: string;
  breakLabel: string;
  counterArchetype: string;
  draftAction: string;
  headline: string;
  eventSummary: string;
  diagnosis: string[];
  blueTeam: { id: string; name: string; won: boolean };
  redTeam: { id: string; name: string; won: boolean };
  breakingTeamId: string;
  breakingTeamName: string;
  breakingSide: Side;
  gainingTeamId: string;
  gainingTeamName: string;
  gainingSide: Side;
  goldBeforeBreaking: number;
  goldAfterBreaking: number;
  goldSwingBreaking: number;
  geoMeta: {
    focusPit?: 'BARON' | 'DRAGON' | null;
    blueSetupCount?: number;
    redSetupCount?: number;
    isolatedAt?: [number, number];
    laneSide?: 'TOP' | 'BOT';
    nearestAllyDist?: number | null;
    towersFallen?: number;
    killsInWindow?: number;
  };
  roster: RosterPlayer[];
  towers: TowerInfo[];
  frames: ClipFrame[];
  events: ClipEvent[];
}

export interface BreakBreakdown {
  breakType: string;
  label: string;
  short: string;
  count: number;
  sharePct: number;
  leagueSharePct?: number;
  liftPp?: number;
  avgGoldSwing: number;
  counterArchetype: string;
  draftAction: string;
}

export type BreakZoneId =
  | 'BARON_PIT'
  | 'DRAGON_PIT'
  | 'TOP_SIDE'
  | 'BOT_SIDE'
  | 'TOWER_LANE'
  | 'MID_RIVER';

export interface BreakZoneStat {
  zone: BreakZoneId;
  label: string;
  count: number;
  sharePct: number;
  avgGoldSwing: number;
}

export interface TimingBreakdown {
  window: '14-22m' | '22-32m' | '32m+';
  count: number;
  sharePct: number;
  leagueSharePct?: number;
  liftPp?: number;
}

export interface ChampionBreakContext {
  caused: number;
  suffered: number;
}

export interface TeamChampionStat {
  champion: string;
  role: Role;
  picks: number;
  wins: number;
  winRatePct: number;
  bansAgainst: number;
  breakContexts?: Record<string, ChampionBreakContext>;
}

export interface PlayerPool {
  playerId: string;
  name: string;
  role: Role;
  games: number;
  champions: {
    champion: string;
    picks: number;
    wins: number;
    winRatePct: number;
  }[];
}

export interface TeamProfile {
  teamId: string;
  name: string;
  isLcs2026: boolean;
  seasonScope?: '2026' | 'all';
  events: string[];
  recentDate: string;
  games: number;
  wins: number;
  winRatePct: number;
  blueWinRatePct: number;
  redWinRatePct: number;
  lead15ConversionPct: number | null;
  lead15Sample: number;
  deficit15ComebackPct: number | null;
  deficit15Sample: number;
  avgBaronPowerPlay: number;
  baronSample: number;
  avgEndVision: number | null;
  avgForwardPct: number | null;
  totalBreaksAgainst: number;
  totalBreaksCaused: number;
  breakBreakdown: BreakBreakdown[];
  breakZones?: BreakZoneStat[];
  timingBreakdown?: TimingBreakdown[];
  avgPitSetupDelta?: number | null;
  avgPitSetupDeltaWhenGaining?: number | null;
  outnumberedBreakPct?: number | null;
  leagueOutnumberedBreakPct?: number | null;
  pitBreakSample?: number;
  pitGainSample?: number;
  topChampions: TeamChampionStat[];
  rosterPools: PlayerPool[];
}

export interface CorpusSummary {
  seriesParsed: number;
  validGames: number;
  totalTurningPoints: number;
  leadFlipTurningPoints: number;
  teamsProfiled: number;
  pipelineSeconds: number;
  roleVerification: {
    totalPlayerSlots: number;
    firstScuttleByJunglerPct: number;
    firstScuttleSampleCount: number;
    supportLowestCsPct: number;
    rawMatchesCanonicalRolePct: number;
  };
  backtest: {
    splitDescription: string;
    playoffSeriesCount: number;
    evaluatedPlayoffBreaks: number;
    teamTop1MatchPct: number;
    teamTop2MatchPct: number;
    globalTop2BaselinePct: number;
    globalTop1BaselinePct?: number;
    liftTop1MatchPct?: number;
    liftTop2MatchPct?: number;
    liftTop1LeagueExpectedPct?: number;
    liftTop2LeagueExpectedPct?: number;
    liftTop1EdgePp?: number;
    teamsEvaluated?: number;
    liftMethod?: string;
  };
  rollingBacktest?: {
    splitDescription: string;
    evaluatedSeries: number;
    evaluatedBreaks: number;
    teamsEvaluated: number;
    teamTop1MatchPct: number;
    teamTop2MatchPct: number;
    globalTop1BaselinePct: number;
    globalTop2BaselinePct: number;
    liftTop1MatchPct: number;
    liftTop1LeagueExpectedPct: number;
    liftTop1EdgePp: number;
    liftTop2MatchPct: number;
    liftTop2LeagueExpectedPct: number;
    liftTop2EdgePp: number;
  };
  pitSetupSignal?: {
    pitBreakSample: number;
    outnumberedCount: number;
    tiedCount: number;
    outnumberingCount: number;
    outnumberedPct: number | null;
    tiedPct: number | null;
    outnumberingPct: number | null;
    unequalSample: number;
    outnumberedGivenUnequalPct: number | null;
    avgBreakingDelta: number | null;
    avgGoldSwingOutnumbered: number | null;
    avgGoldSwingNotOutnumbered: number | null;
  };
}

export interface TapeRoomPack {
  mode: 'local-full' | 'hosted-demo-excerpt';
  generatedAt: string;
  licenseNotice: string;
  mapBounds: { minX: number; maxX: number; minY: number; maxY: number };
  summary: CorpusSummary;
  teams: TeamProfile[];
  clips: TurningPointClip[];
}
