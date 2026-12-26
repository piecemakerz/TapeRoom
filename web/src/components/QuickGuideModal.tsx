import React, { useEffect } from 'react';
import type { WorkspaceView } from '../lib/urlState';

interface QuickGuideModalProps {
  open: boolean;
  teamCount?: number;
  onClose: () => void;
  onSelectView: (view: WorkspaceView) => void;
}

export const QuickGuideModal: React.FC<QuickGuideModalProps> = ({
  open,
  teamCount,
  onClose,
  onSelectView,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="guide-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-guide-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="guide-dialog">
        <div className="guide-head">
          <div>
            <span className="eyebrow mono accent">QUICK GUIDE</span>
            <h2 id="quick-guide-title">How to use TapeRoom in 3 steps</h2>
          </div>
          <button type="button" className="btn-link guide-close" aria-label="Close quick guide" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="guide-steps">
          <button
            type="button"
            className="guide-step-row"
            onClick={() => {
              onSelectView('brief');
              onClose();
            }}
          >
            <span className="lobby-step-num mono">01</span>
            <div>
              <strong>Watch the 60s Replay</strong>
              <p>
                Scrub the gold curve or click timeline beats (<code>Setup −15s</code>, <code>Break</code>, <code>Flip</code>) to see who arrived late before the objective fell. Hover any player in the 5v5 rosters below the map to inspect their distance to the pit.
              </p>
            </div>
          </button>

          <button
            type="button"
            className="guide-step-row"
            onClick={() => {
              onSelectView('planner');
              onClose();
            }}
          >
            <span className="lobby-step-num mono">02</span>
            <div>
              <strong>Plan the Fearless Draft (Bo3 / Bo5)</strong>
              <p>
                Pick the game number (<code>G1–G5</code>) and click champions picked earlier in the series. TapeRoom updates priority target bans and highlights enemy roles running low on proven picks.
              </p>
            </div>
          </button>

          <button
            type="button"
            className="guide-step-row"
            onClick={() => {
              onSelectView('season');
              onClose();
            }}
          >
            <span className="lobby-step-num mono">03</span>
            <div>
              <strong>Scout Any Team&apos;s Season Profile</strong>
              <p>
                Use the top <code>Scouting</code> dropdown to switch across {teamCount ? `${teamCount} pro teams` : 'all profiled teams'} and view their 6-zone 14m+ season break map, Blue/Red side splits, and recurring macro weaknesses.
              </p>
            </div>
          </button>
        </div>

        <div className="guide-shortcuts">
          <span className="eyebrow mono">REPLAY SHORTCUTS</span>
          <div className="shortcut-pills mono">
            <span><kbd>Space</kbd> Play / Pause</span>
            <span><kbd>←</kbd><kbd>→</kbd> Step ±5s</span>
            <span><kbd>B</kbd> Jump to Break</span>
            <span><kbd>J</kbd><kbd>K</kbd> Switch clip</span>
          </div>
        </div>

        <div className="guide-foot">
          <button type="button" className="btn-primary" onClick={onClose}>
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
