import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BreakDiagnosis } from './components/BreakDiagnosis';
import { CoachBriefActions } from './components/CoachBriefActions';
import { FearlessPlanner } from './components/FearlessPlanner';
import { GoldScrubber } from './components/GoldScrubber';
import { RiftCanvas } from './components/RiftCanvas';
import { TeamBreakMap } from './components/TeamBreakMap';
import { computeFearlessPlan, formatClock, formatGoldShort } from './data/interpolation';
import { loadTapeRoomPack } from './data/loader';
import { createCoachBrief } from './lib/coachBrief';
import {
  getActiveGameLocks,
  getHomeProfile,
  getSeriesLocks,
  toggleGameLock,
  trimLocksForSeriesLength,
} from './lib/draft';
import type { LocksByGame } from './lib/draft';
import { activeLeadChange, replayMoments } from './lib/replayVisuals';
import { buildUrlSearch, parseUrlState } from './lib/urlState';
import {
  filterTurningPointClips,
  getFocusedClips,
  getLinkedFilmContext,
  selectFocusClip,
  shouldResetChampionLocks,
} from './lib/filmRoom';
import type { TapeRoomPack } from './types';

type ActiveView = 'brief' | 'planner';
type StageMode = 'replay' | 'season-map';
const notice = 'Match data provided by GRID. Not endorsed by Riot Games.';
const allowAutoplay = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const BREAK_CHIP_SHORT: Record<string, string> = {
  BARON_SETUP_COLLAPSE: 'Baron',
  DRAGON_SOUL_THROW: 'Dragon',
  SIDE_LANE_OVEREXTENSION: 'Catch',
  TOWER_TEMPO_COLLAPSE: 'Tower',
  MID_GAME_SKIRMISH_FLIP: 'Fight',
};
const TEAM_CHIP_SHORT: Record<string, string> = {
  'Team Liquid Alienware': 'TL',
  'Shopify Rebellion': 'SR',
  'Cloud9 Kia': 'C9',
  FlyQuest: 'FLY',
  LYON: 'LYON',
};

