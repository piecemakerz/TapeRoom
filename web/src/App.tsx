import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BreakDiagnosis } from './components/BreakDiagnosis';
import { CoachBriefActions } from './components/CoachBriefActions';
import { FearlessPlanner } from './components/FearlessPlanner';
import { GoldScrubber } from './components/GoldScrubber';
import { QuickGuideModal } from './components/QuickGuideModal';
import { RiftCanvas } from './components/RiftCanvas';
import { TeamBreakMap } from './components/TeamBreakMap';
import { TitleScreen } from './components/TitleScreen';
import { computeFearlessPlan, formatGoldShort } from './data/interpolation';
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
import { compactTeamName, shortTeamTag } from './lib/riftTelemetry';
import { buildUrlSearch, parseUrlState } from './lib/urlState';
import type { WorkspaceView } from './lib/urlState';
import {
  filterTurningPointClips,
  getFocusedClips,
  getLinkedFilmContext,
  selectFocusClip,
  shouldResetChampionLocks,
} from './lib/filmRoom';
import type { TapeRoomPack, TurningPointClip } from './types';

const notice = 'Match data provided by GRID. Not endorsed by Riot Games.';
const initialClipTime = (clip: TurningPointClip) => replayMoments(clip).setupTime ?? clip.startSec;
const BREAK_CHIP_SHORT: Record<string, string> = {
  BARON_SETUP_COLLAPSE: 'Baron',
  DRAGON_SOUL_THROW: 'Dragon',
  SIDE_LANE_OVEREXTENSION: 'Side Catch',
  TOWER_TEMPO_COLLAPSE: 'Towers',
  MID_GAME_SKIRMISH_FLIP: 'Teamfight',
};

function hasDeepLinkParams(search: string): boolean {
  const parsed = parseUrlState(search);
  return Boolean(
    parsed.teamId ||
    parsed.clipId ||
    parsed.view ||
    parsed.seriesGame ||
    parsed.seriesLength ||
    parsed.locksByGame,
  );
}

