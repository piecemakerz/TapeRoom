import React, { useEffect, useMemo, useState } from 'react';
import { formatGoldShort } from '../data/interpolation';
import type { FearlessPlanResult } from '../data/interpolation';
import type { LinkedFilmContext } from '../lib/filmRoom';
import { formatBanBasis, getHomeProfile } from '../lib/draft';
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
  seriesLength?: 3 | 5;
  onSeriesLengthChange?: (length: 3 | 5) => void;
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
  seriesLength = 5,
  onSeriesLengthChange,
}) => {

  const c9Profile = getHomeProfile(teams);
  const opponent = teams.find((team) => team.teamId === selectedTeamId);
  const selfScout = c9Profile?.teamId === selectedTeamId;
  const [poolView, setPoolView] = useState<'c9' | 'opponent'>('c9');
  useEffect(() => {
    setPoolView('c9');
  }, [selectedTeamId]);
  const teamClips = useMemo(
    () => clips.filter((c) => c.breakingTeamId === selectedTeamId),
    [clips, selectedTeamId],
  );
  const linkedClip = linkedFilmContext
    ? clips.find((c) => c.clipId === linkedFilmContext.clipId) ?? null
    : null;
  if (!opponent) return null;
  const games = Array.from({ length: seriesLength }, (_, index) => index + 1);
  const manualCount = lockedChampions.length;
  const simulatedCount = simulateLocks ? simulatedChampions.length : 0;
  const banBasis = formatBanBasis(plan.activeBreakShort, plan.hasBreakEvidence);
  const activePoolMap = !selfScout && poolView === 'opponent' ? plan.opponentPicksByRole : plan.c9PicksByRole;
  const activePoolTeam = !selfScout && poolView === 'opponent' ? opponent : c9Profile;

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
              <div className="linked-film-summary">
                <span className="eyebrow mono">LINKED FROM 60S FILM</span>
                <span className="mono neg">{formatGoldShort(linkedFilmContext.goldSwingBreaking)}</span>
              </div>
              <button type="button" className="btn-ghost mono btn-compact" onClick={onBackToLinkedClip}>
                ← 60s Tape
              </button>
            </div>
            <div className="linked-film-condition">
              <strong>{linkedFilmContext.breakLabel} · G{linkedFilmContext.gameNumber}:</strong>{' '}
              {linkedClip ? `${linkedClip.counterArchetype} — ${linkedClip.draftAction}` : linkedFilmContext.headline}
            </div>
          </div>
        </div>
      )}

      <section className="brief-card planner-header-card">
        <div className="planner-top-row">
          <h2 className="planner-title">{selfScout ? 'Self-scout · ' : 'Counter '}{opponent.name}</h2>

          <div className="series-length-group" role="group" aria-label="Series length">
            {([3, 5] as const).map((length) => (
              <button
                key={length}
                type="button"
                className={`game-pill mono ${seriesLength === length ? 'active' : ''}`}
                aria-pressed={seriesLength === length}
                disabled={!onSeriesLengthChange}
                onClick={() => onSeriesLengthChange?.(length)}
              >
                Bo{length}
              </button>
            ))}
          </div>

          <div className="series-sim-group">
            {games.map((g) => (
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
              className="btn-ghost mono btn-reset"
              onClick={() => {
                onSeriesGameChange(1);
                onLockedChampionsChange([]);
                onSimulateChange(false);
              }}
            >
              Reset
            </button>
          </div>

          <div className="planner-status-row">
            <span className="planner-lock-count">
              {plan.lockedCount} locked · {manualCount} manual{simulateLocks ? ` · ${simulatedCount} simulated` : ''}
            </span>
            <label className="simulation-toggle" title="Preview up to 4 popular picks burned per prior game">
              <input type="checkbox" checked={simulateLocks} onChange={(event) => onSimulateChange(event.target.checked)} />
              <span>Simulate prior picks</span>
            </label>
          </div>

          {simulateLocks && (
            <p className="card-footnote">
              Simulated only: {simulatedChampions.join(', ') || 'None'} · preview, not real picks
            </p>
          )}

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
          <div className="brief-card draft-block">
            <div className="card-head-row">
              <h4 className="sub-heading">{selfScout ? 'Likely bans against us' : `Priority Target Bans vs ${opponent.name}`}</h4>
              <span className="card-footnote" title={`${banBasis} Formula: 2.2×picks + 1.4×bans + 4(WR≥55%) + 2.5×break-enabler.`}>
                Click to lock for Bo{seriesLength}
              </span>
            </div>
            <p className="ban-basis-note">{banBasis}</p>
            {!plan.targetBans.length && <p className="muted small">No ban candidates remain under current locks.</p>}
            <div className="ban-grid">
              {plan.targetBans.map((c) => (
                <button
                  key={c.champion}
                  type="button"
                  className="ban-card"
                  title={`Lock ${c.champion}`}
                  aria-label={`Lock ${c.champion} as already picked · ${c.role} · ${c.picks} picks · ${c.winRatePct}% wins · ${c.bansAgainst} bans`}
                  onClick={() => toggleChampionLock(c.champion)}
                >
                  <div className="ban-top">
                    <span className="role-tag mono">{c.role}</span>
                    <strong>{c.champion}</strong>
                  </div>
                  <div className="ban-meta mono">
                    {c.picks}g · {c.winRatePct}% WR · {c.bansAgainst}b
                  </div>
                  {c.breakTag && <div className="ban-break-tag mono">{c.breakTag}</div>}
                </button>
              ))}
            </div>
          </div>

          <div className="brief-card draft-block pinch-pool-block">
            <div className="card-head-row pinch-head-row">
              <h4 className="sub-heading">
                {activePoolTeam ? `${activePoolTeam.name} Proven Pool Remaining` : 'Proven Role Pools'}
              </h4>
              {!selfScout && c9Profile && (
                <div className="pool-toggle" role="group" aria-label="Role pool team view">
                  <button
                    type="button"
                    className={`pool-tab ${poolView === 'c9' ? 'active' : ''}`}
                    aria-pressed={poolView === 'c9'}
                    onClick={() => setPoolView('c9')}
                  >
                    C9 Pool
                  </button>
                  <button
                    type="button"
                    className={`pool-tab ${poolView === 'opponent' ? 'active' : ''}`}
                    aria-pressed={poolView === 'opponent'}
                    onClick={() => setPoolView('opponent')}
                  >
                    Opponent
                  </button>
                </div>
              )}
            </div>
            <p className="ban-basis-note">
              {selfScout ? 'Our Fearless pinch radar' : `${opponent.name} Fearless pinch radar`} · winning comfort picks (≥3g &amp; ≥50% WR)
            </p>

            {opponent.rosterPools.length > 0 && (
              <div
                className="pinch-radar"
                role="region"
                aria-label={selfScout ? 'Cloud9 Fearless pinch radar' : `${opponent.name} Fearless pinch radar`}
              >
                {ROLES.map((role) => {
                  const oppSlot = plan.opponentPicksByRole[role];
                  const isPinch = oppSlot.pinchLevel === 'pinch';
                  const isThin = oppSlot.pinchLevel === 'thin';
                  return (
                    <button
                      key={role}
                      type="button"
                      className={`pinch-cell ${oppSlot.pinchLevel}`}
                      title={`${opponent.name} ${role} (${oppSlot.player}): ${oppSlot.provenRemaining} winning comfort picks (≥3g & ≥50% WR) remaining of ${oppSlot.totalRemaining} unlocked`}
                      onClick={() => {
                        if (!selfScout) setPoolView('opponent');
                      }}
                    >
                      <span className="pinch-role mono">{role}</span>
                      <strong className="pinch-count mono">{oppSlot.provenRemaining}</strong>
                      <span className="pinch-status mono">
                        {isPinch ? 'PINCH' : isThin ? 'THIN' : 'DEEP'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {activePoolTeam ? (
              <div className="c9-role-grid">
                {ROLES.map((role) => {
                  const slot = activePoolMap[role];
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
            ) : (
              <p>Cloud9 role pools unavailable for this data pack.</p>
            )}
          </div>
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
