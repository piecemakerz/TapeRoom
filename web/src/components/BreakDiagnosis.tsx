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
  liveFlip?: string;
  targetBans: FearlessPlanResult['targetBans'];
  onJumpToEvent: (t: number) => void;
  onOpenFearlessPlan: () => void;
}

const LOW_SAMPLE = 5;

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

function sampleNote(n: number | undefined) {
  if (n == null) return 'n=—';
  if (!n) return 'no sample';
  return n < LOW_SAMPLE ? `n=${n} · low sample` : `n=${n}`;
}

export const BreakDiagnosis: React.FC<BreakDiagnosisProps> = ({
  clip,
  breakingProfile,
  selfScout = false,
  liveFlip,
  targetBans,
  onJumpToEvent,
  onOpenFearlessPlan,
}) => {
  const keyEvents = dedupeObjectiveEvents(clip.events)
    .filter((event) => event.kind !== 'KILL' || event.t >= clip.inflectionSec)
    .sort((a, b) => a.t - b.t);
  const currentBreak = breakingProfile?.breakBreakdown.find((row) => row.breakType === clip.breakType);
  const topLiftBreak = breakingProfile ? pickTopLiftBreak(breakingProfile.breakBreakdown) : null;
  const showTopLift = topLiftBreak?.liftPp != null && topLiftBreak.breakType !== clip.breakType;
  const pitSetup = summarizePitSetup(clip);
  const activeTimingWindow = timingWindowForSec(clip.inflectionSec);
  const activeTiming = breakingProfile?.timingBreakdown?.find((row) => row.window === activeTimingWindow);
  const totalBreaks = breakingProfile?.totalBreaksAgainst;
  const pitSample = breakingProfile?.pitBreakSample;
  const hasSetupDelta =
    breakingProfile?.avgPitSetupDelta != null || breakingProfile?.avgPitSetupDeltaWhenGaining != null;
  const hasTimingProfile = !!breakingProfile?.timingBreakdown?.length;
  const setupDeltaText = (delta?: number | null) =>
    delta === undefined || delta === null ? '—' : `${delta > 0 ? '+' : ''}${delta.toFixed(1)} players`;
  const lowCurrentSample = !!currentBreak && currentBreak.count < LOW_SAMPLE;

  return (
    <section className="diagnosis-rail" aria-label="Coaching diagnosis and draft lever">
      <div className="brief-sheet">
        <div className="diagnosis-topline">
          <div className="badge-row">
            <span className={`break-pill ${clip.leadFlip ? 'flip' : ''}`}>
              {liveFlip ?? (clip.leadFlip ? 'LEAD FLIP' : 'GOLD SWING')}
            </span>
            <span className="mono muted" title="Analysis reference time, not an objective timestamp">
              Ref {formatClock(clip.inflectionSec)} · G{clip.gameNumber}
            </span>
          </div>
          <span className="eyebrow mono">{selfScout ? 'Self-scout' : 'Opponent'} · {clip.breakingTeamName}</span>
        </div>

        <div className="diagnosis-lede">
          <div>
            <h2 className="diag-title">{clip.breakLabel}</h2>
            <p className="diag-sub">
              {clip.breakingTeamName} gold diff {formatGoldShort(clip.goldBeforeBreaking)} → {formatGoldShort(clip.goldAfterBreaking)}
            </p>
          </div>
          <div className="kpi-box">
            <span className="kpi-label">60s gold swing</span>
            <strong className="kpi-val mono">{formatGoldShort(clip.goldSwingBreaking)}</strong>
          </div>
        </div>

        <section className="telemetry-module">
          <h3>Why it broke</h3>
          {pitSetup ? (
            <p>
              <strong>{formatClock(clip.inflectionSec - 15)} · {pitSetup.focusPit} −15s from ref</strong>{' '}
              <span className="blue">● {clip.blueTeam.name} {clip.geoMeta.blueSetupCount}</span> vs{' '}
              <span className="red">◆ {clip.redTeam.name} {clip.geoMeta.redSetupCount}</span>
            </p>
          ) : (
            <p className="muted small">No −15s pit setup counts for this clip.</p>
          )}
          {clip.eventSummary && <p>{clip.eventSummary}</p>}
          {currentBreak ? (
            <div className="metric-bar-comparison" aria-label="Team break share compared with league baseline">
              <div className="metric-bar-heading">
                <span>
                  {currentBreak.short} · share of breaks · {currentBreak.count}/{totalBreaks || '—'}
                  {lowCurrentSample ? ' · low sample' : ''}
                </span>
                {currentBreak.liftPp != null && <strong>{formatLiftPp(currentBreak.liftPp)}</strong>}
              </div>
              <ShareBar label="Team" value={currentBreak.sharePct} />
              {currentBreak.leagueSharePct != null && <ShareBar label="League" value={currentBreak.leagueSharePct} />}
            </div>
          ) : (
            <p className="muted small">No team profile row for this break type.</p>
          )}
          {breakingProfile?.outnumberedBreakPct != null && (
            <p className="small">
              Outnumbered at −15s in {breakingProfile.outnumberedBreakPct.toFixed(1)}% of pit breaks
              {breakingProfile.leagueOutnumberedBreakPct != null
                ? ` vs league ${breakingProfile.leagueOutnumberedBreakPct.toFixed(1)}%`
                : ''}
              {' · '}{sampleNote(pitSample)}
            </p>
          )}
          <p className="muted small">Historical shares, not a prediction.</p>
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

      {(clip.diagnosis.length > 0 || showTopLift || hasSetupDelta || hasTimingProfile) && (
        <details className="intel-drawer">
          <summary>Supporting metrics</summary>
          <div className="league-diagnosis">
            <p>{clip.headline}</p>
            {activeTiming?.liftPp != null && <p>{activeTimingWindow} · {formatLiftPp(activeTiming.liftPp)}</p>}
            {clip.diagnosis.map((line, index) => <p key={index}>{line}</p>)}
            {breakingProfile && <>
              {showTopLift && topLiftBreak?.liftPp != null && (
                <div className="league-metric-row">
                  <span>Top vulnerability · {topLiftBreak.short} · {topLiftBreak.count}/{totalBreaks || '—'}</span>
                  <span className={`lift-chip ${topLiftBreak.liftPp >= 0 ? 'positive' : 'negative'}`}>
                    {formatLiftPp(topLiftBreak.liftPp)}
                  </span>
                </div>
              )}
              {hasSetupDelta && (
                <div className="league-setup-summary">
                  <span>Setup delta · breaking {setupDeltaText(breakingProfile.avgPitSetupDelta)} ({sampleNote(pitSample)})</span>
                  <span>Gaining {setupDeltaText(breakingProfile.avgPitSetupDeltaWhenGaining)} ({sampleNote(breakingProfile.pitGainSample)})</span>
                </div>
              )}
              {hasTimingProfile && (
                <div className="timing-breakdown">
                  <h4>Breaks by game time · n={totalBreaks}</h4>
                  {breakingProfile.timingBreakdown!.map((timing) => (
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
