/**
 * Dashboard View — the landing screen
 */
window.DashboardView = {
  async mount(container) {
    // Show skeleton immediately
    container.innerHTML = this._skeleton();

    try {
      const [stats, recentBooks] = await Promise.all([
        window.api.analytics.getDashboardStats(),
        window.api.books.getAll().then(books =>
          books.filter(b => b.last_opened_at).sort((a, b) => (b.last_opened_at||0) - (a.last_opened_at||0)).slice(0, 4)
        ),
      ]);
      container.innerHTML = this._render(stats, recentBooks);
      this._bindEvents(container);
    } catch (err) {
      console.error('Dashboard error:', err);
      container.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div>
        <h2 class="empty-title">Error loading dashboard</h2>
        <p class="empty-body">${err.message}</p>
        <button class="btn btn-primary" onclick="window.router.navigate('dashboard')">Retry</button></div>`;
    }
  },

  _render(stats, recentBooks) {
    const s = stats || {};
    const userName = window.store.get('settings')?.userName || 'Nayan';

    return `
      <div class="dashboard-header">
        <div>
          <h1 class="dashboard-greeting">${fmt.greeting()}, ${this._esc(userName)}</h1>
          <p class="dashboard-subtitle">Continue your reading journey.</p>
          <p class="dashboard-date">${fmt.todayFull()}</p>
        </div>
        <div class="dashboard-streak-badge ${s.currentStreak > 0 ? 'active' : ''}">
          <span>🔥</span>
          <span>${s.currentStreak || 0} day streak</span>
        </div>
      </div>

      <!-- Stats Grid -->
      <div class="stats-grid">
        ${this._statCard('📚', 'Total Sections', fmt.number(s.totalSections || 0), '', 'library')}
        ${this._statCard('📖', 'Total Books', fmt.number(s.totalBooks || 0), '', 'library')}
        ${this._statCard('📄', 'Pages Read', fmt.number(s.totalPagesRead || 0), '', 'statistics')}
        ${this._statCard('⏱️', 'Reading Time', fmt.duration(s.totalReadingTime || 0), '', 'statistics')}
        ${this._statCard('✅', 'Completed', fmt.number(s.completedBooks || 0), '', 'statistics')}
        ${this._statCard('🔥', 'Best Streak', fmt.streak(s.longestStreak || 0), '', 'statistics')}
        ${this._statCard('🌅', "Today's Reading", fmt.duration(s.todayReadingTime || 0), '', 'statistics')}
        ${this._statCard('🖥️', 'App Usage', fmt.duration(s.totalAppTime || 0), '', 'statistics')}
      </div>

      <!-- Recent Books -->
      ${recentBooks.length > 0 ? `
        <div class="section-title" style="margin-top:2rem;margin-bottom:1rem">
          <h2 style="font-size:1.1rem;font-weight:600;color:var(--text-primary)">Continue Reading</h2>
        </div>
        <div class="recent-books-grid">
          ${recentBooks.map(b => this._recentBookCard(b)).join('')}
        </div>
      ` : ''}
    `;
  },

  _statCard(emoji, label, value, trend, navTarget) {
    return `
      <div class="stat-card hover-lift" data-nav="${navTarget}">
        <div class="stat-card-icon">${emoji}</div>
        <div class="stat-card-value">${value}</div>
        <div class="stat-card-label">${label}</div>
        ${trend ? `<div class="stat-card-trend">${trend}</div>` : ''}
      </div>`;
  },

  _recentBookCard(book) {
    const progress = Math.round((book.progress || 0) * 100);
    const colors = ['linear-gradient(135deg,#7c3aed,#6366f1)','linear-gradient(135deg,#0ea5e9,#6366f1)','linear-gradient(135deg,#10b981,#0ea5e9)','linear-gradient(135deg,#f59e0b,#ef4444)'];
    const color = colors[book.title.charCodeAt(0) % colors.length];

    return `
      <div class="recent-book-card hover-lift" data-book-id="${book.id}">
        <div class="recent-book-cover" style="background:${color}">
          <span>${book.title.charAt(0).toUpperCase()}</span>
        </div>
        <div class="recent-book-info">
          <div class="recent-book-title" title="${this._esc(book.title)}">${this._esc(book.title)}</div>
          <div class="recent-book-meta">
            ${book.total_pages ? `Page ${book.current_page || 1} / ${book.total_pages}` : 'PDF'}
          </div>
          <div class="progress-bar" style="margin-top:6px">
            <div class="progress-fill" style="width:${progress}%"></div>
          </div>
          <div style="font-size:0.75rem;color:var(--accent);margin-top:4px">${progress}% complete</div>
        </div>
      </div>`;
  },

  _skeleton() {
    return `
      <div class="dashboard-header">
        <div>
          <div class="skeleton" style="width:260px;height:36px;border-radius:8px;margin-bottom:8px"></div>
          <div class="skeleton" style="width:200px;height:20px;border-radius:6px"></div>
        </div>
      </div>
      <div class="stats-grid">
        ${Array(8).fill('<div class="stat-card skeleton" style="height:110px"></div>').join('')}
      </div>`;
  },

  _bindEvents(container) {
    // Stat card navigation
    container.querySelectorAll('.stat-card[data-nav]').forEach(card => {
      card.addEventListener('click', () => {
        const nav = card.dataset.nav;
        if (nav) window.router.navigate(nav);
      });
    });

    // Recent books
    container.querySelectorAll('.recent-book-card').forEach(card => {
      card.addEventListener('click', async () => {
        const bookId = card.dataset.bookId;
        const book = await window.api.books.getById(bookId);
        if (book) {
          // Navigate to the section that contains this book
          await window.router.navigate('section-detail', { sectionId: book.section_id });
        }
      });
    });
  },

  _esc(s) { return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); },
};
