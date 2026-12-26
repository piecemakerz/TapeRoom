import React, { useEffect, useMemo, useState } from 'react';
import { formatGoldShort } from '../data/interpolation';
import type { FearlessPlanResult } from '../data/interpolation';
import type { LinkedFilmContext } from '../lib/filmRoom';
import { collectSelectableChampions, formatBanBasis, getHomeProfile } from '../lib/draft';
import type { GameLockEntry } from '../lib/draft';
import { RoleIcon } from './EsportsIcons';
import type { Role, TeamProfile, TurningPointClip } from '../types';

interface FearlessPlannerProps {
  teams: TeamProfile[];
  clips: TurningPointClip[];
  selectedTeamId: string;
  onWatchClip: (clipId: string) => void;
  lockedChampions: string[];
  gameLocks?: GameLockEntry[];
  simulateLocks: boolean;
  simulatedChampions: string[];
  onSimulateChange: (enabled: boolean) => void;
  seriesGame: number;
  plan: FearlessPlanResult;
  linkedFilmContext?: LinkedFilmContext | null;
  onBackToLinkedClip?: () => void;
  onLockedChampionsChange: (champions: string[]) => void;
  onToggleLock?: (champion: string) => void;
  onResetSeries?: () => void;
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
  gameLocks,
  simulateLocks,
  simulatedChampions,
  onSimulateChange,
  seriesGame,
  plan,
  linkedFilmContext,
  onBackToLinkedClip,
  onLockedChampionsChange,
  onToggleLock,
  onResetSeries,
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
  const effectiveLockSet = useMemo(
    () => new Set([...lockedChampions, ...(simulateLocks ? simulatedChampions : [])]),
    [lockedChampions, simulateLocks, simulatedChampions],
  );
  const selectableChampions = useMemo(
    () => collectSelectableChampions(opponent, c9Profile, effectiveLockSet),
    [opponent, c9Profile, effectiveLockSet],
  );
  const displayedLocks: GameLockEntry[] =
    gameLocks ?? lockedChampions.map((champion) => ({ champion, game: seriesGame }));

  const toggleChampionLock = (champ: string) => {
    if (onToggleLock) {
      onToggleLock(champ);
      return;
    }
    onLockedChampionsChange(
      lockedChampions.includes(champ)
        ? lockedChampions.filter((locked) => locked !== champ)
        : [...lockedChampions, champ],
    );
  };

  const topWeakness = opponent.breakBreakdown[0];
  const sideEdge = +(opponent.blueWinRatePct - opponent.redWinRatePct).toFixed(1);

