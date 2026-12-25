import React from 'react';
import { formatClock, formatGoldShort } from '../data/interpolation';
import type { FearlessPlanResult } from '../data/interpolation';
import { formatLiftPp, pickTopLiftBreak, summarizePitSetup, timingWindowForSec } from '../lib/breakLift';
import { dedupeObjectiveEvents } from '../lib/filmRoom';
import { formatBanBasis } from '../lib/draft';
import { analyzePitSetupGaps, formatPitSetupGaps } from '../lib/riftTelemetry';
import type { TeamProfile, TurningPointClip } from '../types';

interface BreakDiagnosisProps {
  clip: TurningPointClip;
  breakingProfile?: TeamProfile;
  selfScout?: boolean;
  liveFlip?: string;
  targetBans: FearlessPlanResult['targetBans'];
  activeBreakShort?: string;
  hasBreakEvidence?: boolean;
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
  activeBreakShort,
  hasBreakEvidence,
  onJumpToEvent,
  onOpenFearlessPlan,
}) => {
  const previewBans = targetBans.slice(0, 3);
  const previewHasBreakEvidence = Boolean(hasBreakEvidence && previewBans.some((ban) => Boolean(ban.breakTag)));
  const banBasis = formatBanBasis(activeBreakShort, previewHasBreakEvidence);
  const keyEvents = dedupeObjectiveEvents(clip.events)
    .filter((event) => event.kind !== 'KILL' || event.t >= clip.inflectionSec - 5)
    .sort((a, b) => a.t - b.t);
  const currentBreak = breakingProfile?.breakBreakdown.find((row) => row.breakType === clip.breakType);
  const topLiftBreak = breakingProfile ? pickTopLiftBreak(breakingProfile.breakBreakdown) : null;
  const showTopLift = topLiftBreak?.liftPp != null && topLiftBreak.breakType !== clip.breakType;
  const pitSetup = summarizePitSetup(clip);
  const setupMissingLine = formatPitSetupGaps(analyzePitSetupGaps(clip));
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
        <section className="brief-card brief-hero-card">
          <div className="diagnosis-topline">
            <div className="badge-row">
              <span className={`break-pill ${clip.leadFlip ? 'flip' : ''}`}>
                {liveFlip ?? (clip.leadFlip ? 'LEAD FLIP' : 'GOLD SWING')}
              </span>
              <span className="mono muted" title="Analysis reference time, not an objective timestamp">
                {formatClock(clip.inflectionSec)} · G{clip.gameNumber}
              </span>
            </div>
            <span className="eyebrow mono">{selfScout ? 'Self-scout' : 'Opponent'} · {clip.breakingTeamName}</span>
          </div>

          <div className="diagnosis-lede">
            <div>
              <h2 className="diag-title">{clip.breakLabel}</h2>
              <div className="diag-meta-row">
                <span className="diag-sub mono">
                  {formatGoldShort(clip.goldBeforeBreaking)} → {formatGoldShort(clip.goldAfterBreaking)}
                </span>
                {clip.eventSummary && <span className="trigger-chip">{clip.eventSummary}</span>}
              </div>
            </div>
            <div className="kpi-box">
              <span className="kpi-label">60s swing</span>
              <strong className="kpi-val mono">{formatGoldShort(clip.goldSwingBreaking)}</strong>
            </div>
          </div>
        </section>

        <section className="brief-card telemetry-module">
          <div className="card-head-row">
            <h3>Why it broke</h3>
            {currentBreak && (
              <span className="mono card-head-meta">
                {currentBreak.count}/{totalBreaks || '—'}
                {lowCurrentSample ? ' · low n' : ''}
                {currentBreak.liftPp != null ? ` · ${formatLiftPp(currentBreak.liftPp)}` : ''}
              </span>
            )}
          </div>

          <div className="evidence-tiles">
            <div className="evidence-tile">
              {pitSetup ? (
                <>
                  <span className="tile-label mono">
                    {`${pitSetup.focusPit} −15s (${formatClock(clip.inflectionSec - 15)})`}
                  </span>
                  <strong className="tile-value mono">
                    <span className="blue">● {clip.geoMeta.blueSetupCount}</span>
                    <span className="tile-vs">vs</span>
                    <span className="red">◆ {clip.geoMeta.redSetupCount}</span>
                  </strong>
                  <span className="tile-sub">{clip.blueTeam.name} vs {clip.redTeam.name}</span>
                  {setupMissingLine && <span className="setup-missing-line mono">{setupMissingLine}</span>}
                </>
              ) : clip.geoMeta.isolatedAt ? (
                <>
                  <span className="tile-label mono">
                    {`ISOLATED CATCH · ${clip.geoMeta.laneSide ?? (clip.geoMeta.isolatedAt[0] < clip.geoMeta.isolatedAt[1] ? 'TOP' : 'BOT')} SIDE`}
                  </span>
                  <strong className="tile-value mono">
                    {clip.geoMeta.nearestAllyDist != null
                      ? `${(clip.geoMeta.nearestAllyDist / 1000).toFixed(1)}k u to ally`
                      : 'Deep side lane'}
                  </strong>
                  <span className="tile-sub">3.6k u isolation zone · {clip.eventSummary || 'Overextended catch'}</span>
                </>
              ) : clip.geoMeta.towersFallen ? (
                <>
                  <span className="tile-label mono">TOWER CASCADE</span>
                  <strong className="tile-value mono">
                    {clip.geoMeta.towersFallen} {clip.geoMeta.towersFallen === 1 ? 'Tower' : 'Towers'} fallen
                  </strong>
                  <span className="tile-sub">{clip.eventSummary || 'Objective tempo collapse'}</span>
                </>
              ) : (
                <>
                  <span className="tile-label mono">WINDOW TEMPO</span>
                  <strong className="tile-value mono">{clip.eventSummary || 'Mid/late swing'}</strong>
                  <span className="tile-sub">
                    {formatClock(clip.inflectionSec)} break · {formatGoldShort(clip.goldSwingBreaking)}
                  </span>
                </>
              )}
            </div>

            <div className="evidence-tile">
              <span className="tile-label mono">Outnumbered at −15s</span>
              {breakingProfile?.outnumberedBreakPct != null ? (
                <>
                  <strong className="tile-value mono">
                    {breakingProfile.outnumberedBreakPct.toFixed(1)}%
                  </strong>
                  <span className="tile-sub">
                    {breakingProfile.leagueOutnumberedBreakPct != null
                      ? `vs ${breakingProfile.leagueOutnumberedBreakPct.toFixed(1)}% avg`
                      : 'pit breaks'}
                    {' · '}{sampleNote(pitSample)}
                  </span>
                </>
              ) : (
                <span className="tile-sub">No pit sample</span>
              )}
            </div>
          </div>

          {currentBreak ? (
            <div className="metric-bar-comparison" aria-label="Team break share compared with league baseline">
              <ShareBar label="Team" value={currentBreak.sharePct} />
              {currentBreak.leagueSharePct != null && <ShareBar label="League" value={currentBreak.leagueSharePct} />}
            </div>
          ) : (
            <p className="muted small">No team profile row for this break type.</p>
          )}
          <p className="card-footnote">Historical shares, not a prediction.</p>
        </section>

        <section className="brief-card counter-module">
          <div className="card-head-row">
            <h3>{selfScout ? 'How opponents can punish us' : 'Counter-Macro Draft Lever'}</h3>
          </div>
          <strong className="archetype-title">{clip.counterArchetype}</strong>
          <p className="counter-action">{clip.draftAction}</p>

          <div className="ban-section">
            <div className="ban-section-head">
              <h4>{selfScout ? 'Likely bans against us' : 'Priority target bans'}</h4>
              <span className="ban-basis-note" title={banBasis}>{banBasis}</span>
            </div>
            <div className="ban-preview" aria-label={selfScout ? 'Ban risks' : 'Top target bans'}>
              {targetBans.slice(0, 3).map((ban, index) => (
                <div className="ban-preview-item" key={`${ban.champion}-${ban.role}`}>
                  <div className="ban-preview-main">
                    <span className="ban-rank mono">0{index + 1}</span>
                    <strong>{ban.champion}</strong>
                    <span className="role-tag mono">{ban.role}</span>
                  </div>
                  {ban.breakTag && <span className="ban-break-tag mono">{ban.breakTag}</span>}
                </div>
              ))}
              {targetBans.length === 0 && <span className="muted">No ban candidates remain under current locks.</span>}
            </div>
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
