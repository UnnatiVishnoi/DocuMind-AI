import React from 'react';
import { FileText, Layers, Trash2, Calendar, BookOpen } from 'lucide-react';

export function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}

export default function DocumentCard({ doc, selected = false, onOpen, onRead, onDelete }) {
  return (
    <article className={`doc-card ${selected ? 'is-selected' : ''}`}>
      <button className="doc-card-main" onClick={() => onOpen?.(doc)} aria-label={`Ask about ${doc.fileName}`}>
        <span className="doc-card-icon"><FileText size={20} /></span>
        <span className="doc-card-info">
          <span className="doc-card-title" title={doc.fileName}>{doc.fileName}</span>
          <span className="doc-card-date"><Calendar size={12} /> {formatDate(doc.createdAt)}</span>
        </span>
      </button>
      <div className="doc-card-meta">
        <span><Layers size={13} /> {doc.chunkCount} chunks</span>
        {doc.pageCount > 0 && <span><BookOpen size={13} /> {doc.pageCount} {doc.pageCount === 1 ? 'page' : 'pages'}</span>}
        <span>{formatBytes(doc.textLength)} text</span>
      </div>
      <div className="doc-card-actions">
        <button className="btn btn-secondary btn-sm" onClick={() => onRead?.(doc)}>Open reader</button>
        <button className="icon-btn danger-hover" onClick={() => onDelete?.(doc)} aria-label={`Delete ${doc.fileName}`} title="Delete document">
          <Trash2 size={15} />
        </button>
      </div>
    </article>
  );
}
