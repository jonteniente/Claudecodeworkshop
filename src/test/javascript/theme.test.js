const fs = require('fs');
const path = require('path');
const { loadApp, APP_PATH } = require('./setup/loadApp');

const STORAGE_KEY = 'ops-dashboard-theme';
const CSS_PATH = path.join(path.dirname(APP_PATH), 'style.css');

function theme(document) {
  return document.documentElement.getAttribute('data-theme');
}

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  delete window.matchMedia;
});

describe('theme toggle (TODO-231)', () => {
  test('AC-1: the toggle is a plain button inside the header', async () => {
    const { document } = await loadApp();
    const toggle = document.getElementById('theme-toggle');
    expect(toggle).not.toBeNull();
    expect(toggle.getAttribute('type')).toBe('button');
    expect(document.getElementById('app-header').contains(toggle)).toBe(true);
    expect(document.getElementById('range-form').contains(toggle)).toBe(false);
  });

  test('AC-4: with nothing stored the page starts dark, ignoring an OS preference for light', async () => {
    window.matchMedia = jest.fn((query) => ({
      matches: query.includes('light'),
      media: query,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {}
    }));
    const { document } = await loadApp();
    expect(theme(document)).toBe('dark');
    expect(document.getElementById('theme-toggle').textContent).toBe('Light theme');
  });

  test('AC-1: clicking switches dark -> light -> dark and the label names the theme you will get', async () => {
    const { document } = await loadApp();
    const toggle = document.getElementById('theme-toggle');
    toggle.click();
    expect(theme(document)).toBe('light');
    expect(toggle.textContent).toBe('Dark theme');
    expect(toggle.getAttribute('aria-label')).toBe('Switch to dark theme');
    toggle.click();
    expect(theme(document)).toBe('dark');
    expect(toggle.textContent).toBe('Light theme');
    expect(toggle.getAttribute('aria-label')).toBe('Switch to light theme');
  });

  test('AC-3: clicking stores the choice in localStorage', async () => {
    const { document } = await loadApp();
    document.getElementById('theme-toggle').click();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('light');
  });

  test('AC-3: a stored theme is restored on load', async () => {
    window.localStorage.setItem(STORAGE_KEY, 'light');
    const { document } = await loadApp();
    expect(theme(document)).toBe('light');
    expect(document.getElementById('theme-toggle').textContent).toBe('Dark theme');
  });

  test('an invalid stored value falls back to dark', async () => {
    window.localStorage.setItem(STORAGE_KEY, 'purple');
    const { document } = await loadApp();
    expect(theme(document)).toBe('dark');
  });

  test('the theme is applied and toggles even when the API is down', async () => {
    window.localStorage.setItem(STORAGE_KEY, 'light');
    const { document } = await loadApp({ failing: ['/api/health'] });
    expect(theme(document)).toBe('light');
    document.getElementById('theme-toggle').click();
    expect(theme(document)).toBe('dark');
  });

  test('AC-2: app.js holds no colours and style.css themes the charts through variables', () => {
    const js = fs.readFileSync(APP_PATH, 'utf8');
    expect(js).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);

    const css = fs.readFileSync(CSS_PATH, 'utf8');
    expect(css).toMatch(/\[data-theme="dark"\]/);
    expect(css).toMatch(/\[data-theme="light"\]/);
    for (const selector of ['.chart-svg .bar', '.chart-svg .bar.warn', '.chart-svg .bar-label', '.chart-svg .bar-value']) {
      const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const rule = css.match(new RegExp(escaped + '\\s*\\{([^}]*)\\}'));
      expect(rule).not.toBeNull();
      expect(rule[1]).toMatch(/fill:\s*var\(--/);
    }
  });
});
