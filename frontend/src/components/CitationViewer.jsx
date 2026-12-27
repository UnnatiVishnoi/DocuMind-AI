import React from 'react';
import { BookOpen, Quote, ArrowUpRight } from 'lucide-react';
import { EmptyState } from './States.jsx';

export default function CitationViewer({ citations = [], onNavigate, compact = false }) {
  if (!citations.length) {
    return (
      <EmptyState
        icon={Quote}
        title="No citations yet"
        message="Ask a question to see the exact document passages used to ground the answer."
      />
    );
  }

  return (
    <div className={`citation-list ${compact ? 'is-compact' : ''}`}>
      {citations.map((c, idx) => (
        <article key={`${c.documentId}-${c.chunkIndex}-${idx}`} className="citation-card">
          <div className="citation-card-head">
            <div className="citation-source" title={c.fileName}>
              <BookOpen size={14} />
              <span>{c.fileName}</span>
            </div>
            <span className="citation-score">{(c.score * 100).toFixed(1)}% match</span>
          </div>
          <div className="citation-meter" aria-hidden="true">
            <div style={{ width: `${Math.min(100, c.score * 400)}%` }} />
          </div>
          <p className="citation-excerpt">{c.excerpt}</p>
          <div className="citation-card-foot">
            <span>Chunk {c.chunkIndex + 1}{c.page ? ` · Page ${c.page}` : ''}</span>
            {onNavigate && (
              <button className="link-btn" onClick={() => onNavigate(c)}>
                Open context <ArrowUpRight size={13} />
              </button>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
