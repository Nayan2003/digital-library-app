/**
 * Client-side view router for Personal Library.
 */
window.router = (() => {
  const views = {
    'dashboard': () => window.DashboardView,
    'library': () => window.LibraryView,
    'section-detail': () => window.SectionDetailView,
    'calendar': () => window.CalendarView,
    'statistics': () => window.StatisticsView,
    'activity': () => window.ActivityView,
    'settings': () => window.SettingsView,
    'themes': () => window.ThemesView,
  };

  let _currentView = null;
  let _currentParams = null;

  function updateNav(viewName) {
    document.querySelectorAll('.nav-item').forEach(item => {
      item.classList.toggle('active', item.dataset.view === viewName || 
        (viewName === 'section-detail' && item.dataset.view === 'library'));
    });
  }

  async function navigate(viewName, params = {}) {
    const container = document.getElementById('viewContainer');
    if (!container) return;

    // Scroll to top
    container.scrollTop = 0;
    document.querySelector('.main-content').scrollTop = 0;

    // Update nav
    updateNav(viewName);

    // Update store
    window.store.set('currentView', viewName);

    // Get view module
    const getView = views[viewName];
    if (!getView) {
      console.warn(`Unknown view: ${viewName}`);
      return;
    }

    const view = getView();
    if (!view) {
      console.warn(`View module not loaded: ${viewName}`);
      return;
    }

    // Animate out
    container.style.opacity = '0';
    container.style.transform = 'translateY(8px)';

    await new Promise(r => setTimeout(r, 80));

    // Mount new view
    try {
      await view.mount(container, params);
    } catch (err) {
      console.error(`Error mounting view "${viewName}":`, err);
      container.innerHTML = `<div class="empty-state">
        <div class="empty-icon">⚠️</div>
        <h2 class="empty-title">Something went wrong</h2>
        <p class="empty-body">${err.message || 'Unknown error'}</p>
      </div>`;
    }

    _currentView = viewName;
    _currentParams = params;

    // Animate in
    container.style.transition = 'opacity 200ms ease, transform 200ms ease';
    container.style.opacity = '1';
    container.style.transform = 'translateY(0)';

    setTimeout(() => {
      container.style.transition = '';
    }, 200);
  }

  return { navigate, getCurrentView: () => _currentView, getCurrentParams: () => _currentParams };
})();
