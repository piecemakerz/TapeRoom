import React, { useId, useMemo, useRef } from 'react';
import { formatClock, formatGoldShort } from '../data/interpolation';
import { dedupeObjectiveEvents, getObjectiveSeekTime, getTimelineSeekTime } from '../lib/filmRoom';
import type { TurningPointClip } from '../types';

interface GoldScrubberProps {
  clip: TurningPointClip;
  currentTime: number;
  isPlaying: boolean;
  speed: number;
  onSeek: (t: number) => void;
  onTogglePlay: () => void;
  onCycleSpeed: () => void;
  onStep: (deltaSec: number) => void;
}

export const GoldScrubber: React.FC<GoldScrubberProps> = ({
  clip,
  currentTime,
  isPlaying,
  speed,
  onSeek,
  onTogglePlay,
  onCycleSpeed,
  onStep,
}) => {
  const clipPrefix = useId().replace(/:/g, '');
  const width = 1000;
  const height = 96;
  const padX = 12;
  const padY = 12;
  const span = Math.max(1, clip.endSec - clip.startSec);
  const isDragging = useRef(false);
  const objectiveEvents = useMemo(() => dedupeObjectiveEvents(clip.events), [clip.events]);

  const { pathD, areaD, maxAbs, inflectionX } = useMemo(() => {
    const diffs = clip.frames.map((f) => f.bg - f.rg);
    const maxA = Math.max(2500, ...diffs.map((d) => Math.abs(d)));
    const pts = clip.frames.map((f) => {
      const x = padX + ((f.t - clip.startSec) / span) * (width - padX * 2);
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
    const infX = Math.max(
      padX,
      Math.min(width - padX, padX + ((clip.inflectionSec - clip.startSec) / span) * (width - padX * 2)),
    );
    return { pathD: d, areaD: area, maxAbs: maxA, inflectionX: infX };
  }, [clip.frames, clip.startSec, clip.inflectionSec, span]);

  const cursorX = Math.max(
    padX,
    Math.min(width - padX, padX + ((currentTime - clip.startSec) / span) * (width - padX * 2)),
  );

  const seekFromPointer = (event: { currentTarget: SVGSVGElement; clientX: number }) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pointerX = ((event.clientX - rect.left) / rect.width) * width;
    onSeek(getTimelineSeekTime(pointerX, width, clip.startSec, clip.endSec, padX));
  };

  return (
    <div className="scrubber-panel">
      <div className="scrubber-controls">
        <div className="transport-group">
          <button type="button" className="btn-primary" onClick={onTogglePlay}>
            {isPlaying ? 'Pause' : 'Play 60s Break'}
          </button>
          <button type="button" className="btn-ghost mono" onClick={() => onStep(-5)}>
            -5s
          </button>
          <button type="button" className="btn-ghost mono" onClick={() => onStep(5)}>
            +5s
          </button>
          <button type="button" className="btn-ghost mono" onClick={onCycleSpeed}>
            {speed}x
          </button>
          <button
            type="button"
            className="btn-ghost mono"
            onClick={() => onSeek(clip.inflectionSec)}
            title="Jump to inflection start"
          >
            Jump to Break ({formatClock(clip.inflectionSec)})
          </button>
        </div>

        <div className="scrubber-legend mono">
          <span className="legend-blue">▲ Blue Lead ({formatGoldShort(maxAbs)})</span>
          <span className="legend-red">▼ Red Lead</span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="gold-svg"
        tabIndex={0}
        onClick={(event) => {
          if (event.target === event.currentTarget) seekFromPointer(event);
        }}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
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
        aria-valuenow={Math.round(currentTime)}
        aria-valuetext={formatClock(currentTime)}
      >
        {/* Zero line */}
        <line
          x1={padX}
          y1={height / 2}
          x2={width - padX}
          y2={height / 2}
          stroke="rgba(148,163,184,0.28)"
          strokeDasharray="4 4"
        />

        {/* Inflection start marker */}
        <line
          x1={inflectionX}
          y1={6}
          x2={inflectionX}
          y2={height - 6}
          stroke="#F59E0B"
          strokeWidth="1.5"
          strokeDasharray="3 3"
        />

        {/* Event markers */}
        {objectiveEvents.map((ev, i) => {
          const ex = padX + ((ev.t - clip.startSec) / span) * (width - padX * 2);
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

        <defs>
          <linearGradient id={`${clipPrefix}-blue-area`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.025" />
          </linearGradient>
          <linearGradient id={`${clipPrefix}-red-area`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FB7185" stopOpacity="0.025" />
            <stop offset="100%" stopColor="#FB7185" stopOpacity="0.24" />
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
          stroke="#22D3EE"
          strokeWidth="2.7"
          strokeLinejoin="round"
          clipPath={`url(#${clipPrefix}-blue-lead)`}
          pointerEvents="none"
        />
        <path
          d={pathD}
          fill="none"
          stroke="#FB7185"
          strokeWidth="2.7"
          strokeLinejoin="round"
          clipPath={`url(#${clipPrefix}-red-lead)`}
          pointerEvents="none"
        />

        {/* Playhead */}
        <line x1={cursorX} y1={2} x2={cursorX} y2={height - 2} stroke="#F8FAFC" strokeWidth="2" />
        <circle cx={cursorX} cy={height / 2} r="4" fill="#F8FAFC" />
      </svg>

      <input
        type="range"
        className="timeline-slider"
        min={clip.startSec}
        max={clip.endSec}
        step={0.5}
        value={currentTime}
        onChange={(e) => onSeek(Number(e.target.value))}
        aria-label="Scrub replay time"
      />
      <div className="scrubber-footer mono">Space Play · ←/→ ±5s · J/K Clip · B Break</div>
    </div>
  );
};
