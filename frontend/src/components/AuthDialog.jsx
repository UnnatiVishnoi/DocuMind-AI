import React, { useState } from 'react';
import { X, LogIn, UserPlus, Info } from 'lucide-react';
import { login, signup, errorMessage } from '../api.js';

export default function AuthDialog({ open, onClose, onAuthenticated, dismissible = true }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = mode === 'signup' ? await signup(form) : await login(form);
      onAuthenticated(result);
      setForm({ name: '', email: '', password: '' });
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={dismissible ? onClose : undefined}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="auth-title" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="modal-title">
            <span className="modal-icon">{mode === 'login' ? <LogIn size={18} /> : <UserPlus size={18} />}</span>
            <h2 id="auth-title">{mode === 'login' ? 'Sign in to DocuMind AI' : 'Create your DocuMind AI account'}</h2>
          </div>
          {dismissible && <button className="icon-btn" onClick={onClose} aria-label="Close dialog"><X size={18} /></button>}
        </div>
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'is-active' : ''}
            onClick={() => { setMode('login'); setError(''); }}>Sign in</button>
          <button role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'is-active' : ''}
            onClick={() => { setMode('signup'); setError(''); }}>Sign up</button>
        </div>
        <form className="stack-form" onSubmit={submit}>
          {mode === 'signup' && (
            <label>Name
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
          )}
          <label>Email
            <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </label>
          <label>Password
            <input required type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </label>
          {error && <div className="inline-error">{error}</div>}
          <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Register'}
          </button>
        </form>
        <p className="honest-note"><Info size={14} /> Passwords are hashed with BCrypt and each user's documents are private to their account. Session tokens are stored in this browser tab only; no email verification, rate limiting, or password reset is implemented yet.</p>
      </div>
    </div>
  );
}
