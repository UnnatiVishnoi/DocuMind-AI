import React from 'react';
import { AlertTriangle, Inbox, Loader2 } from 'lucide-react';

export function Spinner({ size = 16 }) {
  return <Loader2 size={size} className="spin" aria-hidden="true" />;
}

export function LoadingState({ label = 'Loading…' }) {
  return (
    <div className="state-block" role="status">
      <Spinner size={22} />
      <p>{label}</p>
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', message, onRetry }) {
  return (
    <div className="state-block state-error" role="alert">
      <span className="state-icon danger"><AlertTriangle size={22} /></span>
      <h3>{title}</h3>
      {message && <p>{message}</p>}
      {onRetry && <button className="btn btn-secondary" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, message, action }) {
  return (
    <div className="state-block">
      <span className="state-icon">{Icon ? <Icon size={22} /> : null}</span>
      <h3>{title}</h3>
      {message && <p>{message}</p>}
      {action}
    </div>
  );
}
