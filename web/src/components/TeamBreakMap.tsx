import React, { useId } from 'react';
import { MAP_SIZE, formatGoldShort } from '../data/interpolation';
import { TacticalTerrain } from './TacticalTerrain';
import type { BreakZoneId, BreakZoneStat, TeamProfile, TurningPointClip } from '../types';

interface TeamBreakMapProps {
  team: TeamProfile;
  teamsWithClips: TeamProfile[];
  allClips: TurningPointClip[];
  clipCountByTeam: Map<string, number>;
  validGames: number;
  onJumpTeam: (teamId: string) => void;
  onBackToReplay?: () => void;
}

const BREAK_SHORT_LABEL: Record<string, string> = {
  BARON_SETUP_COLLAPSE: 'Baron Setup',
  DRAGON_SOUL_THROW: 'Dragon Setup',
  SIDE_LANE_OVEREXTENSION: 'Side Overextend',
  TOWER_TEMPO_COLLAPSE: 'Tower Tempo',
  MID_GAME_SKIRMISH_FLIP: 'Teamfight Flip',
};

const ZONE_ANCHORS: Record<BreakZoneId, { sx: number; sy: number; short: string }> = {
  BARON_PIT: { sx: 197, sy: 172, short: 'BARON' },
  DRAGON_PIT: { sx: 398, sy: 406, short: 'DRAGON' },
  TOP_SIDE: { sx: 112, sy: 108, short: 'TOP SIDE' },
  BOT_SIDE: { sx: 486, sy: 492, short: 'BOT SIDE' },
  TOWER_LANE: { sx: 454, sy: 152, short: 'SIEGE / LANE' },
  MID_RIVER: { sx: 300, sy: 296, short: 'MID / RIVER' },
};

function deriveFallbackZones(team: TeamProfile): BreakZoneStat[] {
  const map: Record<string, BreakZoneId> = {
    BARON_SETUP_COLLAPSE: 'BARON_PIT',
    DRAGON_SOUL_THROW: 'DRAGON_PIT',
    SIDE_LANE_OVEREXTENSION: 'TOP_SIDE',
    TOWER_TEMPO_COLLAPSE: 'TOWER_LANE',
    MID_GAME_SKIRMISH_FLIP: 'MID_RIVER',
  };
  return team.breakBreakdown
    .filter((row) => map[row.breakType])
    .map((row) => ({
      zone: map[row.breakType],
      label: row.short,
      count: row.count,
      sharePct: row.sharePct,
      avgGoldSwing: row.avgGoldSwing,
    }));
}

