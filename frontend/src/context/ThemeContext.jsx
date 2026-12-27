import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

const ThemeContext = createContext(null);
const THEME_KEY = 'documind.theme';
const SERIF_KEY = 'documind.serifHeadings';

function readStoredTheme() {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : 'dark';
  } catch {
    return 'dark';
  }
}

function readStoredSerif() {
  try {
    return localStorage.getItem(SERIF_KEY) === 'true';
  } catch {
    return false;
  }
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(readStoredTheme);
  const [serifHeadings, setSerifHeadings] = useState(readStoredSerif);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.dataset.serif = serifHeadings ? 'true' : 'false';
    root.style.colorScheme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0a0f1d' : '#f7f8fa');
    try {
      localStorage.setItem(THEME_KEY, theme);
      localStorage.setItem(SERIF_KEY, String(serifHeadings));
    } catch {
      // storage disabled; theme still applies for this session
    }
  }, [theme, serifHeadings]);

  const value = useMemo(() => ({
    theme,
    setTheme,
    toggleTheme: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')),
    serifHeadings,
    setSerifHeadings,
  }), [theme, serifHeadings]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
