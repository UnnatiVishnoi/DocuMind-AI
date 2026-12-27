import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft, ChevronRight, ZoomIn, ZoomOut, RotateCcw, Download, Search,
  PanelRightClose, PanelRightOpen, FileText, Quote, X,
} from 'lucide-react';
import { getPdfBlob, errorMessage } from '../api.js';
import { EmptyState, ErrorState, LoadingState } from './States.jsx';
import AssistantPanel from './AssistantPanel.jsx';

const ZOOM_STEPS = [75, 100, 125, 150, 175, 200];

export default function PdfReader({
  doc, messages, question, onQuestionChange, onAsk, busy,
  citations, onNavigateCitation, targetPage, onClearTarget,
}) {
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [assistantOpen, setAssistantOpen] = useState(true);
  const [searchHint, setSearchHint] = useState(false);
  const [blobUrl, setBlobUrl] = useState(null);
  const [fileError, setFileError] = useState('');
  const frameRef = useRef(null);

  const maxPage = doc?.pageCount > 0 ? doc.pageCount : null;

  useEffect(() => {
    setPage(1);
    setZoom(100);
    setFileError('');
    setBlobUrl(null);
    if (!doc?.id) return undefined;
    let active = true;
    let createdUrl = null;
    getPdfBlob(doc.id)
      .then((blob) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setBlobUrl(createdUrl);
      })
      .catch((err) => { if (active) setFileError(errorMessage(err)); });
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [doc?.id]);

  useEffect(() => {
    if (targetPage && targetPage > 0) {
      setPage(targetPage);
      setSearchHint(false);
    }
  }, [targetPage, doc?.id]);

  if (!doc) {
    return (
      <EmptyState
        icon={FileText}
        title="No document open"
        message="Upload a PDF or choose one from the document library to read it here."
      />
    );
  }

  const clampPage = (n) => {
    const next = Math.max(1, n);
    return maxPage ? Math.min(maxPage, next) : next;
  };

  const changeZoom = (dir) => {
    const idx = ZOOM_STEPS.indexOf(zoom);
    if (dir > 0) setZoom(ZOOM_STEPS[Math.min(ZOOM_STEPS.length - 1, idx + 1)] || 100);
    else setZoom(ZOOM_STEPS[Math.max(0, idx - 1)] || 100);
  };

  // Chrome/Chromium's built-in PDF viewer honors #page=N&zoom=P on blob URLs.
  // Remounting the iframe on page/zoom change ensures the viewer applies the fragment.
  const viewerSrc = blobUrl ? `${blobUrl}#page=${page}&zoom=${zoom}&toolbar=1&navpanes=0` : null;

  return (
    <div className="reader-layout">
      <section className="reader-main">
        <div className="reader-toolbar" role="toolbar" aria-label="PDF reading controls">
          <div className="reader-toolbar-group">
            <button className="icon-btn" onClick={() => setPage((p) => clampPage(p - 1))} disabled={page <= 1} aria-label="Previous page" title="Previous page">
              <ChevronLeft size={17} />
            </button>
            <label className="page-field">
              <span className="sr-only">Page number</span>
              <input
                type="number"
                min="1"
                max={maxPage || undefined}
                value={page}
                onChange={(e) => setPage(clampPage(Number(e.target.value) || 1))}
                aria-label="Page number"
              />
              <span className="page-total">{maxPage ? ` / ${maxPage}` : ''}</span>
            </label>
            <button className="icon-btn" onClick={() => setPage((p) => clampPage(p + 1))} disabled={maxPage ? page >= maxPage : false} aria-label="Next page" title="Next page">
              <ChevronRight size={17} />
            </button>
          </div>

          <div className="reader-toolbar-divider" />

          <div className="reader-toolbar-group">
            <button className="icon-btn" onClick={() => changeZoom(-1)} aria-label="Zoom out" title="Zoom out"><ZoomOut size={17} /></button>
            <span className="zoom-label">{zoom}%</span>
            <button className="icon-btn" onClick={() => changeZoom(1)} aria-label="Zoom in" title="Zoom in"><ZoomIn size={17} /></button>
            <button className="icon-btn" onClick={() => setZoom(100)} aria-label="Reset zoom" title="Reset zoom"><RotateCcw size={15} /></button>
          </div>

          <div className="reader-toolbar-divider" />

          <div className="reader-toolbar-group">
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setSearchHint((s) => !s);
                frameRef.current?.focus();
              }}
              title="Use your browser's find-in-page inside the PDF"
            >
              <Search size={15} /> Find in PDF
            </button>
            <a className="btn btn-ghost btn-sm" href={blobUrl || '#'} download={doc.fileName}
              aria-disabled={!blobUrl} onClick={(e) => { if (!blobUrl) e.preventDefault(); }}>
              <Download size={15} /> Download
            </a>
          </div>

          <div className="reader-toolbar-spacer" />
          <button
            className={`btn btn-ghost btn-sm ${assistantOpen ? 'is-active' : ''}`}
            onClick={() => setAssistantOpen((o) => !o)}
            aria-expanded={assistantOpen}
          >
            {assistantOpen ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}
            Assistant
          </button>
        </div>

        {searchHint && (
          <div className="reader-hint">
            Use <kbd>⌘/Ctrl + F</kbd> while focused on the PDF to search its text with your browser's PDF viewer.
            <button className="icon-btn" onClick={() => setSearchHint(false)} aria-label="Dismiss hint"><X size={14} /></button>
          </div>
        )}

        {targetPage && (
          <div className="reader-hint citation-hint">
            <Quote size={15} /> Navigated to cited context on page {targetPage}
            <button className="link-btn" onClick={onClearTarget}>Clear</button>
          </div>
        )}

        <div className="pdf-frame-wrap">
          {fileError ? <ErrorState title="Could not load PDF" message={fileError} /> : !viewerSrc
            ? <LoadingState label="Loading PDF…" />
            : (
              <iframe
                key={`${doc.id}-${page}-${zoom}`}
                ref={frameRef}
                className="pdf-frame"
                src={viewerSrc}
                title={`PDF viewer: ${doc.fileName}`}
              />
            )}
        </div>
      </section>

      {assistantOpen && (
        <aside className="reader-assistant">
          <AssistantPanel
            compact
            messages={messages}
            question={question}
            onQuestionChange={onQuestionChange}
            onAsk={onAsk}
            busy={busy}
            selectedDoc={doc}
            citations={citations}
            onNavigateCitation={onNavigateCitation}
          />
        </aside>
      )}
    </div>
  );
}
