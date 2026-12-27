import React from 'react';
import ReactMarkdown from 'react-markdown';

// Safe Markdown rendering with semantic, theme-aware components. No raw HTML injection.
const COMPONENTS = {
  h1: ({ children }) => <h1 className="md-h1">{children}</h1>,
  h2: ({ children }) => <h2 className="md-h2">{children}</h2>,
  h3: ({ children }) => <h3 className="md-h3">{children}</h3>,
  h4: ({ children }) => <h4 className="md-h4">{children}</h4>,
  p: ({ children }) => <p className="md-p">{children}</p>,
  strong: ({ children }) => <strong className="md-strong">{children}</strong>,
  em: ({ children }) => <em className="md-em">{children}</em>,
  ul: ({ children }) => <ul className="md-ul">{children}</ul>,
  ol: ({ children }) => <ol className="md-ol">{children}</ol>,
  li: ({ children }) => <li className="md-li">{children}</li>,
  a: ({ href, children }) => (
    <a className="md-a" href={href} target="_blank" rel="noopener noreferrer">{children}</a>
  ),
  code: ({ children }) => <code className="md-code">{children}</code>,
  pre: ({ children }) => <pre className="md-pre">{children}</pre>,
  blockquote: ({ children }) => <blockquote className="md-quote">{children}</blockquote>,
  hr: () => <hr className="md-hr" />,
};

export default function MarkdownContent({ children }) {
  return (
    <div className="md-content">
      <ReactMarkdown components={COMPONENTS}>{children || ''}</ReactMarkdown>
    </div>
  );
}
