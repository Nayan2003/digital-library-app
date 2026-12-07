/**
 * Dashboard View — Adapts its entire widget structure to the active ThemeEngine layout:
 *   - 'booknest'  : BookNest Midnight / Daylight layout (Night Hero, Reading Progress, Continue Reading spotlight, Stats+Quote, 6-col Shelf, Discover Banner)
 *   - 'teal-gold' : Teal Gold Studio layout (Previous Reading, Subjects 3x2 grid, New Books, Popular Books, Reading Overview)
 */
window.DashboardView = {
  _booksMap: new Map(),

  async mount(container) {
    container.innerHTML = this._skeleton();

    try {
      const [stats, allBooks, sections] = await Promise.all([
        window.api.analytics.getDashboardStats(),
        window.api.books.getAll(),
        window.api.sections.getAll(),
      ]);

      this._booksMap = new Map((allBooks || []).map(b => [b.id, b]));
      const sectionMap = new Map((sections || []).map(s => [s.id, s.name]));
      const layout = window.ThemeEngine?.getLayout() || 'booknest';

      if (layout === 'booknest') {
        container.innerHTML = this._renderBookNest({ stats, allBooks, sections, sectionMap });
      } else {
        container.innerHTML = this._renderTealGold({ stats, allBooks, sections });
      }

      this._bindEvents(container);
      this._loadCovers(container);
    } catch (err) {
      console.error('Dashboard error:', err);
      container.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div>
        <h2 class="empty-title">Error loading dashboard</h2>
        <p class="empty-body">${this._esc(err.message)}</p>
        <button class="btn btn-primary" onclick="window.router.navigate('dashboard')">Retry</button></div>`;
    }
  },

  /* ═══════════════════════════════════════════════════════════════════════════
     1. BOOKNEST LAYOUT (Exact Hero + Progress + Continue + Stats/Quote + Shelf)
     ═══════════════════════════════════════════════════════════════════════════ */
  _renderBookNest({ stats, allBooks, sectionMap }) {
    const s = stats || {};
    const userName = window.store.get('settings')?.userName || 'Nayan';

    const byRecent = [...(allBooks || [])].sort((a, b) => (b.last_opened_at || b.created_at || 0) - (a.last_opened_at || a.created_at || 0));
    const activeBook = byRecent.find(b => b.last_opened_at) || byRecent[0] || null;
    const shelfBooks = (allBooks || []).slice(0, 6);

    const activeProgress = activeBook ? Math.round((activeBook.progress || 0) * 100) : 0;
    const activeSection = activeBook ? (sectionMap.get(activeBook.section_id) || 'Personal Library') : '';

    const hour = new Date().getHours();
    let greeting = 'Good evening';
    if (hour >= 5 && hour < 12) greeting = 'Good morning';
    else if (hour >= 12 && hour < 17) greeting = 'Good afternoon';

    return `
      <div class="bn-dashboard">
        <!-- Row 1: Hero Night Banner + Reading Progress Card -->
        <div class="bn-row-top">
          <div class="bn-hero-card">
            <div class="bn-hero-content">
              <h1 class="bn-hero-title">${greeting}, ${this._esc(userName)} 👋</h1>
              <p class="bn-hero-sub">Continue your reading journey.</p>
            </div>
            <svg class="bn-hero-art" viewBox="0 0 320 180" fill="none" xmlns="http://www.w3.org/2000/svg">
              <!-- Stars -->
              <circle cx="48" cy="34" r="1.5" fill="#93C5FD" opacity="0.8"/>
              <circle cx="98" cy="22" r="1.2" fill="#E0E7FF" opacity="0.7"/>
              <circle cx="145" cy="46" r="1.8" fill="#BAE6FD" opacity="0.85"/>
              <circle cx="195" cy="28" r="1.2" fill="#FFFFFF" opacity="0.6"/>
              <circle cx="285" cy="52" r="1.5" fill="#C7D2FE" opacity="0.75"/>
              <circle cx="72" cy="82" r="1.1" fill="#E0E7FF" opacity="0.5"/>
              <circle cx="170" cy="78" r="1.3" fill="#93C5FD" opacity="0.6"/>
              <!-- Crescent Moon -->
              <path d="M242 26C231 30 225 43 229 55C233 67 246 73 258 69C249 71 240 65 237 54C234 44 236 33 242 26Z" fill="#E0F2FE" opacity="0.95"/>
              <circle cx="240" cy="48" r="24" fill="#60A5FA" opacity="0.14"/>
              <!-- Distant Hills -->
              <path d="M40 180C95 135 155 132 220 160C255 175 290 155 320 140V180H40Z" fill="#0F172A" opacity="0.45"/>
              <path d="M120 180C170 142 245 140 320 162V180H120Z" fill="#0B1126" opacity="0.75"/>
              <!-- Reader Silhouette with Glowing Book -->
              <ellipse cx="222" cy="140" rx="28" ry="18" fill="#60A5FA" opacity="0.22"/>
              <path d="M245 112C251 112 255 107 255 101C255 95 250 91 244 91C238 91 234 96 234 102C234 108 239 112 245 112Z" fill="#1E293B"/>
              <path d="M236 115C228 122 224 136 226 150L202 162L208 168L244 156L262 164L266 135C267 123 257 114 245 114L236 115Z" fill="#1E293B"/>
              <!-- Glowing Open Book -->
              <path d="M208 134L222 138L233 132L220 127L208 134Z" fill="#BAE6FD"/>
              <path d="M208 134L222 138L222 141L208 137Z" fill="#38BDF8"/>
            </svg>
          </div>

          <!-- Reading Progress Card -->
          <div class="bn-progress-card">
            <div>
              <div class="bn-card-head">
                <span class="bn-card-title">Reading Progress</span>
                <button class="bn-link-btn" data-nav="statistics">See all</button>
              </div>
              <div class="bn-progress-metric">
                <span class="bn-progress-pct">${activeProgress}%</span>
                <span class="bn-progress-lbl">Completed</span>
              </div>
              <div class="bn-progress-track">
                <div class="bn-progress-fill" style="width:${activeProgress}%"></div>
              </div>
            </div>

            ${activeBook ? `
              <div class="bn-mini-current" data-open-book="${activeBook.id}">
                <div class="bn-mini-thumb" data-cover-path="${this._esc(activeBook.file_path)}" style="background:${this._coverColor(activeBook.title)}">
                  <span>${activeBook.title.charAt(0).toUpperCase()}</span>
                </div>
                <div class="bn-mini-meta">
                  <div class="bn-mini-name">${this._esc(activeBook.title)}</div>
                  <div class="bn-mini-sub">${this._esc(activeSection)}</div>
                </div>
                <div class="bn-circle-arrow">›</div>
              </div>
            ` : `
              <div style="font-size:12px;color:var(--text-muted);padding-top:8px;border-top:1px solid var(--border)">
                Add a PDF book to track your progress.
              </div>
            `}
          </div>
        </div>

        <!-- Row 2: Continue Reading Spotlight + Reading Stats & Quote -->
        <div class="bn-row-mid">
          <div>
            <h2 class="bn-section-title">Continue Reading</h2>
            ${activeBook ? `
              <div class="bn-continue-card">
                <div class="bn-continue-cover" data-cover-path="${this._esc(activeBook.file_path)}" style="background:${this._coverColor(activeBook.title)}">
                  <span>${activeBook.title.charAt(0).toUpperCase()}</span>
                </div>
                <div class="bn-continue-body">
                  <div>
                    <h3 class="bn-continue-title">${this._esc(activeBook.title)}</h3>
                    <div class="bn-continue-author">${this._esc(activeSection)}</div>
                    <p class="bn-continue-desc">
                      ${activeBook.last_opened_at
                        ? `Last opened ${fmt.relative(activeBook.last_opened_at)}. Pick up right where you left off in your offline library.`
                        : `Ready to read from page 1. Stored securely in your local library.`
                      }
                    </p>
                  </div>
                  <div>
                    <div class="bn-continue-pages">${activeBook.current_page || 1} / ${activeBook.total_pages || '?'} pages</div>
                    <div class="bn-progress-track" style="margin-bottom:0">
                      <div class="bn-progress-fill" style="width:${activeProgress}%"></div>
                    </div>
                    <div class="bn-continue-actions">
                      <button class="bn-play-btn" data-open-book="${activeBook.id}">
                        <span>▶</span> Continue Reading
                      </button>
                      <button class="bn-bm-btn" data-open-section="${activeBook.section_id}" title="View in Section">
                        🔖
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ` : `
              <div class="bn-continue-card" style="align-items:center;justify-content:center;flex-direction:column;text-align:center">
                <div style="font-size:32px;margin-bottom:8px">📖</div>
                <div style="font-weight:600;margin-bottom:4px">No books in library yet</div>
                <div style="font-size:12.5px;color:var(--text-muted);margin-bottom:14px">Go to My Library to create a section and import PDFs.</div>
                <button class="bn-play-btn" style="flex:none;padding:9px 20px" data-nav="library">Open My Library</button>
              </div>
            `}
          </div>

          <div>
            <div class="bn-stats-card">
              <div>
                <div class="bn-card-head">
                  <span class="bn-card-title">Reading Stats</span>
                  <span style="font-size:12px;color:var(--text-muted)">All Time</span>
                </div>
                <div class="bn-stats-cols">
                  <div class="bn-stat-col">
                    <div class="bn-stat-ico">📘</div>
                    <div class="bn-stat-num">${fmt.number(s.totalBooks || 0)}</div>
                    <div class="bn-stat-caption">Total Books</div>
                  </div>
                  <div class="bn-stat-col">
                    <div class="bn-stat-ico">🕒</div>
                    <div class="bn-stat-num">${fmt.duration(s.totalReadingTime || 0)}</div>
                    <div class="bn-stat-caption">Time Spent</div>
                  </div>
                  <div class="bn-stat-col">
                    <div class="bn-stat-ico">🔥</div>
                    <div class="bn-stat-num">${s.currentStreak || 0}</div>
                    <div class="bn-stat-caption">Day Streak</div>
                  </div>
                </div>
              </div>

              <div class="bn-quote-box">
                <div class="bn-quote-mark">“</div>
                <p class="bn-quote-text">A reader lives a thousand lives before he dies.</p>
                <div class="bn-quote-author">— George R.R. Martin</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Row 3: Library Shelf (6-column tall cover cards) -->
        <section>
          <div class="bn-card-head" style="margin-bottom:12px">
            <h2 class="bn-section-title" style="margin:0">Your Library</h2>
            <button class="bn-link-btn" data-nav="library">View all</button>
          </div>
          ${shelfBooks.length > 0 ? `
            <div class="bn-shelf-grid">
              ${shelfBooks.map(b => `
                <div class="bn-shelf-card" data-open-book="${b.id}" title="${this._esc(b.title)}">
                  <div class="bn-shelf-cover" data-cover-path="${this._esc(b.file_path)}" style="background:${this._coverColor(b.title)}">
                    <span>${this._esc(b.title)}</span>
                  </div>
                  <div class="bn-shelf-overlay">
                    <div style="min-width:0">
                      <div class="bn-shelf-title">${this._esc(b.title)}</div>
                      <div class="bn-shelf-sub">${this._esc(sectionMap.get(b.section_id) || 'PDF')}</div>
                    </div>
                    <div class="bn-shelf-plus">▶</div>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : `
            <div style="padding:20px;background:var(--card-bg);border:1px solid var(--border);border-radius:12px;color:var(--text-muted);font-size:13px">
              Import PDF books into your sections to see them showcased here.
            </div>
          `}
        </section>

        <!-- Row 4: Discover Gradient Banner -->
        <div class="bn-discover-banner">
          <div class="bn-discover-left">
            <div class="bn-discover-icon">📖</div>
            <div>
              <div class="bn-discover-title">Discover new worlds</div>
              <div class="bn-discover-sub">Explore your ${fmt.number(s.totalBooks || 0)} books across ${fmt.number(s.totalSections || 0)} sections and pick up your next read.</div>
            </div>
          </div>
          <button class="bn-discover-btn" data-nav="library">Explore Library →</button>
        </div>
      </div>
    `;
  },

  /* ═══════════════════════════════════════════════════════════════════════════
     2. TEAL GOLD STUDIO LAYOUT (Previous Reading + Subjects 3x2 + Popular Books)
     ═══════════════════════════════════════════════════════════════════════════ */
  _renderTealGold({ stats, allBooks, sections }) {
    const s = stats || {};
    const topSections = (sections || []).slice(0, 6);

    const recentBooks = [...(allBooks || [])]
      .filter(b => b.last_opened_at)
      .sort((a, b) => (b.last_opened_at || 0) - (a.last_opened_at || 0))
      .slice(0, 5);

    const newBooks = [...(allBooks || [])]
      .sort((a, b) => (b.created_at || 0) - (a.created_at || 0))
      .slice(0, 6);

    const popularBooks = [...(allBooks || [])]
      .sort((a, b) => (b.total_reading_time || 0) - (a.total_reading_time || 0))
      .slice(0, 8);

    return `
      <div class="dash-grid">
        <div class="dash-left">
          <section class="dash-section">
            <div class="dash-section-head">
              <h2 class="dash-section-title">Previous Reading</h2>
              <button class="dash-show-all" data-nav="library">Show all</button>
            </div>
            ${recentBooks.length > 0
              ? `<div class="dash-books-row">${recentBooks.map(b => this._bookTile(b)).join('')}</div>`
              : `<div style="color:var(--text-muted);font-size:13px;padding:18px;background:var(--card-bg);border-radius:10px;border:1px solid var(--border)">No recent books yet. Open a PDF from My Library to start reading.</div>`
            }
          </section>

          <section class="dash-section">
            <div class="dash-section-head">
              <h2 class="dash-section-title">Subjects section</h2>
              <button class="dash-show-all" data-nav="library">Manage</button>
            </div>
            ${topSections.length > 0
              ? `<div class="dash-subjects-grid">
                  ${topSections.map((sec, idx) => `
                    <div class="dash-subject-card ${idx === 0 ? 'featured' : ''}" data-open-section="${sec.id}">
                      <span class="dash-subject-name">${this._esc(sec.name)}</span>
                      <span class="dash-subject-count">${sec.book_count ?? 0}</span>
                    </div>
                  `).join('')}
                </div>`
              : `<div style="color:var(--text-muted);font-size:13px;padding:18px;background:var(--card-bg);border-radius:10px;border:1px solid var(--border)">No sections created yet.</div>`
            }
          </section>

          <section class="dash-section">
            <div class="dash-section-head">
              <h2 class="dash-section-title">New books</h2>
              <button class="dash-show-all" data-nav="library">Show all</button>
            </div>
            ${newBooks.length > 0
              ? `<div class="dash-books-row">${newBooks.map(b => this._bookTile(b)).join('')}</div>`
              : `<div style="color:var(--text-muted);font-size:13px;padding:18px;background:var(--card-bg);border-radius:10px;border:1px solid var(--border)">Import PDFs to see them here.</div>`
            }
          </section>
        </div>

        <div class="dash-right">
          <section class="dash-section">
            <div class="dash-section-head">
              <h2 class="dash-section-title">Popular books</h2>
              <button class="dash-show-all" data-nav="statistics">Show all</button>
            </div>
            <div class="dash-mini-books">
              ${popularBooks.map(b => `
                <div class="dash-mini-book" data-open-book="${b.id}" title="${this._esc(b.title)}">
                  <div class="dash-mini-cover" data-cover-path="${this._esc(b.file_path)}" style="background:${this._coverColor(b.title)}"><span>${b.title.charAt(0).toUpperCase()}</span></div>
                  <div class="dash-mini-title">${this._esc(b.title)}</div>
                </div>
              `).join('')}
            </div>
          </section>

          <section class="dash-section">
            <div class="dash-section-head">
              <h2 class="dash-section-title">Reading Overview</h2>
              <button class="dash-show-all" data-nav="statistics">Details</button>
            </div>
            <div class="dash-stats-mini">
              ${this._statBox('🔥', fmt.streak(s.currentStreak || 0), 'Current Streak', 'statistics')}
              ${this._statBox('📖', fmt.number(s.totalBooks || 0), 'Total Books', 'library')}
              ${this._statBox('📄', fmt.number(s.totalPagesRead || 0), 'Pages Read', 'statistics')}
              ${this._statBox('⏱️', fmt.duration(s.totalReadingTime || 0), 'Reading Time', 'statistics')}
              ${this._statBox('✅', fmt.number(s.completedBooks || 0), 'Completed', 'statistics')}
              ${this._statBox('🌅', fmt.duration(s.todayReadingTime || 0), "Today's Reading", 'statistics')}
            </div>
          </section>
        </div>
      </div>
    `;
  },

  _bookTile(book) {
    const progress = Math.round((book.progress || 0) * 100);
    return `
      <div class="dash-book-tile" data-open-book="${book.id}" title="${this._esc(book.title)}">
        <div class="dash-book-cover" data-cover-path="${this._esc(book.file_path)}" style="background:${this._coverColor(book.title)}">
          <span>${book.title.charAt(0).toUpperCase()}</span>
          <div class="dash-book-progress-bar">
            <div class="dash-book-progress-fill" style="width:${progress}%"></div>
          </div>
        </div>
        <div class="dash-book-name">${this._esc(book.title)}</div>
        <div class="dash-book-sub">${book.total_pages ? `p. ${book.current_page || 1}/${book.total_pages}` : 'PDF'}</div>
      </div>`;
  },

  _statBox(icon, value, label, nav) {
    return `
      <div class="dash-stat-box" data-nav="${nav}">
        <div class="dash-stat-top">
          <span class="dash-stat-val">${value}</span>
          <span>${icon}</span>
        </div>
        <div class="dash-stat-lbl">${label}</div>
      </div>`;
  },

  async _loadCovers(container) {
    if (!window.PDFEngine?.renderThumbnail) return;
    const coverEls = container.querySelectorAll('[data-cover-path]');
    for (const el of coverEls) {
      const filePath = el.dataset.coverPath;
      if (!filePath) continue;
      const url = await window.PDFEngine.renderThumbnail(filePath);
      if (url && document.body.contains(el)) {
        const img = document.createElement('img');
        img.src = url;
        img.className = 'dash-cover-img';
        img.alt = '';
        const letter = el.querySelector('span');
        if (letter) letter.style.display = 'none';
        el.prepend(img);
      }
    }
  },

  _coverColor(title = 'A') {
    const palette = [
      'linear-gradient(135deg, #2563eb, #1e40af)',
      'linear-gradient(135deg, #d97706, #b45309)',
      'linear-gradient(135deg, #059669, #065f46)',
      'linear-gradient(135deg, #7c3aed, #4c1d95)',
      'linear-gradient(135deg, #dc2626, #991b1b)',
      'linear-gradient(135deg, #0891b2, #155e75)',
    ];
    return palette[title.charCodeAt(0) % palette.length];
  },

  _skeleton() {
    return `<div style="display:grid;gap:20px">
      <div class="skeleton" style="height:170px;border-radius:16px"></div>
      <div class="skeleton" style="height:240px;border-radius:16px"></div>
    </div>`;
  },

  _bindEvents(container) {
    container.querySelectorAll('[data-nav]').forEach(el => {
      el.addEventListener('click', () => window.router.navigate(el.dataset.nav));
    });

    container.querySelectorAll('[data-open-section]').forEach(el => {
      el.addEventListener('click', () => {
        window.router.navigate('section-detail', { sectionId: el.dataset.openSection });
      });
    });

    container.querySelectorAll('[data-open-book]').forEach(el => {
      el.addEventListener('click', async () => {
        const bookId = el.dataset.openBook;
        const book = this._booksMap.get(bookId) || await window.api.books.getById(bookId);
        if (!book) return;

        const exists = await window.api.files.exists(book.file_path);
        if (!exists) {
          window.Toast?.error('PDF file not found on disk — locate it from its section.');
          await window.router.navigate('section-detail', { sectionId: book.section_id });
          return;
        }
        window.ReaderView.open(book, book.completed ? 1 : (book.current_page || 1));
      });
    });
  },

  _esc(s) {
    return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  },
};
