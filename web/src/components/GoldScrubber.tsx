import React, { useMemo } from 'react';
import { formatClock, formatGoldShort } from '../data/interpolation';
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
  const width = 640;
  const height = 84;
  const padX = 12;
  const padY = 12;
  const span = Math.max(1, clip.endSec - clip.startSec);

  const { pathD, maxAbs, inflectionX } = useMemo(() => {
    const diffs = clip.frames.map((f) => f.bg - f.rg);
    const maxA = Math.max(2500, ...diffs.map((d) => Math.abs(d)));
    const pts = clip.frames.map((f) => {
      const x = padX + ((f.t - clip.startSec) / span) * (width - padX * 2);
      const diff = f.bg - f.rg;
      const y = height / 2 - (diff / maxA) * (height / 2 - padY);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    const d = pts.length > 0 ? `M ${pts.join(' L ')}` : '';
    const infX = padX + ((clip.inflectionSec - clip.startSec) / span) * (width - padX * 2);
    return { pathD: d, maxAbs: maxA, inflectionX: infX };
  }, [clip.frames, clip.startSec, clip.inflectionSec, span]);

  const cursorX = padX + ((currentTime - clip.startSec) / span) * (width - padX * 2);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const norm = Math.max(0, Math.min(1, (relX - padX) / (width - padX * 2)));
    onSeek(clip.startSec + norm * span);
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
        className="gold-svg"
        onClick={handleSvgClick}
        role="slider"
        aria-label="60-second gold swing timeline scrubber"
        aria-valuemin={clip.startSec}
        aria-valuemax={clip.endSec}
        aria-valuenow={Math.round(currentTime)}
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
        <text x={inflectionX + 4} y={14} fill="#FBBF24" fontSize="9" fontFamily="JetBrains Mono">
          BREAK {formatClock(clip.inflectionSec)}
        </text>

        {/* Event markers */}
        {clip.events.map((ev, i) => {
          const ex = padX + ((ev.t - clip.startSec) / span) * (width - padX * 2);
          const isObj = ev.kind !== 'KILL';
          return (
            <circle
              key={`m-${ev.t}-${i}`}
              cx={ex}
              cy={isObj ? height - 10 : 10}
              r={isObj ? 4.2 : 2.6}
              fill={isObj ? '#FBBF24' : ev.side === 'blue' ? '#38BDF8' : '#FB7185'}
            >
              <title>
                {formatClock(ev.t)} {ev.kind} ({ev.actorName})
              </title>
            </circle>
          );
        })}

        {/* Gold Curve */}
        <path d={pathD} fill="none" stroke="#00AEEF" strokeWidth="2.6" strokeLinejoin="round" />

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
    </div>
  );
};
