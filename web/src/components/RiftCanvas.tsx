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
import {
  analyzePitSetupGaps,
  buildPlayerTelemetry,
  distanceToPit,
  getLiveTelemetrySummary,
  PIT_SETUP_RADIUS,
} from '../lib/riftTelemetry';
import { replayMoments, trailStrengthAt } from '../lib/replayVisuals';
import { TacticalTerrain } from './TacticalTerrain';
import type { TurningPointClip } from '../types';

interface RiftCanvasProps {
  clip: TurningPointClip;
  liveFlip?: string;
  moments?: ReturnType<typeof replayMoments>;
  currentTime: number;
  showTrails: boolean;
  showNames: boolean;
  showZones: boolean;
  seasonBreakCount?: number;
  onShowSeasonMap?: () => void;
  onToggleTrails: () => void;
  onToggleNames: () => void;
  onToggleZones: () => void;
}

const ROLE_PATH: Record<string, string> = {
  TOP: 'M 0 -6 L 5 -1 L 3 5 L -3 5 L -5 -1 Z',
  JGL: 'M -5 -4 L -1 0 L -5 4 M 5 -4 L 1 0 L 5 4 M -1 0 H 1',
  MID: 'M 0 -5 L 5 4 H -5 Z',
  BOT: 'M -5 -3 H 2 L 5 0 L 2 3 H -5 M -1 0 H 4',
  SUP: 'M 0 -5 L 4 -3 V 1 Q 3 4 0 5 Q -3 4 -4 1 V -3 Z',
};

const RoleGlyph: React.FC<{ role?: string }> = ({ role }) => (
  <path
    className={`role-glyph role-${role?.toLowerCase() ?? 'unknown'}`}
    d={ROLE_PATH[role ?? ''] ?? 'M -4 -4 L 4 4 M 4 -4 L -4 4'}
  />
);

