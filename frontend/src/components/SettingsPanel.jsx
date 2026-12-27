import React from 'react';
import { Palette, Type, Cpu, ShieldCheck, Info, Sun, Moon, LogIn, LogOut } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.jsx';

export default function SettingsPanel({ health, documentCount = 0, user, onAuth, onSignOut }) {
  const { theme, setTheme, serifHeadings, setSerifHeadings } = useTheme();

  return (
    <div className="settings-grid">
      <section className="panel-card">
        <div className="panel-card-head"><Palette size={18} /><h2>Appearance</h2></div>
        <p className="panel-card-desc">Your preference is saved locally in this browser and persists across refreshes.</p>
        <div className="setting-row">
          <div>
            <strong>Color theme</strong>
            <p>Choose between the light workspace and the dark workspace.</p>
          </div>
          <div className="segmented" role="group" aria-label="Color theme">
            <button className={theme === 'light' ? 'is-active' : ''} onClick={() => setTheme('light')}>
              <Sun size={15} /> Light
            </button>
            <button className={theme === 'dark' ? 'is-active' : ''} onClick={() => setTheme('dark')}>
              <Moon size={15} /> Dark
            </button>
          </div>
        </div>
        <div className="setting-row">
          <div>
            <strong>Newsreader serif headings</strong>
            <p>Use editorial serif typography for headings while keeping Inter for body text.</p>
          </div>
          <label className="switch">
            <input type="checkbox" checked={serifHeadings} onChange={(e) => setSerifHeadings(e.target.checked)} />
            <span className="switch-track" aria-hidden="true" />
          </label>
        </div>
      </section>

      <section className="panel-card">
        <div className="panel-card-head"><Cpu size={18} /><h2>Engine status</h2></div>
        <div className="setting-row">
          <div>
            <strong>Answer engine</strong>
            <p>{health?.geminiConfigured
              ? 'Gemini API key is configured. Answers are generated from retrieved chunks.'
              : 'GEMINI_API_KEY is not set. Answers fall back to labeled extractive excerpts.'}</p>
          </div>
          <span className={`status-pill ${health?.geminiConfigured ? 'is-ok' : 'is-warn'}`}>
            {health?.geminiConfigured ? 'Gemini Active' : 'Extractive'}
          </span>
        </div>
        <div className="setting-row">
          <div>
            <strong>Database</strong>
            <p>JPA persistence with file-backed H2 by default; MySQL can be configured via DATABASE_URL.</p>
          </div>
          <span className="status-pill is-ok">{documentCount} documents</span>
        </div>
      </section>

      <section className="panel-card">
        <div className="panel-card-head"><ShieldCheck size={18} /><h2>Account</h2></div>
        {user ? (
          <div className="setting-row">
            <div>
              <strong>{user.name || 'Signed in'}</strong>
              <p>{user.email}</p>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={onSignOut}><LogOut size={15} /> Sign out</button>
          </div>
        ) : (
          <div className="setting-row">
            <div>
              <strong>Not signed in</strong>
              <p>Sign up or sign in using the existing user endpoints.</p>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={onAuth}><LogIn size={15} /> Sign in</button>
          </div>
        )}
        <p className="honest-note"><Info size={14} /> Passwords use BCrypt, sessions are opaque 7-day bearer tokens, and documents are scoped to their owner. Email verification, rate limiting, and password reset are not implemented yet.</p>
      </section>
    </div>
  );
}
