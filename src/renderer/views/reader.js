window.ReaderView = {
  currentBook: null,
  currentPage: 1,
  totalPages: 1,
  sessionId: null,
  scale: 1.0,
  isFullscreen: false,
  idleTimer: null,
  bookmarks: [],
  sessionStartTime: null,
  isPaused: false,

  async open(book, startPage = 1) {
    this.currentBook = book;
    this.currentPage = startPage;
    this.scale = (window.api.settings && await window.api.settings.get('readerZoom')) || 1.0;

    let overlay = document.getElementById('readerOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'readerOverlay';
      overlay.className = 'reader-overlay';
      document.body.appendChild(overlay);
    }
    overlay.classList.remove('hidden');

    document.body.classList.add('reader-open');

    overlay.innerHTML = `
      <div class="reader-topbar">
        <div class="reader-top-left">
          <button class="icon-btn" id="readerBackBtn">${window.icons?.arrowLeft || '←'}</button>
          <span class="reader-title">${book.title}</span>
        </div>
        <div class="reader-top-right">
          <button class="icon-btn" id="readerBookmarkBtn">${window.icons?.bookmark || '🔖'}</button>
          <button class="icon-btn" id="readerFullscreenBtn">${window.icons?.fullscreen || '⛶'}</button>
          <button class="icon-btn" id="readerSettingsBtn">${window.icons?.settings || '⚙'}</button>
        </div>
      </div>
      <div class="reader-canvas-area" id="readerCanvasArea">
        <div class="page-flip-container" id="flipContainer">
          <canvas id="pdfCanvas"></canvas>
        </div>
        <button class="reader-nav-btn reader-nav-left" id="prevPageBtn">&#8249;</button>
        <button class="reader-nav-btn reader-nav-right" id="nextPageBtn">&#8250;</button>
        <div id="readerPauseOverlay" class="reader-pause-overlay hidden">
          <div>Session paused — tap to resume</div>
        </div>
      </div>
      <div class="reader-bottombar">
        <div class="reader-controls">
          <button class="icon-btn" id="bottomPrevBtn">${window.icons?.chevronLeft || '‹'}</button>
          <input type="number" id="pageInput" min="1" value="1" class="reader-page-input" />
          <span class="reader-total-pages"> / <span id="totalPagesDisplay">1</span></span>
          <button class="icon-btn" id="bottomNextBtn">${window.icons?.chevronRight || '›'}</button>
        </div>
        <div class="reader-page-info" id="readerPageInfo">Page 1 / 1 · 0%</div>
        <div class="reader-zoom">
          <button class="icon-btn" id="zoomOutBtn">-</button>
          <span id="zoomLevelDisplay">100%</span>
          <button class="icon-btn" id="zoomInBtn">+</button>
          <button class="icon-btn" id="fitPageBtn">Fit</button>
        </div>
      </div>
      <div class="reader-progress-bar"><div class="reader-progress-fill" id="readerProgressFill"></div></div>
    `;

    await window.api.books.recordOpened(book.id);
    
    this.totalPages = await window.PDFEngine.loadDocument(book.file_path);
    if (!this.totalPages) this.totalPages = 1;
    
    this.sessionId = await window.api.sessions.startReading(book.id, startPage);
    this.sessionStartTime = Date.now();
    this.currentPage = Math.min(Math.max(1, startPage), this.totalPages);

    const canvas = document.getElementById('pdfCanvas');
    await window.PDFEngine.renderPage(this.currentPage, canvas, this.scale);

    this.bookmarks = await window.api.books.getBookmarks(book.id) || [];
    
    this.updateUI();
    this.attachEventListeners();
    this.resetIdleTimer();
  },

  async close() {
    if (this.sessionId) {
      await window.api.sessions.endReading(this.sessionId, this.currentPage);
    }
    const duration = Math.floor((Date.now() - this.sessionStartTime) / 1000);
    if (duration > 0 && this.currentBook) {
      await window.api.books.addReadingTime(this.currentBook.id, duration);
    }
    
    await window.api.analytics.refreshStreak();
    this.removeEventListeners();
    
    if (window.PDFEngine && typeof window.PDFEngine.destroy === 'function') {
      window.PDFEngine.destroy();
    }

    const overlay = document.getElementById('readerOverlay');
    if (overlay) {
      overlay.classList.add('hidden');
      overlay.innerHTML = '';
    }
    document.body.classList.remove('reader-open');
    
    document.dispatchEvent(new CustomEvent('reader:closed'));
  },

  async goToPage(n) {
    if (n < 1 || n > this.totalPages) return;
    
    const direction = n > this.currentPage ? 'next' : 'prev';
    const container = document.getElementById('flipContainer');
    const canvas = document.getElementById('pdfCanvas');
    
    if (window.PageFlip && typeof window.PageFlip.flip === 'function') {
      await window.PageFlip.flip(container, direction, async () => {
        await window.PDFEngine.renderPage(n, canvas, this.scale);
      });
    } else {
      await window.PDFEngine.renderPage(n, canvas, this.scale);
    }

    this.currentPage = n;
    await window.api.books.updateProgress(this.currentBook.id, this.currentPage, this.totalPages);
    await window.api.sessions.updatePage(this.sessionId, this.currentPage);
    
    this.updateUI();
    this.resetIdleTimer();
  },

  prev() { this.goToPage(this.currentPage - 1); },
  next() { this.goToPage(this.currentPage + 1); },

  async zoomIn() {
    this.scale = Math.min(3.0, this.scale + 0.25);
    await this.reRenderCurrentPage();
  },

  async zoomOut() {
    this.scale = Math.max(0.5, this.scale - 0.25);
    await this.reRenderCurrentPage();
  },

  async fitToPage() {
    const area = document.getElementById('readerCanvasArea');
    if (area && window.PDFEngine) {
      this.scale = 1.0; 
      await this.reRenderCurrentPage();
    }
  },

  async reRenderCurrentPage() {
    const canvas = document.getElementById('pdfCanvas');
    if (canvas) {
      await window.PDFEngine.renderPage(this.currentPage, canvas, this.scale);
      this.updateUI();
    }
  },

  toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => {
        this.isFullscreen = true;
        this.updateUI();
      }).catch(err => console.error(err));
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().then(() => {
          this.isFullscreen = false;
          this.updateUI();
        });
      }
    }
  },

  async toggleBookmark() {
    const existing = this.bookmarks.find(b => b.page === this.currentPage);
    if (existing) {
      // Remove bookmark
      await window.api.books.deleteBookmark(existing.id);
      this.bookmarks = this.bookmarks.filter(b => b.page !== this.currentPage);
      if (window.Toast) window.Toast.info('Bookmark removed');
      this.updateUI();
    } else {
      const bm = await window.api.books.addBookmark(this.currentBook.id, this.currentPage);
      this.bookmarks.push({ id: bm?.id, page: this.currentPage, time: Date.now() });
      if (window.Toast) window.Toast.success('📍 Bookmark added');
      this.updateUI();
    }
  },

  updateUI() {
    const totalPagesDisplay = document.getElementById('totalPagesDisplay');
    const pageInput = document.getElementById('pageInput');
    const pageInfo = document.getElementById('readerPageInfo');
    const progressFill = document.getElementById('readerProgressFill');
    const zoomLevelDisplay = document.getElementById('zoomLevelDisplay');
    const bookmarkBtn = document.getElementById('readerBookmarkBtn');

    if (totalPagesDisplay) totalPagesDisplay.textContent = this.totalPages;
    if (pageInput) {
      pageInput.value = this.currentPage;
      pageInput.max = this.totalPages;
    }

    const pct = Math.round((this.currentPage / this.totalPages) * 100);
    if (pageInfo) pageInfo.textContent = `Page ${this.currentPage} / ${this.totalPages} · ${pct}%`;
    if (progressFill) progressFill.style.width = `${pct}%`;
    if (zoomLevelDisplay) zoomLevelDisplay.textContent = `${Math.round(this.scale * 100)}%`;

    if (bookmarkBtn) {
      const isBookmarked = this.bookmarks.some(b => b.page === this.currentPage);
      if (isBookmarked) {
        bookmarkBtn.classList.add('active');
        bookmarkBtn.style.color = 'var(--accent-color, #ffaa00)';
      } else {
        bookmarkBtn.classList.remove('active');
        bookmarkBtn.style.color = '';
      }
    }
    
    const fsBtn = document.getElementById('readerFullscreenBtn');
    if (fsBtn) {
      fsBtn.innerHTML = document.fullscreenElement
        ? (window.icons?.fullscreenExit || '⛶')
        : (window.icons?.fullscreen || '⛶');
    }
  },

  resetIdleTimer() {
    if (this.isPaused) {
      this.resumeSession();
    }
    if (this.idleTimer) clearTimeout(this.idleTimer);
    
    this.idleTimer = setTimeout(() => this.pauseSession(), 300000); // 5 minutes
  },

  async pauseSession() {
    this.isPaused = true;
    const overlay = document.getElementById('readerPauseOverlay');
    if (overlay) overlay.classList.remove('hidden');
    
    if (this.sessionId) {
      await window.api.sessions.endReading(this.sessionId, this.currentPage);
      this.sessionId = null;
    }
  },

  async resumeSession() {
    this.isPaused = false;
    const overlay = document.getElementById('readerPauseOverlay');
    if (overlay) overlay.classList.add('hidden');
    
    if (this.currentBook) {
      this.sessionId = await window.api.sessions.startReading(this.currentBook.id, this.currentPage);
    }
  },

  handleKeydown(e) {
    this.resetIdleTimer();
    
    if (e.key === 'ArrowRight' || e.key === ' ') {
      e.preventDefault();
      this.next();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      this.prev();
    } else if (e.key === 'Escape') {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else {
        this.close();
      }
    } else if (e.ctrlKey && (e.key === '=' || e.key === '+')) {
      e.preventDefault();
      this.zoomIn();
    } else if (e.ctrlKey && e.key === '-') {
      e.preventDefault();
      this.zoomOut();
    } else if (e.ctrlKey && e.key === '0') {
      e.preventDefault();
      this.fitToPage();
    } else if (e.key.toLowerCase() === 'b') {
      e.preventDefault();
      this.toggleBookmark();
    }
  },

  handleInteraction() {
    this.resetIdleTimer();
  },

  attachEventListeners() {
    this._keydownHandler = this.handleKeydown.bind(this);
    this._interactionHandler = this.handleInteraction.bind(this);
    
    document.addEventListener('keydown', this._keydownHandler);
    document.addEventListener('mousemove', this._interactionHandler);
    document.addEventListener('click', this._interactionHandler);
    document.addEventListener('touchstart', this._interactionHandler);

    document.getElementById('readerBackBtn')?.addEventListener('click', () => this.close());
    document.getElementById('prevPageBtn')?.addEventListener('click', () => this.prev());
    document.getElementById('nextPageBtn')?.addEventListener('click', () => this.next());
    document.getElementById('bottomPrevBtn')?.addEventListener('click', () => this.prev());
    document.getElementById('bottomNextBtn')?.addEventListener('click', () => this.next());
    
    document.getElementById('zoomInBtn')?.addEventListener('click', () => this.zoomIn());
    document.getElementById('zoomOutBtn')?.addEventListener('click', () => this.zoomOut());
    document.getElementById('fitPageBtn')?.addEventListener('click', () => this.fitToPage());
    document.getElementById('readerFullscreenBtn')?.addEventListener('click', () => this.toggleFullscreen());
    document.getElementById('readerBookmarkBtn')?.addEventListener('click', () => this.toggleBookmark());

    const pageInput = document.getElementById('pageInput');
    if (pageInput) {
      pageInput.addEventListener('change', (e) => {
        const val = parseInt(e.target.value, 10);
        if (!isNaN(val)) this.goToPage(val);
      });
    }

    const pauseOverlay = document.getElementById('readerPauseOverlay');
    if (pauseOverlay) {
      pauseOverlay.addEventListener('click', () => {
        this.resumeSession();
      });
    }
  },

  removeEventListeners() {
    if (this._keydownHandler) document.removeEventListener('keydown', this._keydownHandler);
    if (this._interactionHandler) {
      document.removeEventListener('mousemove', this._interactionHandler);
      document.removeEventListener('click', this._interactionHandler);
      document.removeEventListener('touchstart', this._interactionHandler);
    }
    if (this.idleTimer) clearTimeout(this.idleTimer);
  }
};