export const RiftCanvas: React.FC<RiftCanvasProps> = ({
  clip,
  liveFlip,
  moments,
  currentTime,
  showTrails,
  showNames,
  showZones,
  seasonBreakCount,
  onShowSeasonMap,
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
  const lineups = useMemo(() => {
    const order = Object.keys(ROLE_PATH);
    return [...clip.roster].sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role));
  }, [clip.roster]);

  const state = useMemo(
    () => interpolateFrame(clip.frames, currentTime),
    [clip.frames, currentTime],
  );

  const trails = useMemo(
    () =>
      showTrails
        ? getPlayerTrails(clip.frames, currentTime, 14)
        : new Map<string, { side: 'blue' | 'red'; points: { sx: number; sy: number; t: number }[] }>(),
    [clip.frames, currentTime, showTrails],
  );

  const { events, setupTime, catchTime } = useMemo(() => moments ?? replayMoments(clip), [moments, clip]);
  const activeEvents = events.filter((ev) => currentTime >= ev.t && currentTime <= ev.t + 5);
  const elder = activeEvents.some((ev) => ev.kind === 'ELDER_DRAGON');

  const baronPt = projectRift(BARON_COORDS.x, BARON_COORDS.y);
  const dragonPt = projectRift(DRAGON_COORDS.x, DRAGON_COORDS.y);
  const focusPit = clip.geoMeta.focusPit;
  const setupGaps = useMemo(() => analyzePitSetupGaps(clip), [clip]);
  const isPreRoll = currentTime < clip.inflectionSec;
  const activePlayerId = hoveredPlayerId ?? selectedPlayerId;
  const activePlayer = state.players.find((player) => player.id === activePlayerId);
  const telemetry = activePlayer
    ? buildPlayerTelemetry(activePlayer, clip.roster, focusPit)
    : null;
  const liveTelemetry = getLiveTelemetrySummary(state);
  const rotationPitPt = telemetry?.pit === 'BARON' ? baronPt : dragonPt;
  const activePlayerPt = activePlayer ? projectRift(activePlayer.x, activePlayer.y) : null;
  const showSetupCallout = setupTime != null && Math.abs(currentTime - setupTime) <= 2.5;
  const togglePlayer = (id: string) => {
    setHoveredPlayerId(null);
    setSelectedPlayerId((current) => current === id ? null : id);
  };
  const tokens = state.players.map((player) => ({ ...player, ...projectRift(player.x, player.y) }));
  const occupied = tokens.map(({ sx, sy }) => ({ x: sx, y: sy, w: 18, h: 18 }));
  const pitClear = (x: number, y: number) => !tokens.some((token) => Math.abs(token.sx - x) < 74 && Math.abs(token.sy - y) < 28);
  occupied.push({ x: baronPt.sx, y: baronPt.sy - 24, w: 48, h: 10 });
  occupied.push({ x: dragonPt.sx, y: dragonPt.sy + 26, w: 52, h: 10 });
  const setupZoneLayout =
    showZones && showSetupCallout && focusPit
      ? (() => {
          const pitPt = focusPit === 'BARON' ? baronPt : dragonPt;
          const setupRadiusPx = (PIT_SETUP_RADIUS / 15000) * MAP_SIZE;
          const labelY =
            focusPit === 'BARON' ? pitPt.sy + setupRadiusPx - 10 : pitPt.sy - setupRadiusPx + 18;
          return { pitPt, setupRadiusPx, labelY };
        })()
      : null;
  if (setupZoneLayout) {
    occupied.push({ x: setupZoneLayout.pitPt.sx, y: setupZoneLayout.labelY - 5, w: 96, h: 12 });
  }
  const isolatedCatchLayout =
    showZones && !focusPit && clip.geoMeta.isolatedAt
      ? (() => {
          const isoPt = projectRift(clip.geoMeta.isolatedAt[0], clip.geoMeta.isolatedAt[1]);
          const isoRadiusPx = (3600 / 15000) * MAP_SIZE;
          const labelY = isoPt.sy < MAP_SIZE / 2 ? isoPt.sy + isoRadiusPx - 8 : isoPt.sy - isoRadiusPx + 16;
          const isFocused = catchTime == null || (currentTime >= catchTime - 12 && currentTime <= catchTime + 10);
          const labelText = catchTime != null ? `3.6k ISOLATED CATCH · ${formatClock(catchTime)}` : '3.6k ISOLATED CATCH';
          return { isoPt, isoRadiusPx, labelY, isFocused, labelText };
        })()
      : null;
  if (isolatedCatchLayout) {
    occupied.push({ x: isolatedCatchLayout.isoPt.sx, y: isolatedCatchLayout.labelY - 5, w: 112, h: 12 });
  }
  const lateSetupVectors = showZones && showSetupCallout && focusPit && !activePlayerId
    ? (setupGaps ?? []).filter((gap) => gap.alive).flatMap((gap) => {
        const token = tokens.find((candidate) => candidate.id === gap.id);
        if (!token) return [];
        const pitPt = focusPit === 'BARON' ? baronPt : dragonPt;
        const distance = distanceToPit(token, focusPit);
        const distanceText = distance >= 1000 ? `${(distance / 1000).toFixed(1)}k` : `${Math.round(distance)}`;
        const labelWidth = distanceText.length * 7 + 14;
        const labelHeight = 18;
        const x = Math.max(labelWidth / 2 + 5, Math.min(MAP_SIZE - labelWidth / 2 - 5, (token.sx + pitPt.sx) / 2));
        const y = Math.max(labelHeight / 2 + 5, Math.min(MAP_SIZE - labelHeight / 2 - 5, (token.sy + pitPt.sy) / 2));
        const labelBox = { x, y, w: labelWidth / 2, h: labelHeight / 2 };
        const showDistance = !occupied.some((box) =>
          Math.abs(box.x - labelBox.x) < box.w + labelBox.w && Math.abs(box.y - labelBox.y) < box.h + labelBox.h,
        );
        if (showDistance) occupied.push(labelBox);
        return [{ gap, token, pitPt, distanceText, labelBox, showDistance }];
      })
    : [];
  const distanceLabel = activePlayerPt && {
    x: (activePlayerPt.sx + rotationPitPt.sx) / 2,
    y: (activePlayerPt.sy + rotationPitPt.sy) / 2,
    w: 32, h: 13,
  };
  const showDistance = distanceLabel && !occupied.some((box) =>
    Math.abs(box.x - distanceLabel.x) < box.w + distanceLabel.w && Math.abs(box.y - distanceLabel.y) < box.h + distanceLabel.h);
  if (showDistance) occupied.push(distanceLabel);
  const eventLabels = activeEvents.map((event) => {
    const pt = projectRift(event.x, event.y);
    const actor = event.actorChamp || event.actorName;
    const text = event.kind === 'KILL'
      ? event.targetChamp ? `${actor} ⚔ ${event.targetChamp}` : `${actor} +1`
      : event.kind.replace('_', ' ');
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
  const idPrefix = React.useId().replace(/:/g, '');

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
            {liveFlip ?? (isPreRoll ? `SETUP −${Math.ceil(clip.inflectionSec - currentTime)}s` : 'BREAK WINDOW')}
          </div>
          <div className="clock-readout mono">{formatClock(currentTime)}</div>
          <div className={`diff-pill mono ${state.goldDiffBlue > 0 ? 'blue' : state.goldDiffBlue < 0 ? 'red' : 'even'}`}>
            {state.goldDiffBlue > 0 ? 'BLUE ' : state.goldDiffBlue < 0 ? 'RED ' : 'EVEN '}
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
        {showSetupCallout && (
          <span className="setup-callout" aria-label={`${clip.geoMeta.blueSetupCount} Blue versus ${clip.geoMeta.redSetupCount} Red at ${focusPit} pit, 15 seconds before the break`}>
            {focusPit} · <span className="blue">●</span> {clip.geoMeta.blueSetupCount}v{clip.geoMeta.redSetupCount} @ -15s <span className="red">◆</span>
          </span>
        )}
      </div>

      {/* Original schematic terrain with player telemetry projected from source coordinates. */}
      <div className="rift-svg-wrap">
        {(['blue', 'red'] as const).map((side) => (
          <div key={side} className={`side-lineup ${side}`} aria-label={`${side} players`} title="Click any player to inspect pit distance">
            <span className="eyebrow mono">{side === 'blue' ? '● Blue' : '◆ Red'}</span>
            {lineups.filter((player) => player.side === side).map((player) => {
              const token = tokens.find((item) => item.id === player.id);
              return (
                <button key={player.id} type="button" disabled={!token} aria-pressed={selectedPlayerId === player.id}
                  aria-label={`${side} ${player.role} · ${player.name} · ${player.champion}`}
                  data-active={activePlayerId === player.id} onClick={() => togglePlayer(player.id)}>
                  <span className="mono">{player.role}</span>
                  <strong>{player.champion}</strong>
                  <small>{player.name}</small>
                  {token && !token.alive && <span className="dead-player">Dead</span>}
                </button>
              );
            })}
          </div>
        ))}
        <svg
          viewBox={`0 0 ${MAP_SIZE} ${MAP_SIZE}`}
          className="rift-svg"
          role="group"
          aria-label={`2D tactical replay of ${clip.blueTeam.name} vs ${clip.redTeam.name}`}
        >
          <TacticalTerrain idPrefix={idPrefix} />

          {showZones && (
            <g className="objective-enclosures" pointerEvents="none" aria-hidden="true">
              <path
                className={focusPit === 'BARON' ? 'objective-enclosure focused' : 'objective-enclosure'}
                transform={`translate(${baronPt.sx}, ${baronPt.sy})`}
                d="M -30 -7 Q -28 -19 -15 -20 H 14 Q 28 -17 30 -5 Q 31 12 14 19 H -15 Q -30 13 -30 -7 Z"
              />
              <path
                className={focusPit === 'DRAGON' ? 'objective-enclosure dragon focused' : 'objective-enclosure dragon'}
                transform={`translate(${dragonPt.sx}, ${dragonPt.sy})`}
                d="M -30 -7 Q -28 -19 -15 -20 H 14 Q 28 -17 30 -5 Q 31 12 14 19 H -15 Q -30 13 -30 -7 Z"
              />
            </g>
          )}

          {setupZoneLayout && focusPit && (
            <g
              className={`pit-setup-zone ${focusPit.toLowerCase()}`}
              clipPath={`url(#${idPrefix}-board)`}
              pointerEvents="none"
              aria-hidden="true"
            >
              <circle cx={setupZoneLayout.pitPt.sx} cy={setupZoneLayout.pitPt.sy} r={setupZoneLayout.setupRadiusPx} className="pit-setup-radius" />
              <text x={setupZoneLayout.pitPt.sx} y={setupZoneLayout.labelY} textAnchor="middle" className="pit-setup-zone-label">
                4.2k SETUP ZONE · −15s
              </text>
            </g>
          )}

          {lateSetupVectors.map(({ gap, token, pitPt, distanceText, labelBox, showDistance }) => (
            <g key={`late-setup-${gap.id}`} className="late-setup-vector-group" pointerEvents="none" aria-hidden="true">
              <line className="late-setup-vector" x1={token.sx} y1={token.sy} x2={pitPt.sx} y2={pitPt.sy} />
              {showDistance && (
                <g transform={`translate(${labelBox.x.toFixed(1)}, ${labelBox.y.toFixed(1)})`}>
                  <rect
                    className="late-setup-distance-pill"
                    x={-labelBox.w}
                    y={-labelBox.h}
                    width={labelBox.w * 2}
                    height={labelBox.h * 2}
                    rx="7"
                  />
                  <text className="late-setup-distance-label" textAnchor="middle" y="4">{distanceText}</text>
                </g>
              )}
            </g>
          ))}

          {isolatedCatchLayout && (
            <g
              className={`isolated-catch-zone ${isolatedCatchLayout.isFocused ? 'active' : 'preview'}`}
              clipPath={`url(#${idPrefix}-board)`}
              pointerEvents="none"
              aria-hidden="true"
            >
              <circle
                cx={isolatedCatchLayout.isoPt.sx}
                cy={isolatedCatchLayout.isoPt.sy}
                r={isolatedCatchLayout.isoRadiusPx}
                className="isolated-catch-radius"
              />
              <path
                d={`M ${isolatedCatchLayout.isoPt.sx - 8} ${isolatedCatchLayout.isoPt.sy} H ${isolatedCatchLayout.isoPt.sx + 8} M ${isolatedCatchLayout.isoPt.sx} ${isolatedCatchLayout.isoPt.sy - 8} V ${isolatedCatchLayout.isoPt.sy + 8}`}
                className="isolated-catch-crosshair"
              />
              <text
                x={Math.max(114, Math.min(MAP_SIZE - 114, isolatedCatchLayout.isoPt.sx))}
                y={Math.max(18, Math.min(MAP_SIZE - 18, isolatedCatchLayout.labelY))}
                textAnchor="middle"
                className="isolated-catch-label"
              >
                {isolatedCatchLayout.labelText}
              </text>
            </g>
          )}

          <g className="objective-site" role="img" aria-label="BARON PIT">
            <path d={`M ${baronPt.sx} ${baronPt.sy - 12} L ${baronPt.sx + 11} ${baronPt.sy - 6} L ${baronPt.sx + 11} ${baronPt.sy + 6} L ${baronPt.sx} ${baronPt.sy + 12} L ${baronPt.sx - 11} ${baronPt.sy + 6} L ${baronPt.sx - 11} ${baronPt.sy - 6} Z`} className="baron-pit-glyph" />
            <path d={`M ${baronPt.sx - 4} ${baronPt.sy + 3} L ${baronPt.sx} ${baronPt.sy - 5} L ${baronPt.sx + 4} ${baronPt.sy + 3} Z`} className="baron-pit-mark" />
            {pitClear(baronPt.sx, baronPt.sy - 24) && <text x={baronPt.sx} y={baronPt.sy - 19} textAnchor="middle" className="objective-label baron">BARON PIT</text>}
          </g>
          <g className="objective-site" role="img" aria-label={elder ? 'ELDER DRAGON PIT' : 'DRAGON PIT'}>
            <path d={`M ${dragonPt.sx} ${dragonPt.sy - 12} L ${dragonPt.sx + 11} ${dragonPt.sy} L ${dragonPt.sx} ${dragonPt.sy + 12} L ${dragonPt.sx - 11} ${dragonPt.sy} Z`} className="dragon-pit-glyph" />
            <path d={`M ${dragonPt.sx} ${dragonPt.sy - 5} Q ${dragonPt.sx + 4} ${dragonPt.sy - 1} ${dragonPt.sx + 2} ${dragonPt.sy + 4} L ${dragonPt.sx} ${dragonPt.sy + 2} L ${dragonPt.sx - 2} ${dragonPt.sy + 4} Q ${dragonPt.sx - 4} ${dragonPt.sy - 1} ${dragonPt.sx} ${dragonPt.sy - 5} Z`} className="dragon-pit-mark" />
            {elder && <path transform={`translate(${dragonPt.sx}, ${dragonPt.sy})`} d="M-24 -12 L-18 6 L-10 10 M24 -12 L18 6 L10 10" stroke="#ffe6a6" strokeWidth="4" fill="none" />}
            {pitClear(dragonPt.sx, dragonPt.sy + 26) && <text x={dragonPt.sx} y={dragonPt.sy + 31} textAnchor="middle" className="objective-label dragon">DRAGON PIT</text>}
          </g>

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
            Array.from(trails.entries()).flatMap(([pid, trail]) => trail.points.slice(1).map((point, index) => {
              const previous = trail.points[index];
              const strength = trailStrengthAt(point.t, currentTime, 14);
              if (strength <= 0) return null;
              const inspected = pid === activePlayerId;
              const stroke = inspected
                ? trail.side === 'blue' ? '#8BE7FF' : '#FFC0C8'
                : trail.side === 'blue' ? '#00AEEF' : '#F43F5E';
              return (
                <path
                  key={`trail-${pid}-${point.t}`}
                  className={inspected ? 'trail-segment inspected' : 'trail-segment'}
                  d={`M ${previous.sx.toFixed(1)} ${previous.sy.toFixed(1)} L ${point.sx.toFixed(1)} ${point.sy.toFixed(1)}`}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={2 + strength * (inspected ? 6 : 3.5)}
                  strokeOpacity={0.24 + strength * (inspected ? 0.76 : 0.6)}
                  strokeLinecap="round"
                />
              );
            }))}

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
              {showDistance && <g transform={`translate(${distanceLabel.x.toFixed(1)}, ${distanceLabel.y.toFixed(1)})`}>
                <rect x="-32" y="-13" width="64" height="26" rx="9" fill="#07111F" stroke={activePlayer.side === 'blue' ? '#67E8F9' : '#FDA4AF'} strokeWidth="1" />
                <text y="5" textAnchor="middle" fill="#F8FAFC" fontSize="16" fontFamily="JetBrains Mono" fontWeight="700">
                  {telemetry.distanceToPit >= 1000
                    ? `${(telemetry.distanceToPit / 1000).toFixed(1)}k`
                    : `${Math.round(telemetry.distanceToPit)}`}
                </text>
              </g>}
            </g>
          )}

          {/* Live Kill / Objective Event Pulses */}
          {eventLabels.map(({ event, pt, x, y, text }, index) => {
            const isObj = event.kind !== 'KILL';
            const color = isObj ? '#FBBF24' : event.side === 'blue' ? '#38BDF8' : '#FB7185';
            const opacity = 0.3 + 0.7 * (1 - Math.max(0, currentTime - event.t) / 5.5);
            return (
              <g key={`${event.t}-${event.kind}-${index}`} className="match-event" aria-label={text} opacity={opacity}>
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
            const fill = pl.side === 'blue' ? '#00AEEF' : '#F43F5E';
            const ring = pl.side === 'blue' ? '#E0F2FE' : '#FFE4E6';
            const isSelected = activePlayerId === pl.id;
            return (
              <g
                key={pl.id}
                className="player-token"
                transform={`translate(${pl.sx.toFixed(1)}, ${pl.sy.toFixed(1)})`}
                opacity={pl.alive ? activePlayerId && !isSelected ? 0.76 : 1 : 0.42}
                role="button"
                tabIndex={0}
                aria-pressed={selectedPlayerId === pl.id}
                aria-label={`Inspect ${meta?.role ?? 'unknown role'} ${meta?.name ?? pl.id}, ${meta?.champion ?? 'unknown champion'}, ${pl.kills}/${pl.deaths}, ${pl.alive ? 'alive' : 'dead'}`}
                data-selected={isSelected}
                onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHoveredPlayerId(pl.id); }}
                onPointerLeave={() => setHoveredPlayerId(null)}
                onFocus={(event) => { if (event.currentTarget.matches(':focus-visible')) setHoveredPlayerId(pl.id); }}
                onBlur={() => setHoveredPlayerId(null)}
                onClick={() => togglePlayer(pl.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    togglePlayer(pl.id);
                  }
                }}
              >
                <circle r="19" fill="none" stroke={isSelected ? ring : 'none'} strokeWidth={isSelected ? 2.5 : 0} />
                <g id={isSelected ? `${idPrefix}-inspected` : undefined}>
                  {pl.side === 'blue'
                    ? <circle r="16" fill="#071018" stroke={fill} strokeWidth="3" />
                    : <rect x="-13" y="-13" width="26" height="26" rx="3" transform="rotate(45)" fill="#140d17" stroke={fill} strokeWidth="3" />}
                  <circle r="12" fill={fill} fillOpacity={pl.alive ? 0.82 : 0.24} />
                  <g transform="scale(1.35)" className={pl.alive ? 'role-mark' : 'role-mark inactive'} aria-hidden="true">
                    <RoleGlyph role={meta?.role} />
                  </g>
                  {!pl.alive && <path d="M -4 -4 L 4 4 M 4 -4 L -4 4" className="dead-mark" aria-hidden="true" />}
                </g>
              </g>
            );
          })}
          {activePlayerPt && (
            <g className="inspected-token" pointerEvents="none" aria-hidden="true"
              transform={`translate(${activePlayerPt.sx.toFixed(1)}, ${activePlayerPt.sy.toFixed(1)})`}>
              <use href={`#${idPrefix}-inspected`} />
              <circle r="22" stroke="white" strokeWidth="3" fill="none" />
            </g>
          )}
          {labels}
        </svg>
      </div>
      <div className="map-toggles">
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
        <select className="player-picker" aria-label="Inspect any player" value={selectedPlayerId ?? ''}
          onChange={(event) => { setHoveredPlayerId(null); setSelectedPlayerId(event.target.value || null); }}>
          <option value="">{selectedPlayerId ? 'Clear' : 'Inspect'}</option>
          {lineups.map((player) => <option key={player.id} value={player.id}>
            {player.side === 'blue' ? '●' : '◆'} {player.role}{selectedPlayerId !== player.id && ` · ${player.name} / ${player.champion}`}
          </option>)}
        </select>
        <button type="button" className={`toggle-chip ${showTrails ? 'on' : ''}`} aria-pressed={showTrails} onClick={onToggleTrails}>
          14s Trails
        </button>
        <button type="button" className={`toggle-chip ${showZones ? 'on' : ''}`} aria-pressed={showZones} onClick={onToggleZones}>
          Pit Layout
        </button>
        <button type="button" className={`toggle-chip ${showNames ? 'on' : ''}`} aria-pressed={showNames} onClick={onToggleNames}>
          Champions
        </button>
        {onShowSeasonMap && (
          <button
            type="button"
            className="toggle-chip season-map-toggle mono"
            title="Switch to this team's aggregated 6-zone 2D Season Break Map"
            onClick={onShowSeasonMap}
          >
            Season 2D Map{seasonBreakCount ? ` (${seasonBreakCount})` : ''}
          </button>
        )}
        <span className="map-meta mono">
          {clip.event} · Patch {clip.patch || '—'}
        </span>
      </div>
    </div>
  );
};
