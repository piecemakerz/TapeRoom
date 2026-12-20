import React from 'react';
import { formatClock, formatGoldShort } from '../data/interpolation';
import { formatLiftPp, pickTopLiftBreak, summarizePitSetup, timingWindowForSec } from '../lib/breakLift';
import { CoachBriefActions } from './CoachBriefActions';
import type { CoachBrief } from '../lib/coachBrief';
import type { TeamProfile, TurningPointClip } from '../types';

interface BreakDiagnosisProps {
  clip: TurningPointClip;
  breakingProfile?: TeamProfile;
  coachBrief: CoachBrief;
  onJumpToEvent: (t: number) => void;
  onOpenFearlessPlan: (targetTeamId: string) => void;
}

export const BreakDiagnosis: React.FC<BreakDiagnosisProps> = ({
  clip,
  breakingProfile,
  coachBrief,
  onJumpToEvent,
  onOpenFearlessPlan,
}) => {
  const keyEvents = clip.events.filter((e) => e.kind !== 'KILL' || e.t >= clip.inflectionSec).slice(0, 7);
  const currentBreak = breakingProfile?.breakBreakdown.find((row) => row.breakType === clip.breakType);
  const topLiftBreak = breakingProfile ? pickTopLiftBreak(breakingProfile.breakBreakdown) : null;
  const pitSetup = summarizePitSetup(clip);
  const activeTimingWindow = timingWindowForSec(clip.inflectionSec);
  const hasPitProfile =
    breakingProfile?.outnumberedBreakPct != null ||
    breakingProfile?.avgPitSetupDelta != null ||
    breakingProfile?.avgPitSetupDeltaWhenGaining != null;
  const hasLeagueBreakdown = !!breakingProfile?.breakBreakdown.some(
    (row) => row.leagueSharePct !== undefined || row.liftPp !== undefined,
  );
  const hasTimingProfile = !!breakingProfile?.timingBreakdown?.length;
  const setupDeltaText = (delta?: number | null) =>
    delta === undefined || delta === null ? '—' : `${delta > 0 ? '+' : ''}${delta.toFixed(1)} players`;

  return (
    <aside className="diagnosis-rail">
      <div className="panel-card highlight-card">
        <div className="badge-row">
          <span className={`break-pill ${clip.leadFlip ? 'flip' : ''}`}>
            {clip.leadFlip ? 'LEAD FLIP' : clip.breakLabel}
          </span>
          <span className="mono muted">
            {formatClock(clip.inflectionSec)}–{formatClock(clip.endSec)}
          </span>
        </div>

        <h2 className="diag-title">{clip.headline}</h2>
        <p className="diag-sub">
          <strong>{clip.breakingTeamName}</strong> broke during <strong>{clip.eventSummary}</strong>.
        </p>

        <div className="kpi-grid">
          <div className="kpi-box">
            <span className="kpi-label">60s Gold Swing</span>
            <span className="kpi-val neg mono">{formatGoldShort(clip.goldSwingBreaking)}</span>
          </div>
          <div className="kpi-box">
            <span className="kpi-label">Before → After</span>
            <span className="kpi-val mono">
              {formatGoldShort(clip.goldBeforeBreaking)} → {formatGoldShort(clip.goldAfterBreaking)}
            </span>
          </div>
        </div>

        <div className="diag-section">
          <h3>Telemetry Diagnosis</h3>
          <ul className="diag-list">
            {clip.diagnosis.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </div>

        {breakingProfile && (hasLeagueBreakdown || hasPitProfile || pitSetup || hasTimingProfile) && (
          <div className="diag-section league-diagnosis">
            <h3>Vs League Baseline</h3>
            {currentBreak && (currentBreak.leagueSharePct !== undefined || currentBreak.liftPp !== undefined) && (
              <div className="league-metric-row">
                <span>
                  This break: {currentBreak.sharePct.toFixed(1)}% vs league{' '}
                  {currentBreak.leagueSharePct?.toFixed(1) ?? '—'}%
                </span>
                {currentBreak.liftPp !== undefined && (
                  <span className={`lift-chip ${currentBreak.liftPp >= 0 ? 'positive' : 'negative'}`}>
                    {formatLiftPp(currentBreak.liftPp)}
                  </span>
                )}
              </div>
            )}

            {topLiftBreak?.liftPp !== undefined && (
              <div className="league-metric-row">
                <span>Top vulnerability: {topLiftBreak.short}</span>
                <span className={`lift-chip ${topLiftBreak.liftPp >= 0 ? 'positive' : 'negative'}`}>
                  {formatLiftPp(topLiftBreak.liftPp)}
                </span>
              </div>
            )}

            {breakingProfile.outnumberedBreakPct !== undefined && breakingProfile.outnumberedBreakPct !== null && (
              <div className="league-metric-row">
                <span>Outnumbered at -15s · n={breakingProfile.pitBreakSample ?? 0}</span>
                <strong>
                  {breakingProfile.outnumberedBreakPct.toFixed(1)}%{' '}
                  <span className="muted">
                    vs league {breakingProfile.leagueOutnumberedBreakPct?.toFixed(1) ?? '—'}%
                  </span>
                </strong>
              </div>
            )}

            {(breakingProfile.avgPitSetupDelta != null ||
              breakingProfile.avgPitSetupDeltaWhenGaining != null) && (
              <div className="league-setup-summary">
                <span>
                  Setup delta · breaking {setupDeltaText(breakingProfile.avgPitSetupDelta)} (n=
                  {breakingProfile.pitBreakSample ?? 0})
                </span>
                <span>
                  gaining {setupDeltaText(breakingProfile.avgPitSetupDeltaWhenGaining)} (n=
                  {breakingProfile.pitGainSample ?? 0})
                </span>
              </div>
            )}

            {pitSetup && (
              <div className="league-current-setup">
                <span>
                  This {pitSetup.focusPit.toLowerCase()} at -15s: {pitSetup.teamCount} vs {pitSetup.oppCount}
                </span>
                <span className={pitSetup.outnumbered ? 'neg' : 'pos'}>
                  {pitSetup.outnumbered ? 'Arrived outnumbered' : 'Not outnumbered'}
                </span>
              </div>
            )}

            {!!breakingProfile.timingBreakdown?.length && (
              <div className="timing-breakdown">
                {breakingProfile.timingBreakdown.map((timing) => (
                  <div
                    key={timing.window}
                    className={`timing-row ${timing.window === activeTimingWindow ? 'active' : ''}`}
                  >
                    <span className="timing-label">{timing.window}</span>
                    <span className="timing-track">
                      <span className="timing-fill" style={{ width: `${Math.min(100, timing.sharePct)}%` }} />
                    </span>
                    <span className="timing-value mono">{timing.count} · {timing.sharePct.toFixed(1)}%</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="diag-section">
          <h3>Counter-Macro Draft Lever</h3>
          <div className="archetype-box">
            <div className="archetype-title">{clip.counterArchetype}</div>
            <p className="archetype-desc">{clip.draftAction}</p>
          </div>
        </div>

        <button
          type="button"
          className="btn-cta full-width"
          onClick={() => onOpenFearlessPlan(clip.breakingTeamId)}
        >
          Build Fearless Counter Plan vs {clip.breakingTeamName} →
        </button>
        <CoachBriefActions brief={coachBrief} />
      </div>

      {/* Clickable Event Log */}
      <div className="panel-card">
        <h3 className="card-heading">Window Event Feed (Click to Seek)</h3>
        <div className="event-feed">
          {keyEvents.length === 0 ? (
            <div className="muted">Pure positional/gold tempo window.</div>
          ) : (
            keyEvents.map((ev, i) => (
              <button
                key={`${ev.t}-${ev.kind}-${i}`}
                type="button"
                className="event-row"
                onClick={() => onJumpToEvent(Math.max(clip.startSec, ev.t - 3))}
              >
                <span className="mono event-time">{formatClock(ev.t)}</span>
                <span className={`event-tag ${ev.kind === 'KILL' ? ev.side : 'obj'}`}>
                  {ev.kind.replace('_', ' ')}
                </span>
                <span className="event-desc">
                  {ev.kind === 'KILL'
                    ? `${ev.actorChamp || ev.actorName} → ${ev.targetChamp || ev.targetName}`
                    : ev.actorName || ev.side.toUpperCase()}
                </span>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Roster Matchup */}
      <div className="panel-card">
        <h3 className="card-heading">Inferred Lineups (5v5)</h3>
        <div className="roster-cols">
          {(['blue', 'red'] as const).map((side) => (
            <div key={side} className="roster-col">
              <div className={`roster-head ${side}`}>
                {side === 'blue' ? clip.blueTeam.name : clip.redTeam.name}
              </div>
              {(['TOP', 'JGL', 'MID', 'BOT', 'SUP'] as const).map((role) => {
                const pl = clip.roster.find((r) => r.side === side && r.role === role);
                if (!pl) return null;
                return (
                  <div key={pl.id} className="roster-row">
                    <span className="role-tag mono">{role}</span>
                    <span className="champ-name">{pl.champion}</span>
                    <span className="player-sub">{pl.name}</span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
};
