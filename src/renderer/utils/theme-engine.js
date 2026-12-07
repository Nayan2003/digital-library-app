/**
 * ThemeEngine — Controls full structural layout themes (not just colors).
 * Supports:
 *   - 'booknest'       : BookNest Midnight (Full sidebar, night hero, reading progress, continue spotlight, stats+quote, 6-col shelf)
 *   - 'teal-gold'      : Teal Gold Studio (Compact icon sidebar, top tabs, previous reading, subjects 3x2 grid, popular books)
 *   - 'booknest-light' : BookNest Daylight (Light mode with full BookNest structure)
 */
window.ThemeEngine = (() => {
  const THEMES = {
    booknest: {
      id: 'booknest',
      name: 'BookNest Midnight',
      badge: 'Default',
      description: 'Full indigo sidebar, starry night greeting banner, Reading Progress ring, Continue Reading spotlight & literary stats.',
      cssTheme: 'booknest',
      layout: 'booknest',
      previewColors: ['#0c0f1d', '#151b33', '#6366f1', '#38bdf8'],
    },
    'teal-gold': {
      id: 'teal-gold',
      name: 'Teal Gold Studio',
      badge: 'Minimal',
      description: 'Compact icon-only sidebar, top tab navigation, Previous Reading row, Subjects grid & Popular books panel.',
      cssTheme: 'dark',
      layout: 'teal-gold',
      previewColors: ['#141f24', '#1b282e', '#f5c451', '#0891b2'],
    },
    'booknest-light': {
      id: 'booknest-light',
      name: 'BookNest Daylight',
      badge: 'Light',
      description: 'Crisp bright daylight palette paired with the full BookNest sidebar and rich reading dashboard widgets.',
      cssTheme: 'light',
      layout: 'booknest',
      previewColors: ['#f8fafc', '#ffffff', '#6d28d9', '#4f46e5'],
    },
  };

  let _currentId = 'booknest';

  function resolveId(raw) {
    if (THEMES[raw]) return raw;
    if (raw === 'dark') return 'teal-gold';
    if (raw === 'light') return 'booknest-light';
    return 'booknest';
  }

  function apply(themeId) {
    const id = resolveId(themeId);
    const cfg = THEMES[id];
    _currentId = id;

    document.documentElement.setAttribute('data-theme', cfg.cssTheme);
    document.documentElement.setAttribute('data-layout', cfg.layout);

    // Update quick theme toggle icon if present
    const toggleBtn = document.getElementById('bnQuickThemeBtn');
    if (toggleBtn) {
      toggleBtn.title = `Current: ${cfg.name} (Click to switch theme)`;
    }

    return cfg;
  }

  async function setTheme(themeId) {
    const cfg = apply(themeId);
    try {
      await window.api.settings.set('layoutTheme', cfg.id);
      await window.api.settings.set('theme', cfg.cssTheme);
      const settings = window.store.get('settings') || {};
      window.store.set('settings', { ...settings, layoutTheme: cfg.id, theme: cfg.cssTheme });
    } catch (e) {
      console.warn('Could not persist theme:', e);
    }

    // Re-mount current view so dashboard/widgets rebuild for the new structural layout
    const currentView = window.router.getCurrentView() || 'dashboard';
    const currentParams = window.router.getCurrentParams() || {};
    await window.router.navigate(currentView, currentParams);
  }

  function getAll() {
    return Object.values(THEMES);
  }

  function getCurrent() {
    return THEMES[_currentId] || THEMES.booknest;
  }

  function getLayout() {
    return getCurrent().layout;
  }

  return { apply, setTheme, getAll, getCurrent, getLayout, resolveId };
})();
