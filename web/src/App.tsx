import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BreakDiagnosis } from './components/BreakDiagnosis';
import { CoachBriefActions } from './components/CoachBriefActions';
import { FearlessPlanner } from './components/FearlessPlanner';
import { GoldScrubber } from './components/GoldScrubber';
import { RiftCanvas } from './components/RiftCanvas';
import { computeFearlessPlan, formatClock, formatGoldShort } from './data/interpolation';
import { loadTapeRoomPack } from './data/loader';
import { pickTopLiftBreak } from './lib/breakLift';
import { createCoachBrief } from './lib/coachBrief';
import { getHomeProfile, getSeriesLocks } from './lib/draft';
import { activeLeadChange, replayMoments } from './lib/replayVisuals';
import {
  filterTurningPointClips,
  getFocusedClips,
  getLinkedFilmContext,
  selectFocusClip,
  shouldResetChampionLocks,
} from './lib/filmRoom';
import type { TapeRoomPack } from './types';

type ActiveView = 'brief' | 'planner';
const notice = 'Match data provided by GRID. Not endorsed by Riot Games.';
const allowAutoplay = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const App: React.FC = () => {
  const [pack, setPack] = useState<TapeRoomPack | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<ActiveView>('brief');

  const [selectedClipId, setSelectedClipId] = useState<string>('');
  const [teamFilter, setTeamFilter] = useState<string>('ALL');
  const [leadFlipsOnly, setLeadFlipsOnly] = useState<boolean>(false);
  const [breakTypeFilter, setBreakTypeFilter] = useState<string>('ALL');
  const [plannerTeamId, setPlannerTeamId] = useState<string>('');
  const [lockedChampions, setLockedChampions] = useState<string[]>([]);
  const [seriesGame, setSeriesGame] = useState(1);
  const [seriesLength, setSeriesLength] = useState<3 | 5>(5);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [simulateLocks, setSimulateLocks] = useState(false);

  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState(allowAutoplay);
  const [speed, setSpeed] = useState<number>(1);
  const [showTrails, setShowTrails] = useState<boolean>(true);
  const [showNames, setShowNames] = useState<boolean>(true);
  const [showZones, setShowZones] = useState<boolean>(true);

  const rafRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef<number | null>(null);
  const bookRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLElement>(null);

  const switchBook = (next: ActiveView) => {
    setView(next);
    if (window.matchMedia('(max-width: 960px), (max-height: 700px)').matches) {
      bookRef.current?.scrollIntoView({ block: 'start' });
    }
  };

  useEffect(() => {
    let alive = true;
    loadTapeRoomPack()
      .then((data) => {
        if (!alive) return;
        // Prioritize Cloud9 Kia 2026 lead-flip clips at the top of the default reel
        const homeId = getHomeProfile(data.teams)?.teamId;
        const sortedClips = [...data.clips].sort((a, b) => {
          const aC9 =
            a.blueTeam.id === homeId || a.redTeam.id === homeId ? 1 : 0;
          const bC9 =
            b.blueTeam.id === homeId || b.redTeam.id === homeId ? 1 : 0;
          if (aC9 !== bC9) return bC9 - aC9;
          const a26 = a.event.includes('2026') ? 1 : 0;
          const b26 = b.event.includes('2026') ? 1 : 0;
          if (a26 !== b26) return b26 - a26;
          return b.impactScore - a.impactScore;
        });
        const normalized: TapeRoomPack = { ...data, clips: sortedClips };
        setPack(normalized);
        if (sortedClips.length > 0) {
          setSelectedClipId(sortedClips[0].clipId);
          setCurrentTime(sortedClips[0].startSec);
          setPlannerTeamId(sortedClips[0].breakingTeamId);
        } else if (data.teams.length > 0) {
          setPlannerTeamId(data.teams[0].teamId);
        }
      })
      .catch((err: unknown) => {
        if (!alive) return;
        setError(err instanceof Error ? err.message : 'Failed to load TapeRoom telemetry');
      });
    return () => {
      alive = false;
    };
  }, []);

  const filteredClips = useMemo(() => {
    if (!pack) return [];
    return filterTurningPointClips(pack.clips, {
      teamId: teamFilter,
      leadFlipsOnly,
      breakType: breakTypeFilter,
    });
  }, [pack, teamFilter, leadFlipsOnly, breakTypeFilter]);

  const focusedClips = useMemo(
    () => getFocusedClips(filteredClips, plannerTeamId),
    [filteredClips, plannerTeamId],
  );
  const teamOptions = useMemo(() => {
    if (!pack) return [];
    const teamIds = new Set(pack.clips.flatMap((clip) => [clip.blueTeam.id, clip.redTeam.id]));
    return pack.teams.filter((team) => teamIds.has(team.teamId));
  }, [pack]);
  const breakOptions = useMemo(() => {
    const labels = new Map(pack?.clips.map((clip) => [clip.breakType, clip.breakLabel]));
    return [...labels].sort((a, b) => a[1].localeCompare(b[1]));
  }, [pack]);

  const activeClip = useMemo(() => {
    return selectFocusClip(focusedClips, plannerTeamId, selectedClipId);
  }, [focusedClips, plannerTeamId, selectedClipId]);

  const moments = useMemo(() => activeClip ? replayMoments(activeClip) : undefined, [activeClip]);
  const change = moments && activeLeadChange(moments.changes, currentTime);
  const liveFlip = change ? `Flip → ${change.side === 'blue' ? 'Blue' : 'Red'}` : undefined;

  const coachBriefData = useMemo(() => {
    if (!pack) return null;
    const opponent = pack.teams.find((team) => team.teamId === plannerTeamId);
    if (!opponent) return null;
    const home = getHomeProfile(pack.teams);
    const selfScout = home?.teamId === opponent.teamId;
    const locks = getSeriesLocks(opponent, home, lockedChampions, seriesGame, simulateLocks);
    const plan = computeFearlessPlan(opponent, home, new Set(locks.effective));
    const brief = createCoachBrief({
      opponent,
      clip: activeClip,
      selfScout,
      simulatedChampions: locks.simulated,
      hasHomePool: !!home,
      plan,
      seriesGame,
      seriesLength,
      lockedChampions,
      licenseNotice: pack.licenseNotice.includes(notice)
        ? pack.licenseNotice
        : [notice, pack.licenseNotice.replace(/^Match data provided by GRID\.\s*/i, '').trim()].filter(Boolean).join(' '),
    });
    return { opponent, plan, brief, selfScout, locks };
  }, [pack, plannerTeamId, activeClip, lockedChampions, seriesGame, seriesLength, simulateLocks]);

  // Smooth 60fps replay clock loop
  useEffect(() => {
    if (!isPlaying || !activeClip) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      lastFrameTsRef.current = null;
      return;
    }

    const tick = (now: number) => {
      if (lastFrameTsRef.current !== null) {
        const dtSec = ((now - lastFrameTsRef.current) / 1000) * speed;
        setCurrentTime((prev) => {
          const next = prev + dtSec;
          return next >= activeClip.endSec ? activeClip.startSec : next;
        });
      }
      lastFrameTsRef.current = now;
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      lastFrameTsRef.current = null;
    };
  }, [isPlaying, speed, activeClip]);

  const handleSelectClip = (clipId: string) => {
    const clip = focusedClips.find((c) => c.clipId === clipId);
    if (!clip || clip === activeClip) return;
    setSelectedClipId(clip.clipId);
    setCurrentTime(clip.startSec);
    setIsPlaying(allowAutoplay());
  };

  useEffect(() => {
    if (!activeClip || activeClip.clipId === selectedClipId) return;
    setSelectedClipId(activeClip.clipId);
    setCurrentTime(activeClip.startSec);
  }, [activeClip, selectedClipId]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        !activeClip ||
        event.defaultPrevented ||
        event.isComposing ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        event.shiftKey
      ) {
        return;
      }
      const space = event.key === ' ' || event.code === 'Space';
      if (event.target instanceof Element) {
        if (event.target.closest('input, select, textarea, [contenteditable], [role="textbox"], [role="slider"]')) return;
        if (space && event.target.closest('button, summary, [role="button"]')) return;
      }

      const key = event.key.toLowerCase();
      if (space) {
        event.preventDefault();
        setIsPlaying((playing) => !playing);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setIsPlaying(false);
        setCurrentTime((time) => Math.max(activeClip.startSec, time - 5));
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        setIsPlaying(false);
        setCurrentTime((time) => Math.min(activeClip.endSec, time + 5));
      } else if (key === 'b') {
        event.preventDefault();
        setIsPlaying(false);
        setCurrentTime(activeClip.inflectionSec);
      } else if ((key === 'j' || key === 'k') && focusedClips.length > 0) {
        event.preventDefault();
        const currentIndex = focusedClips.findIndex((clip) => clip.clipId === activeClip.clipId);
        const direction = key === 'j' ? 1 : -1;
        const nextIndex = (currentIndex + direction + focusedClips.length) % focusedClips.length;
        handleSelectClip(focusedClips[nextIndex].clipId);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeClip, focusedClips]);

  const handleCycleSpeed = () => {
    setSpeed((prev) => (prev === 1 ? 2 : prev === 2 ? 4 : 1));
  };

  if (error) {
    return (
      <div className="loading-box">
        <div>
          <h2>TapeRoom telemetry failed to load</h2>
          <p className="muted">{error}</p>
        </div>
      </div>
    );
  }

  if (!pack) {
    return (
      <div className="loading-box">
        <div className="mono">Booting TapeRoom 2D Tactical Film Room…</div>
      </div>
    );
  }

  const focusProfile = pack.teams.find((team) => team.teamId === plannerTeamId);
  const focusVulnerability = focusProfile
    ? pickTopLiftBreak(focusProfile.breakBreakdown) ?? focusProfile.breakBreakdown[0]
    : undefined;

  const handleSelectOpponent = (teamId: string) => {
    const nextClip = selectFocusClip(filteredClips, teamId, selectedClipId);
    if (shouldResetChampionLocks(plannerTeamId, teamId)) {
      setLockedChampions([]);
      setSeriesGame(1);
      setSimulateLocks(false);
    }
    setPlannerTeamId(teamId);
    setSelectedClipId(nextClip?.clipId ?? '');
    setCurrentTime(nextClip?.startSec ?? 0);
    setIsPlaying(Boolean(nextClip) && allowAutoplay());
    setView('brief');
  };

  return (
    <div className="app-shell">
      <header className="top-bar" aria-label="TapeRoom command header">
        <div className="brand-block">
          <img src="./favicon.svg" alt="TapeRoom mark" className="brand-mark" />
          <div className="brand-name">TapeRoom</div>
        </div>

        <label className="header-opponent">
          <span className="eyebrow">{coachBriefData?.selfScout ? 'Self-scout' : 'Opponent'}</span>
          <select
            className="team-select"
            value={plannerTeamId}
            onChange={(event) => handleSelectOpponent(event.target.value)}
            aria-label="Team to scout"
          >
            {pack.teams.map((team) => (
              <option key={team.teamId} value={team.teamId}>{team.name}</option>
            ))}
          </select>
        </label>

        <div className="header-focus-cue" aria-live="polite">
          <span>Profile high</span>
          <strong>{focusVulnerability?.short ?? activeClip?.breakLabel ?? 'No break profile'}</strong>
          {focusVulnerability?.liftPp !== undefined && (
            <span className={`lift-chip ${focusVulnerability.liftPp >= 0 ? 'positive' : 'negative'}`}>
              {focusVulnerability.liftPp > 0 ? '+' : ''}{focusVulnerability.liftPp.toFixed(1)}pp
            </span>
          )}
        </div>

        <button type="button" className="filter-disclosure" aria-controls="tape-filters" aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen(!filtersOpen)}>
          Filters{leadFlipsOnly || teamFilter !== 'ALL' || breakTypeFilter !== 'ALL' ? ' •' : ''}
        </button>
        <div id="tape-filters" className={`header-filters ${filtersOpen ? 'expanded' : ''}`} aria-label="Tape filters">
          <label className="header-filter">
            <span className="sr-only">Match filter</span>
            <select
              className="filter-select"
              value={teamFilter}
              onChange={(event) => setTeamFilter(event.target.value)}
              aria-label="Filter turning points by match team"
            >
              <option value="ALL">All matches</option>
              {teamOptions.map((team) => (
                <option key={team.teamId} value={team.teamId}>{team.name}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={`toggle-chip lead-flips-filter ${leadFlipsOnly ? 'on' : ''}`}
            aria-pressed={leadFlipsOnly}
            onClick={() => setLeadFlipsOnly((enabled) => !enabled)}
          >
            Lead Flips
          </button>
          <label className="header-filter break-filter">
            <span className="sr-only">Break type</span>
            <select
              className="filter-select"
              value={breakTypeFilter}
              onChange={(event) => setBreakTypeFilter(event.target.value)}
              aria-label="Filter by break type"
            >
              <option value="ALL">All break types</option>
              {breakOptions.map(([type, label]) => <option key={type} value={type}>{label}</option>)}
            </select>
          </label>
          <span className="quick-filter-count mono" aria-live="polite">{focusedClips.length} {focusedClips.length === 1 ? 'cut' : 'cuts'}</span>
        </div>

        {coachBriefData && <CoachBriefActions brief={coachBriefData.brief} />}
      </header>

      <main className="studio-grid">
        <section className="tape-column" aria-label="The Tape">
          <div className="stage-heading">
            <div>
              <span className="eyebrow mono">FILM ROOM</span>
              <strong>{activeClip ? activeClip.headline : `${focusProfile?.name ?? 'Opponent'} · no matching tape`}</strong>
            </div>
            <span className="stage-cut mono">
              14m+ · 60s analysis
            </span>
          </div>

          {activeClip ? (
            <section ref={stageRef} className="center-stage" data-flip={change?.side} aria-label="60-second tactical replay">
              <RiftCanvas
                key={activeClip.clipId}
                liveFlip={liveFlip}
                moments={moments}
                clip={activeClip}
                currentTime={currentTime}
                showTrails={showTrails}
                showNames={showNames}
                showZones={showZones}
                onToggleTrails={() => setShowTrails((value) => !value)}
                onToggleNames={() => setShowNames((value) => !value)}
                onToggleZones={() => setShowZones((value) => !value)}
              />
              <GoldScrubber
                key={`plot-${activeClip.clipId}`}
                moments={moments}
                clip={activeClip}
                currentTime={currentTime}
                isPlaying={isPlaying}
                speed={speed}
                onSeek={(time) => {
                  setIsPlaying(false);
                  setCurrentTime(Math.max(activeClip.startSec, Math.min(activeClip.endSec, time)));
                }}
                onTogglePlay={() => setIsPlaying((playing) => !playing)}
                onCycleSpeed={handleCycleSpeed}
                onStep={(delta) => {
                  setIsPlaying(false);
                  setCurrentTime((time) => Math.max(activeClip.startSec, Math.min(activeClip.endSec, time + delta)));
                }}
              />
            </section>
          ) : (
            <div className="stage-empty-state">
              <strong>No matching break tape for {focusProfile?.name ?? 'this opponent'}.</strong>
              <span>Adjust the match, Lead Flip, or break-type filters to restore a cut.</span>
            </div>
          )}

          <section className="tape-reel" aria-label="Opponent turning-point tape">
            <div className="tape-reel-heading">
              <span className="eyebrow mono">CUTS · {focusedClips.length}</span>
              <span className="reel-hint mono">J/K</span>
            </div>
            {focusedClips.length > 0 ? (
              <div className="reel-list">
                {focusedClips.map((clip) => (
                  <button
                    key={clip.clipId}
                    type="button"
                    className={`reel-item ${clip.clipId === activeClip?.clipId ? 'active' : ''}`}
                    aria-pressed={clip.clipId === activeClip?.clipId}
                    onClick={() => handleSelectClip(clip.clipId)}
                  >
                    <div className="reel-top">
                      <span className={`break-pill ${clip.leadFlip ? 'flip' : ''}`}>
                        {clip.leadFlip ? 'LEAD FLIP' : clip.breakLabel}
                      </span>
                      <span className="mono neg">{formatGoldShort(clip.goldSwingBreaking)}</span>
                    </div>
                    <div className="reel-title">{clip.blueTeam.name} vs {clip.redTeam.name} · G{clip.gameNumber}</div>
                    <div className="reel-meta mono">
                      <span>{formatClock(clip.startSec)}–{formatClock(clip.endSec)}</span>
                      <span>{clip.date}</span>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="empty-reel-state">
                <span>No cuts match these filters.</span>
                <button
                  type="button"
                  className="btn-ghost mono"
                  onClick={() => {
                    setTeamFilter('ALL');
                    setLeadFlipsOnly(false);
                    setBreakTypeFilter('ALL');
                  }}
                >
                  Reset filters
                </button>
              </div>
            )}
            <span className="shortcut-guide mono">Space Play · ←/→ ±5s · B Break</span>
          </section>
        </section>

        <aside ref={bookRef} className="book-pane" aria-label="The Call">
          <div className="book-topbar">
            <div className="book-heading">
              <span className="eyebrow mono">THE CALL</span>
              <strong>{focusProfile?.name ?? 'Opponent'} · Coaching workspace</strong>
            </div>
            <nav className="book-switcher" aria-label="Coaching views">
              <button
                type="button"
                className={`book-tab ${view === 'brief' ? 'active' : ''}`}
                aria-pressed={view === 'brief'}
                onClick={() => switchBook('brief')}
              >
                01 Break Brief
              </button>
              <button
                type="button"
                className={`book-tab ${view === 'planner' ? 'active' : ''}`}
                aria-pressed={view === 'planner'}
                onClick={() => switchBook('planner')}
              >
                02 Fearless Draft
              </button>
            </nav>
          </div>

          <div className="book-scroll" key={view === 'brief' ? `brief-${activeClip?.clipId}` : view}>
            {view === 'brief' ? (
              activeClip && coachBriefData ? (
                <BreakDiagnosis
                  liveFlip={liveFlip}
                  clip={activeClip}
                  selfScout={coachBriefData.selfScout}
                  breakingProfile={focusProfile}
                  targetBans={coachBriefData.plan.targetBans}
                  onJumpToEvent={(time) => {
                    setIsPlaying(false);
                    setCurrentTime(time);
                    stageRef.current?.scrollIntoView({ block: 'nearest' });
                  }}
                  onOpenFearlessPlan={() => switchBook('planner')}
                />
              ) : (
                <div className="book-empty-state">
                  <span className="eyebrow mono">NO ACTIVE CUT</span>
                  <h2>Choose a turning point to call the break.</h2>
                  <p>The coaching brief stays tied to the selected team and matching tape.</p>
                </div>
              )
            ) : coachBriefData ? (
              <FearlessPlanner
                teams={pack.teams}
                clips={focusedClips}
                selectedTeamId={coachBriefData.opponent.teamId}
                onWatchClip={(clipId) => {
                  handleSelectClip(clipId);
                  stageRef.current?.scrollIntoView({ block: 'nearest' });
                }}
                lockedChampions={lockedChampions}
                seriesGame={seriesGame}
                seriesLength={seriesLength}
                onSeriesLengthChange={(length) => {
                  setSeriesLength(length);
                  setSeriesGame((game) => Math.min(game, length));
                }}
                plan={coachBriefData.plan}
                linkedFilmContext={getLinkedFilmContext(activeClip ?? undefined, plannerTeamId)}
                onBackToLinkedClip={() => {
                  setView('brief');
                  stageRef.current?.scrollIntoView({ block: 'nearest' });
                }}
                simulateLocks={simulateLocks}
                simulatedChampions={coachBriefData.locks.simulated}
                onSimulateChange={setSimulateLocks}
                onLockedChampionsChange={setLockedChampions}
                onSeriesGameChange={setSeriesGame}
              />
            ) : (
              <div className="book-empty-state">No opponent profiles are available for the Fearless planner.</div>
            )}
          </div>
        </aside>
      </main>

      <footer className="footer-bar">
        <span className="footer-metrics mono">
          {pack.summary.seriesParsed} series · {pack.summary.validGames} valid games · {pack.summary.totalTurningPoints} 14m+ breaks ·
          {' '}LCS Top-2 {pack.summary.backtest.teamTop2MatchPct}% vs baseline {pack.summary.backtest.globalTop2BaselinePct}%
        </span>
        <span className="license-notice">{notice}</span>
        <details className="source-note">
          <summary>Data notes</summary>
          <p>{pack.licenseNotice} First scuttle by jungler: {pack.summary.roleVerification.firstScuttleByJunglerPct}%.
            {' '}Backtest: {pack.summary.backtest.evaluatedPlayoffBreaks} playoff breaks. Descriptive, not a win prediction.</p>
        </details>
      </footer>
    </div>
  );
};