export const App: React.FC = () => {
  const [pack, setPack] = useState<TapeRoomPack | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<ActiveView>('brief');

  const [selectedClipId, setSelectedClipId] = useState<string>('');
  const [teamFilter, setTeamFilter] = useState<string>('ALL');
  const [leadFlipsOnly, setLeadFlipsOnly] = useState<boolean>(false);
  const [breakTypeFilter, setBreakTypeFilter] = useState<string>('ALL');
  const [plannerTeamId, setPlannerTeamId] = useState<string>('');
  const [locksByGame, setLocksByGame] = useState<LocksByGame>({});
  const [seriesGame, setSeriesGame] = useState(1);
  const [seriesLength, setSeriesLength] = useState<3 | 5>(5);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [simulateLocks, setSimulateLocks] = useState(false);

  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState(allowAutoplay);
  const [stageMode, setStageMode] = useState<StageMode>('replay');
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
        // Prioritize opponent scouting cuts from 2026 Cloud9 matches with objective-pit setups
        const homeId = getHomeProfile(data.teams)?.teamId;
        const sortedClips = [...data.clips].sort((a, b) => {
          const aOpp = a.breakingTeamId !== homeId ? 1 : 0;
          const bOpp = b.breakingTeamId !== homeId ? 1 : 0;
          if (aOpp !== bOpp) return bOpp - aOpp;
          const aC9 =
            a.blueTeam.id === homeId || a.redTeam.id === homeId ? 1 : 0;
          const bC9 =
            b.blueTeam.id === homeId || b.redTeam.id === homeId ? 1 : 0;
          if (aC9 !== bC9) return bC9 - aC9;
          const a26 = a.event.includes('2026') ? 1 : 0;
          const b26 = b.event.includes('2026') ? 1 : 0;
          if (a26 !== b26) return b26 - a26;
          const aPit = a.geoMeta?.focusPit ? 1 : 0;
          const bPit = b.geoMeta?.focusPit ? 1 : 0;
          if (aPit !== bPit) return bPit - aPit;
          return b.impactScore - a.impactScore;
        });
        const normalized: TapeRoomPack = { ...data, clips: sortedClips };
        setPack(normalized);
        const urlState = parseUrlState(window.location.search);
        const urlTeam = urlState.teamId
          ? normalized.teams.find((t) => t.teamId === urlState.teamId)
          : undefined;
        const urlClip = urlState.clipId
          ? sortedClips.find((c) => c.clipId === urlState.clipId)
          : undefined;
        const initialTeamId =
          urlTeam?.teamId ?? urlClip?.breakingTeamId ?? sortedClips[0]?.breakingTeamId ?? data.teams[0]?.teamId ?? '';
        const initialClip =
          (urlClip && urlClip.breakingTeamId === initialTeamId ? urlClip : undefined) ??
          sortedClips.find((c) => c.breakingTeamId === initialTeamId) ??
          null;
        if (urlState.seriesLength) setSeriesLength(urlState.seriesLength);
        if (urlState.seriesGame) setSeriesGame(urlState.seriesGame);
        if (urlState.locksByGame) setLocksByGame(urlState.locksByGame);
        setPlannerTeamId(initialTeamId);
        if (initialClip) {
          setSelectedClipId(initialClip.clipId);
          setCurrentTime(initialClip.startSec);
          if (urlState.view) setView(urlState.view);
        } else {
          setSelectedClipId('');
          setCurrentTime(0);
          setIsPlaying(false);
          setView(urlState.view ?? 'planner');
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
  const clipCountByTeam = useMemo(() => {
    const counts = new Map<string, number>();
    for (const clip of pack?.clips ?? []) {
      counts.set(clip.breakingTeamId, (counts.get(clip.breakingTeamId) ?? 0) + 1);
    }
    return counts;
  }, [pack]);
  const teamsWithClips = useMemo(
    () => (pack?.teams ?? []).filter((team) => (clipCountByTeam.get(team.teamId) ?? 0) > 0),
    [pack, clipCountByTeam],
  );
  const profileOnlyTeams = useMemo(
    () => (pack?.teams ?? []).filter((team) => (clipCountByTeam.get(team.teamId) ?? 0) === 0),
    [pack, clipCountByTeam],
  );
  const hasActiveFilters = teamFilter !== 'ALL' || leadFlipsOnly || breakTypeFilter !== 'ALL';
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

  const activeGameLocks = useMemo(
    () => getActiveGameLocks(locksByGame, seriesGame),
    [locksByGame, seriesGame],
  );
  const lockedChampions = useMemo(
    () => activeGameLocks.map((entry) => entry.champion),
    [activeGameLocks],
  );

  const urlSearch = useMemo(() => {
    if (!pack || !plannerTeamId) return '';
    return buildUrlSearch({
      teamId: plannerTeamId,
      clipId: activeClip?.clipId,
      view,
      seriesLength,
      seriesGame,
      locksByGame,
    });
  }, [pack, plannerTeamId, activeClip?.clipId, view, seriesLength, seriesGame, locksByGame]);

  const coachBriefData = useMemo(() => {
    if (!pack) return null;
    const opponent = pack.teams.find((team) => team.teamId === plannerTeamId);
    if (!opponent) return null;
    const home = getHomeProfile(pack.teams);
    const selfScout = home?.teamId === opponent.teamId;
    const locks = getSeriesLocks(opponent, home, lockedChampions, seriesGame, simulateLocks);
    const activeBreakType = activeClip?.breakType ?? opponent.breakBreakdown[0]?.breakType;
    const plan = computeFearlessPlan(opponent, home, new Set(locks.effective), activeBreakType);
    const shareUrl =
      typeof window !== 'undefined' && urlSearch
        ? `${window.location.origin}${window.location.pathname}${urlSearch}`
        : undefined;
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
      gameLocks: activeGameLocks,
      shareUrl,
      licenseNotice: pack.licenseNotice.includes(notice)
        ? pack.licenseNotice
        : [notice, pack.licenseNotice.replace(/^Match data provided by GRID\.\s*/i, '').trim()].filter(Boolean).join(' '),
    });
    return { opponent, plan, brief, selfScout, locks };
  }, [pack, plannerTeamId, activeClip, lockedChampions, activeGameLocks, seriesGame, seriesLength, simulateLocks, urlSearch]);

  useEffect(() => {
    if (!pack || !plannerTeamId) return;
    if (window.location.search !== urlSearch) {
      window.history.replaceState(null, '', `${window.location.pathname}${urlSearch}${window.location.hash}`);
    }
  }, [pack, plannerTeamId, urlSearch]);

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
    if (!clip) return;
    setStageMode('replay');
    if (clip === activeClip) return;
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

  const handleSelectOpponent = (teamId: string) => {
    const nextClip = selectFocusClip(filteredClips, teamId, selectedClipId);
    const hasUnfilteredClip = (clipCountByTeam.get(teamId) ?? 0) > 0;
    if (shouldResetChampionLocks(plannerTeamId, teamId)) {
      setLocksByGame({});
      setSeriesGame(1);
      setSimulateLocks(false);
    }
    setPlannerTeamId(teamId);
    setSelectedClipId(nextClip?.clipId ?? '');
    setCurrentTime(nextClip?.startSec ?? 0);
    setStageMode('replay');
    setIsPlaying(Boolean(nextClip) && allowAutoplay());
    setView(nextClip || hasUnfilteredClip ? 'brief' : 'planner');
  };

  const resetAllFilters = () => {
    setTeamFilter('ALL');
    setLeadFlipsOnly(false);
    setBreakTypeFilter('ALL');
  };

  const handleQuickJumpTeam = (teamId: string) => {
    resetAllFilters();
    const nextClip = selectFocusClip(pack.clips, teamId, '');
    if (shouldResetChampionLocks(plannerTeamId, teamId)) {
      setLocksByGame({});
      setSeriesGame(1);
      setSimulateLocks(false);
    }
    setPlannerTeamId(teamId);
    setSelectedClipId(nextClip?.clipId ?? '');
    setCurrentTime(nextClip?.startSec ?? 0);
    setStageMode('replay');
    setIsPlaying(Boolean(nextClip) && allowAutoplay());
    setView('brief');
  };

  const showQuickPlayoffSwitcher = !hasActiveFilters && focusedClips.length === 1 && teamsWithClips.length > 1;
  const otherLiveTeams = showQuickPlayoffSwitcher
    ? teamsWithClips.filter((t) => t.teamId !== plannerTeamId)
    : [];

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
            {teamsWithClips.length > 0 && profileOnlyTeams.length > 0 ? (
              <>
                <optgroup label={`With 2D Film Clips (${teamsWithClips.length} teams · ${pack.clips.length} cuts)`}>
                  {teamsWithClips.map((team) => (
                    <option key={team.teamId} value={team.teamId}>{team.name}</option>
                  ))}
                </optgroup>
                <optgroup label={`Season Profile & Fearless Draft Only (${profileOnlyTeams.length} teams)`}>
                  {profileOnlyTeams.map((team) => (
                    <option key={team.teamId} value={team.teamId}>{team.name}</option>
                  ))}
                </optgroup>
              </>
            ) : (
              pack.teams.map((team) => (
                <option key={team.teamId} value={team.teamId}>{team.name}</option>
              ))
            )}
          </select>
        </label>

        <button type="button" className={`filter-disclosure ${filtersOpen ? 'open' : ''}`} aria-controls="tape-filters" aria-expanded={filtersOpen}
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
          {activeClip && stageMode === 'replay' ? (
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
                seasonBreakCount={focusProfile?.totalBreaksAgainst}
                onShowSeasonMap={
                  focusProfile
                    ? () => {
                        setIsPlaying(false);
                        setStageMode('season-map');
                      }
                    : undefined
                }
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
          ) : activeClip && stageMode === 'season-map' && focusProfile ? (
            <TeamBreakMap
              team={focusProfile}
              teamsWithClips={teamsWithClips}
              allClips={pack.clips}
              clipCountByTeam={clipCountByTeam}
              validGames={pack.summary.validGames}
              onJumpTeam={handleQuickJumpTeam}
              onBackToReplay={() => setStageMode('replay')}
            />
          ) : hasActiveFilters && (clipCountByTeam.get(plannerTeamId) ?? 0) > 0 ? (
            <div className="stage-empty-state">
              <div className="demo-cap-card">
                <span className="eyebrow mono">FILTERS ACTIVE</span>
                <h2>No matching 2D cut for {focusProfile?.name ?? 'this team'} under current filters.</h2>
                <p className="muted">Reset the active match, Lead Flip, or break-type filters to restore this team&apos;s 60-second replay.</p>
                <button type="button" className="btn-primary" onClick={resetAllFilters}>
                  Reset filters
                </button>
              </div>
            </div>
          ) : focusProfile ? (
            <TeamBreakMap
              team={focusProfile}
              teamsWithClips={teamsWithClips}
              allClips={pack.clips}
              clipCountByTeam={clipCountByTeam}
              validGames={pack.summary.validGames}
              onJumpTeam={handleQuickJumpTeam}
            />
          ) : (
            <div className="stage-empty-state">
              <div className="demo-cap-card">
                <span className="eyebrow mono">SEASON PROFILE ACTIVE</span>
                <h2>Select an opponent above to view 2D telemetry.</h2>
              </div>
            </div>
          )}

          <section className="tape-reel" aria-label="Opponent turning-point tape" title="Keyboard: Space Play · ←/→ ±5s · B Break · J/K Cuts">
            <div className="tape-reel-heading">
              <span className="eyebrow mono">CUTS · {focusedClips.length}</span>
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
                {otherLiveTeams.length > 0 && (
                  <div className="other-cuts-strip" role="group" aria-label="Other live Playoff cuts">
                    {otherLiveTeams.map((t) => {
                      const sample = pack.clips.find((c) => c.breakingTeamId === t.teamId);
                      const shortTeam = TEAM_CHIP_SHORT[t.name] ?? t.name;
                      const shortBreak = sample ? (BREAK_CHIP_SHORT[sample.breakType] ?? sample.breakLabel) : '2D';
                      return (
                        <button
                          key={t.teamId}
                          type="button"
                          className="quick-cut-pill mono"
                          title={`Jump to ${t.name} 60s Playoff cut (${sample?.breakLabel ?? '2D replay'})`}
                          onClick={() => handleQuickJumpTeam(t.teamId)}
                        >
                          ▶ {shortTeam} {shortBreak}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="empty-reel-state">
                {hasActiveFilters ? (
                  <>
                    <span>No cuts match these filters.</span>
                    <button type="button" className="btn-ghost mono" onClick={resetAllFilters}>
                      Reset filters
                    </button>
                  </>
                ) : (
                  <span className="muted small">
                    Hosted §4(b) demo: 0 cuts for {focusProfile?.name ?? 'this team'} — season profile &amp; Fearless Draft active.
                  </span>
                )}
              </div>
            )}
          </section>
        </section>

        <aside ref={bookRef} className="book-pane" aria-label="The Call">
          <div className="book-topbar">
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
                  activeBreakShort={coachBriefData.plan.activeBreakShort}
                  hasBreakEvidence={coachBriefData.plan.hasBreakEvidence}
                  onJumpToEvent={(time) => {
                    setStageMode('replay');
                    setIsPlaying(false);
                    setCurrentTime(time);
                    stageRef.current?.scrollIntoView({ block: 'nearest' });
                  }}
                  onOpenFearlessPlan={() => switchBook('planner')}
                />
              ) : (
                <div className="book-empty-state">
                  <span className="eyebrow mono">HOSTED PROFILE VIEW</span>
                  <h2>No 2D clip attached for {focusProfile?.name ?? 'this team'}.</h2>
                  <p className="muted">
                    Full season break patterns, target bans, and Cloud9 role pools are ready in Fearless Draft.
                  </p>
                  <button type="button" className="btn-cta" onClick={() => switchBook('planner')}>
                    Open Fearless Draft →
                  </button>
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
                gameLocks={activeGameLocks}
                seriesGame={seriesGame}
                seriesLength={seriesLength}
                onSeriesLengthChange={(length) => {
                  setSeriesLength(length);
                  setSeriesGame((game) => Math.min(game, length));
                  setLocksByGame((prev) => trimLocksForSeriesLength(prev, length));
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
                onLockedChampionsChange={(nextList) =>
                  setLocksByGame(nextList.length ? { [seriesGame]: nextList } : {})
                }
                onToggleLock={(champion) =>
                  setLocksByGame((prev) => toggleGameLock(prev, champion, seriesGame))
                }
                onResetSeries={() => {
                  setSeriesGame(1);
                  setLocksByGame({});
                  setSimulateLocks(false);
                }}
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
          {pack.summary.seriesParsed} series · {pack.summary.validGames.toLocaleString()} games · {pack.summary.totalTurningPoints.toLocaleString()} breaks
        </span>
        <span className="license-notice">{notice}</span>
        <details className="source-note">
          <summary>Data notes</summary>
          <p>{pack.licenseNotice} First scuttle by jungler: {pack.summary.roleVerification.firstScuttleByJunglerPct}%.
            {' '}Playoff holdout ({pack.summary.backtest.evaluatedPlayoffBreaks} breaks): Top-2 {pack.summary.backtest.teamTop2MatchPct}% vs baseline {pack.summary.backtest.globalTop2BaselinePct}%
            {pack.summary.backtest.liftTop1EdgePp != null ? ` (Lift Top-1 ${pack.summary.backtest.liftTop1EdgePp >= 0 ? '+' : ''}${pack.summary.backtest.liftTop1EdgePp}pp)` : ''}.
            {pack.summary.pitSetupSignal?.outnumberedGivenUnequalPct != null && (
              <> Full-corpus −15s pit setups (n={pack.summary.pitSetupSignal.pitBreakSample.toLocaleString()}): {pack.summary.pitSetupSignal.outnumberedPct}% outnumbered · {pack.summary.pitSetupSignal.tiedPct}% tied · {pack.summary.pitSetupSignal.outnumberingPct}% up ({pack.summary.pitSetupSignal.outnumberedGivenUnequalPct}% of unequal setups break on the outnumbered side).</>
            )}
            {pack.summary.rollingBacktest && pack.summary.rollingBacktest.evaluatedBreaks > 0 && (
              <> Rolling 2026 ({pack.summary.rollingBacktest.evaluatedBreaks.toLocaleString()} breaks / {pack.summary.rollingBacktest.teamsEvaluated} teams): Lift Top-1 {pack.summary.rollingBacktest.liftTop1MatchPct}% vs {pack.summary.rollingBacktest.liftTop1LeagueExpectedPct}% expected ({pack.summary.rollingBacktest.liftTop1EdgePp >= 0 ? '+' : ''}{pack.summary.rollingBacktest.liftTop1EdgePp}pp).</>
            )}
            {' '}Descriptive scouting context, not a win prediction.</p>
        </details>
      </footer>
    </div>
  );
};
