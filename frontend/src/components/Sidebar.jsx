import React from 'react';
import {
  LayoutDashboard, Library, FileText, MessageSquareText, Search, Settings,
  Sparkles, Plus, Sun, Moon, ShieldCheck, LogIn, LogOut, X,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext.jsx';
import DocumentList from './DocumentList.jsx';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'library', label: 'Document Library', icon: Library },
  { id: 'reader', label: 'PDF Reader', icon: FileText },
  { id: 'assistant', label: 'AI Assistant', icon: MessageSquareText },
  { id: 'search', label: 'Search & Recent', icon: Search },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function Sidebar({
  activeScreen, onNavigate, docs, selectedDocId, onSelectDoc,
  onDeleteDoc, onUpload, user, onAuth, onSignOut, mobileOpen, onCloseMobile,
}) {
  const { theme, toggleTheme } = useTheme();

  return (
    <>
      {mobileOpen && <div className="sidebar-scrim" onClick={onCloseMobile} aria-hidden="true" />}
      <aside className={`sidebar ${mobileOpen ? 'is-open' : ''}`} aria-label="Primary navigation">
        <div className="sidebar-top">
          <button className="brand" onClick={() => onNavigate('dashboard')}>
            <span className="brand-mark"><Sparkles size={20} /></span>
            <span className="brand-copy">
              <span className="brand-name">DocuMind <span>AI</span></span>
              <span className="brand-sub">Document Intelligence</span>
            </span>
          </button>
          <button className="icon-btn sidebar-close" onClick={onCloseMobile} aria-label="Close navigation">
            <X size={18} />
          </button>
        </div>

        <button className="btn btn-primary btn-block" onClick={onUpload}>
          <Plus size={17} /> Upload PDF
        </button>

        <nav className="nav-list" aria-label="Screens">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`nav-item ${activeScreen === id ? 'is-active' : ''}`}
              onClick={() => onNavigate(id)}
              aria-current={activeScreen === id ? 'page' : undefined}
            >
              <Icon size={17} />
              <span>{label}</span>
              {id === 'library' && docs.length > 0 && <span className="nav-count">{docs.length}</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-section">
          <div className="sidebar-label">Recent Documents</div>
          <div className="sidebar-docs">
            <DocumentList
              docs={docs.slice(0, 5)}
              selectedId={selectedDocId}
              onSelect={(doc) => { onSelectDoc(doc.id); onNavigate('reader'); onCloseMobile(); }}
              onDelete={onDeleteDoc}
            />
          </div>
        </div>

        <div className="sidebar-footer">
          <div className="sidebar-footer-actions">
            <button className="btn btn-ghost btn-sm" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              {theme === 'dark' ? 'Light' : 'Dark'}
            </button>
            {user ? (
              <button className="btn btn-ghost btn-sm" onClick={onSignOut}>
                <LogOut size={15} /> Sign out
              </button>
            ) : (
              <button className="btn btn-ghost btn-sm" onClick={onAuth}>
                <LogIn size={15} /> Sign in
              </button>
            )}
          </div>
          {user && (
            <div className="account-pill" title={user.email}>
              <ShieldCheck size={14} /> <span>{user.email}</span>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