export const App: React.FC = () => {
  const [pack, setPack] = useState<TapeRoomPack | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showLobby, setShowLobby] = useState<boolean>(() =>
    typeof window !== 'undefined' ? !hasDeepLinkParams(window.location.search) : false,
  );
  const [guideOpen, setGuideOpen] = useState<boolean>(false);
  const [view, setView] = useState<WorkspaceView>('brief');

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
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [showTrails, setShowTrails] = useState<boolean>(true);
  const [showNames, setShowNames] = useState<boolean>(true);
  const [showZones, setShowZones] = useState<boolean>(true);

  const rafRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef<number | null>(null);
  const stageRef = useRef<HTMLElement>(null);

  const switchView = (next: WorkspaceView) => {
    if (next !== 'brief') setIsPlaying(false);
    setView(next);
  };

  useEffect(() => {
    let alive = true;
    loadTapeRoomPack()
      .then((data) => {
        if (!alive) return;
        const homeId = getHomeProfile(data.teams)?.teamId;
        const sortedClips = [...data.clips].sort((a, b) => {
          const aOpp = a.breakingTeamId !== homeId ? 1 : 0;
          const bOpp = b.breakingTeamId !== homeId ? 1 : 0;
          if (aOpp !== bOpp) return bOpp - aOpp;
          const aC9 = a.blueTeam.id === homeId || a.redTeam.id === homeId ? 1 : 0;
          const bC9 = b.blueTeam.id === homeId || b.redTeam.id === homeId ? 1 : 0;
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
          setCurrentTime(initialClipTime(initialClip));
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
  const lcsTeamsWithClips = useMemo(
    () => teamsWithClips.filter((t) => t.isLcs2026),
    [teamsWithClips],
  );
  const otherProTeamsWithClips = useMemo(
    () => teamsWithClips.filter((t) => !t.isLcs2026),
    [teamsWithClips],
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
  const liveFlip = change && activeClip
    ? `Flip → ${change.side === 'blue' ? shortTeamTag(activeClip.blueTeam.name) : shortTeamTag(activeClip.redTeam.name)}`
    : undefined;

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
    if (!pack || !plannerTeamId || showLobby) return;
    if (window.location.search !== urlSearch) {
      window.history.replaceState(null, '', `${window.location.pathname}${urlSearch}${window.location.hash}`);
    }
  }, [pack, plannerTeamId, urlSearch, showLobby]);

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
    setView('brief');
    if (clip === activeClip) return;
    setSelectedClipId(clip.clipId);
    setCurrentTime(initialClipTime(clip));
    setIsPlaying(false);
  };

  useEffect(() => {
    if (!activeClip || activeClip.clipId === selectedClipId) return;
    setSelectedClipId(activeClip.clipId);
    setCurrentTime(initialClipTime(activeClip));
  }, [activeClip, selectedClipId]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        !activeClip ||
        showLobby ||
        guideOpen ||
        view !== 'brief' ||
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
  }, [activeClip, focusedClips, view, showLobby, guideOpen]);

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
        <div className="mono">Loading TapeRoom…</div>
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
    setCurrentTime(nextClip ? initialClipTime(nextClip) : 0);
    setIsPlaying(false);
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
    setCurrentTime(nextClip ? initialClipTime(nextClip) : 0);
    setIsPlaying(false);
    setView('brief');
    setShowLobby(false);
  };

  const handleEnterWorkspace = (nextView: WorkspaceView = 'brief') => {
    setView(nextView);
    setShowLobby(false);
  };

  const handleReturnToLobby = () => {
    setIsPlaying(false);
    setGuideOpen(false);
    setFiltersOpen(false);
    setShowLobby(true);
    if (typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`);
    }
  };

  if (showLobby) {
    return (
      <TitleScreen
        pack={pack}
        featuredClip={pack.clips[0] ?? null}
        teamsWithClips={teamsWithClips}
        licenseNotice={notice}
        onEnterWorkspace={handleEnterWorkspace}
        onJumpTeam={handleQuickJumpTeam}
      />
    );
  }

  const showCuratedShelf = !hasActiveFilters && focusedClips.length === 1 && teamsWithClips.length > 1;
  const effectiveBurnCount = coachBriefData?.plan.lockedCount ?? lockedChampions.length;

  return (
    <div className="app-shell">
      {/* 1. Single Minimal Top Bar (Zero Hero Banner Clutter!) */}
      <header className="top-bar" aria-label="TapeRoom command header">
        <div className="header-inner">
          <div className="header-left">
            <button
              type="button"
              className="brand-block brand-home-btn"
              title="Return to TapeRoom overview"
              onClick={handleReturnToLobby}
            >
              <img src="./favicon.svg" alt="TapeRoom mark" className="brand-mark" />
              <span className="brand-name">TapeRoom</span>
            </button>

            <label className="header-opponent">
              <span className="scouting-prefix">Scouting</span>
              <select
                className="team-select"
                value={plannerTeamId}
                onChange={(event) => handleSelectOpponent(event.target.value)}
                aria-label="Team to scout"
              >
                {otherProTeamsWithClips.length > 0 ? (
                  <>
                    {lcsTeamsWithClips.length > 0 && (
                      <optgroup label={`LCS 2026 With 2D Clips (${lcsTeamsWithClips.length})`}>
                        {lcsTeamsWithClips.map((team) => (
                          <option key={team.teamId} value={team.teamId}>{team.name}</option>
                        ))}
                      </optgroup>
                    )}
                    {profileOnlyTeams.length > 0 && (
                      <optgroup label={`Season Map & Draft Only (${profileOnlyTeams.length})`}>
                        {profileOnlyTeams.map((team) => (
                          <option key={team.teamId} value={team.teamId}>{team.name}</option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup label={`Other Pro Leagues (${otherProTeamsWithClips.length})`}>
                      {otherProTeamsWithClips.map((team) => (
                        <option key={team.teamId} value={team.teamId}>{team.name}</option>
                      ))}
                    </optgroup>
                  </>
                ) : teamsWithClips.length > 0 && profileOnlyTeams.length > 0 ? (
                  <>
                    <optgroup label={`With 2D Replays (${teamsWithClips.length} teams)`}>
                      {teamsWithClips.map((team) => (
                        <option key={team.teamId} value={team.teamId}>{team.name}</option>
                      ))}
                    </optgroup>
                    <optgroup label={`Season & Draft Profile Only (${profileOnlyTeams.length} teams)`}>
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
          </div>

          <nav className="primary-nav" aria-label="Coaching views">
            <button
              type="button"
              className={`nav-tab ${view === 'brief' ? 'active' : ''}`}
              aria-pressed={view === 'brief'}
              onClick={() => switchView('brief')}
            >
              <span className="nav-step mono" aria-hidden="true">1</span>
              <span>Replay</span>
            </button>
            <button
              type="button"
              className={`nav-tab ${view === 'planner' ? 'active' : ''}`}
              aria-pressed={view === 'planner'}
              onClick={() => switchView('planner')}
            >
              <span className="nav-step mono" aria-hidden="true">2</span>
              <span>Draft</span>
              {effectiveBurnCount > 0 && <span className="nav-badge mono">{effectiveBurnCount}</span>}
            </button>
            <button
              type="button"
              className={`nav-tab ${view === 'season' ? 'active' : ''}`}
              aria-pressed={view === 'season'}
              onClick={() => switchView('season')}
            >
              <span className="nav-step mono" aria-hidden="true">3</span>
              <span>Season</span>
            </button>
          </nav>

          <div className="header-utilities">
            <button
              type="button"
              className="guide-trigger mono"
              aria-label="Quick guide"
              title="How TapeRoom works & shortcuts"
              onClick={() => setGuideOpen(true)}
            >
              ?
            </button>
            <button
              type="button"
              className={`filter-disclosure ${filtersOpen ? 'open' : ''}`}
              aria-controls="tape-filters"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen(!filtersOpen)}
            >
              Filters{hasActiveFilters ? ' •' : ''}
            </button>
            {coachBriefData && <CoachBriefActions brief={coachBriefData.brief} />}
          </div>
        </div>

        <div id="tape-filters" className={`header-filters ${filtersOpen ? 'expanded' : ''}`} aria-label="Tape filters">
          <label className="header-filter">
            <span className="filter-caption">Match involves</span>
            <select
              className="filter-select"
              value={teamFilter}
              onChange={(event) => setTeamFilter(event.target.value)}
              aria-label="Filter turning points by match team"
            >
              <option value="ALL">Any opponent</option>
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
            Lead Flips Only
          </button>
          <label className="header-filter break-filter">
            <span className="filter-caption">Break cause</span>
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
          <span className="quick-filter-count mono" aria-live="polite">
            {focusedClips.length} {focusedClips.length === 1 ? 'cut' : 'cuts'}
          </span>
        </div>
      </header>

      {/* 2. Clean Centered Workspace (1 Clear Lens Per Tab) */}
      <main className="workspace-shell">
        {view === 'brief' ? (
          activeClip && coachBriefData ? (
            <div className="film-workspace">
              {/* Explicit Curated 60s Playoff Clips Bar */}
              <div className="cut-strip" aria-label="Opponent turning-point tape">
                <span className="cut-strip-label mono">
                  {showCuratedShelf ? 'Playoff clips' : 'Filtered clips'}
                </span>
                <div className="cut-strip-pills">
                  {showCuratedShelf ? (
                    teamsWithClips.map((team) => {
                      const sample = pack.clips.find((c) => c.breakingTeamId === team.teamId);
                      if (!sample) return null;
                      const isCurrent = team.teamId === plannerTeamId;
                      return (
                        <button
                          key={team.teamId}
                          type="button"
                          className={`cut-pill ${isCurrent ? 'active' : ''}`}
                          aria-pressed={isCurrent}
                          onClick={() => handleQuickJumpTeam(team.teamId)}
                        >
                          <span className="cut-pill-team">{compactTeamName(team.name)}</span>
                          <span className="cut-pill-sep">·</span>
                          <span className="cut-pill-type">{BREAK_CHIP_SHORT[sample.breakType] ?? sample.breakLabel}</span>
                          {isCurrent && (
                            <span className="cut-pill-gold mono">{formatGoldShort(sample.goldSwingBreaking)}</span>
                          )}
                        </button>
                      );
                    })
                  ) : (
                    focusedClips.map((clip) => {
                      const isCurrent = clip.clipId === activeClip.clipId;
                      return (
                        <button
                          key={clip.clipId}
                          type="button"
                          className={`cut-pill ${isCurrent ? 'active' : ''}`}
                          aria-pressed={isCurrent}
                          onClick={() => handleSelectClip(clip.clipId)}
                        >
                          <span className="cut-pill-team">
                            {shortTeamTag(clip.blueTeam.name)}–{shortTeamTag(clip.redTeam.name)} G{clip.gameNumber}
                          </span>
                          <span className="cut-pill-sep">·</span>
                          <span className="cut-pill-type">{BREAK_CHIP_SHORT[clip.breakType] ?? clip.breakLabel}</span>
                          {isCurrent && (
                            <span className="cut-pill-gold mono">{formatGoldShort(clip.goldSwingBreaking)}</span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* RIB.gg × Skybox EDGE 2-Column Main Stage */}
              <div className="film-room-grid">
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
                    scrubber={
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
                        layerControls={
                          <div className="inline-map-layers" role="group" aria-label="Map overlay layers">
                            <button type="button" className={`layer-pill ${showTrails ? 'on' : ''}`} aria-pressed={showTrails} onClick={() => setShowTrails((v) => !v)}>
                              Trails
                            </button>
                            <button type="button" className={`layer-pill ${showZones ? 'on' : ''}`} aria-pressed={showZones} onClick={() => setShowZones((v) => !v)}>
                              Zones
                            </button>
                            <button type="button" className={`layer-pill ${showNames ? 'on' : ''}`} aria-pressed={showNames} onClick={() => setShowNames((v) => !v)}>
                              Names
                            </button>
                          </div>
                        }
                      />
                    }
                  />
                </section>

                <div className="film-brief-col">
                  <BreakDiagnosis
                    liveFlip={liveFlip}
                    clip={activeClip}
                    selfScout={coachBriefData.selfScout}
                    breakingProfile={focusProfile}
                    targetBans={coachBriefData.plan.targetBans}
                    activeBreakShort={coachBriefData.plan.activeBreakShort}
                    hasBreakEvidence={coachBriefData.plan.hasBreakEvidence}
                    onJumpToEvent={(time) => {
                      setIsPlaying(false);
                      setCurrentTime(time);
                      stageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    }}
                    onOpenFearlessPlan={() => switchView('planner')}
                  />
                </div>
              </div>
            </div>
          ) : hasActiveFilters && (clipCountByTeam.get(plannerTeamId) ?? 0) > 0 ? (
            <div className="stage-empty-state">
              <div className="demo-cap-card">
                <h2>No matching replay under current filters.</h2>
                <p className="muted">Reset filters to restore {focusProfile?.name ?? 'this team'}&apos;s 60-second replay.</p>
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
          ) : null
        ) : view === 'planner' ? (
          coachBriefData ? (
            <FearlessPlanner
              teams={pack.teams}
              clips={focusedClips}
              selectedTeamId={coachBriefData.opponent.teamId}
              onWatchClip={(clipId) => {
                handleSelectClip(clipId);
                window.scrollTo({ top: 0, behavior: 'smooth' });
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
              onBackToLinkedClip={() => switchView('brief')}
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
          ) : null
        ) : focusProfile ? (
          <TeamBreakMap
            team={focusProfile}
            teamsWithClips={teamsWithClips}
            allClips={pack.clips}
            clipCountByTeam={clipCountByTeam}
            validGames={pack.summary.validGames}
            onJumpTeam={handleQuickJumpTeam}
            onBackToReplay={activeClip ? () => switchView('brief') : undefined}
          />
        ) : null}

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
      </main>

      <QuickGuideModal
        open={guideOpen}
        teamCount={pack.teams.length}
        onClose={() => setGuideOpen(false)}
        onSelectView={switchView}
      />
    </div>
  );
};
