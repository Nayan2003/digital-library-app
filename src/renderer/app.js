/**
 * App Bootstrap — initializes the Personal Library application.
 */
(async function initApp() {
  // Load settings
  const settings = await window.api.settings.getAll();
  window.store.set('settings', settings);

  // Apply structural theme & layout (default to BookNest Midnight)
  const initialLayout = settings.layoutTheme || 'booknest';
  window.ThemeEngine.apply(initialLayout);

  // Sync user name across topbar & sidebar profile
  const userName = settings.userName || 'Nayan';
  const initial = userName.charAt(0).toUpperCase();
  const topName = document.getElementById('topbarUserName');
  const topAv = document.getElementById('topbarAvatar');
  const bnName = document.getElementById('bnProfileName');
  const bnAv = document.getElementById('bnProfileAvatar');
  if (topName) topName.textContent = userName;
  if (topAv) topAv.textContent = initial;
  if (bnName) bnName.textContent = userName;
  if (bnAv) bnAv.textContent = initial;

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

  // Wire search triggers
  document.getElementById('searchTrigger')?.addEventListener('click', () => {
    window.Search.open();
  });
  document.getElementById('bnSearchBtn')?.addEventListener('click', () => {
    window.Search.open();
  });
  document.getElementById('bnActivityBtn')?.addEventListener('click', () => {
    window.router.navigate('activity');
  });
  document.getElementById('bnQuickThemeBtn')?.addEventListener('click', () => {
    window.router.navigate('themes');
  });
  document.getElementById('bnSidebarExploreBtn')?.addEventListener('click', () => {
    window.router.navigate('library');
  });
  document.getElementById('bnSidebarProfile')?.addEventListener('click', () => {
    window.router.navigate('settings');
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
    if (currentView === 'section-detail' && currentParams) {
      await window.router.navigate('section-detail', currentParams);
    } else if (currentView === 'dashboard') {
      await window.router.navigate('dashboard');
    }
  });

  // Navigate to dashboard on start
  await window.router.navigate('dashboard');

  // Show welcome toast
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
