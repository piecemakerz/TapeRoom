import React, { useMemo } from 'react';
import { formatClock, formatGoldShort } from '../data/interpolation';
import type { FearlessPlanResult } from '../data/interpolation';
import { CoachBriefActions } from './CoachBriefActions';
import type { CoachBrief } from '../lib/coachBrief';
import type { LinkedFilmContext } from '../lib/filmRoom';
import type { Role, TeamProfile, TurningPointClip } from '../types';

interface FearlessPlannerProps {
  teams: TeamProfile[];
  clips: TurningPointClip[];
  selectedTeamId: string;
  onSelectTeam: (teamId: string) => void;
  onWatchClip: (clipId: string) => void;
  lockedChampions: string[];
  seriesGame: number;
  plan: FearlessPlanResult;
  coachBrief: CoachBrief;
  linkedFilmContext?: LinkedFilmContext | null;
  onBackToLinkedClip?: () => void;
  onLockedChampionsChange: (champions: string[]) => void;
  onSeriesGameChange: (game: number) => void;
}

const ROLES: Role[] = ['TOP', 'JGL', 'MID', 'BOT', 'SUP'];

export const FearlessPlanner: React.FC<FearlessPlannerProps> = ({
  teams,
  clips,
  selectedTeamId,
  onSelectTeam,
  onWatchClip,
  lockedChampions,
  seriesGame,
  plan,
  coachBrief,
  linkedFilmContext,
  onBackToLinkedClip,
  onLockedChampionsChange,
  onSeriesGameChange,
}) => {

  const c9Profile = useMemo(
    () => teams.find((t) => t.name.toLowerCase().includes('cloud9')) ?? teams[0],
    [teams],
  );
  const opponent = useMemo(
    () => teams.find((t) => t.teamId === selectedTeamId) ?? teams[1] ?? teams[0],
    [teams, selectedTeamId],
  );


  const teamClips = useMemo(
    () => clips.filter((c) => c.breakingTeamId === opponent.teamId),
    [clips, opponent.teamId],
  );

  const toggleChampionLock = (champ: string) => {
    onLockedChampionsChange(
      lockedChampions.includes(champ)
        ? lockedChampions.filter((locked) => locked !== champ)
        : [...lockedChampions, champ],
    );
  };

  const simulateSeriesBurn = (gameNum: number) => {
    onSeriesGameChange(gameNum);
    const burnCount = Math.max(0, (gameNum - 1) * 4);
    const pool = Array.from(
      new Set([
        ...opponent.topChampions.slice(0, 10).map((c) => c.champion),
        ...(c9Profile?.topChampions.slice(0, 10).map((c) => c.champion) ?? []),
      ]),
    );
    onLockedChampionsChange(pool.slice(0, burnCount));
  };

  const topWeakness = opponent.breakBreakdown[0];

  return (
    <div className="planner-layout">
      {linkedFilmContext && (
        <div className="linked-film-banner">
          <div>
            <span className="eyebrow mono">LINKED FROM 60S FILM</span>
            <strong>
              {linkedFilmContext.breakingTeamName} · {linkedFilmContext.breakLabel}
            </strong>
            <span className="mono linked-film-meta">
              {formatClock(linkedFilmContext.inflectionSec)} · {formatGoldShort(linkedFilmContext.goldSwingBreaking)}
            </span>
          </div>
          <button type="button" className="btn-ghost mono" onClick={onBackToLinkedClip}>
            ← Back to 60s Tape
          </button>
        </div>
      )}
      {/* Opponent Selector & Macro Vulnerability Profile */}
      <section className="panel-card planner-header-card">
        <div className="planner-top-row">
          <div>
            <span className="eyebrow mono">STEP 2 · COUNTER-MACRO FEARLESS PLANNER</span>
            <h2 className="planner-title">
              How {c9Profile?.name ?? 'Cloud9 Kia'} Breaks{' '}
              <select
                className="team-select"
                value={opponent.teamId}
                onChange={(e) => {
                  onSelectTeam(e.target.value);
                }}
                aria-label="Select opponent team"
              >
                {teams.map((t) => (
                  <option key={t.teamId} value={t.teamId}>
                    {t.name} ({t.games}g · {t.winRatePct}% WR)
                  </option>
                ))}
              </select>
            </h2>
          </div>

          <div className="series-sim-group">
            <span className="muted mono">Fearless Series State:</span>
            {[1, 2, 3, 4, 5].map((g) => (
              <button
                key={g}
                type="button"
                className={`game-pill mono ${seriesGame === g ? 'active' : ''}`}
                onClick={() => simulateSeriesBurn(g)}
              >
                G{g}
              </button>
            ))}
            <button
              type="button"
              className="btn-ghost mono"
              onClick={() => {
                onSeriesGameChange(1);
                onLockedChampionsChange([]);
              }}
            >
              Reset
            </button>
          </div>
        </div>

        <CoachBriefActions brief={coachBrief} />

        {/* Opponent Mid/Late Macro Metrics Strip */}
        <div className="macro-metrics-strip">
          <div className="metric-tile">
            <span className="kpi-label">15m +1k Lead Conversion</span>
            <span className="metric-big mono">
              {opponent.lead15ConversionPct !== null ? `${opponent.lead15ConversionPct}%` : '—'}
            </span>
            <span className="muted mono">n={opponent.lead15Sample} games</span>
          </div>
          <div className="metric-tile">
            <span className="kpi-label">Avg Baron Power Play</span>
            <span className="metric-big mono">{formatGoldShort(opponent.avgBaronPowerPlay)}</span>
            <span className="muted mono">n={opponent.baronSample} barons</span>
          </div>
          <div className="metric-tile">
            <span className="kpi-label">14m+ Breaks Suffered</span>
            <span className="metric-big neg mono">{opponent.totalBreaksAgainst}</span>
            <span className="muted mono">vs {opponent.totalBreaksCaused} caused</span>
          </div>
          <div className="metric-tile">
            <span className="kpi-label">#1 Vulnerability</span>
            <span className="metric-big accent">{topWeakness ? topWeakness.short : 'Balanced'}</span>
            <span className="muted mono">
              {topWeakness
                ? `${topWeakness.sharePct}% share · avg ${formatGoldShort(topWeakness.avgGoldSwing)}`
                : 'Low sample'}
            </span>
          </div>
        </div>
      </section>

      <div className="planner-grid">
        {/* Left: Recurring Break Breakdown + Evidence Clips */}
        <section className="panel-card">
          <h3 className="card-heading">14m+ Recurring Macro Weaknesses ({opponent.name})</h3>
          <div className="weakness-list">
            {opponent.breakBreakdown.map((b) => (
              <div key={b.breakType} className="weakness-item">
                <div className="weakness-head">
                  <strong>{b.label}</strong>
                  <span className="mono neg">
                    {b.count}x ({b.sharePct}%) · {formatGoldShort(b.avgGoldSwing)}
                  </span>
                </div>
                <div className="bar-track">
                  <div className="bar-fill" style={{ width: `${Math.min(100, b.sharePct)}%` }} />
                </div>
                <div className="weakness-counter">
                  <span className="counter-label">Counter Archetype:</span> {b.counterArchetype}
                </div>
                <p className="muted small">{b.draftAction}</p>
              </div>
            ))}
          </div>

          {teamClips.length > 0 && (
            <div className="linked-clips">
              <h4 className="sub-heading">Direct 2D Film Evidence</h4>
              {teamClips.slice(0, 3).map((c) => (
                <button
                  key={c.clipId}
                  type="button"
                  className="clip-jump-btn"
                  onClick={() => onWatchClip(c.clipId)}
                >
                  <span>▶ {c.headline}</span>
                  <span className="mono neg">{formatGoldShort(c.goldSwingBreaking)}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Right: Dynamic Fearless Bans & C9 Counter Picks */}
        <section className="panel-card">
          <div className="planner-subhead">
            <h3 className="card-heading">Fearless Lockout &amp; Counter Draft Priorities</h3>
            <span className="mono accent">
              {plan.lockedCount} Champions Burned (Click any champion to toggle lock)
            </span>
          </div>

          {lockedChampions.length > 0 && (
            <div className="locked-strip">
              {lockedChampions.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  className="locked-chip mono"
                  onClick={() => toggleChampionLock(ch)}
                  title="Click to unlock"
                >
                  ✕ {ch}
                </button>
              ))}
            </div>
          )}

          <div className="draft-block">
            <h4 className="sub-heading">Priority Target Bans vs {opponent.name} (Available)</h4>
            <div className="ban-grid">
              {plan.targetBans.map((c) => (
                <button
                  key={c.champion}
                  type="button"
                  className="ban-card"
                  onClick={() => toggleChampionLock(c.champion)}
                >
                  <div className="ban-top">
                    <span className="role-tag mono">{c.role}</span>
                    <strong>{c.champion}</strong>
                  </div>
                  <div className="ban-meta mono">
                    {c.picks}g · {c.winRatePct}% WR · {c.bansAgainst} bans
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="draft-block">
            <h4 className="sub-heading">
              {c9Profile?.name ?? 'Cloud9 Kia'} Proven Pool Remaining (By Role)
            </h4>
            <div className="c9-role-grid">
              {ROLES.map((role) => {
                const slot = plan.c9PicksByRole[role];
                return (
                  <div key={role} className="c9-role-row">
                    <div className="c9-role-left">
                      <span className="role-tag mono">{role}</span>
                      <span className="c9-player">{slot.player}</span>
                    </div>
                    <div className="c9-champ-pills">
                      {slot.champions.length === 0 ? (
                        <span className="muted mono">Pool exhausted — flex required</span>
                      ) : (
                        slot.champions.map((ch) => (
                          <button
                            key={ch.champion}
                            type="button"
                            className="pool-chip"
                            onClick={() => toggleChampionLock(ch.champion)}
                          >
                            <span>{ch.champion}</span>
                            <span className="mono muted">
                              {ch.picks}g · {ch.winRatePct}%
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
