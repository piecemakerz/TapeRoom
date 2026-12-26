import React from 'react';
import { formatClock, formatGoldShort } from '../data/interpolation';
import type { FearlessPlanResult } from '../data/interpolation';
import { formatLiftPp, pickTopLiftBreak, summarizePitSetup, timingWindowForSec } from '../lib/breakLift';
import { dedupeObjectiveEvents } from '../lib/filmRoom';
import { formatBanBasis } from '../lib/draft';
import {
  analyzePitSetupGaps,
  buildPlainEnglishVerdict,
  compactTeamName,
  formatPitSetupGaps,
  formatWalkTime,
  shortTeamTag,
} from '../lib/riftTelemetry';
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
  const setupGaps = analyzePitSetupGaps(clip);
  const setupMissingLine = formatPitSetupGaps(setupGaps);
  const plainVerdict = buildPlainEnglishVerdict(clip, setupGaps);
  const activeTimingWindow = timingWindowForSec(clip.inflectionSec);
  const activeTiming = breakingProfile?.timingBreakdown?.find((row) => row.window === activeTimingWindow);
  const totalBreaks = breakingProfile?.totalBreaksAgainst;
  const pitSample = breakingProfile?.pitBreakSample;
  const hasSetupDelta =
    breakingProfile?.avgPitSetupDelta != null || breakingProfile?.avgPitSetupDeltaWhenGaining != null;
  const hasTimingProfile = !!breakingProfile?.timingBreakdown?.length;
  const setupDeltaText = (delta?: number | null) =>
    delta === undefined || delta === null ? '—' : `${delta > 0 ? '+' : ''}${delta.toFixed(1)} players`;
  const blueTag = shortTeamTag(clip.blueTeam.name);
  const redTag = shortTeamTag(clip.redTeam.name);
  const blueShort = compactTeamName(clip.blueTeam.name);
  const redShort = compactTeamName(clip.redTeam.name);
  const breakerShort = compactTeamName(clip.breakingTeamName);

  const shortMissingNote = (() => {
    if (!setupGaps?.length) return null;
    const deadJgl = setupGaps.find((g) => !g.alive && g.role === 'JGL');
    if (deadJgl) return `${deadJgl.champion} dead · no Smite`;
    const names = setupGaps.slice(0, 2).map((g) => g.champion).join(' & ');
    return `${names} rotating late`;
  })();

  const isoLane = clip.geoMeta.isolatedAt
    ? (clip.geoMeta.laneSide ?? (clip.geoMeta.isolatedAt[0] < clip.geoMeta.isolatedAt[1] ? 'TOP' : 'BOT'))
    : null;

  return (
    <section className="diagnosis-rail" aria-label="Coaching diagnosis and draft lever">
      {/* ONE Airy, Elevated Glass Story Card (Visual First, Zero Duplicated Prose) */}
      <article className="story-card">
        <div className="story-header">
          <div>
            <div className="story-kicker mono">
              <span>{liveFlip ?? (clip.leadFlip ? 'Lead Flip' : 'Gold Swing')}</span>
              <span>·</span>
              <span>Game {clip.gameNumber} · {formatClock(clip.inflectionSec)}</span>
            </div>
            <h2 className="diag-title">{clip.breakLabel}</h2>
          </div>
          <div className="kpi-box">
            <strong className="kpi-val mono">{formatGoldShort(clip.goldSwingBreaking)}</strong>
            <span className="kpi-caption mono">
              {formatGoldShort(clip.goldBeforeBreaking)} → {formatGoldShort(clip.goldAfterBreaking)}
            </span>
          </div>
        </div>

        <p className="verdict-headline">{plainVerdict}</p>

        {/* Visual Proof: 5-Dot Presence Graphic + Single Benchmark Bar */}
        <div className="proof-section">
          <div className="proof-head">
            <h3>Why it broke</h3>
            <details className="info-popover">
              <summary className="info-trigger mono" aria-label="Methodology note for Why it broke" title="Statistical methodology note">ⓘ</summary>
              <p className="info-popover-body">
                Historical shares, not a prediction. Compares this team&apos;s observed 14m+ macro break share against the league average.
              </p>
            </details>
          </div>

          <div className="evidence-tiles">
            <div className="evidence-tile">
              {pitSetup ? (
                <>
                  <span className="tile-label">{pitSetup.focusPit === 'BARON' ? 'Baron' : 'Dragon'} presence (−15s)</span>
                  <div className="setup-dots-stack" aria-label={`${blueShort} ${clip.geoMeta.blueSetupCount} vs ${clip.geoMeta.redSetupCount} ${redShort}`}>
                    <div className="setup-dots-row">
                      <span className="setup-team-name">{blueShort}</span>
                      <span className="dot-pip-row" aria-hidden="true">
                        {[0, 1, 2, 3, 4].map((i) => (
                          <span key={i} className={`dot-pip blue ${i < (clip.geoMeta.blueSetupCount ?? 0) ? 'filled' : ''}`} />
                        ))}
                      </span>
                      <strong className="mono blue">{clip.geoMeta.blueSetupCount}</strong>
                    </div>
                    <div className="setup-dots-row">
                      <span className="setup-team-name">{redShort}</span>
                      <span className="dot-pip-row" aria-hidden="true">
                        {[0, 1, 2, 3, 4].map((i) => (
                          <span key={i} className={`dot-pip red ${i < (clip.geoMeta.redSetupCount ?? 0) ? 'filled' : ''}`} />
                        ))}
                      </span>
                      <strong className="mono red">{clip.geoMeta.redSetupCount}</strong>
                    </div>
                  </div>
                  {shortMissingNote && <span className="setup-missing-line">{shortMissingNote}</span>}
                </>
              ) : clip.geoMeta.isolatedAt ? (
                <>
                  <span className="tile-label">{`ISOLATED CATCH · ${isoLane} SIDE`}</span>
                  <strong className="tile-value mono">
                    {clip.geoMeta.nearestAllyDist != null
                      ? formatWalkTime(clip.geoMeta.nearestAllyDist)
                      : 'Deep side lane'}
                  </strong>
                  <span className="tile-sub">
                    {clip.geoMeta.nearestAllyDist != null
                      ? `Nearest ally (${(clip.geoMeta.nearestAllyDist / 1000).toFixed(1)}k u to ally)`
                      : 'Caught without backup'}
                  </span>
                </>
              ) : clip.geoMeta.towersFallen ? (
                <>
                  <span className="tile-label">Towers lost in 60s</span>
                  <strong className="tile-value mono">
                    {clip.geoMeta.towersFallen} {clip.geoMeta.towersFallen === 1 ? 'Tower' : 'Towers'}
                  </strong>
                  <span className="tile-sub">{clip.eventSummary || 'Mid-game siege collapse'}</span>
                </>
              ) : (
                <>
                  <span className="tile-label">Decisive sequence</span>
                  <strong className="tile-value">{clip.eventSummary || 'Mid/late skirmish'}</strong>
                </>
              )}
            </div>

            <div className="evidence-tile">
              <span className="tile-label">Season habit</span>
              {currentBreak ? (
                <>
                  <div className="habit-headline">
                    <strong className="tile-value mono">{currentBreak.sharePct.toFixed(0)}%</strong>
                    <span className="tile-sub">of {breakerShort}&apos;s breaks</span>
                  </div>
                  <div className="benchmark-bar-wrap" aria-label="Team break share compared with league baseline">
                    <div className="benchmark-track">
                      <span
                        className="metric-bar-fill"
                        style={{ width: `${Math.max(4, Math.min(100, currentBreak.sharePct))}%` }}
                      />
                      {currentBreak.leagueSharePct != null && (
                        <span
                          className="metric-bar-fill baseline benchmark-tick"
                          style={{ left: `${Math.max(2, Math.min(98, currentBreak.leagueSharePct))}%` }}
                          title={`League avg ${currentBreak.leagueSharePct.toFixed(1)}%`}
                        />
                      )}
                    </div>
                    {currentBreak.leagueSharePct != null && (
                      <span className="benchmark-caption mono">
                        LCS avg {currentBreak.leagueSharePct.toFixed(0)}%
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <span className="tile-sub">No team profile row for this break type.</span>
              )}
            </div>
          </div>
        </div>

        {/* Clean Actionable Draft Counter — Direct Bridge to Step 2 */}
        <div className="counter-section">
          <div className="proof-head">
            <h3 className="counter-eyebrow">{selfScout ? 'How opponents punish us' : 'Counter-Macro Draft Lever'}</h3>
            <details className="info-popover">
              <summary className="info-trigger mono" aria-label="Ban ranking basis" title={banBasis}>ⓘ</summary>
              <p className="info-popover-body">{banBasis}</p>
            </details>
          </div>

          <div className="counter-copy">
            <strong className="archetype-title">{clip.counterArchetype}</strong>
            <p className="counter-action">{clip.draftAction}</p>
          </div>

          <div className="ban-preview" aria-label={selfScout ? 'Ban risks' : 'Top target bans'}>
            {targetBans.slice(0, 3).map((ban, index) => (
              <div className="ban-preview-item" key={`${ban.champion}-${ban.role}`}>
                <span className="ban-rank mono">{index + 1}</span>
                <strong>{ban.champion}</strong>
                <span className="role-tag mono">{ban.role}</span>
              </div>
            ))}
            {targetBans.length === 0 && <span className="muted small">No ban candidates remain under current locks.</span>}
          </div>

          <button type="button" className="btn-cta" onClick={onOpenFearlessPlan}>
            {selfScout ? 'Open Fearless Draft →' : `Open Fearless Draft vs ${breakerShort} →`}
          </button>
        </div>
      </article>

      {/* Quiet Borderless Disclosures Below Card (Zero Box Clutter!) */}
      <div className="evidence-drawers">
        {(clip.diagnosis.length > 0 || showTopLift || hasSetupDelta || hasTimingProfile || breakingProfile?.outnumberedBreakPct != null || setupMissingLine) && (
          <details className="quiet-drawer">
            <summary>
              <span>Supporting metrics</span>
              {clip.eventSummary && <span className="drawer-meta mono">{clip.eventSummary}</span>}
            </summary>
            <div className="league-diagnosis">
              <p>{clip.headline}</p>
              {setupMissingLine && <p className="gold mono small">{setupMissingLine}</p>}
              {breakingProfile?.outnumberedBreakPct != null && (
                <p>
                  Outnumbered at −15s: <strong>{breakingProfile.outnumberedBreakPct.toFixed(1)}%</strong>
                  {breakingProfile.leagueOutnumberedBreakPct != null ? ` vs ${breakingProfile.leagueOutnumberedBreakPct.toFixed(1)}% league avg` : ''}
                  {' '}({sampleNote(pitSample)})
                </p>
              )}
              {activeTiming?.liftPp != null && <p>{activeTimingWindow} · {formatLiftPp(activeTiming.liftPp)}</p>}
              {clip.diagnosis.map((line, index) => <p key={index}>{line}</p>)}
              {breakingProfile && <>
                {showTopLift && topLiftBreak?.liftPp != null && (
                  <div className="league-metric-row">
                    <span>Top vulnerability · {topLiftBreak.short} · {topLiftBreak.count}/{totalBreaks || '—'}</span>
                    <span className="lift-chip">{formatLiftPp(topLiftBreak.liftPp)}</span>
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

        <details className="quiet-drawer">
          <summary>
            <span>Window event feed</span>
            <span className="drawer-meta mono">{keyEvents.length} events</span>
          </summary>
          <div className="event-feed">
            {keyEvents.length === 0 ? (
              <div className="muted small">Pure positional/gold tempo window.</div>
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

        <details className="quiet-drawer">
          <summary>
            <span>Inferred lineups · 5v5</span>
            <span className="drawer-meta mono">{blueTag} vs {redTag}</span>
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
      </div>
    </section>
  );
};
