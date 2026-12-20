import React from 'react';
import { formatClock, formatGoldShort } from '../data/interpolation';
import type { FearlessPlanResult } from '../data/interpolation';
import { formatLiftPp, pickTopLiftBreak, summarizePitSetup, timingWindowForSec } from '../lib/breakLift';
import { dedupeObjectiveEvents } from '../lib/filmRoom';
import { BAN_BASIS } from '../lib/draft';
import type { TeamProfile, TurningPointClip } from '../types';

interface BreakDiagnosisProps {
  clip: TurningPointClip;
  breakingProfile?: TeamProfile;
  selfScout?: boolean;
  targetBans: FearlessPlanResult['targetBans'];
  onJumpToEvent: (t: number) => void;
  onOpenFearlessPlan: () => void;
}

function ShareBar({ label, value }: { label: 'Team' | 'League'; value: number }) {
  const width = `${Math.max(0, Math.min(100, value))}%`;
  return (
    <div className="metric-bar-row">
      <span>{label}</span>
      <span className="metric-bar-track">
        <span className={label === 'League' ? 'metric-bar-fill baseline' : 'metric-bar-fill'} style={{ width }} />
      </span>
      <strong>{value.toFixed(1)}%</strong>
    </div>
  );
}

export const BreakDiagnosis: React.FC<BreakDiagnosisProps> = ({
  clip,
  breakingProfile,
  selfScout = false,
  targetBans,
  onJumpToEvent,
  onOpenFearlessPlan,
}) => {
  const keyEvents = dedupeObjectiveEvents(clip.events)
    .filter((event) => event.kind !== 'KILL' || event.t >= clip.inflectionSec)
    .slice(0, 7);
  const currentBreak = breakingProfile?.breakBreakdown.find((row) => row.breakType === clip.breakType);
  const topLiftBreak = breakingProfile ? pickTopLiftBreak(breakingProfile.breakBreakdown) : null;
  const pitSetup = summarizePitSetup(clip);
  const activeTimingWindow = timingWindowForSec(clip.inflectionSec);
  const hasPitProfile =
    breakingProfile?.outnumberedBreakPct != null ||
    breakingProfile?.avgPitSetupDelta != null ||
    breakingProfile?.avgPitSetupDeltaWhenGaining != null;
  const hasTimingProfile = !!breakingProfile?.timingBreakdown?.length;
  const setupDeltaText = (delta?: number | null) =>
    delta === undefined || delta === null ? '—' : `${delta > 0 ? '+' : ''}${delta.toFixed(1)} players`;

  return (
    <section className="diagnosis-rail" aria-label="Coaching diagnosis and draft lever">
      <div className="brief-sheet">
        <div className="diagnosis-topline">
          <div className="badge-row">
            <span className={`break-pill ${clip.leadFlip ? 'flip' : ''}`}>
              {clip.leadFlip ? 'LEAD FLIP' : clip.breakLabel}
            </span>
            <span className="mono muted">{formatClock(clip.inflectionSec)} · G{clip.gameNumber}</span>
          </div>
          <span className="eyebrow mono">{selfScout ? 'Self-scout' : 'Opponent'} · {clip.breakingTeamName}</span>
        </div>

        <div className="diagnosis-lede">
          <div>
            <h2 className="diag-title">{clip.headline}</h2>
            <p className="diag-sub">
              {clip.eventSummary} · {formatGoldShort(clip.goldBeforeBreaking)} → {formatGoldShort(clip.goldAfterBreaking)}
            </p>
          </div>
          <div className="kpi-box">
            <span className="kpi-label">60s gold swing</span>
            <strong className="kpi-val mono">{formatGoldShort(clip.goldSwingBreaking)}</strong>
          </div>
        </div>

        <section className="telemetry-module">
          <h3>Why it broke</h3>
          {pitSetup && (
            <p><strong>{pitSetup.teamCount} vs {pitSetup.oppCount}</strong> at the {pitSetup.focusPit.toLowerCase()} pit, 15s before the break · {pitSetup.outnumbered ? 'Outnumbered' : 'Even or ahead'}</p>
          )}
          {clip.diagnosis[0] && <p>{clip.diagnosis[0]}</p>}
          {currentBreak && (
            <div className="metric-bar-comparison" aria-label="Team break share compared with league baseline">
              <div className="metric-bar-heading">
                <span>{currentBreak.short} · share of breaks</span>
                {currentBreak.liftPp != null && <strong>{formatLiftPp(currentBreak.liftPp)}</strong>}
              </div>
              <ShareBar label="Team" value={currentBreak.sharePct} />
              {currentBreak.leagueSharePct != null && <ShareBar label="League" value={currentBreak.leagueSharePct} />}
            </div>
          )}
        </section>

        <section className="counter-module">
          <h3>{selfScout ? 'How opponents can punish us' : 'Counter-Macro Draft Lever'}</h3>
          <strong className="archetype-title">{clip.counterArchetype}</strong>
          <p>{clip.draftAction}</p>
          <h4>{selfScout ? 'Likely bans against us' : 'Priority target bans'}</h4>
          <p className="muted small">{BAN_BASIS}</p>
          <div className="ban-preview" aria-label={selfScout ? 'Ban risks' : 'Top target bans'}>
            {targetBans.slice(0, 3).map((ban, index) => (
              <div className="ban-preview-item" key={`${ban.champion}-${ban.role}`}>
                <span className="mono">0{index + 1}</span>
                <strong>{ban.champion}</strong>
                <span className="role-tag mono">{ban.role}</span>
              </div>
            ))}
            {targetBans.length === 0 && <span className="muted">No ban candidates remain under current locks.</span>}
          </div>
          <button type="button" className="btn-cta" onClick={onOpenFearlessPlan}>
            Open Fearless Draft →
          </button>
        </section>
      </div>

      {(clip.diagnosis.length > 1 || topLiftBreak?.liftPp != null || hasPitProfile || hasTimingProfile) && (
        <details className="intel-drawer">
          <summary>Supporting metrics</summary>
          <div className="league-diagnosis">
            {clip.diagnosis.slice(1).map((line, index) => <p key={index}>{line}</p>)}
            {breakingProfile && <>
              {topLiftBreak?.liftPp !== undefined && (
                <div className="league-metric-row">
                  <span>Top vulnerability · {topLiftBreak.short}</span>
                  <span className={`lift-chip ${topLiftBreak.liftPp >= 0 ? 'positive' : 'negative'}`}>
                    {formatLiftPp(topLiftBreak.liftPp)}
                  </span>
                </div>
              )}
              {breakingProfile.outnumberedBreakPct != null && (
                <div className="metric-bar-comparison" aria-label="Outnumbered at minus 15 seconds compared with league">
                  <div className="metric-bar-heading">
                    <span>Outnumbered at −15s · n={breakingProfile.pitBreakSample ?? 0}</span>
                  </div>
                  <ShareBar label="Team" value={breakingProfile.outnumberedBreakPct} />
                  {breakingProfile.leagueOutnumberedBreakPct != null && (
                    <ShareBar label="League" value={breakingProfile.leagueOutnumberedBreakPct} />
                  )}
                </div>
              )}
              {(breakingProfile.avgPitSetupDelta != null || breakingProfile.avgPitSetupDeltaWhenGaining != null) && (
                <div className="league-setup-summary">
                  <span>Setup delta · breaking {setupDeltaText(breakingProfile.avgPitSetupDelta)} (n={breakingProfile.pitBreakSample ?? 0})</span>
                  <span>Gaining {setupDeltaText(breakingProfile.avgPitSetupDeltaWhenGaining)} (n={breakingProfile.pitGainSample ?? 0})</span>
                </div>
              )}
              {!!breakingProfile.timingBreakdown?.length && (
                <div className="timing-breakdown">
                  <h4>Breaks by game time</h4>
                  {breakingProfile.timingBreakdown.map((timing) => (
                    <div key={timing.window} className={`timing-row ${timing.window === activeTimingWindow ? 'active' : ''}`}>
                      <span className="timing-label">{timing.window}</span>
                      <span className="timing-track">
                        <span className="timing-fill" style={{ width: `${Math.min(100, timing.sharePct)}%` }} />
                      </span>
                      <span className="timing-value mono">{timing.count} · {timing.sharePct.toFixed(1)}%</span>
                    </div>
                  ))}
                </div>
              )}
            </>}
          </div>
        </details>
      )}

      <details className="intel-drawer panel-card">
        <summary>
          <span>Window event feed</span>
          <span className="drawer-meta mono">{keyEvents.length} events · click to seek</span>
        </summary>
        <div className="event-feed">
          {keyEvents.length === 0 ? (
            <div className="muted">Pure positional/gold tempo window.</div>
          ) : (
            keyEvents.map((event, index) => (
              <button
                key={`${event.t}-${event.kind}-${index}`}
                type="button"
                className="event-row"
                onClick={() => onJumpToEvent(Math.max(clip.startSec, event.t - 3))}
              >
                <span className="mono event-time">{formatClock(event.t)}</span>
                <span className={`event-tag ${event.kind === 'KILL' ? event.side : 'obj'}`}>
                  {event.kind.replace('_', ' ')}
                </span>
                <span className="event-desc">
                  {event.kind === 'KILL'
                    ? `${event.actorChamp || event.actorName} → ${event.targetChamp || event.targetName}`
                    : event.actorName || event.side.toUpperCase()}
                </span>
              </button>
            ))
          )}
        </div>
      </details>

      <details className="intel-drawer panel-card">
        <summary>
          <span>Inferred lineups · 5v5</span>
          <span className="drawer-meta mono">{clip.blueTeam.name} vs {clip.redTeam.name}</span>
        </summary>
        <div className="roster-cols">
          {(['blue', 'red'] as const).map((side) => (
            <div key={side} className="roster-col">
              <div className={`roster-head ${side}`}>
                {side === 'blue' ? clip.blueTeam.name : clip.redTeam.name}
              </div>
              {(['TOP', 'JGL', 'MID', 'BOT', 'SUP'] as const).map((role) => {
                const player = clip.roster.find((row) => row.side === side && row.role === role);
                if (!player) return null;
                return (
                  <div key={player.id} className="roster-row">
                    <span className="role-tag mono">{role}</span>
                    <span className="champ-name">{player.champion}</span>
                    <span className="player-sub">{player.name}</span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </details>
    </section>
  );
};
