import React, { useMemo } from 'react';
import { formatClock, formatGoldShort } from '../data/interpolation';
import type { FearlessPlanResult } from '../data/interpolation';
import type { LinkedFilmContext } from '../lib/filmRoom';
import { BAN_BASIS, getHomeProfile } from '../lib/draft';
import type { Role, TeamProfile, TurningPointClip } from '../types';

interface FearlessPlannerProps {
  teams: TeamProfile[];
  clips: TurningPointClip[];
  selectedTeamId: string;
  onWatchClip: (clipId: string) => void;
  lockedChampions: string[];
  simulateLocks: boolean;
  simulatedChampions: string[];
  onSimulateChange: (enabled: boolean) => void;
  seriesGame: number;
  plan: FearlessPlanResult;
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
  onWatchClip,
  lockedChampions,
  simulateLocks,
  simulatedChampions,
  onSimulateChange,
  seriesGame,
  plan,
  linkedFilmContext,
  onBackToLinkedClip,
  onLockedChampionsChange,
  onSeriesGameChange,
}) => {

  const c9Profile = getHomeProfile(teams);
  const opponent = teams.find((team) => team.teamId === selectedTeamId);
  const selfScout = c9Profile?.teamId === selectedTeamId;
  const teamClips = useMemo(
    () => clips.filter((c) => c.breakingTeamId === selectedTeamId),
    [clips, selectedTeamId],
  );
  if (!opponent) return null;

  const toggleChampionLock = (champ: string) => {
    onLockedChampionsChange(
      lockedChampions.includes(champ)
        ? lockedChampions.filter((locked) => locked !== champ)
        : [...lockedChampions, champ],
    );
  };

  const topWeakness = opponent.breakBreakdown[0];

  return (
    <div className="planner-layout">
      {linkedFilmContext && (
        <div className="linked-film-banner">
          <div className="linked-film-copy">
            <div className="linked-film-titleline">
              <span className="eyebrow mono">LINKED FROM 60S FILM</span>
              <strong>
                {linkedFilmContext.breakingTeamName} · {linkedFilmContext.breakLabel} · G{linkedFilmContext.gameNumber}
              </strong>
            </div>
            <span className="mono linked-film-meta">
              {linkedFilmContext.event} · {formatClock(linkedFilmContext.inflectionSec)} · {formatGoldShort(linkedFilmContext.goldSwingBreaking)}
            </span>
            <span className="linked-film-headline">{linkedFilmContext.headline}</span>
          </div>
          <button type="button" className="btn-ghost mono" onClick={onBackToLinkedClip}>
            ← Back to 60s Tape
          </button>
        </div>
      )}
      <section className="panel-card planner-header-card">
        <div className="planner-top-row">
          <div>
            <h2 className="planner-title">{selfScout ? 'Self-scout · ' : 'Counter '}{opponent.name}</h2>
          </div>

          <div className="series-sim-group">
            <span className="muted">Series game</span>
            {[1, 2, 3, 4, 5].map((g) => (
              <button
                key={g}
                type="button"
                className={`game-pill mono ${seriesGame === g ? 'active' : ''}`}
                aria-pressed={seriesGame === g}
                onClick={() => onSeriesGameChange(g)}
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
                onSimulateChange(false);
              }}
            >
              Reset series
            </button>
          </div>
          <label className="simulation-toggle">
            <input type="checkbox" checked={simulateLocks} onChange={(event) => onSimulateChange(event.target.checked)} />
            Simulate up to 4 popular picks per prior game
          </label>
          {simulateLocks && <p className="small">Simulated only: {simulatedChampions.join(', ') || 'None'}</p>}
        </div>
      </section>

      <div className="planner-grid">
        <details className="intel-drawer recurring-breaks">
          <summary>14m+ Recurring Macro Weaknesses ({opponent.name})</summary>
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
                  <span className="counter-label">{selfScout ? 'Threat:' : 'Counter Archetype:'}</span> {b.counterArchetype}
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
        </details>

        <section className="draft-priorities">
          <div className="planner-subhead">
            <h3>{plan.lockedCount} locked · {lockedChampions.length} manual</h3>
            <p className="muted small">Select a champion to lock. Manual locks carry across games.</p>
          </div>

          {lockedChampions.length > 0 && (
            <div className="locked-strip">
              {lockedChampions.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  className="locked-chip mono"
                  aria-label={`Unlock ${ch}`}
                  onClick={() => toggleChampionLock(ch)}
                  title="Click to unlock"
                >
                  ✕ {ch}
                </button>
              ))}
            </div>
          )}

          <div className="draft-block">
            <h4 className="sub-heading">{selfScout ? 'Likely bans against us' : `Priority Target Bans vs ${opponent.name}`}</h4>
            <p className="muted small">{BAN_BASIS} Score: 2.2 × picks + 1.4 × bans against + 4 for a win rate ≥ 55%.</p>
            {!plan.targetBans.length && <p>No ban candidates remain under current locks.</p>}
            <div className="ban-grid">
              {plan.targetBans.map((c) => (
                <button
                  key={c.champion}
                  type="button"
                  className="ban-card"
                  title={`Lock ${c.champion}`}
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

          {c9Profile ? <div className="draft-block">
            <h4 className="sub-heading">
              {c9Profile.name} Proven Pool Remaining (By Role)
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
                            title={`Lock ${ch.champion}`}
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
          </div> : <p>Cloud9 role pools unavailable for this data pack.</p>}
        </section>
      </div>

      <section className="macro-metrics-strip" aria-label="Team macro profile">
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
      </section>
    </div>
  );
};
