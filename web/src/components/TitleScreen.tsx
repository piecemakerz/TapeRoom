import React, { useId, useMemo } from 'react';
import {
  BARON_COORDS,
  DRAGON_COORDS,
  MAP_SIZE,
  formatClock,
  formatGoldShort,
  interpolateFrame,
  projectRift,
} from '../data/interpolation';
import { replayMoments } from '../lib/replayVisuals';
import {
  analyzePitSetupGaps,
  compactTeamName,
  distanceToPit,
  formatWalkTimeShort,
  PIT_SETUP_RADIUS,
} from '../lib/riftTelemetry';
import type { WorkspaceView } from '../lib/urlState';
import { TacticalTerrain } from './TacticalTerrain';
import type { TapeRoomPack, TeamProfile, TurningPointClip } from '../types';

interface TitleScreenProps {
  pack: TapeRoomPack;
  featuredClip: TurningPointClip | null;
  teamsWithClips: TeamProfile[];
  licenseNotice: string;
  onEnterWorkspace: (view?: WorkspaceView) => void;
  onJumpTeam: (teamId: string) => void;
}

const BREAK_SHORT: Record<string, string> = {
  BARON_SETUP_COLLAPSE: 'Baron',
  DRAGON_SOUL_THROW: 'Dragon',
  SIDE_LANE_OVEREXTENSION: 'Side Catch',
  TOWER_TEMPO_COLLAPSE: 'Towers',
  MID_GAME_SKIRMISH_FLIP: 'Teamfight',
};

const ROLE_LETTER: Record<string, string> = {
  TOP: 'T',
  JGL: 'J',
  MID: 'M',
  BOT: 'B',
  SUP: 'S',
};

