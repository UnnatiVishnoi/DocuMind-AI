import React from 'react';
import { Menu, Search, Upload, Sun, Moon, Sparkles, AlertCircle, Command } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.jsx';
import { NAV_ITEMS } from './Sidebar.jsx';

export default function Header({
  screen, query, onQueryChange, onSearchSubmit, onOpenMobile,
  onUpload, health,
}) {
  const { theme, toggleTheme } = useTheme();
  const current = NAV_ITEMS.find((item) => item.id === screen)?.label || 'Workspace';
  const geminiOn = Boolean(health?.geminiConfigured);

  return (
    <header className="app-header">
      <div className="header-left">
        <button className="icon-btn mobile-menu" onClick={onOpenMobile} aria-label="Open navigation">
          <Menu size={20} />
        </button>
        <div className="header-heading">
          <div className="eyebrow">DOCUMIND AI / {current.toUpperCase()}</div>
          <h1>{current}</h1>
        </div>
      </div>

      <form
        className="command-bar"
        role="search"
        onSubmit={(e) => { e.preventDefault(); onSearchSubmit(); }}
      >
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search documents…"
          aria-label="Search documents"
        />
        <kbd><Command size={11} /> K</kbd>
      </form>

      <div className="header-actions">
        <span className={`status-pill ${geminiOn ? 'is-ok' : 'is-warn'}`} title={
          geminiOn ? 'Gemini API key configured' : 'GEMINI_API_KEY not set — extractive excerpts mode'
        }>
          {geminiOn ? <Sparkles size={14} /> : <AlertCircle size={14} />}
          {geminiOn ? 'Gemini Active' : 'Extractive Mode'}
        </span>
        <button className="icon-btn" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <button className="btn btn-primary btn-sm header-upload" onClick={onUpload}>
          <Upload size={15} /> Upload
        </button>
      </div>
    </header>
  );
}
