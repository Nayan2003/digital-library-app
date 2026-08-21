/**
 * Activity View — chronological activity timeline
 */
window.ActivityView = {
  async mount(container) {
    container.innerHTML = this._skeleton();
    try {
      const activities = await window.api.activity.getRecent(200);
      container.innerHTML = this._render(activities);
      this._bindEvents(container, activities);
    } catch (err) {
      console.error('Activity error:', err);
      container.innerHTML = `<div class="empty-state">
        <div class="empty-icon">⚠️</div>
        <h2 class="empty-title">Failed to load activity</h2>
        <p class="empty-body">${err.message}</p>
      </div>`;
    }
  },

  _render(activities) {
    const header = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Activity History</h1>
          <p class="page-subtitle">A log of everything you've done in your library</p>
        </div>
        <button class="btn btn-danger btn-sm" id="clearActivityBtn">
          ${window.icons.trash} Clear History
        </button>
      </div>`;

    if (!activities || activities.length === 0) {
      return header + `<div class="empty-state">
        <div class="empty-icon">🕒</div>
        <h2 class="empty-title">No activity yet</h2>
        <p class="empty-body">Actions like opening books or creating sections will appear here.</p>
      </div>`;
    }

    const groups = this._groupByDate(activities);

    const timeline = Object.entries(groups).map(([label, items]) => `
      <div class="activity-day-group">
        <div class="activity-day-label">${label}</div>
        ${items.map(item => {
          const { icon, cls } = this._iconForType(item.type);
          return `<div class="activity-item">
            <div class="activity-icon ${cls}">${icon}</div>
            <div class="activity-info">
              <div class="activity-desc">${this._esc(item.description || 'Action performed')}</div>
              ${item.targetName ? `<div class="activity-time">${this._esc(item.targetName)}</div>` : ''}
              <div class="activity-time">${fmt.time(item.timestamp)}</div>
            </div>
          </div>`;
        }).join('')}
      </div>`).join('');

    return header + `<div style="padding-bottom:2rem">${timeline}</div>`;
  },

  _skeleton() {
    return `<div class="page-header">
      <div><div class="skeleton" style="width:200px;height:32px;border-radius:8px"></div></div>
    </div>
    <div style="padding:0 2rem">
      ${Array(6).fill(`<div class="activity-item">
        <div class="activity-icon skeleton" style="width:36px;height:36px;border-radius:50%"></div>
        <div style="flex:1"><div class="skeleton" style="width:60%;height:16px;border-radius:6px;margin-bottom:6px"></div>
        <div class="skeleton" style="width:30%;height:12px;border-radius:4px"></div></div>
      </div>`).join('')}
    </div>`;
  },

  _groupByDate(activities) {
    const groups = {};
    const todayStr = new Date().toDateString();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toDateString();

    activities.forEach(act => {
      const d = new Date(act.timestamp);
      const ds = d.toDateString();
      let key = ds === todayStr ? 'Today' : ds === yesterdayStr ? 'Yesterday' : fmt.shortDate(act.timestamp);
      if (!groups[key]) groups[key] = [];
      groups[key].push(act);
    });
    return groups;
  },

  _iconForType(type) {
    switch (type) {
      case 'section_created': return { icon: window.icons.folder, cls: 'section' };
      case 'section_deleted': return { icon: window.icons.trash, cls: 'deleted' };
      case 'book_added':      return { icon: window.icons.plus, cls: 'book' };
      case 'book_opened':     return { icon: window.icons.book, cls: 'book' };
      case 'book_completed':  return { icon: window.icons.check, cls: 'completed' };
      case 'book_deleted':    return { icon: window.icons.trash, cls: 'deleted' };
      case 'bookmark_added':  return { icon: window.icons.bookmark, cls: 'bookmark' };
      default:                return { icon: '📝', cls: 'book' };
    }
  },

  _bindEvents(container, activities) {
    container.querySelector('#clearActivityBtn')?.addEventListener('click', () => {
      window.Modal.confirm({
        title: 'Clear Activity History',
        message: 'Delete all activity logs? Your books and reading progress will not be affected.',
        confirmText: 'Clear History',
        danger: true,
        onConfirm: async () => {
          await window.api.activity.clear();
          window.Toast.info('Activity history cleared');
          // Re-mount
          await window.ActivityView.mount(container);
        },
      });
    });
  },

  _esc(s) { return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); },
};