  return (
    <div className="planner-layout">
      {/* Open Editorial Header (Clear Purpose & Series Controls) */}
      <header className="section-editorial-head">
        <div className="planner-title-group">
          <h2 className="editorial-title">{selfScout ? 'Self-scout · ' : 'Counter '}{opponent.name}</h2>
          <p className="editorial-subtitle">
            {linkedFilmContext ? (
              <>
                <span className="linked-film-pill mono">LINKED FROM 60S FILM</span>{' '}
                {linkedFilmContext.breakLabel} ({formatGoldShort(linkedFilmContext.goldSwingBreaking)}) —{' '}
                {linkedClip ? linkedClip.counterArchetype : linkedFilmContext.headline}
                {linkedClip && <span className="sr-only">{linkedClip.draftAction}</span>}
                {' '}
                <button type="button" className="btn-link mono" onClick={onBackToLinkedClip}>
                  ← Back to Replay
                </button>
              </>
            ) : (
              'Select a game and click champions played earlier in the series to update bans and pinpoint thin roles.'
            )}
          </p>
        </div>

        <div className="planner-series-controls">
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
              className="btn-link mono btn-reset"
              onClick={() => {
                if (onResetSeries) {
                  onResetSeries();
                } else {
                  onSeriesGameChange(1);
                  onLockedChampionsChange([]);
                  onSimulateChange(false);
                }
              }}
            >
              Reset
            </button>
          </div>
        </div>
      </header>

      {/* Dedicated "Used in this series" Fearless Burn Bar */}
      <section className="burn-bar-card">
        <div className="planner-status-row">
          <div className="planner-burn-summary">
            <span className="used-label">Used in this series</span>
            <span className="planner-lock-count mono">
              {plan.lockedCount} locked · {manualCount} manual{simulateLocks ? ` · ${simulatedCount} simulated` : ''}
            </span>
            {displayedLocks.length > 0 ? (
              <div className="locked-strip">
                {displayedLocks.map(({ champion, game }) => (
                  <button
                    key={`${game}-${champion}`}
                    type="button"
                    className="locked-chip mono"
                    aria-label={`Unlock ${champion}`}
                    onClick={() => toggleChampionLock(champion)}
                    title={`Played in G${game} — click to unlock`}
                  >
                    ✕ <span className="lock-game-tag">G{game}</span> {champion}
                  </button>
                ))}
              </div>
            ) : (
              <span className="muted small">None burned yet — click any champion below as it gets picked</span>
            )}
          </div>

          <div className="planner-burn-tools">
            {selectableChampions.length > 0 && (
              <select
                className="quick-lock-select"
                aria-label={`Quick lock any champion for G${seriesGame}`}
                value=""
                onChange={(event) => {
                  const chosen = event.target.value;
                  if (chosen) toggleChampionLock(chosen);
                }}
              >
                <option value="">+ Add played champ (G{seriesGame})…</option>
                {selectableChampions.map((champ) => (
                  <option key={champ} value={champ}>{champ}</option>
                ))}
              </select>
            )}
            <label className="simulation-toggle" title="Preview 4 role-balanced prior-game picks per earlier game">
              <input type="checkbox" checked={simulateLocks} onChange={(event) => onSimulateChange(event.target.checked)} />
              <span>Simulate prior</span>
            </label>
          </div>
        </div>

        {seriesGame > 1 && manualCount === 0 && !simulateLocks && (
          <div className="empty-burn-bar">
            <span className="muted small">
              No G1{seriesGame > 2 ? `–G${seriesGame - 1}` : ''} picks marked yet.
            </span>
            <button type="button" className="btn-ghost mono btn-compact" onClick={() => onSimulateChange(true)}>
              Preview G1{seriesGame > 2 ? `–G${seriesGame - 1}` : ''} burns
            </button>
          </div>
        )}

        {simulateLocks && (
          <p className="card-footnote">
            Simulated preview: {simulatedChampions.join(', ') || 'None'}
          </p>
        )}
      </section>

      {/* Clean 2-Column Draft Board (Zero Card-in-Card Bloat) */}
      <div className="planner-warroom-grid">
        {/* LEFT: Recommended Bans for Active Game */}
        <div className="warroom-col">
          <div className="draft-panel">
            <div className="card-head-row">
              <div className="card-head-title">
                <h3 className="sub-heading">
                  {selfScout ? `Likely bans against us (G${seriesGame})` : `Priority Target Bans (G${seriesGame})`}
                </h3>
                <details className="info-popover">
                  <summary className="info-trigger mono" aria-label="Target ban ranking basis" title={banBasis}>ⓘ</summary>
                  <p className="info-popover-body">{banBasis}</p>
                </details>
              </div>
              <span className="muted small">Click to mark picked</span>
            </div>

            {!plan.targetBans.length && <p className="muted small">No ban candidates remain under current locks.</p>}

            <div className="ban-grid">
              {plan.targetBans.map((c) => (
                <button
                  key={c.champion}
                  type="button"
                  className="ban-card"
                  title={`Lock ${c.champion}`}
                  aria-label={`Lock ${c.champion} as already picked in G${seriesGame} · ${c.role} · ${c.picks} picks · ${c.winRatePct}% wins · ${c.bansAgainst} bans`}
                  onClick={() => toggleChampionLock(c.champion)}
                >
                  <div className="ban-top">
                    <span className="role-tag mono">{c.role}</span>
                    <strong>{c.champion}</strong>
                    <span className="ban-burn-cue mono">+G{seriesGame}</span>
                  </div>
                  <div className="ban-meta mono">
                    <span>{c.picks} games · {c.bansAgainst} bans</span>
                    <span className={c.winRatePct >= 60 ? 'pos' : c.winRatePct >= 50 ? 'accent' : 'muted'}>
                      {c.winRatePct}% WR
                    </span>
                  </div>
                </button>
              ))}
            </div>

            {plan.exploitPicks.length > 0 && (
              <div className="exploit-strip" aria-label={selfScout ? 'Vulnerability watch' : 'Leave open and exploit'}>
                <span className="exploit-label">
                  {selfScout ? 'Watch out:' : 'Leave open (low WR):'}
                </span>
                <div className="exploit-chips">
                  {plan.exploitPicks.map((c) => (
                    <span key={c.champion} className="exploit-chip mono">
                      <strong>{c.champion}</strong> {c.role} · {c.winRatePct}%
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: Remaining Role Depth + Proven Pools */}
        <div className="warroom-col">
          <div className="draft-panel">
            {opponent.rosterPools.length > 0 && (
              <div className="pinch-block">
                <div className="card-head-row">
                  <div className="card-head-title">
                    <h3 className="sub-heading">
                      {selfScout ? 'Our remaining comfort picks' : `${opponent.name} remaining comfort picks`}
                    </h3>
                    <details className="info-popover">
                      <summary className="info-trigger mono" aria-label="Pinch radar threshold note" title={plan.pinchBasis}>ⓘ</summary>
                      <p className="info-popover-body">
                        Remaining unlocked {plan.pinchBasis} per role. 2 or fewer = Pinch target.
                      </p>
                    </details>
                  </div>
                </div>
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
                        title={`${opponent.name} ${role} (${oppSlot.player}): ${oppSlot.provenRemaining} remaining`}
                        onClick={() => {
                          if (!selfScout) setPoolView('opponent');
                        }}
                      >
                        <span className="pinch-role mono">{role}</span>
                        <strong className="pinch-count mono">{oppSlot.provenRemaining}</strong>
                        <span className="pinch-status">
                          {isPinch ? 'Low' : isThin ? 'Thin' : 'OK'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="card-head-row pool-header-row">
              <div className="pool-heading-group">
                <h3 className="sub-heading">
                  {activePoolTeam ? `${activePoolTeam.name} Proven Pool Remaining` : 'Proven Role Pools'}
                </h3>
                {activePoolTeam?.seasonScope === '2026' && (
                  <span className="roster-scope-pill">Latest 2026 starters</span>
                )}
              </div>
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

            {activePoolTeam ? (
              <div className="c9-role-grid">
                {ROLES.map((role) => {
                  const slot = activePoolMap[role];
                  return (
                    <div key={role} className="c9-role-row">
                      <div className="c9-role-left">
                        <span className="pool-role-badge">
                          <RoleIcon role={role} />
                          <span className="mono">{role}</span>
                        </span>
                        <span className="c9-player">{slot.player}</span>
                      </div>
                      <div className="c9-champ-pills">
                        {slot.champions.length === 0 ? (
                          <span className="muted small">No proven picks left</span>
                        ) : (
                          slot.champions.map((ch) => (
                            <button
                              key={ch.champion}
                              type="button"
                              className="pool-chip"
                              title={`Lock ${ch.champion}`}
                              onClick={() => toggleChampionLock(ch.champion)}
                            >
                              <span className="pool-chip-champ">{ch.champion}</span>
                              <span className={`mono pool-chip-meta ${ch.winRatePct >= 65 ? 'pos' : ch.winRatePct >= 50 ? 'accent' : 'muted'}`}>
                                {ch.winRatePct}%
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
              <p className="muted small">Cloud9 role pools unavailable.</p>
            )}
          </div>
        </div>
      </div>

      {/* Quiet Borderless Reference Disclosures */}
      <div className="draft-reference-drawers">
        <details className="quiet-drawer">
          <summary>Season side &amp; macro reference ({opponent.name})</summary>
          <div className="macro-metrics-strip" aria-label="Team macro profile">
            <div className="metric-tile">
              <span className="kpi-label">Blue vs Red Side WR</span>
              <span className="metric-big mono side-wr-pair">
                <span className="blue">B {opponent.blueWinRatePct}%</span>
                <span className="muted">/</span>
                <span className="red">R {opponent.redWinRatePct}%</span>
              </span>
              <span className="muted small">
                {Math.abs(sideEdge) >= 3
                  ? `${sideEdge > 0 ? `+${sideEdge}pp Blue` : `+${Math.abs(sideEdge)}pp Red`} · ${opponent.games}g`
                  : `Balanced · ${opponent.games}g`}
              </span>
            </div>
            <div className="metric-tile">
              <span className="kpi-label">Ahead at 15m → Win</span>
              <span className="metric-big mono">
                {opponent.lead15ConversionPct !== null ? `${opponent.lead15ConversionPct}%` : '—'}
              </span>
              <span className="muted small">
                Deficit comeback: {opponent.deficit15ComebackPct !== null ? `${opponent.deficit15ComebackPct}%` : '—'}
              </span>
            </div>
            <div className="metric-tile">
              <span className="kpi-label">Avg Baron Power Play</span>
              <span className="metric-big mono">{formatGoldShort(opponent.avgBaronPowerPlay)}</span>
              <span className="muted small">n={opponent.baronSample}</span>
            </div>
            <div className="metric-tile">
              <span className="kpi-label">#1 Vulnerability</span>
              <span className="metric-big accent">{topWeakness ? topWeakness.short : 'Balanced'}</span>
              <span className="muted small">
                {topWeakness ? `${topWeakness.sharePct}% of breaks` : `${opponent.totalBreaksAgainst} breaks`}
              </span>
            </div>
          </div>
        </details>

        <details className="quiet-drawer recurring-breaks">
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
                <p className="muted small">{b.counterArchetype} — {b.draftAction}</p>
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
      </div>
    </div>
  );
};
