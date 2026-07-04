// Theme preference: 'light' | 'dark' | 'auto' (follow system).
//
// Applied by setting data-theme on <html>. 'auto' removes the attribute so the
// CSS @media (prefers-color-scheme) rules decide. Stored in localStorage so it
// is shared by the extension popup, options page, and the PWA.

export type ThemeChoice = 'light' | 'dark' | 'auto';

const THEME_KEY = '##mypass_theme##';

export const THEME_CHOICES: ThemeChoice[] = ['auto', 'light', 'dark'];

export const THEME_LABELS: Record<ThemeChoice, string> = {
  auto: '跟随系统',
  light: '浅色',
  dark: '深色',
};

function readStored(): ThemeChoice {
  const v = localStorage.getItem(THEME_KEY);
  return v === 'light' || v === 'dark' || v === 'auto' ? v : 'auto';
}

/** Apply a theme choice to <html> immediately. */
export function applyTheme(choice: ThemeChoice) {
  const root = document.documentElement;
  if (choice === 'auto') {
    root.removeAttribute('data-theme');
  } else {
    root.setAttribute('data-theme', choice);
  }
}

/** Read the stored choice and apply it. Call as early as possible on load. */
export function initTheme() {
  applyTheme(readStored());
}

/**
 * Reactive theme store for the UI. Exposes `choice` as a bindable property
 * (bind:value works) that, when written, applies the theme to <html> and
 * persists it. The write happens synchronously in the setter — no reliance on
 * effect timing, so it works regardless of when the store is created.
 */
export function createThemeStore() {
  let choice = $state<ThemeChoice>(readStored());

  return {
    get choice() {
      return choice;
    },
    set choice(c: ThemeChoice) {
      choice = c;
      applyTheme(c);
      localStorage.setItem(THEME_KEY, c);
    },
  };
}

export type ThemeStore = ReturnType<typeof createThemeStore>;
