import React, { useRef, useState } from 'react';
import { FileUp, X, UploadCloud, AlertCircle } from 'lucide-react';

export default function UploadDialog({ open, onClose, onUpload, uploading }) {
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  if (!open) return null;

  const pick = (candidate) => {
    setError('');
    if (!candidate) return;
    if (!candidate.name.toLowerCase().endsWith('.pdf')) {
      setError('Only PDF files are supported.');
      setFile(null);
      return;
    }
    setFile(candidate);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!file) {
      setError('Choose a PDF file first.');
      return;
    }
    const ok = await onUpload(file);
    if (ok) {
      setFile(null);
      setError('');
      onClose();
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="upload-title" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="modal-title"><span className="modal-icon"><FileUp size={18} /></span><h2 id="upload-title">Upload PDF</h2></div>
          <button className="icon-btn" onClick={onClose} aria-label="Close dialog"><X size={18} /></button>
        </div>
        <form onSubmit={submit}>
          <div
            className={`upload-drop ${dragging ? 'is-dragging' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files?.[0]); }}
            onClick={() => inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click(); } }}
          >
            <UploadCloud size={32} />
            <strong>Drop a PDF here or click to browse</strong>
            <span>Text-based PDFs · up to 25 MB · extracted with Apache PDFBox</span>
            <input ref={inputRef} type="file" accept="application/pdf,.pdf"
              className="sr-only" aria-label="Choose PDF file"
              onChange={(e) => pick(e.target.files?.[0])} />
          </div>
          {file && (
            <div className="selected-file">
              <FileUp size={16} /> <span title={file.name}>{file.name}</span>
              <span className="muted">{(file.size / 1024).toFixed(1)} KB</span>
            </div>
          )}
          {error && <div className="inline-error"><AlertCircle size={15} /> {error}</div>}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={uploading || !file}>
              {uploading ? 'Indexing…' : 'Upload & index'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
