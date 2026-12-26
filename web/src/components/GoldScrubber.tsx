import React, { useId, useMemo, useRef } from 'react';
import { formatClock, formatGoldShort, interpolateFrame } from '../data/interpolation';
import { getObjectiveSeekTime, getTimelineSeekTime } from '../lib/filmRoom';
import { activeLeadChange, findGoldZeroCrossings, replayMoments, timelineXAt } from '../lib/replayVisuals';
import { shortTeamTag } from '../lib/riftTelemetry';
import type { TurningPointClip } from '../types';

interface GoldScrubberProps {
  clip: TurningPointClip;
  moments?: ReturnType<typeof replayMoments>;
  currentTime: number;
  isPlaying: boolean;
  speed: number;
  onSeek: (t: number) => void;
  onTogglePlay: () => void;
  onCycleSpeed: () => void;
  onStep: (deltaSec: number) => void;
  layerControls?: React.ReactNode;
}

export const GoldScrubber: React.FC<GoldScrubberProps> = ({
  clip,
  moments,
  currentTime,
  isPlaying,
  speed,
  onSeek,
  onTogglePlay,
  onCycleSpeed,
  onStep,
  layerControls,
}) => {
  const clipPrefix = useId().replace(/:/g, '');
  const width = 1000;
  const height = 96;
  const padX = 12;
  const padY = 12;
  const isDragging = useRef(false);
  const { events: objectiveEvents, changes, beats } = useMemo(() => moments ?? replayMoments(clip), [moments, clip]);
  const liveChange = activeLeadChange(changes, currentTime);
  const zeroCrossings = useMemo(
    () => findGoldZeroCrossings(clip.frames).filter((time) => time >= clip.startSec && time <= clip.endSec),
    [clip.frames, clip.startSec, clip.endSec],
  );

  const { pathD, areaD, maxAbs } = useMemo(() => {
    const diffs = clip.frames.map((f) => f.bg - f.rg);
    const maxA = Math.max(2500, ...diffs.map((d) => Math.abs(d)));
    const pts = clip.frames.map((f) => {
      const x = timelineXAt(f.t, clip.startSec, clip.endSec, width, padX);
      const diff = f.bg - f.rg;
      const y = height / 2 - (diff / maxA) * (height / 2 - padY);
      return { x, y };
    });
    const d = pts.length > 0
      ? `M ${pts.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' L ')}`
      : '';
    const area = pts.length > 0
      ? `M ${pts[0].x.toFixed(1)},${(height / 2).toFixed(1)} L ${pts.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' L ')} L ${pts[pts.length - 1].x.toFixed(1)},${(height / 2).toFixed(1)} Z`
      : '';
    return { pathD: d, areaD: area, maxAbs: maxA };
  }, [clip.frames, clip.startSec, clip.endSec]);

  const currentState = useMemo(() => interpolateFrame(clip.frames, currentTime), [clip.frames, currentTime]);
  const currentDiff = currentState.goldDiffBlue;
  const currentY = height / 2 - (currentDiff / maxAbs) * (height / 2 - padY);
  const cursorX = timelineXAt(currentTime, clip.startSec, clip.endSec, width, padX);
  const inflectionX = timelineXAt(clip.inflectionSec, clip.startSec, clip.endSec, width, padX);
  const currentSide = currentDiff > 0 ? 'blue' : currentDiff < 0 ? 'red' : 'even';
  const currentLead = currentDiff > 0 ? 'BLUE' : currentDiff < 0 ? 'RED' : 'EVEN';
  const currentAmount = formatGoldShort(Math.abs(currentDiff));
  const blueTag = shortTeamTag(clip.blueTeam?.name ?? 'Blue');
  const redTag = shortTeamTag(clip.redTeam?.name ?? 'Red');

  const seekFromPointer = (event: { currentTarget: SVGSVGElement; clientX: number }) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pointerX = ((event.clientX - rect.left) / rect.width) * width;
    onSeek(getTimelineSeekTime(pointerX, width, clip.startSec, clip.endSec, padX));
  };

  return (
    <div className="scrubber-panel">
      <div className="scrubber-controls">
        <div className="transport-row">
          <div className="transport-group">
            <button type="button" className="btn-primary btn-play" onClick={onTogglePlay}>
              {isPlaying ? 'Pause' : 'Play 60s Break'}
            </button>
            <div className="transport-seg" role="group" aria-label="Playback step and speed">
              <button type="button" className="btn-seg mono" onClick={() => onStep(-5)} title="Back 5 seconds">
                -5s
              </button>
              <button type="button" className="btn-seg mono" onClick={() => onStep(5)} title="Forward 5 seconds">
                +5s
              </button>
              <button type="button" className="btn-seg mono" onClick={onCycleSpeed} title="Playback speed">
                {speed}x
              </button>
              <button type="button" className="btn-seg mono" onClick={() => onSeek(clip.startSec)} aria-label="Restart tape" title="Restart clip">↺</button>
            </div>
          </div>
          {layerControls}
        </div>

        <nav className="film-beats" aria-label="Seek to replay evidence">
          {beats.map(({ label, time }) => (
            <button key={`${label}-${time}`} type="button" onClick={() => onSeek(time)}
              aria-label={`${label} ${formatClock(time)}`}
              title={label === 'Break' ? 'Jump to inflection start' : `${label} · ${formatClock(time)}`}
              aria-current={Math.abs(currentTime - time) < 0.01 || (label.startsWith('Flip') && liveChange?.time === time) ? 'time' : undefined}>
              {label.startsWith('Flip ') ? <><span className="beat-prefix">Flip </span>{label.slice(5)}</>
                : label === 'Setup −15s' ? <><span className="beat-prefix">Setup </span>−15s</> : label}
              {' '}<span className="mono">{formatClock(time)}</span>
            </button>
          ))}
        </nav>

        <div className="gold-current-readout sr-only" aria-label={`Current ${currentLead.toLowerCase()} gold lead ${currentAmount}`}>
          <span>{currentLead} {currentAmount}</span>
          <span>{changes.length} {changes.length === 1 ? 'flip' : 'flips'}</span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="gold-svg"
        tabIndex={0}
        onPointerDown={(event) => {
          if (event.button !== 0 || !event.isPrimary) return;
          isDragging.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          seekFromPointer(event);
        }}
        onPointerMove={(event) => {
          if (isDragging.current && event.currentTarget.hasPointerCapture(event.pointerId)) {
            seekFromPointer(event);
          }
        }}
        onPointerUp={(event) => {
          isDragging.current = false;
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
          }
        }}
        onPointerCancel={() => { isDragging.current = false; }}
        onLostPointerCapture={() => { isDragging.current = false; }}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            const direction = event.key === 'ArrowRight' ? 1 : -1;
            onSeek(Math.max(clip.startSec, Math.min(clip.endSec, currentTime + direction)));
          } else if (event.key === 'Home' || event.key === 'End') {
            event.preventDefault();
            onSeek(event.key === 'Home' ? clip.startSec : clip.endSec);
          }
        }}
        role="slider"
        aria-label="60-second gold swing timeline scrubber"
        aria-valuemin={clip.startSec}
        aria-valuemax={clip.endSec}
        aria-valuenow={currentTime}
        aria-valuetext={formatClock(currentTime)}
      >
        {/* Actual gold-difference baseline. */}
        <line
          x1={padX}
          y1={height / 2}
          x2={width - padX}
          y2={height / 2}
          className="gold-zero-line"
        />

        <defs>
          <linearGradient id={`${clipPrefix}-blue-area`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00AEEF" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#00AEEF" stopOpacity="0.09" />
          </linearGradient>
          <linearGradient id={`${clipPrefix}-red-area`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.09" />
            <stop offset="100%" stopColor="#F43F5E" stopOpacity="0.75" />
          </linearGradient>
          <clipPath id={`${clipPrefix}-blue-lead`}>
            <rect x="0" y="0" width={width} height={height / 2} />
          </clipPath>
          <clipPath id={`${clipPrefix}-red-lead`}>
            <rect x="0" y={height / 2} width={width} height={height / 2} />
          </clipPath>
        </defs>

        {/* Gold curve and lead areas are independently clipped at the zero line. */}
        <path
          d={areaD}
          fill={`url(#${clipPrefix}-blue-area)`}
          clipPath={`url(#${clipPrefix}-blue-lead)`}
          pointerEvents="none"
        />
        <path
          d={areaD}
          fill={`url(#${clipPrefix}-red-area)`}
          clipPath={`url(#${clipPrefix}-red-lead)`}
          pointerEvents="none"
        />
        <path
          d={pathD}
          fill="none"
          stroke="#53D7F5"
          strokeWidth="2.5"
          strokeLinejoin="round"
          clipPath={`url(#${clipPrefix}-blue-lead)`}
          pointerEvents="none"
        />
        <path
          d={pathD}
          fill="none"
          stroke="#FF8194"
          strokeWidth="2.5"
          strokeLinejoin="round"
          clipPath={`url(#${clipPrefix}-red-lead)`}
          pointerEvents="none"
        />

        <g className="inflection-marker" aria-label={`Analytical inflection at ${formatClock(clip.inflectionSec)}`}>
          <line x1={inflectionX} y1={7} x2={inflectionX} y2={height - 7} />
          <path d={`M ${inflectionX - 4} 8 L ${inflectionX + 4} 8 L ${inflectionX} 14 Z`} />
        </g>

        {zeroCrossings.map((time) => {
          const x = timelineXAt(time, clip.startSec, clip.endSec, width, padX);
          return (
            <g key={`zero-${time}`} className="gold-zero-crossing" aria-label={`Gold reaches zero at ${formatClock(time)}`}>
              <circle cx={x} cy={height / 2} r="7" />
              <path d={`M ${x} ${height / 2 - 4} L ${x + 4} ${height / 2} L ${x} ${height / 2 + 4} L ${x - 4} ${height / 2} Z`} />
              <title>{`Gold reaches zero at ${formatClock(time)}`}</title>
            </g>
          );
        })}

        {/* Event markers */}
        {objectiveEvents.map((ev, i) => {
          const ex = timelineXAt(ev.t, clip.startSec, clip.endSec, width, padX);
          const isObj = ev.kind !== 'KILL';
          const label = `${formatClock(ev.t)} ${ev.kind} (${ev.actorName})`;
          if (['BARON', 'ELDER_DRAGON', 'DRAGON', 'TOWER'].includes(ev.kind)) {
            const seekTime = getObjectiveSeekTime(ev.t, clip.startSec, clip.endSec);
            return (
              <g
                key={`m-${ev.t}-${i}`}
                className="objective-pin"
                role="button"
                tabIndex={0}
                aria-label={`Seek to ${formatClock(seekTime)} for ${ev.kind}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onSeek(seekTime);
                }}
                onPointerDown={(event) => event.stopPropagation()}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    event.stopPropagation();
                    onSeek(seekTime);
                  }
                }}
              >
                <circle cx={ex} cy={height - 10} r="8" fill="transparent" />
                <circle
                  cx={ex}
                  cy={height - 10}
                  r="4.8"
                  fill="#FBBF24"
                  stroke="#FEF3C7"
                  strokeWidth="1"
                />
                <title>{`${label} · seek ${formatClock(seekTime)}`}</title>
              </g>
            );
          }
          return (
            <circle
              key={`m-${ev.t}-${i}`}
              cx={ex}
              cy={isObj ? height - 10 : 10}
              r={isObj ? 4.2 : 2.6}
              fill={isObj ? '#FBBF24' : ev.side === 'blue' ? '#38BDF8' : '#FB7185'}
            >
              <title>{label}</title>
            </circle>
          );
        })}

        {/* Current playback position and its interpolated gold value. */}
        <line x1={cursorX} y1={2} x2={cursorX} y2={height - 2} className="gold-playhead" />
        <circle cx={cursorX} cy={currentY} r="7" className={`gold-current-point ${currentSide}`} />
      </svg>

      <div className="gold-time-axis mono" aria-hidden="true">
        <span>{formatClock(clip.startSec)}</span>
        <span>
          <span className="legend-blue">▲ {blueTag} Ahead</span>
          <span className="axis-sep"> · </span>
          <span className="legend-red">▼ {redTag} Ahead</span>
        </span>
        <span>{formatClock(clip.endSec)}</span>
      </div>
    </div>
  );
};
