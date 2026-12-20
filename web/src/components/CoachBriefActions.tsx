import React, { useState } from 'react';
import type { CoachBrief } from '../lib/coachBrief';

interface CoachBriefActionsProps {
  brief: CoachBrief;
}

export const CoachBriefActions: React.FC<CoachBriefActionsProps> = ({ brief }) => {
  const [status, setStatus] = useState('');
  const [showFallback, setShowFallback] = useState(false);

  const copyBrief = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable');
      await navigator.clipboard.writeText(brief.markdown);
      setShowFallback(false);
      setStatus('Coach brief copied as Markdown.');
    } catch {
      setShowFallback(true);
      setStatus('Clipboard unavailable — select the Markdown below and copy it manually.');
    }
  };

  return (
    <div className="coach-brief-actions">
      <button type="button" className="btn-ghost" onClick={copyBrief}>
        Copy Coach Brief
      </button>
      <button type="button" className="btn-ghost" onClick={() => window.print()}>
        Print Brief
      </button>
      {status && <span className="coach-brief-status" role="status">{status}</span>}
      {showFallback && (
        <textarea
          className="brief-markdown-fallback"
          value={brief.markdown}
          readOnly
          aria-label="Coach brief Markdown to copy"
          onFocus={(event) => event.currentTarget.select()}
        />
      )}
      <article className="coach-brief-print">
        <h1>TapeRoom Coach Brief</h1>
        <p><strong>Opponent:</strong> {brief.opponentName}</p>
        <p><strong>Evidence:</strong> {brief.evidence}</p>
        {brief.sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            <ul>
              {section.lines.map((line, index) => <li key={`${section.heading}-${index}`}>{line}</li>)}
            </ul>
          </section>
        ))}
      </article>
    </div>
  );
};