import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FileText, Layers, BookOpen, Sparkles, Upload, MessageSquareText,
  Clock, Search, ArrowRight, Quote,
} from 'lucide-react';
import {
  askQuestion, clearToken, clearSessionUser, deleteDocument, errorMessage, getHealth,
  getSessionUser, getToken, listDocuments, login, logout, setSessionUser, setToken,
  signup, uploadDocument,
} from './api.js';
import { useToast } from './context/ToastContext.jsx';
import Sidebar from './components/Sidebar.jsx';
import Header from './components/Header.jsx';
import UploadDialog from './components/UploadDialog.jsx';
import AuthDialog from './components/AuthDialog.jsx';
import DocumentCard, { formatBytes, formatDate } from './components/DocumentCard.jsx';
import DocumentList from './components/DocumentList.jsx';
import CitationViewer from './components/CitationViewer.jsx';
import AssistantPanel from './components/AssistantPanel.jsx';
import PdfReader from './components/PdfReader.jsx';
import SettingsPanel from './components/SettingsPanel.jsx';
import { EmptyState, ErrorState, LoadingState } from './components/States.jsx';

export default function App() {
  const { notify } = useToast();
  const [screen, setScreen] = useState('dashboard');
  const [health, setHealth] = useState(null);
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [selectedDocId, setSelectedDocId] = useState(null);
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState([]);
  const [lastCitations, setLastCitations] = useState([]);
  const [question, setQuestion] = useState('');
  const [busyAsk, setBusyAsk] = useState(false);
  const [busyUpload, setBusyUpload] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [token, setAuthToken] = useState(getToken);
  const [user, setUser] = useState(getSessionUser);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [readerTargetPage, setReaderTargetPage] = useState(null);

  const endSession = useCallback(() => {
    setAuthToken('');
    setUser(null);
    setDocs([]);
    setHealth(null);
    setMessages([]);
    setLastCitations([]);
    setSelectedDocId(null);
    clearToken();
    clearSessionUser();
  }, []);

  const refresh = useCallback(async () => {
    if (!getToken()) { setLoading(false); return; }
    try {
      const [h, d] = await Promise.all([getHealth(), listDocuments()]);
      setHealth(h);
      setDocs(d);
      setSelectedDocId((prev) => (prev && d.some((x) => x.id === prev) ? prev : d[0]?.id ?? null));
      setLoadError('');
    } catch (err) {
      if (err?.response?.status === 401) {
        endSession();
      } else {
        setLoadError(errorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  }, [endSession]);

  useEffect(() => { refresh(); }, [refresh]);

  const handleAuthenticated = async (result) => {
    setToken(result.token);
    const profile = { id: result.id, name: result.name, email: result.email };
    setSessionUser(profile);
    setUser(profile);
    setAuthToken(result.token);
    setAuthOpen(false);
    setLoading(true);
    notify(`Signed in as ${result.email}`, 'success');
    await refresh();
  };

  const handleSignOut = async () => {
    try { await logout(); } catch { /* revoke locally regardless */ }
    endSession();
    notify('Signed out.', 'info');
  };

  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setScreen('search');
        document.querySelector('.command-bar input')?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const selectedDoc = useMemo(() => docs.find((d) => d.id === selectedDocId) || null, [docs, selectedDocId]);
  const filteredDocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? docs.filter((d) => d.fileName.toLowerCase().includes(q)) : docs;
  }, [docs, query]);
  const totals = useMemo(() => ({
    chunks: docs.reduce((s, d) => s + (d.chunkCount || 0), 0),
    chars: docs.reduce((s, d) => s + (d.textLength || 0), 0),
    pages: docs.reduce((s, d) => s + (d.pageCount || 0), 0),
  }), [docs]);

  const handleUpload = async (file) => {
    setBusyUpload(true);
    try {
      const doc = await uploadDocument(file);
      await refresh();
      setSelectedDocId(doc.id);
      setMessages([]);
      setLastCitations([]);
      setReaderTargetPage(null);
      setScreen('reader');
      notify(`Indexed "${doc.fileName}" (${doc.chunkCount} chunks).`, 'success');
      return true;
    } catch (err) {
      notify(`Upload failed: ${errorMessage(err)}`, 'error');
      return false;
    } finally {
      setBusyUpload(false);
    }
  };

  const handleDelete = async (doc) => {
    if (!window.confirm(`Delete "${doc.fileName}" and its extracted index?`)) return;
    try {
      await deleteDocument(doc.id);
      if (selectedDocId === doc.id) {
        setMessages([]);
        setLastCitations([]);
      }
      await refresh();
      notify('Document deleted.', 'success');
    } catch (err) {
      notify(`Delete failed: ${errorMessage(err)}`, 'error');
    }
  };

  const handleAsk = async (text) => {
    const q = (text ?? question).trim();
    if (!q || busyAsk) return;
    setQuestion('');
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setBusyAsk(true);
    try {
      const result = await askQuestion(q, selectedDocId);
      const answer = typeof result.answer === 'string' && result.answer.trim()
        ? result.answer
        : 'No answer text was returned. See the source citations below.';
      setMessages((prev) => [...prev, {
        role: 'assistant',
        text: answer,
        mode: result.mode || 'none',
        documentId: result.documentId,
        fileName: result.fileName,
        citations: result.citations || [],
      }]);
      setLastCitations(result.citations || []);
    } catch (err) {
      if (err?.response?.status === 401) { endSession(); return; }
      setMessages((prev) => [...prev, { role: 'assistant', text: `Error: ${errorMessage(err)}`, mode: 'error' }]);
    } finally {
      setBusyAsk(false);
    }
  };

  const navigateCitation = (citation) => {
    if (!citation?.documentId) return;
    setSelectedDocId(citation.documentId);
    setReaderTargetPage(citation.page || null);
    setScreen('reader');
    setMobileOpen(false);
  };

  const openDocument = (doc, target = 'assistant') => {
    setSelectedDocId(doc.id);
    setMessages([]);
    setLastCitations([]);
    setReaderTargetPage(null);
    setScreen(target);
    setMobileOpen(false);
  };

  if (!token) {
    return (
      <div className="gate-screen">
        <div className="gate-card">
          <span className="brand-mark"><Sparkles size={22} /></span>
          <div className="eyebrow">DOCUMIND AI</div>
          <h2>Your private document workspace</h2>
          <p>Sign in or create an account to upload PDFs, read them, and ask cited questions. Documents are private to your account.</p>
        </div>
        <AuthDialog open dismissible={false} onAuthenticated={handleAuthenticated} />
      </div>
    );
  }
  if (loading) return <LoadingState label="Connecting to DocuMind AI…" />;
  if (loadError) return <ErrorState title="Backend unavailable" message={loadError} onRetry={refresh} />;

  return (
    <div className="app-shell">
      <Sidebar
        activeScreen={screen}
        onNavigate={(id) => { setScreen(id); setMobileOpen(false); }}
        docs={docs}
        selectedDocId={selectedDocId}
        onSelectDoc={(id) => setSelectedDocId(id)}
        onDeleteDoc={handleDelete}
        onUpload={() => setUploadOpen(true)}
        user={user}
        onAuth={() => setAuthOpen(true)}
        onSignOut={handleSignOut}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="app-content">
        <Header
          screen={screen}
          query={query}
          onQueryChange={setQuery}
          onSearchSubmit={() => setScreen('search')}
          onOpenMobile={() => setMobileOpen(true)}
          onUpload={() => setUploadOpen(true)}
          health={health}
        />

        <main className="app-main">
          {screen === 'dashboard' && (
            <div className="screen-stack">
              <section className="hero-card">
                <div>
                  <div className="eyebrow">DOCUMENT INTELLIGENCE WORKSPACE</div>
                  <h2>Turn your PDFs into cited answers.</h2>
                  <p>Upload a document, read it in the built-in viewer, and ask grounded questions backed by exact source passages.</p>
                  <div className="hero-actions">
                    <button className="btn btn-primary" onClick={() => setUploadOpen(true)}><Upload size={16} /> Upload PDF</button>
                    <button className="btn btn-secondary" onClick={() => setScreen('reader')} disabled={!selectedDoc}>
                      Open reader <ArrowRight size={16} />
                    </button>
                  </div>
                </div>
                <div className="hero-illustration" aria-hidden="true">
                  <div className="hero-sheet"><FileText size={28} /></div>
                  <div className="hero-badge"><Sparkles size={16} /> {health?.geminiConfigured ? 'Gemini grounded' : 'Excerpt retrieval'}</div>
                </div>
              </section>

              <section className="stats-grid" aria-label="Workspace statistics">
                <div className="stat-card">
                  <div className="stat-icon"><FileText size={18} /></div>
                  <div className="stat-label">Documents</div>
                  <div className="stat-value">{docs.length}</div>
                  <div className="stat-foot">Indexed in database</div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon"><BookOpen size={18} /></div>
                  <div className="stat-label">Pages</div>
                  <div className="stat-value">{totals.pages}</div>
                  <div className="stat-foot">Across all PDFs</div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon"><Layers size={18} /></div>
                  <div className="stat-label">Searchable Chunks</div>
                  <div className="stat-value">{totals.chunks}</div>
                  <div className="stat-foot">500-character lexical vectors</div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon"><Quote size={18} /></div>
                  <div className="stat-label">Last Answer Sources</div>
                  <div className="stat-value">{lastCitations.length}</div>
                  <div className="stat-foot">Verified citations</div>
                </div>
              </section>

              <div className="dashboard-grid">
                <section className="panel-card">
                  <div className="panel-card-head">
                    <Clock size={18} /><h2>Recent documents</h2>
                    <button className="link-btn push-right" onClick={() => setScreen('library')}>View all <ArrowRight size={14} /></button>
                  </div>
                  <DocumentList
                    docs={docs.slice(0, 6)}
                    selectedId={selectedDocId}
                    onSelect={(d) => openDocument(d, 'reader')}
                    onDelete={handleDelete}
                    emptyTitle="No documents yet"
                    emptyMessage="Upload a text-based PDF to start building your workspace."
                  />
                </section>

                <section className="panel-card">
                  <div className="panel-card-head">
                    <MessageSquareText size={18} /><h2>Ask your workspace</h2>
                    <button className="link-btn push-right" onClick={() => setScreen('assistant')}>Full assistant <ArrowRight size={14} /></button>
                  </div>
                  <AssistantPanel
                    compact
                    messages={messages.slice(-4)}
                    question={question}
                    onQuestionChange={setQuestion}
                    onAsk={() => handleAsk()}
                    busy={busyAsk}
                    selectedDoc={selectedDoc}
                    citations={lastCitations}
                    onNavigateCitation={navigateCitation}
                  />
                </section>
              </div>

              {lastCitations.length > 0 && (
                <section className="panel-card">
                  <div className="panel-card-head"><Quote size={18} /><h2>Latest source citations</h2></div>
                  <CitationViewer citations={lastCitations} onNavigate={navigateCitation} />
                </section>
              )}
            </div>
          )}

          {screen === 'library' && (
            <div className="screen-stack">
              <section className="panel-card">
                <div className="panel-card-head">
                  <FileText size={18} /><h2>Document library</h2>
                  <span className="chip push-right">{filteredDocs.length} of {docs.length} documents</span>
                </div>
                {filteredDocs.length === 0 ? (
                  <EmptyState
                    icon={FileText}
                    title={docs.length ? 'No matching documents' : 'Your library is empty'}
                    message={docs.length ? 'Try a different filename search.' : 'Upload a PDF to see it here.'}
                    action={!docs.length && <button className="btn btn-primary" onClick={() => setUploadOpen(true)}><Upload size={16} /> Upload PDF</button>}
                  />
                ) : (
                  <div className="doc-grid">
                    {filteredDocs.map((doc) => (
                      <DocumentCard
                        key={doc.id}
                        doc={doc}
                        selected={doc.id === selectedDocId}
                        onOpen={(d) => openDocument(d, 'assistant')}
                        onRead={(d) => openDocument(d, 'reader')}
                        onDelete={handleDelete}
                      />
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {screen === 'reader' && (
            <PdfReader
              doc={selectedDoc}
              messages={messages}
              question={question}
              onQuestionChange={setQuestion}
              onAsk={() => handleAsk()}
              busy={busyAsk}
              citations={lastCitations}
              onNavigateCitation={navigateCitation}
              targetPage={readerTargetPage}
              onClearTarget={() => setReaderTargetPage(null)}
            />
          )}

          {screen === 'assistant' && (
            <div className="assistant-screen">
              <AssistantPanel
                messages={messages}
                question={question}
                onQuestionChange={setQuestion}
                onAsk={() => handleAsk()}
                busy={busyAsk}
                selectedDoc={selectedDoc}
                citations={lastCitations}
                onNavigateCitation={navigateCitation}
              />
              <aside className="panel-card">
                <div className="panel-card-head"><Quote size={18} /><h2>Source citations</h2></div>
                <CitationViewer citations={lastCitations} onNavigate={navigateCitation} />
                <div className="panel-card-foot">
                  <strong>Retrieval</strong>
                  <p>Word-frequency vectors with cosine similarity; top chunks are passed to the answer engine as grounded context.</p>
                  {selectedDoc && <p className="muted">Active: {selectedDoc.fileName} · {formatBytes(selectedDoc.textLength)} extracted · added {formatDate(selectedDoc.createdAt)}</p>}
                </div>
              </aside>
            </div>
          )}

          {screen === 'search' && (
            <div className="screen-stack">
              <section className="panel-card">
                <div className="panel-card-head"><Search size={18} /><h2>Search &amp; recent documents</h2></div>
                <div className="search-field">
                  <Search size={17} />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filter documents by filename…"
                    aria-label="Filter documents by filename"
                  />
                  {query && <button className="link-btn" onClick={() => setQuery('')}>Clear</button>}
                </div>
                <p className="muted small">Filename search uses indexed document metadata. To search inside a PDF, open it in the reader and use Find in PDF.</p>
                <DocumentList
                  docs={filteredDocs}
                  selectedId={selectedDocId}
                  onSelect={(d) => openDocument(d, 'reader')}
                  onDelete={handleDelete}
                  emptyTitle="No matching documents"
                  emptyMessage={docs.length ? 'No filename matches your query.' : 'Upload a PDF to get started.'}
                />
              </section>
            </div>
          )}

          {screen === 'settings' && (
            <SettingsPanel health={health} documentCount={docs.length} user={user} onAuth={() => setAuthOpen(true)} onSignOut={handleSignOut} />
          )}
        </main>
      </div>

      <UploadDialog
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUpload={handleUpload}
        uploading={busyUpload}
      />
      <AuthDialog
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  );
}