export const TeamBreakMap: React.FC<TeamBreakMapProps> = ({
  team,
  teamsWithClips,
  allClips,
  clipCountByTeam,
  validGames,
  onJumpTeam,
  onBackToReplay,
}) => {
  const idPrefix = useId().replace(/:/g, '');
  const zones = team.breakZones?.length ? team.breakZones : deriveFallbackZones(team);
  const maxShare = Math.max(10, ...zones.map((z) => z.sharePct));
  const lowSample = team.totalBreaksAgainst < 15;
  const setupBreak =
    team.avgPitSetupDelta != null
      ? `${team.avgPitSetupDelta > 0 ? '+' : ''}${team.avgPitSetupDelta.toFixed(1)}`
      : '—';
  const setupGain =
    team.avgPitSetupDeltaWhenGaining != null
      ? `${team.avgPitSetupDeltaWhenGaining > 0 ? '+' : ''}${team.avgPitSetupDeltaWhenGaining.toFixed(1)}`
      : '—';

  return (
    <section className="center-stage team-break-map-stage" aria-label={`Season 2D macro fingerprint for ${team.name}`}>
      <div className="rift-stage">
        <div className="broadcast-hud profile-map-hud">
          <div className="hud-team blue">
            <span className="side-dot blue" />
            <span className="team-label">{team.name}</span>
          </div>
          <div className="hud-center profile-map-center">
            <div className={`phase-badge ${lowSample ? 'preroll' : 'live'}`}>
              {lowSample ? `SEASON 2D MAP · LOW n=${team.totalBreaksAgainst}` : `SEASON 2D BREAK MAP · n=${team.totalBreaksAgainst}`}
            </div>
            <div className="profile-map-record mono">
              {team.wins}W–{team.games - team.wins}L ({team.winRatePct}%) · {team.seasonScope === '2026' ? '2026 LCS' : 'All'}
            </div>
          </div>
          <div className="hud-team red profile-side-wr mono">
            <span className="blue">B {team.blueWinRatePct}%</span>
            <span className="muted">/</span>
            <span className="red">R {team.redWinRatePct}%</span>
          </div>
        </div>

        <div className="live-telemetry mono" aria-label="Aggregated season setup metrics">
          <span><strong>PIT −15s</strong> Brk {setupBreak} / Gain {setupGain}</span>
          <span>
            <strong>OUTNUMBERED</strong>{' '}
            {team.outnumberedBreakPct != null ? `${team.outnumberedBreakPct.toFixed(1)}%` : '—'}
          </span>
          <span><strong>15m CONV</strong> {team.lead15ConversionPct != null ? `${team.lead15ConversionPct}%` : '—'}</span>
        </div>

        <div className="rift-svg-wrap profile-map-wrap">
          <svg
            viewBox={`0 0 ${MAP_SIZE} ${MAP_SIZE}`}
            className="rift-svg"
            role="img"
            aria-label={`Aggregated 2D macro break zones for ${team.name} across ${team.totalBreaksAgainst} parsed 14m+ breaks`}
          >
            <TacticalTerrain idPrefix={idPrefix} />

            {zones.map((z, idx) => {
              const anchor = ZONE_ANCHORS[z.zone];
              if (!anchor) return null;
              const ratio = z.sharePct / maxShare;
              const radius = 26 + ratio * 46;
              const isPrimary = idx === 0;
              const color = isPrimary ? '#FB7185' : idx === 1 ? '#FBBF24' : '#38BDF8';
              const subText = `${z.sharePct.toFixed(0)}% · ${z.count}x (${formatGoldShort(z.avgGoldSwing)})`;
              const pillW = Math.max(96, anchor.short.length * 8 + 20, subText.length * 7.6 + 20);
              const pillX = Math.max(pillW / 2 + 8, Math.min(MAP_SIZE - pillW / 2 - 8, anchor.sx));
              const pillY = Math.max(24, Math.min(MAP_SIZE - 34, anchor.sy));
              return (
                <g key={z.zone} className={`break-zone-node ${isPrimary ? 'primary' : ''}`}>
                  <circle
                    cx={anchor.sx}
                    cy={anchor.sy}
                    r={radius}
                    fill={color}
                    fillOpacity={isPrimary ? 0.24 : 0.14}
                    stroke={color}
                    strokeWidth={isPrimary ? 2.6 : 1.6}
                    strokeDasharray={isPrimary ? 'none' : '6 4'}
                  />
                  <g transform={`translate(${pillX}, ${pillY})`}>
                    <rect
                      x={-pillW / 2}
                      y={-18}
                      width={pillW}
                      height={36}
                      rx={8}
                      fill="#07111F"
                      fillOpacity="0.94"
                      stroke={color}
                      strokeWidth={isPrimary ? 1.8 : 1.1}
                    />
                    <text
                      y={-3}
                      textAnchor="middle"
                      fill={color}
                      fontSize="11.5"
                      fontFamily="JetBrains Mono"
                      fontWeight="700"
                    >
                      {anchor.short}
                    </text>
                    <text
                      y={12}
                      textAnchor="middle"
                      fill="#F8FAFC"
                      fontSize="11.5"
                      fontFamily="JetBrains Mono"
                      fontWeight="700"
                    >
                      {subText}
                    </text>
                  </g>
                </g>
              );
            })}

            <text
              x={MAP_SIZE / 2}
              y="26"
              textAnchor="middle"
              fill="#94a3b8"
              fontSize="11"
              fontFamily="JetBrains Mono"
              fontWeight="600"
            >
              AGGREGATED 14M+ SEASON BREAK FOOTPRINT · 6 SCHEMATIC ZONES
            </text>
          </svg>
        </div>
      </div>

      <div className="demo-cap-card demo-cap-strip">
        <div className="demo-cap-strip-head">
          <div className="demo-cap-head-row">
            <span className="eyebrow mono">
              {onBackToReplay ? 'SEASON 2D BREAK FOOTPRINT · LIVE REPLAY AVAILABLE' : 'HOSTED §4(B) EXCERPT BOUNDARY'}
            </span>
            {onBackToReplay && (
              <button type="button" className="btn-primary btn-back-replay mono" onClick={onBackToReplay}>
                ← Back to 60s Replay
              </button>
            )}
          </div>
          <span className="muted small">
            {onBackToReplay
              ? `Aggregated 14m+ spatial breakdown across ${team.totalBreaksAgainst} parsed breaks for ${team.name}. Return to the live 60s 2D replay or jump to another Playoff cut below.`
              : (
                <>
                  Full aggregated 2D map &amp; Fearless Draft active. Hosted 60s animated cuts are capped at {allClips.length} LCS Playoff teams — run <code className="mono">npm run pipeline</code> locally for all {validGames.toLocaleString()} games.
                </>
              )}
          </span>
        </div>
        {teamsWithClips.length > 0 && (
          <div className="demo-jump-row" aria-label="Jump to live 2D film cuts">
            {teamsWithClips.map((t) => {
              const sample = allClips.find((c) => c.breakingTeamId === t.teamId);
              const count = clipCountByTeam.get(t.teamId) ?? 0;
              const isCurrent = t.teamId === team.teamId;
              return (
                <button
                  key={t.teamId}
                  type="button"
                  className={`demo-jump-btn compact ${isCurrent ? 'current' : ''}`}
                  title={isCurrent && onBackToReplay ? `Return to ${t.name} 60s replay` : `Open 2D film cut for ${t.name}${sample ? ` (${sample.breakLabel})` : ''}`}
                  onClick={() => (isCurrent && onBackToReplay ? onBackToReplay() : onJumpTeam(t.teamId))}
                >
                  <span className="demo-jump-name">▶ {t.name}</span>
                  <span className="demo-jump-meta mono">
                    {count === 1 && sample ? (BREAK_SHORT_LABEL[sample.breakType] ?? sample.breakLabel) : `${count} cuts`}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
