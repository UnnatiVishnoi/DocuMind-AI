import React, { useEffect, useRef } from 'react';
import { Send, Sparkles, MessageSquareText, Quote } from 'lucide-react';
import MarkdownContent from './MarkdownContent.jsx';
import CitationViewer from './CitationViewer.jsx';
import { EmptyState, Spinner } from './States.jsx';

const SUGGESTIONS = [
  'Summarize the key points of this document.',
  'What are the main dates, numbers, or deadlines?',
  'List the skills, technologies, or requirements mentioned.',
];

export default function AssistantPanel({
  messages, question, onQuestionChange, onAsk, busy, selectedDoc,
  citations, onNavigateCitation, compact = false,
}) {
  const endRef = useRef(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, busy]);

  return (
    <div className={`assistant ${compact ? 'is-compact' : ''}`}>
      <div className="assistant-head">
        <div className="panel-title"><MessageSquareText size={17} /> AI Assistant</div>
        <span className="chip">{selectedDoc ? selectedDoc.fileName : 'All documents'}</span>
      </div>

      <div className="assistant-messages">
        {messages.length === 0 && (
          <EmptyState
            icon={Sparkles}
            title="Ask your documents"
            message="Questions are answered from the highest-scoring PDF chunks with source citations."
            action={
              <div className="suggestions">
                {SUGGESTIONS.map((s) => (
                  <button key={s} className="suggestion" onClick={() => onAsk(s)}>{s}</button>
                ))}
              </div>
            }
          />
        )}
        {messages.map((m, i) => (
          <div key={i} className={`msg ${m.role}`}>
            <div className="msg-avatar">{m.role === 'user' ? 'You' : 'DM'}</div>
            <div className="msg-body">
              <div className="msg-label">{m.role === 'user' ? 'Question' : 'DocuMind AI'}</div>
              {m.role === 'assistant' ? (
                <div className="msg-text"><MarkdownContent>{m.text}</MarkdownContent></div>
              ) : (
                <div className="msg-text">{m.text}</div>
              )}
              {m.role === 'assistant' && m.mode && (
                <div className="msg-badges">
                  <span className={`badge ${m.mode === 'gemini' ? 'badge-ok' : m.mode === 'extractive' ? 'badge-muted' : ''}`}>
                    {m.mode === 'gemini' ? 'Gemini answer' : m.mode === 'extractive' ? 'Extractive excerpts' : 'No match'}
                  </span>
                  {m.fileName && <span className="badge">{m.fileName}</span>}
                  {m.citations?.length > 0 && <span className="badge">{m.citations.length} citations</span>}
                </div>
              )}
              {m.role === 'assistant' && m.citations?.length > 0 && onNavigateCitation && (
                <div className="msg-citations">
                  {m.citations.map((c, idx) => (
                    <button key={idx} className="citation-jump" onClick={() => onNavigateCitation(c)}>
                      <Quote size={12} /> {c.page ? `Page ${c.page}` : `Chunk ${c.chunkIndex + 1}`} · {(c.score * 100).toFixed(1)}%
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
        {busy && (
          <div className="msg assistant">
            <div className="msg-avatar">DM</div>
            <div className="msg-body"><div className="typing"><Spinner size={14} /> Retrieving relevant chunks…</div></div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form className="composer" onSubmit={(e) => { e.preventDefault(); onAsk(); }}>
        <input
          value={question}
          onChange={(e) => onQuestionChange(e.target.value)}
          placeholder={messages.length ? 'Ask a follow-up…' : 'Ask a question about your PDF…'}
          disabled={busy}
          aria-label="Question for AI assistant"
        />
        <button className="btn btn-primary" type="submit" disabled={busy || !question.trim()}>
          <Send size={16} /> Ask
        </button>
      </form>

      {!compact && citations.length > 0 && (
        <div className="assistant-citations">
          <div className="assistant-citations-title">Latest sources</div>
          <CitationViewer citations={citations} onNavigate={onNavigateCitation} compact />
        </div>
      )}
    </div>
  );
}
