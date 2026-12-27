import React from 'react';
import { FileText, Trash2, BookOpen } from 'lucide-react';
import { formatBytes } from './DocumentCard.jsx';
import { EmptyState } from './States.jsx';

export default function DocumentList({ docs, selectedId, onSelect, onDelete, emptyTitle = 'No documents yet', emptyMessage }) {
  if (!docs.length) {
    return <EmptyState icon={FileText} title={emptyTitle} message={emptyMessage} />;
  }
  return (
    <ul className="document-list" role="list">
      {docs.map((doc) => (
        <li key={doc.id} className={`document-row ${doc.id === selectedId ? 'is-selected' : ''}`}>
          <button className="document-row-main" onClick={() => onSelect?.(doc)}>
            <span className="document-row-icon"><FileText size={16} /></span>
            <span className="document-row-text">
              <span className="document-row-title" title={doc.fileName}>{doc.fileName}</span>
              <span className="document-row-sub">
                {doc.pageCount > 0 && <><BookOpen size={11} /> {doc.pageCount}p · </>}
                {doc.chunkCount} chunks · {formatBytes(doc.textLength)}
              </span>
            </span>
          </button>
          <button
            className="icon-btn danger-hover"
            onClick={() => onDelete?.(doc)}
            aria-label={`Delete ${doc.fileName}`}
            title="Delete document"
          >
            <Trash2 size={15} />
          </button>
        </li>
      ))}
    </ul>
  );
}
