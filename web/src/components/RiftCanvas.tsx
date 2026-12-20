import React, { useEffect, useMemo, useState } from 'react';
import {
  BARON_COORDS,
  DRAGON_COORDS,
  MAP_SIZE,
  formatClock,
  formatGoldShort,
  getPlayerTrails,
  interpolateFrame,
  projectRift,
} from '../data/interpolation';
import { buildPlayerTelemetry, getLiveTelemetrySummary, getRecentPlayerTrail } from '../lib/riftTelemetry';
import { dedupeObjectiveEvents } from '../lib/filmRoom';
import type { TurningPointClip } from '../types';

interface RiftCanvasProps {
  clip: TurningPointClip;
  currentTime: number;
  showTrails: boolean;
  showNames: boolean;
  showZones: boolean;
  onToggleTrails: () => void;
  onToggleNames: () => void;
  onToggleZones: () => void;
}

const ROLE_CHAR: Record<string, string> = {
  TOP: 'T',
  JGL: 'J',
  MID: 'M',
  BOT: 'B',
  SUP: 'S',
};

export const RiftCanvas: React.FC<RiftCanvasProps> = ({
  clip,
  currentTime,
  showTrails,
  showNames,
  showZones,
  onToggleTrails,
  onToggleNames,
  onToggleZones,
}) => {
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [hoveredPlayerId, setHoveredPlayerId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedPlayerId(null);
    setHoveredPlayerId(null);
  }, [clip.clipId]);

  const rosterById = useMemo(
    () => new Map(clip.roster.map((p) => [p.id, p])),
    [clip.roster],
  );

  const state = useMemo(
    () => interpolateFrame(clip.frames, currentTime),
    [clip.frames, currentTime],
  );

  const trails = useMemo(
    () =>
      showTrails
        ? getPlayerTrails(clip.frames, currentTime, 14)
        : new Map<string, { side: 'blue' | 'red'; points: { sx: number; sy: number }[] }>(),
    [clip.frames, currentTime, showTrails],
  );

  const activeEvents = useMemo(() => {
    const raw = clip.events.filter((ev) => currentTime >= ev.t - 0.5 && currentTime <= ev.t + 5.0);
    return dedupeObjectiveEvents(raw);
  }, [clip.events, currentTime]);

  const baronPt = projectRift(BARON_COORDS.x, BARON_COORDS.y);
  const dragonPt = projectRift(DRAGON_COORDS.x, DRAGON_COORDS.y);
  const focusPit = clip.geoMeta.focusPit;
  const isPreRoll = currentTime < clip.inflectionSec;
  const activePlayerId = hoveredPlayerId ?? selectedPlayerId;
  const activePlayer = state.players.find((player) => player.id === activePlayerId);
  const telemetry = activePlayer
    ? buildPlayerTelemetry(activePlayer, clip.roster, focusPit)
    : null;
  const liveTelemetry = getLiveTelemetrySummary(state);
  const rotationPitPt = telemetry?.pit === 'BARON' ? baronPt : dragonPt;
  const activePlayerPt = activePlayer ? projectRift(activePlayer.x, activePlayer.y) : null;
  const selectedTrail = useMemo(
    () => (activePlayerId ? getRecentPlayerTrail(clip.frames, activePlayerId, currentTime) : []),
    [clip.frames, currentTime, activePlayerId],
  );
  const hasPitSetup =
    (focusPit === 'BARON' || focusPit === 'DRAGON') &&
    clip.geoMeta.blueSetupCount !== undefined &&
    clip.geoMeta.redSetupCount !== undefined;
  const pitBadgePt = focusPit === 'BARON' ? baronPt : dragonPt;
  const pitBadgeX = Math.max(72, Math.min(MAP_SIZE - 72, pitBadgePt.sx));
  const pitBadgeY = Math.max(20, Math.min(MAP_SIZE - 18, pitBadgePt.sy + 94));
  const tokens = state.players.map((player) => ({ ...player, ...projectRift(player.x, player.y) }));
  const occupied = tokens.map(({ sx, sy }) => ({ x: sx, y: sy, w: 18, h: 18 }));
  if (hasPitSetup) occupied.push({ x: pitBadgeX, y: pitBadgeY, w: 70, h: 16 });
  if (showZones) {
    occupied.push({ x: baronPt.sx, y: baronPt.sy - 22, w: 52, h: 11 });
    occupied.push({ x: dragonPt.sx, y: dragonPt.sy + 24, w: 56, h: 11 });
  }
  if (activePlayerPt) {
    occupied.push({
      x: (activePlayerPt.sx + rotationPitPt.sx) / 2,
      y: (activePlayerPt.sy + rotationPitPt.sy) / 2,
      w: 32, h: 13,
    });
  }
  const eventLabels = activeEvents.map((event) => {
    const pt = projectRift(event.x, event.y);
    const text = event.kind === 'KILL' ? `KILL ${event.actorChamp || event.actorName}` : event.kind.replace('_', ' ');
    const w = text.length * 5.5 + 5;
    const x = Math.max(w, Math.min(MAP_SIZE - w, pt.sx));
    const y = [38, 64, 90, 116, 142].flatMap((offset) => [pt.sy - offset, pt.sy + offset])
      .find((cy) => cy >= 14 && cy <= MAP_SIZE - 14 &&
        !occupied.some((box) => Math.abs(box.x - x) < box.w + w && Math.abs(box.y - cy) < box.h + 13));
    if (y !== undefined) occupied.push({ x, y, w, h: 13 });
    return { event, pt, x, y, text };
  });
  // Reserve the selected name first. In a pile-up, keep tokens clickable rather than stacking labels.
  const labels = showNames ? [...tokens]
    .sort((a, b) => Number(b.id === activePlayerId) - Number(a.id === activePlayerId))
    .map((player) => {
      const name = rosterById.get(player.id)?.champion;
      if (!name) return null;
      const w = name.length * 5.8 + 9;
      const x = Math.max(w, Math.min(MAP_SIZE - w, player.sx));
      const offset = player.side === 'blue' ? 35 : -35;
      const y = [player.sy + offset, player.sy - offset].find((cy) =>
        cy >= 15 && cy <= MAP_SIZE - 15 &&
        !occupied.some((box) => Math.abs(box.x - x) < box.w + w && Math.abs(box.y - cy) < box.h + 15),
      );
      if (y === undefined) return null;
      occupied.push({ x, y, w, h: 15 });
      return (
        <text key={player.id} x={x} y={y + 6} className="champion-label" textAnchor="middle" fontSize="20">
          {name}
        </text>
      );
    }) : null;
  const selectedTrailPath = selectedTrail
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.sx.toFixed(1)} ${point.sy.toFixed(1)}`)
    .join(' ');

  return (
    <div className="rift-stage">
      {/* Broadcast Top HUD */}
      <div className="broadcast-hud">
        <div className="hud-team blue">
          <span className="side-dot blue" />
          <span className="team-label">{clip.blueTeam.name}</span>
          <span className="gold-readout mono">{(state.blueGold / 1000).toFixed(1)}k</span>
        </div>

        <div className="hud-center">
          <div className={`phase-badge ${isPreRoll ? 'preroll' : 'live'}`}>
            {isPreRoll ? `SETUP −${Math.ceil(clip.inflectionSec - currentTime)}s` : 'BREAK WINDOW'}
          </div>
          <div className="clock-readout mono">{formatClock(currentTime)}</div>
          <div
            className={`diff-pill mono ${
              state.goldDiffBlue > 250 ? 'blue' : state.goldDiffBlue < -250 ? 'red' : 'even'
            }`}
          >
            {state.goldDiffBlue >= 0 ? 'BLUE ' : 'RED '}
            {formatGoldShort(Math.abs(state.goldDiffBlue))}
          </div>
        </div>

        <div className="hud-team red">
          <span className="gold-readout mono">{(state.redGold / 1000).toFixed(1)}k</span>
          <span className="team-label">{clip.redTeam.name}</span>
          <span className="side-dot red" />
        </div>
      </div>

      <div className="live-telemetry mono" aria-label="Live interpolated telemetry">
        <span><strong>ALIVE</strong> {liveTelemetry.alive}</span>
        <span><strong>VISION</strong> {liveTelemetry.vision}</span>
        <span><strong>FWD</strong> {liveTelemetry.forward}</span>
      </div>

      {/* 100% Original Tactical Vector Summoner's Rift */}
      <div className="rift-svg-wrap">
        <svg
          viewBox={`0 0 ${MAP_SIZE} ${MAP_SIZE}`}
          className="rift-svg"
          role="group"
          aria-label={`2D tactical replay of ${clip.blueTeam.name} vs ${clip.redTeam.name}`}
        >
          <defs>
            <radialGradient id="blueBaseGlow" cx="0%" cy="100%" r="42%">
              <stop offset="0%" stopColor="#00AEEF" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#00AEEF" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="redBaseGlow" cx="100%" cy="0%" r="42%">
              <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#F43F5E" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="riverGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.14" />
              <stop offset="50%" stopColor="#0284C7" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.14" />
            </linearGradient>
            <pattern id="tacGrid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path
                d="M 40 0 L 0 0 0 40"
                fill="none"
                stroke="rgba(148,163,184,0.06)"
                strokeWidth="1"
              />
            </pattern>
          </defs>

          {/* Base Obsidian Canvas & Tactical Grid */}
          <rect width={MAP_SIZE} height={MAP_SIZE} fill="#080E1A" rx="14" />
          <rect width={MAP_SIZE} height={MAP_SIZE} fill="url(#tacGrid)" rx="14" />
          <rect width={MAP_SIZE} height={MAP_SIZE} fill="url(#blueBaseGlow)" rx="14" />
          <rect width={MAP_SIZE} height={MAP_SIZE} fill="url(#redBaseGlow)" rx="14" />

          {/* Jungle Wall Regions (Original Geometric Quadrants) */}
          <g fill="#10231F" stroke="#284036" strokeWidth="1.2">
            {/* Top-left Blue Jungle */}
            <polygon points="88,210 185,112 245,250 112,355" />
            {/* Bottom-right Blue Jungle */}
            <polygon points="245,488 355,365 488,512 250,515" />
            {/* Top-left Red Jungle */}
            <polygon points="112,88 355,88 355,235 240,120" />
            {/* Bottom-right Red Jungle */}
            <polygon points="365,245 488,245 512,390 415,488" />
          </g>

          {/* Original river banks, shallows, and center current */}
          <path
            d="M 96 96 Q 210 210 300 300 Q 390 390 504 504"
            fill="none"
            stroke="#1E3D43"
            strokeWidth="72"
            strokeLinecap="round"
          />
          <path
            d="M 96 96 Q 210 210 300 300 Q 390 390 504 504"
            fill="none"
            stroke="url(#riverGrad)"
            strokeWidth="54"
            strokeLinecap="round"
          />
          <path
            d="M 96 96 Q 210 210 300 300 Q 390 390 504 504"
            fill="none"
            stroke="rgba(147, 197, 200, 0.18)"
            strokeWidth="1.5"
            strokeDasharray="4 14"
            strokeLinecap="round"
          />

          {/* Geometric brush and camp clearings keep terrain readable beneath telemetry. */}
          <g fill="#183329" stroke="#355444" strokeWidth="1">
            <path d="M 118 188 l 16 -18 13 20 -15 12 Z" />
            <path d="M 158 137 l 18 -15 10 19 -15 13 Z" />
            <path d="M 203 194 l 16 -17 13 20 -16 11 Z" />
            <path d="M 388 394 l 18 -16 12 20 -17 13 Z" />
            <path d="M 443 345 l 16 -18 14 19 -15 13 Z" />
            <path d="M 475 430 l 17 -16 12 20 -16 12 Z" />
          </g>
          <g fill="none" stroke="rgba(143, 173, 147, 0.24)" strokeWidth="1">
            <circle cx="178" cy="296" r="18" />
            <circle cx="421" cy="275" r="16" />
            <path d="M 274 132 Q 303 151 329 138 M 262 431 Q 294 407 326 427" />
          </g>

          {/* Three Lanes (Top, Mid, Bot) */}
          <g fill="none" stroke="rgba(148, 163, 184, 0.2)" strokeWidth="26" strokeLinecap="round" strokeLinejoin="round">
            <path d="M 52 520 L 52 74 Q 52 46 80 46 L 524 46" />
            <path d="M 76 524 L 524 76" />
            <path d="M 80 554 L 520 554 Q 554 554 554 520 L 554 80" />
          </g>

          {/* Base Perimeter Arcs */}
          <path d="M 16 445 Q 145 455 155 584" fill="none" stroke="rgba(0,174,239,0.45)" strokeWidth="2" strokeDasharray="5 4" />
          <path d="M 445 16 Q 455 145 584 155" fill="none" stroke="rgba(244,63,94,0.45)" strokeWidth="2" strokeDasharray="5 4" />
          <text x="26" y="576" fill="rgba(0,174,239,0.75)" fontSize="10" fontFamily="JetBrains Mono" fontWeight="700">
            BLUE BASE
          </text>
          <text x="508" y="28" fill="rgba(244,63,94,0.75)" fontSize="10" fontFamily="JetBrains Mono" fontWeight="700">
            RED BASE
          </text>

          {/* Objective Setup Zones (Baron & Dragon Pits) */}
          {showZones && (
            <g>
              <circle
                cx={baronPt.sx}
                cy={baronPt.sy}
                r={focusPit === 'BARON' ? 92 : 64}
                fill={focusPit === 'BARON' ? 'rgba(0,174,239,0.12)' : 'rgba(0,174,239,0.04)'}
                stroke={focusPit === 'BARON' ? '#00AEEF' : 'rgba(0,174,239,0.35)'}
                strokeWidth={focusPit === 'BARON' ? 2 : 1}
                strokeDasharray="6 4"
              />
              <circle cx={baronPt.sx} cy={baronPt.sy} r="10" fill="#071924" stroke="#00AEEF" strokeWidth="2" />
              <text
                x={baronPt.sx}
                y={baronPt.sy - 16}
                textAnchor="middle"
                fill="#BAE6FD"
                fontSize="17"
                fontFamily="JetBrains Mono"
                fontWeight="700"
              >
                BARON PIT
              </text>

              <circle
                cx={dragonPt.sx}
                cy={dragonPt.sy}
                r={focusPit === 'DRAGON' ? 92 : 64}
                fill={focusPit === 'DRAGON' ? 'rgba(245,158,11,0.12)' : 'rgba(245,158,11,0.04)'}
                stroke={focusPit === 'DRAGON' ? '#FBBF24' : 'rgba(251,191,36,0.35)'}
                strokeWidth={focusPit === 'DRAGON' ? 2 : 1}
                strokeDasharray="6 4"
              />
              <circle cx={dragonPt.sx} cy={dragonPt.sy} r="10" fill="#291B07" stroke="#FBBF24" strokeWidth="2" />
              <text
                x={dragonPt.sx}
                y={dragonPt.sy + 30}
                textAnchor="middle"
                fill="#FDE68A"
                fontSize="17"
                fontFamily="JetBrains Mono"
                fontWeight="700"
              >
                DRAGON PIT
              </text>
            </g>
          )}

          {hasPitSetup && (
            <g
              transform={`translate(${pitBadgeX.toFixed(1)}, ${pitBadgeY.toFixed(1)})`}
              aria-label={`${clip.geoMeta.blueSetupCount} Blue versus ${clip.geoMeta.redSetupCount} Red at ${focusPit?.toLowerCase()} pit, 15 seconds before the turning point`}
            >
              <rect
                x="-68"
                y="-15"
                width="136"
                height="30"
                rx="5"
                fill="#0B1220"
                stroke={focusPit === 'BARON' ? '#00AEEF' : '#FBBF24'}
                strokeWidth="1.5"
              />
              <text
                textAnchor="middle"
                y="6"
                fill="#F8FAFC"
                fontSize="18"
                fontFamily="JetBrains Mono"
                fontWeight="700"
              >
                {clip.geoMeta.blueSetupCount}v{clip.geoMeta.redSetupCount} @ -15s
              </text>
            </g>
          )}

          {/* Exact-Coordinate Structures / Turrets from GRID */}
          <g>
            {clip.towers.map((tw) => {
              const pt = projectRift(tw.x, tw.y);
              const isDown = tw.destroyedAt !== null && tw.destroyedAt <= currentTime;
              const justDestroyed =
                tw.destroyedAt !== null && currentTime >= tw.destroyedAt && currentTime <= tw.destroyedAt + 5;
              const color = tw.side === 'blue' ? '#00AEEF' : '#F43F5E';
              return (
                <g key={tw.id}>
                  {justDestroyed && (
                    <circle
                      cx={pt.sx}
                      cy={pt.sy}
                      r="18"
                      fill="none"
                      stroke="#F59E0B"
                      strokeWidth="2.5"
                      strokeOpacity="0.85"
                    />
                  )}
                  <rect
                    x={pt.sx - 4.5}
                    y={pt.sy - 4.5}
                    width="9"
                    height="9"
                    rx="2"
                    fill={isDown ? '#1E293B' : color}
                    fillOpacity={isDown ? 0.35 : 0.85}
                    stroke={isDown ? 'rgba(148,163,184,0.3)' : '#070B12'}
                    strokeWidth="1.2"
                  />
                </g>
              );
            })}
          </g>

          {/* 14-Second Player Movement Trails */}
          {showTrails &&
            Array.from(trails.entries()).map(([pid, trail]) => {
              if (trail.points.length < 2) return null;
              const d = trail.points
                .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.sx.toFixed(1)} ${pt.sy.toFixed(1)}`)
                .join(' ');
              const stroke = trail.side === 'blue' ? '#00AEEF' : '#F43F5E';
              return (
                <path
                  key={`trail-${pid}`}
                  d={d}
                  fill="none"
                  stroke={stroke}
                  strokeWidth="2.4"
                  strokeOpacity="0.38"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              );
            })}

          {selectedTrailPath && selectedTrail.length > 1 && activePlayer && (
            <path
              className="selected-player-trail"
              d={selectedTrailPath}
              fill="none"
              stroke={activePlayer.side === 'blue' ? '#67E8F9' : '#FDA4AF'}
              strokeWidth="4.5"
              strokeOpacity="0.95"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {activePlayer && activePlayerPt && rotationPitPt && telemetry && (
            <g className="rotation-vector" pointerEvents="none" aria-hidden="true">
              <line
                x1={activePlayerPt.sx}
                y1={activePlayerPt.sy}
                x2={rotationPitPt.sx}
                y2={rotationPitPt.sy}
                stroke={activePlayer.side === 'blue' ? '#67E8F9' : '#FDA4AF'}
                strokeWidth="2"
                strokeDasharray="5 4"
                strokeOpacity="0.92"
              />
              <g transform={`translate(${((activePlayerPt.sx + rotationPitPt.sx) / 2).toFixed(1)}, ${((activePlayerPt.sy + rotationPitPt.sy) / 2).toFixed(1)})`}>
                <rect x="-32" y="-13" width="64" height="26" rx="9" fill="#07111F" stroke={activePlayer.side === 'blue' ? '#67E8F9' : '#FDA4AF'} strokeWidth="1" />
                <text y="5" textAnchor="middle" fill="#F8FAFC" fontSize="16" fontFamily="JetBrains Mono" fontWeight="700">
                  {telemetry.distanceToPit >= 1000
                    ? `${(telemetry.distanceToPit / 1000).toFixed(1)}k`
                    : `${Math.round(telemetry.distanceToPit)}`}
                </text>
              </g>
            </g>
          )}

          {/* Live Kill / Objective Event Pulses */}
          {eventLabels.map(({ event, pt, x, y, text }, index) => {
            const isObj = event.kind !== 'KILL';
            const color = isObj ? '#FBBF24' : event.side === 'blue' ? '#38BDF8' : '#FB7185';
            return (
              <g key={`${event.t}-${event.kind}-${index}`} aria-label={text}>
                <circle cx={pt.sx} cy={pt.sy} r={isObj ? 26 : 19} fill={color} fillOpacity="0.16" stroke={color} strokeWidth="2" />
                {y !== undefined && (
                  <text x={x} y={y + 6} textAnchor="middle" fill={color} fontSize="18" fontWeight="700"
                    stroke="#070B12" strokeWidth="4" paintOrder="stroke">
                    {text}
                  </text>
                )}
              </g>
            );
          })}

          {/* 10 Simultaneous Interpolated Players */}
          {tokens.map((pl) => {
            const meta = rosterById.get(pl.id);
            const roleLetter = meta ? ROLE_CHAR[meta.role] ?? '?' : '?';
            const fill = pl.side === 'blue' ? '#00AEEF' : '#F43F5E';
            const ring = pl.side === 'blue' ? '#E0F2FE' : '#FFE4E6';
            const isSelected = activePlayerId === pl.id;
            return (
              <g
                key={pl.id}
                className="player-token"
                transform={`translate(${pl.sx.toFixed(1)}, ${pl.sy.toFixed(1)})`}
                opacity={pl.alive ? 1 : 0.42}
                role="button"
                tabIndex={0}
                aria-pressed={selectedPlayerId === pl.id}
                aria-label={`Inspect ${meta?.role ?? 'unknown role'} ${meta?.name ?? pl.id}, ${meta?.champion ?? 'unknown champion'}, ${pl.kills}/${pl.deaths}, ${pl.alive ? 'alive' : 'dead'}`}
                data-selected={isSelected}
                onMouseEnter={() => setHoveredPlayerId(pl.id)}
                onMouseLeave={() => setHoveredPlayerId(null)}
                onFocus={() => setHoveredPlayerId(pl.id)}
                onBlur={() => setHoveredPlayerId(null)}
                onClick={() => setSelectedPlayerId((current) => (current === pl.id ? null : pl.id))}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setSelectedPlayerId((current) => (current === pl.id ? null : pl.id));
                  }
                }}
              >
                <circle r="19" fill="transparent" stroke={isSelected ? ring : 'none'} strokeWidth="2" />
                <circle r="15" fill="#070B12" stroke={fill} strokeWidth="2.5" />
                <circle r="12" fill={fill} fillOpacity={pl.alive ? 1 : 0.25} />
                <text
                  y="6"
                  textAnchor="middle"
                  fill={pl.alive ? '#04101D' : ring}
                  fontSize="18"
                  fontFamily="JetBrains Mono"
                  fontWeight="700"
                >
                  {pl.alive ? roleLetter : 'X'}
                </text>
              </g>
            );
          })}
          {labels}
        </svg>
        {telemetry && (
          <aside className="player-telemetry-card" aria-live="polite" aria-label="Selected player telemetry">
            <div className="player-telemetry-heading">
              <span className={`side-dot ${activePlayer?.side}`} />
              <strong>{telemetry.champion}</strong>
              <span className="role-tag mono">{telemetry.role}</span>
            </div>
            <div className="player-telemetry-grid">
              <span>Player</span><strong>{telemetry.player}</strong>
              <span>K/D</span><strong className="mono">{telemetry.kills}/{telemetry.deaths}</strong>
              <span>Status</span><strong className={telemetry.status === 'Alive' ? 'pos' : 'neg'}>{telemetry.status}</strong>
              <span>To {telemetry.pit}</span>
              <strong className="mono">
                {telemetry.distanceToPit >= 1000
                  ? `${(telemetry.distanceToPit / 1000).toFixed(1)}k units`
                  : `${Math.round(telemetry.distanceToPit)} units`}
              </strong>
            </div>
          </aside>
        )}
      </div>

      {/* Overlay Layer Toggles */}
      <div className="map-toggles">
        <button type="button" className={`toggle-chip ${showTrails ? 'on' : ''}`} aria-pressed={showTrails} onClick={onToggleTrails}>
          14s Trails
        </button>
        <button type="button" className={`toggle-chip ${showZones ? 'on' : ''}`} aria-pressed={showZones} onClick={onToggleZones}>
          Pit Setup Rings
        </button>
        <button type="button" className={`toggle-chip ${showNames ? 'on' : ''}`} aria-pressed={showNames} onClick={onToggleNames}>
          Champions
        </button>
        <span className="map-meta mono">
          {clip.event} · {clip.stage} · Patch {clip.patch || '16.x'}
        </span>
      </div>
    </div>
  );
};
