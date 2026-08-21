/**
 * App Bootstrap — initializes the Personal Library application.
 */
(async function initApp() {
  // Load settings
  const settings = await window.api.settings.getAll();
  window.store.set('settings', settings);

  // Apply theme
  const theme = settings.theme || 'dark';
  document.documentElement.setAttribute('data-theme', theme);

  // Configure page flip
  window.PageFlip.setEnabled(settings.pageAnimation !== 'false');
  window.PageFlip.setSpeed(parseInt(settings.animationSpeed) || 400);

  // Wire sidebar nav clicks
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const view = item.dataset.view;
      if (view) window.router.navigate(view);
    });
  });

  // Wire search trigger
  document.getElementById('searchTrigger')?.addEventListener('click', () => {
    window.Search.open();
  });

  // Global keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    // Ctrl+K — search
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      window.Search.open();
    }
    // Escape — close search/modal
    if (e.key === 'Escape') {
      window.Search.close();
      window.ContextMenu.hide();
    }
  });

  // Update storage info
  await updateStorageInfo();

  // Listen for reader close to refresh view
  document.addEventListener('reader:closed', async () => {
    const currentView = window.router.getCurrentView();
    const currentParams = window.router.getCurrentParams();
    // Refresh analytics and current view
    if (currentView === 'section-detail' && currentParams) {
      await window.router.navigate('section-detail', currentParams);
    }
  });

  // Navigate to dashboard on start
  await window.router.navigate('dashboard');

  // Show welcome toast
  const userName = settings.userName || 'there';
  window.Toast.info(`${fmt.greeting()}, ${userName}! 👋`, 2500);

  // Refresh streak on startup
  await window.api.analytics.refreshStreak().catch(() => {});
})();

async function updateStorageInfo() {
  try {
    // Storage info is rough estimate based on data counts
    const stats = await window.api.analytics.getDashboardStats();
    const el = document.getElementById('storageText');
    if (el) {
      el.textContent = `${stats.totalBooks} books · ${stats.totalSections} sections`;
    }
  } catch (e) {
    // Ignore storage info errors
  }
}
