import React, { useEffect, useMemo, useState } from 'react';
import { formatGoldShort } from '../data/interpolation';
import type { FearlessPlanResult } from '../data/interpolation';
import type { LinkedFilmContext } from '../lib/filmRoom';
import { collectSelectableChampions, formatBanBasis, getHomeProfile } from '../lib/draft';
import type { GameLockEntry } from '../lib/draft';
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

          <div className="planner-status-row">
            <span className="planner-lock-count">
              {plan.lockedCount} locked · {manualCount} manual{simulateLocks ? ` · ${simulatedCount} simulated` : ''}
            </span>
            {selectableChampions.length > 0 && (
              <select
                className="quick-lock-select mono"
                aria-label={`Quick lock any champion for G${seriesGame}`}
                value=""
                onChange={(event) => {
                  const chosen = event.target.value;
                  if (chosen) toggleChampionLock(chosen);
                }}
              >
                <option value="">+ Lock champ (G{seriesGame})…</option>
                {selectableChampions.map((champ) => (
                  <option key={champ} value={champ}>{champ}</option>
                ))}
              </select>
            )}
            <label className="simulation-toggle" title="Preview 4 role-balanced prior-game picks (opponent + Cloud9) per earlier game">
              <input type="checkbox" checked={simulateLocks} onChange={(event) => onSimulateChange(event.target.checked)} />
              <span>Simulate prior</span>
            </label>
          </div>

          {simulateLocks && (
            <p className="card-footnote">
              Simulated only: {simulatedChampions.join(', ') || 'None'} · preview, not real picks
            </p>
          )}

          {displayedLocks.length > 0 && (
            <div className="locked-strip">
              {displayedLocks.map(({ champion, game }) => (
                <button
                  key={`${game}-${champion}`}
                  type="button"
                  className="locked-chip mono"
                  aria-label={`Unlock ${champion}`}
                  onClick={() => toggleChampionLock(champion)}
                  title={`Burned in G${game} — click to unlock`}
                >
                  ✕ <span className="lock-game-tag">G{game}</span> {champion}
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
              <span className="card-footnote" title={`${banBasis} Formula: 3.0×wins + 0.6×picks + 1.5×bans + WR adj + 2.5×enabler − 0.4×suffered.`}>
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
            {plan.exploitPicks.length > 0 && (
              <div className="exploit-strip" aria-label={selfScout ? 'Vulnerability watch' : 'Leave open and exploit'}>
                <span className="exploit-label mono">
                  {selfScout ? 'Vulnerability watch' : 'Leave open · exploit'}
                </span>
                <div className="exploit-chips">
                  {plan.exploitPicks.map((c) => (
                    <span key={c.champion} className="exploit-chip mono" title={`${c.champion} (${c.role}): ${c.picks}g, ${c.winRatePct}% WR — ${c.breakSuffered} breaks suffered`}>
                      <strong>{c.champion}</strong> {c.role} · {c.winRatePct}% WR{c.breakTag && !c.breakTag.endsWith('% WR') ? ` · ${c.breakTag}` : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="brief-card draft-block pinch-pool-block">
            {opponent.rosterPools.length > 0 && (
              <>
                <div className="pinch-radar-head">
                  <span className="eyebrow mono">
                    {selfScout ? 'Our Fearless Pinch Radar' : `${opponent.name} Fearless Pinch Radar`}
                  </span>
                  <span className="ban-basis-note">{plan.pinchBasis}</span>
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
                        title={`${opponent.name} ${role} (${oppSlot.player}): ${oppSlot.provenRemaining} ${plan.pinchBasis} remaining of ${oppSlot.totalRemaining} unlocked`}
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
              </>
            )}

            <div className="card-head-row pinch-head-row">
              <div className="pool-heading-group">
                <h4 className="sub-heading">
                  {activePoolTeam ? `${activePoolTeam.name} Proven Pool Remaining` : 'Proven Role Pools'}
                </h4>
                {activePoolTeam?.seasonScope === '2026' && (
                  <span className="roster-scope-pill mono" title="Ordered by latest 2026 LCS starting five (may differ from earlier Split 2 VOD lineups)">
                    Latest 2026 starters
                  </span>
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
          <span className="kpi-label">Blue vs Red Side WR</span>
          <span className="metric-big mono side-wr-pair">
            <span className="blue">B {opponent.blueWinRatePct}%</span>
            <span className="muted">/</span>
            <span className="red">R {opponent.redWinRatePct}%</span>
          </span>
          <span className="muted mono">
            {Math.abs(sideEdge) >= 3
              ? `${sideEdge > 0 ? `+${sideEdge}pp Blue` : `+${Math.abs(sideEdge)}pp Red`} · ${opponent.games}g`
              : `Balanced side split · ${opponent.games}g`}
          </span>
        </div>
        <div className="metric-tile">
          <span className="kpi-label">15m Lead → Win / Comeback</span>
          <span className="metric-big mono">
            {opponent.lead15ConversionPct !== null ? `${opponent.lead15ConversionPct}%` : '—'}
          </span>
          <span className="muted mono">
            n={opponent.lead15Sample} · Deficit comeback:{' '}
            {opponent.deficit15ComebackPct !== null ? `${opponent.deficit15ComebackPct}% (n=${opponent.deficit15Sample})` : '—'}
          </span>
        </div>
        <div className="metric-tile">
          <span className="kpi-label">Avg Baron Power Play</span>
          <span className="metric-big mono">{formatGoldShort(opponent.avgBaronPowerPlay)}</span>
          <span className="muted mono">
            n={opponent.baronSample}
            {opponent.avgEndVision != null ? ` · Vis ${Math.round(opponent.avgEndVision)}` : ''}
            {opponent.avgForwardPct != null ? ` · Fwd ${opponent.avgForwardPct}%` : ''}
          </span>
        </div>
        <div className="metric-tile">
          <span className="kpi-label">#1 Vulnerability · Breaks</span>
          <span className="metric-big accent">{topWeakness ? topWeakness.short : 'Balanced'}</span>
          <span className="muted mono">
            {topWeakness
              ? `${topWeakness.sharePct}% (${opponent.totalBreaksAgainst} vs ${opponent.totalBreaksCaused} caused)`
              : `${opponent.totalBreaksAgainst} suffered`}
          </span>
        </div>
      </section>
    </div>
  );
};
