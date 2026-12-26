import React, { useId } from 'react';
import { MAP_SIZE, formatGoldShort } from '../data/interpolation';
import { compactTeamName } from '../lib/riftTelemetry';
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
  SIDE_LANE_OVEREXTENSION: 'Side Catch',
  TOWER_TEMPO_COLLAPSE: 'Tower Tempo',
  MID_GAME_SKIRMISH_FLIP: 'Teamfight',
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

  return (
    <section className="team-break-map-stage season-page" aria-label={`Season 2D macro fingerprint for ${team.name}`}>
      {/* Open Editorial Season Header */}
      <header className="section-editorial-head">
        <div>
          <h2 className="editorial-title">{team.name} — Season Profile</h2>
          <p className="editorial-subtitle">
            Where games break after 14:00 across {team.games} official 2026 matches (
            <span className="mono">{lowSample ? `LOW n=${team.totalBreaksAgainst}` : `${team.totalBreaksAgainst} parsed breaks`}</span>).
          </p>
        </div>
        {onBackToReplay && (
          <button type="button" className="btn-primary btn-back-replay" onClick={onBackToReplay}>
            ← Back to 60s Replay
          </button>
        )}
      </header>

      <div className="season-studio-grid">
        {/* LEFT: Clean 6-Zone 2D Season Map */}
        <div className="season-map-card">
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
                const color = isPrimary ? '#FB7185' : idx === 1 ? '#F2B949' : '#38BDF8';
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
                        fill="#0a0c12"
                        fillOpacity="0.94"
                        stroke={color}
                        strokeWidth={isPrimary ? 1.8 : 1.1}
                      />
                      <text y={-3} textAnchor="middle" fill={color} fontSize="11.5" fontFamily="JetBrains Mono" fontWeight="700">
                        {anchor.short}
                      </text>
                      <text y={12} textAnchor="middle" fill="#F8FAFC" fontSize="11.5" fontFamily="JetBrains Mono" fontWeight="700">
                        {subText}
                      </text>
                    </g>
                  </g>
                );
              })}

              <text x={MAP_SIZE / 2} y="26" textAnchor="middle" fill="#94a3b8" fontSize="11" fontFamily="JetBrains Mono" fontWeight="600">
                AGGREGATED 14M+ SEASON BREAK FOOTPRINT · 6 SCHEMATIC ZONES
              </text>
            </svg>
          </div>
        </div>

        {/* RIGHT: GOL.gg × Skybox EDGE Clean Season Overview */}
        <div className="season-intel-col">
          {/* 4 Big Plain-English Season Numbers */}
          <div className="season-snapshot-grid">
            <div className="season-stat-cell">
              <span className="tile-label">Season Win Rate</span>
              <strong className="big-stat mono">{team.winRatePct}%</strong>
              <span className="muted small mono">{team.wins}W – {team.games - team.wins}L</span>
            </div>
            <div className="season-stat-cell">
              <span className="tile-label">Blue vs Red Side</span>
              <strong className="big-stat mono side-pair">
                <span className="blue">{team.blueWinRatePct}%</span>
                <span className="tile-vs">/</span>
                <span className="red">{team.redWinRatePct}%</span>
              </strong>
              <span className="muted small">Blue / Red win rate</span>
            </div>
            <div className="season-stat-cell">
              <span className="tile-label">Win when ahead @ 15m</span>
              <strong className="big-stat mono pos">
                {team.lead15ConversionPct != null ? `${team.lead15ConversionPct}%` : '—'}
              </strong>
              <span className="muted small">
                Comeback from deficit: {team.deficit15ComebackPct != null ? `${team.deficit15ComebackPct}%` : '—'}
              </span>
            </div>
            <div className="season-stat-cell">
              <span className="tile-label">Avg Baron Power Play</span>
              <strong className="big-stat mono">{formatGoldShort(team.avgBaronPowerPlay)}</strong>
              <span className="muted small">
                Outnumbered @ −15s: {team.outnumberedBreakPct != null ? `${team.outnumberedBreakPct.toFixed(0)}%` : '—'}
              </span>
            </div>
          </div>

          {/* Clean Top Macro Weaknesses */}
          <div className="season-breakdown-card">
            <h3>Top Mid/Late-Game Weaknesses</h3>
            <div className="weakness-list">
              {team.breakBreakdown.slice(0, 4).map((b, idx) => (
                <div key={b.breakType} className="weakness-item">
                  <div className="weakness-head">
                    <strong>{b.label}</strong>
                    <span className={`mono ${idx === 0 ? 'neg' : idx === 1 ? 'gold' : 'accent'}`}>
                      {b.sharePct}% · {b.count}x ({formatGoldShort(b.avgGoldSwing)})
                    </span>
                  </div>
                  <div className="bar-track">
                    <div className={`bar-fill ${idx === 0 ? 'rose' : idx === 1 ? 'gold' : ''}`} style={{ width: `${Math.min(100, b.sharePct)}%` }} />
                  </div>
                  <p className="muted small">{b.counterArchetype}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Clean Jump Links to Live 60s Replays */}
          <div className="demo-cap-card demo-cap-strip">
            <span className="eyebrow mono">
              {onBackToReplay ? 'LIVE REPLAY AVAILABLE' : 'HOSTED §4(B) EXCERPT BOUNDARY'}
            </span>
            <p className="muted small">
              {onBackToReplay
                ? `Jump directly to any of the ${allClips.length} curated LCS Playoff 60s replays:`
                : (
                  <>
                    Hosted 60s animated replays cover {allClips.length} Playoff teams — run <code className="mono">npm run pipeline</code> locally for all {validGames.toLocaleString()} games.
                  </>
                )}
            </p>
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
                      onClick={() => (isCurrent && onBackToReplay ? onBackToReplay() : onJumpTeam(t.teamId))}
                    >
                      <span className="demo-jump-name" title={t.name}>▶ {compactTeamName(t.name)}</span>
                      <span className="demo-jump-meta mono">
                        {count === 1 && sample ? (BREAK_SHORT_LABEL[sample.breakType] ?? sample.breakLabel) : `${count} cuts`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
