import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BreakDiagnosis } from './components/BreakDiagnosis';
import { FearlessPlanner } from './components/FearlessPlanner';
import { GoldScrubber } from './components/GoldScrubber';
import { RiftCanvas } from './components/RiftCanvas';
import { computeFearlessPlan, formatClock, formatGoldShort } from './data/interpolation';
import { loadTapeRoomPack } from './data/loader';
import { createCoachBrief, selectOpponentEvidence } from './lib/coachBrief';
import { filterTurningPointClips, getLinkedFilmContext } from './lib/filmRoom';
import type { TapeRoomPack } from './types';

type ActiveView = 'filmroom' | 'planner';

export const App: React.FC = () => {
  const [pack, setPack] = useState<TapeRoomPack | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<ActiveView>('filmroom');

  const [selectedClipId, setSelectedClipId] = useState<string>('');
  const [teamFilter, setTeamFilter] = useState<string>('ALL');
  const [leadFlipsOnly, setLeadFlipsOnly] = useState<boolean>(false);
  const [breakTypeFilter, setBreakTypeFilter] = useState<string>('ALL');
  const [plannerTeamId, setPlannerTeamId] = useState<string>('');
  const [plannerLinkClipId, setPlannerLinkClipId] = useState<string | null>(null);
  const [lockedChampions, setLockedChampions] = useState<string[]>([]);
  const [seriesGame, setSeriesGame] = useState<number>(3);

  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(2);
  const [showTrails, setShowTrails] = useState<boolean>(true);
  const [showNames, setShowNames] = useState<boolean>(true);
  const [showZones, setShowZones] = useState<boolean>(true);

  const rafRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef<number | null>(null);

  useEffect(() => {
    let alive = true;
    loadTapeRoomPack()
      .then((data) => {
        if (!alive) return;
        // Prioritize Cloud9 Kia 2026 lead-flip clips at the top of the default reel
        const sortedClips = [...data.clips].sort((a, b) => {
          const aC9 =
            a.blueTeam.name.includes('Cloud9') || a.redTeam.name.includes('Cloud9') ? 1 : 0;
          const bC9 =
            b.blueTeam.name.includes('Cloud9') || b.redTeam.name.includes('Cloud9') ? 1 : 0;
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

  const activeClip = useMemo(() => {
    return filteredClips.find((c) => c.clipId === selectedClipId) ?? filteredClips[0] ?? null;
  }, [filteredClips, selectedClipId]);

  const coachBriefData = useMemo(() => {
    if (!pack) return null;
    const opponent = pack.teams.find((team) => team.teamId === plannerTeamId) ?? pack.teams[0];
    if (!opponent) return null;
    const c9Profile = pack.teams.find((team) => team.name.toLowerCase().includes('cloud9')) ?? pack.teams[0];
    const plan = computeFearlessPlan(opponent, c9Profile, new Set(lockedChampions));
    const evidence = selectOpponentEvidence(pack.clips, opponent.teamId, activeClip?.clipId);
    const brief = createCoachBrief({
      opponent,
      clip: evidence,
      plan,
      seriesGame,
      lockedChampions,
      licenseNotice: pack.licenseNotice,
    });
    return { opponent, plan, evidence, brief };
  }, [pack, plannerTeamId, activeClip, lockedChampions, seriesGame]);

  // Smooth 60fps replay clock loop
  useEffect(() => {
    if (!isPlaying || !activeClip || view !== 'filmroom') {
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
  }, [isPlaying, speed, activeClip, view]);

  const handleSelectClip = (clipId: string) => {
    const clip = pack?.clips.find((c) => c.clipId === clipId);
    if (!clip) return;
    setSelectedClipId(clip.clipId);
    setCurrentTime(clip.startSec);
    if (clip.breakingTeamId !== plannerTeamId) setLockedChampions([]);
    setPlannerTeamId(clip.breakingTeamId);
    setIsPlaying(true);
    setView('filmroom');
  };

  useEffect(() => {
    if (!activeClip || activeClip.clipId === selectedClipId) return;
    setSelectedClipId(activeClip.clipId);
    setCurrentTime(activeClip.startSec);
    if (activeClip.breakingTeamId !== plannerTeamId) setLockedChampions([]);
    setPlannerTeamId(activeClip.breakingTeamId);
  }, [activeClip, selectedClipId, plannerTeamId]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        view !== 'filmroom' ||
        !activeClip ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        event.shiftKey
      ) {
        return;
      }
      if (
        event.target instanceof Element &&
        event.target.closest('input, select, textarea, button, [role="button"]')
      ) {
        return;
      }

      const key = event.key.toLowerCase();
      if (event.key === ' ' || event.code === 'Space') {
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
      } else if ((key === 'j' || key === 'k') && filteredClips.length > 0) {
        event.preventDefault();
        const currentIndex = filteredClips.findIndex((clip) => clip.clipId === activeClip.clipId);
        const direction = key === 'j' ? 1 : -1;
        const nextIndex = (currentIndex + direction + filteredClips.length) % filteredClips.length;
        handleSelectClip(filteredClips[nextIndex].clipId);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [view, activeClip, filteredClips]);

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

  const teamOptions = pack.teams.filter((t) =>
    pack.clips.some((c) => c.blueTeam.id === t.teamId || c.redTeam.id === t.teamId),
  );

  return (
    <div className="app-shell">
      {/* Top Broadcast Navigation Header */}
      <header className="top-bar">
        <div className="brand-block">
          <img src="./favicon.svg" alt="TapeRoom mark" className="brand-mark" />
          <div>
            <div className="brand-name">
              <span>TapeRoom</span>
              <span className="mode-pill mono">
                {pack.mode === 'local-full'
                  ? `Local Full Corpus · ${pack.summary.validGames.toLocaleString()} Games`
                  : `Judge Demo §4(b) · ${pack.clips.length} Clips`}
              </span>
            </div>
            <div className="brand-tag">
              60-Second 2D LoL Tactical Film Room &amp; Fearless Win-Condition Planner
            </div>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="Primary workflow steps">
          <button
            type="button"
            className={`nav-tab ${view === 'filmroom' ? 'active' : ''}`}
            onClick={() => setView('filmroom')}
          >
            1. 60s Turning-Point Film Room
          </button>
          <button
            type="button"
            className={`nav-tab ${view === 'planner' ? 'active' : ''}`}
            onClick={() => {
              setPlannerLinkClipId(null);
              setView('planner');
            }}
          >
            2. Fearless Counter Planner
          </button>
        </nav>

        <div className="header-stats mono">
          <span>
            Role Accuracy <strong>{pack.summary.roleVerification.firstScuttleByJunglerPct}%</strong>
          </span>
          <span>
            Playoff Backtest{' '}
            <strong>{pack.summary.backtest.teamTop2MatchPct}%</strong>
          </span>
        </div>
      </header>

      {/* Main Content */}
      {view === 'filmroom' ? (
        <main className="filmroom-grid">
          {/* Left Rail: Auto-Cut 60s Turning-Point Reel */}
          <aside className="panel-card reel-sidebar">
            <h2 className="card-heading">Auto-Cut 60s Break Reels ({filteredClips.length})</h2>
            <select
              className="filter-select"
              value={teamFilter}
              onChange={(e) => {
                setTeamFilter(e.target.value);
              }}
              aria-label="Filter turning points by team"
            >
              <option value="ALL">All Featured Matches ({pack.clips.length} clips)</option>
              {teamOptions.map((t) => (
                <option key={t.teamId} value={t.teamId}>
                  {t.name}
                </option>
              ))}
            </select>

            <div className="quick-filter-row" aria-label="Quick clip filters">
              <button
                type="button"
                className={`toggle-chip ${leadFlipsOnly ? 'on' : ''}`}
                aria-pressed={leadFlipsOnly}
                onClick={() => setLeadFlipsOnly((enabled) => !enabled)}
              >
                Lead Flips
              </button>
              <select
                className="quick-break-select"
                value={breakTypeFilter}
                onChange={(event) => setBreakTypeFilter(event.target.value)}
                aria-label="Filter by break type"
              >
                <option value="ALL">All Breaks</option>
                {Array.from(new Map(pack.clips.map((clip) => [clip.breakType, clip.breakLabel])).entries())
                  .sort((a, b) => a[1].localeCompare(b[1]))
                  .map(([type, label]) => (
                    <option key={type} value={type}>{label}</option>
                  ))}
              </select>
              <span className="quick-filter-count mono" aria-live="polite">{filteredClips.length}</span>
            </div>

            {filteredClips.length === 0 && (
              <div className="empty-reel-state">
                <span>No clips match these filters.</span>
                <button
                  type="button"
                  className="btn-ghost mono"
                  onClick={() => {
                    setTeamFilter('ALL');
                    setLeadFlipsOnly(false);
                    setBreakTypeFilter('ALL');
                  }}
                >
                  Reset Filters
                </button>
              </div>
            )}

            <div className="reel-list">
              {filteredClips.map((c) => (
                <button
                  key={c.clipId}
                  type="button"
                  className={`reel-item ${c.clipId === activeClip.clipId ? 'active' : ''}`}
                  onClick={() => handleSelectClip(c.clipId)}
                >
                  <div className="reel-top">
                    <span className={`break-pill ${c.leadFlip ? 'flip' : ''}`}>
                      {c.leadFlip ? 'LEAD FLIP' : c.breakLabel}
                    </span>
                    <span className="mono neg">{formatGoldShort(c.goldSwingBreaking)}</span>
                  </div>
                  <div className="reel-title">
                    {c.blueTeam.name} vs {c.redTeam.name} · G{c.gameNumber}
                  </div>
                  <div className="reel-meta mono">
                    <span>
                      {formatClock(c.inflectionSec)}–{formatClock(c.endSec)}
                    </span>
                    <span>{c.date}</span>
                  </div>
                </button>
              ))}
            </div>
          </aside>

          {/* Center: 2D Vector Rift Canvas + Gold Scrubber */}
          <section className="center-stage">
            {activeClip ? (
              <>
                <RiftCanvas
                  clip={activeClip}
                  currentTime={currentTime}
                  showTrails={showTrails}
                  showNames={showNames}
                  showZones={showZones}
                  onToggleTrails={() => setShowTrails((v) => !v)}
                  onToggleNames={() => setShowNames((v) => !v)}
                  onToggleZones={() => setShowZones((v) => !v)}
                />
                <GoldScrubber
                  clip={activeClip}
                  currentTime={currentTime}
                  isPlaying={isPlaying}
                  speed={speed}
                  onSeek={(t) => {
                    setIsPlaying(false);
                    setCurrentTime(Math.max(activeClip.startSec, Math.min(activeClip.endSec, t)));
                  }}
                  onTogglePlay={() => setIsPlaying((v) => !v)}
                  onCycleSpeed={handleCycleSpeed}
                  onStep={(delta) => {
                    setIsPlaying(false);
                    setCurrentTime((prev) =>
                      Math.max(activeClip.startSec, Math.min(activeClip.endSec, prev + delta)),
                    );
                  }}
                />
              </>
            ) : (
              <div className="panel-card empty-filmroom-state">
                <strong>No clips match these filters.</strong>
                <span>Reset the reel filters to return to the featured turning points.</span>
              </div>
            )}
          </section>

          {/* Right: 60s Break Diagnosis + Fearless Handoff */}
          {coachBriefData && activeClip && (
            <BreakDiagnosis
              clip={activeClip}
              breakingProfile={pack.teams.find((team) => team.teamId === activeClip.breakingTeamId)}
              coachBrief={coachBriefData.brief}
              onJumpToEvent={(t) => {
                setIsPlaying(false);
                setCurrentTime(t);
              }}
              onOpenFearlessPlan={(tid) => {
                if (tid !== plannerTeamId) setLockedChampions([]);
                setPlannerTeamId(tid);
                setPlannerLinkClipId(activeClip.clipId);
                setView('planner');
              }}
            />
          )}
        </main>
      ) : (
        <main>
          {coachBriefData ? (
            <FearlessPlanner
              teams={pack.teams}
              clips={pack.clips}
              selectedTeamId={coachBriefData.opponent.teamId}
              onSelectTeam={(tid) => {
                if (tid !== plannerTeamId) setLockedChampions([]);
                setPlannerTeamId(tid);
              }}
              onWatchClip={(cid) => handleSelectClip(cid)}
              lockedChampions={lockedChampions}
              seriesGame={seriesGame}
              plan={coachBriefData.plan}
              coachBrief={coachBriefData.brief}
              linkedFilmContext={getLinkedFilmContext(
                pack.clips.find((clip) => clip.clipId === plannerLinkClipId),
                coachBriefData.opponent.teamId,
              )}
              onBackToLinkedClip={() => {
                if (!plannerLinkClipId) return;
                setTeamFilter('ALL');
                setLeadFlipsOnly(false);
                setBreakTypeFilter('ALL');
                handleSelectClip(plannerLinkClipId);
              }}
              onLockedChampionsChange={setLockedChampions}
              onSeriesGameChange={setSeriesGame}
            />
          ) : (
            <div className="loading-box">No opponent profiles available for the Fearless planner.</div>
          )}
        </main>
      )}

      {/* Honest Telemetry & GRID License Footer */}
      <footer className="footer-bar">
        <span className="mono">
          Corpus: {pack.summary.seriesParsed} series · {pack.summary.validGames} valid games ·{' '}
          {pack.summary.totalTurningPoints} 14m+ breaks detected ({pack.summary.leadFlipTurningPoints}{' '}
          lead flips) · Time-split LCS Playoff Top-2 Match: {pack.summary.backtest.teamTop2MatchPct}%
          (baseline {pack.summary.backtest.globalTop2BaselinePct}%, n=
          {pack.summary.backtest.evaluatedPlayoffBreaks})
          {pack.summary.backtest.liftTop1MatchPct !== undefined &&
            pack.summary.backtest.liftTop1LeagueExpectedPct !== undefined && (
              <>
                {' '}
                · Lift Top-1: {pack.summary.backtest.liftTop1MatchPct}% vs league-expected{' '}
                {pack.summary.backtest.liftTop1LeagueExpectedPct}% (edge{' '}
                {pack.summary.backtest.liftTop1EdgePp !== undefined
                  ? `${pack.summary.backtest.liftTop1EdgePp > 0 ? '+' : ''}${pack.summary.backtest.liftTop1EdgePp.toFixed(1)}pp`
                  : '—'}
                , teams=
                {pack.summary.backtest.teamsEvaluated ?? '—'})
              </>
            )}
        </span>
        <span>{pack.licenseNotice}</span>
      </footer>
    </div>
  );
};