export const TitleScreen: React.FC<TitleScreenProps> = ({
  pack,
  featuredClip,
  teamsWithClips,
  licenseNotice,
  onEnterWorkspace,
  onJumpTeam,
}) => {
  const idPrefix = useId().replace(/:/g, '');

  const previewData = useMemo(() => {
    if (!featuredClip) return null;
    const moments = replayMoments(featuredClip);
    const previewTime = moments.setupTime ?? featuredClip.inflectionSec;
    const state = interpolateFrame(featuredClip.frames, previewTime);
    const rosterById = new Map(featuredClip.roster.map((p) => [p.id, p]));
    const tokens = state.players.map((p) => ({
      ...p,
      ...projectRift(p.x, p.y),
      role: rosterById.get(p.id)?.role,
      champion: rosterById.get(p.id)?.champion,
    }));
    const focusPit = featuredClip.geoMeta.focusPit;
    const pitPt = focusPit === 'BARON'
      ? projectRift(BARON_COORDS.x, BARON_COORDS.y)
      : projectRift(DRAGON_COORDS.x, DRAGON_COORDS.y);
    const setupRadiusPx = (PIT_SETUP_RADIUS / 15000) * MAP_SIZE;
    const gaps = analyzePitSetupGaps(featuredClip) ?? [];
    const lateVectors = focusPit
      ? gaps.filter((g) => g.alive).slice(0, 2).flatMap((gap) => {
          const token = tokens.find((t) => t.id === gap.id);
          if (!token) return [];
          const dist = distanceToPit(token, focusPit);
          return [{
            id: gap.id,
            champion: gap.champion,
            x1: token.sx,
            y1: token.sy,
            x2: pitPt.sx,
            y2: pitPt.sy,
            midX: (token.sx + pitPt.sx) / 2,
            midY: (token.sy + pitPt.sy) / 2,
            walkLabel: formatWalkTimeShort(dist),
          }];
        })
      : [];
    return {
      previewTime,
      tokens,
      focusPit,
      pitPt,
      setupRadiusPx,
      lateVectors,
      baronPt: projectRift(BARON_COORDS.x, BARON_COORDS.y),
      dragonPt: projectRift(DRAGON_COORDS.x, DRAGON_COORDS.y),
    };
  }, [featuredClip]);

  return (
    <div className="lobby-shell">
      {/* Minimal Top Bar */}
      <header className="lobby-header">
        <div className="lobby-brand">
          <img src="./favicon.svg" alt="TapeRoom mark" className="brand-mark" />
          <span className="brand-name">TapeRoom</span>
          <span className="lobby-season-tag mono">2026 LCS · GRID DATA</span>
        </div>
        <button type="button" className="btn-ghost lobby-skip-btn" onClick={() => onEnterWorkspace('brief')}>
          Enter Film Room →
        </button>
      </header>

      {/* 1-Viewport Cinematic Launch Stage */}
      <main className="lobby-main">
        <section className="lobby-hero-col" aria-label="TapeRoom overview">
          <div className="lobby-eyebrow mono">
            <span className="lobby-pulse-dot" aria-hidden="true" />
            <span>LOL MACRO SCOUTING &amp; FEARLESS DRAFT</span>
          </div>

          <h1 className="lobby-headline">
            Find the <span className="lobby-accent">60 seconds</span>
            <br />
            an opponent breaks.
          </h1>

          <p className="lobby-lead">
            Watch real 14m+ mid/late-game turning points on an interactive 2D tactical board — then turn each weakness into a Bo3/Bo5 Fearless Draft plan.
          </p>

          <div className="lobby-cta-row">
            <button type="button" className="btn-primary lobby-primary-cta" onClick={() => onEnterWorkspace('brief')}>
              Enter Film Room →
            </button>
            <button type="button" className="lobby-secondary-cta" onClick={() => onEnterWorkspace('planner')}>
              Open Fearless Draft
            </button>
          </div>

          {/* 3-Step Visual Product Flow (Acts as Instant 3-Second Onboarding!) */}
          <div className="lobby-steps" aria-label="Three-step coaching workflow">
            <button type="button" className="lobby-step-card" onClick={() => onEnterWorkspace('brief')}>
              <span className="lobby-step-num mono">01</span>
              <div>
                <strong>60s 2D Replay</strong>
                <p>See who arrived late at Dragon or Baron before the gold flipped.</p>
              </div>
            </button>
            <button type="button" className="lobby-step-card" onClick={() => onEnterWorkspace('planner')}>
              <span className="lobby-step-num mono">02</span>
              <div>
                <strong>Fearless Draft</strong>
                <p>Track burned picks across G1–G5 to prioritize bans and pinch thin roles.</p>
              </div>
            </button>
            <button type="button" className="lobby-step-card" onClick={() => onEnterWorkspace('season')}>
              <span className="lobby-step-num mono">03</span>
              <div>
                <strong>Season Break Map</strong>
                <p>Inspect full-season 6-zone break footprints across {pack.teams.length} pro teams.</p>
              </div>
            </button>
          </div>

          {/* Real GRID Corpus Trust Bar */}
          <dl className="lobby-stats mono" aria-label="Verified GRID dataset summary">
            <div>
              <dt>Series</dt>
              <dd>{pack.summary.seriesParsed}</dd>
            </div>
            <div>
              <dt>Valid Games</dt>
              <dd>{pack.summary.validGames.toLocaleString()}</dd>
            </div>
            <div>
              <dt>14m+ Breaks</dt>
              <dd>{pack.summary.totalTurningPoints.toLocaleString()}</dd>
            </div>
            <div>
              <dt>Role Accuracy</dt>
              <dd>{pack.summary.roleVerification.firstScuttleByJunglerPct}%</dd>
            </div>
          </dl>
        </section>

        {/* RIGHT: Live Real-Data 2D Tactical Preview + 5 Playoff Quick-Launch Matchups */}
        <section className="lobby-preview-col" aria-label="Featured 2D replay preview">
          {featuredClip && previewData && (
            <button
              type="button"
              className="lobby-preview-card"
              onClick={() => onJumpTeam(featuredClip.breakingTeamId)}
              aria-label={`Open featured 60-second replay: ${featuredClip.blueTeam.name} vs ${featuredClip.redTeam.name}`}
            >
              <div className="lobby-preview-top">
                <div className="lobby-preview-match">
                  <span className="side-dot blue" />
                  <strong>{compactTeamName(featuredClip.blueTeam.name)}</strong>
                  <span className="muted">vs</span>
                  <strong>{compactTeamName(featuredClip.redTeam.name)}</strong>
                  <span className="side-dot red" />
                </div>
                <span className="lobby-preview-meta mono">
                  G{featuredClip.gameNumber} · {formatClock(previewData.previewTime)}
                </span>
              </div>

              <div className="lobby-preview-map">
                <svg
                  viewBox={`0 0 ${MAP_SIZE} ${MAP_SIZE}`}
                  className="lobby-rift-svg"
                  role="img"
                  aria-label={`Live 2D preview of ${featuredClip.breakLabel}`}
                >
                  <TacticalTerrain idPrefix={`lobby-${idPrefix}`} />

                  {previewData.focusPit && (
                    <g clipPath={`url(#lobby-${idPrefix}-board)`}>
                      <circle
                        cx={previewData.pitPt.sx}
                        cy={previewData.pitPt.sy}
                        r={previewData.setupRadiusPx}
                        className={`pit-setup-radius lobby-setup-ring ${previewData.focusPit.toLowerCase()}`}
                      />
                    </g>
                  )}

                  {previewData.lateVectors.map((vec) => (
                    <g key={vec.id}>
                      <line className="late-setup-vector" x1={vec.x1} y1={vec.y1} x2={vec.x2} y2={vec.y2} />
                      <g transform={`translate(${vec.midX.toFixed(1)}, ${vec.midY.toFixed(1)})`}>
                        <rect x="-24" y="-10" width="48" height="20" rx="7" className="late-setup-distance-pill" />
                        <text textAnchor="middle" y="4" className="late-setup-distance-label">{vec.walkLabel}</text>
                      </g>
                    </g>
                  ))}

                  <g className="objective-site">
                    <path
                      d={`M ${previewData.baronPt.sx} ${previewData.baronPt.sy - 11} L ${previewData.baronPt.sx + 10} ${previewData.baronPt.sy - 5} L ${previewData.baronPt.sx + 10} ${previewData.baronPt.sy + 5} L ${previewData.baronPt.sx} ${previewData.baronPt.sy + 11} L ${previewData.baronPt.sx - 10} ${previewData.baronPt.sy + 5} L ${previewData.baronPt.sx - 10} ${previewData.baronPt.sy - 5} Z`}
                      className="baron-pit-glyph"
                    />
                    <path
                      d={`M ${previewData.dragonPt.sx} ${previewData.dragonPt.sy - 11} L ${previewData.dragonPt.sx + 10} ${previewData.dragonPt.sy} L ${previewData.dragonPt.sx} ${previewData.dragonPt.sy + 11} L ${previewData.dragonPt.sx - 10} ${previewData.dragonPt.sy} Z`}
                      className="dragon-pit-glyph"
                    />
                  </g>

                  {previewData.tokens.map((pl) => {
                    const fill = pl.side === 'blue' ? '#00AEEF' : '#F43F5E';
                    return (
                      <g
                        key={pl.id}
                        transform={`translate(${pl.sx.toFixed(1)}, ${pl.sy.toFixed(1)})`}
                        opacity={pl.alive ? 1 : 0.42}
                      >
                        {pl.side === 'blue'
                          ? <circle r="15" fill="#071018" stroke={fill} strokeWidth="2.8" />
                          : <rect x="-12" y="-12" width="24" height="24" rx="3" transform="rotate(45)" fill="#140d17" stroke={fill} strokeWidth="2.8" />}
                        <circle r="12" fill={fill} fillOpacity={pl.alive ? 0.88 : 0.22} />
                        <text className="role-glyph" textAnchor="middle" dy="0.36em">
                          {ROLE_LETTER[pl.role ?? ''] ?? '?'}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                <div className="lobby-preview-overlay">
                  <div>
                    <span className="lobby-preview-kicker mono">FEATURED BREAK · {formatGoldShort(featuredClip.goldSwingBreaking)}</span>
                    <strong className="lobby-preview-title">{featuredClip.breakLabel}</strong>
                  </div>
                  <span className="lobby-preview-action mono">Watch 60s →</span>
                </div>
              </div>
            </button>
          )}

          {/* 5 Curated 2026 LCS Playoff Quick-Launch Chips */}
          {teamsWithClips.length > 0 && (
            <div className="lobby-quick-picks" aria-label="Jump to curated Playoff replays">
              <span className="lobby-picks-label mono">JUMP DIRECTLY INTO 2026 LCS PLAYOFF CLIPS</span>
              <div className="lobby-picks-grid">
                {teamsWithClips.map((team) => {
                  const sample = pack.clips.find((c) => c.breakingTeamId === team.teamId);
                  if (!sample) return null;
                  return (
                    <button
                      key={team.teamId}
                      type="button"
                      className="lobby-pick-chip"
                      onClick={() => onJumpTeam(team.teamId)}
                    >
                      <span className="lobby-pick-name">{compactTeamName(team.name)}</span>
                      <span className="lobby-pick-meta mono">
                        {BREAK_SHORT[sample.breakType] ?? sample.breakLabel} · <span className="neg">{formatGoldShort(sample.goldSwingBreaking)}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </main>

      <footer className="lobby-footer">
        <span className="license-notice">{licenseNotice}</span>
        <span className="muted mono">100% original vector map · Official GRID LoL event feeds</span>
      </footer>
    </div>
  );
};
