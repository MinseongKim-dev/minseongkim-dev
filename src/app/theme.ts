const KEY = 'node-theme';
export type Theme = 'dark' | 'light';

export function readTheme(): Theme {
  return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark';
}

export function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle('light', theme === 'light');
  localStorage.setItem(KEY, theme);
}
