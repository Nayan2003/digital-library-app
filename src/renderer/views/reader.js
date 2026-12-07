/**
 * 3D Flipbook Reader View — Personal Library
 * Realistic open physical book reading experience with dual-page rendering,
 * flat 2D straight-on axis, realistic 3D page flip animations, TOC, in-book search,
 * bookmarks drawer, dedicated light/dark mode buttons, and smooth responsive navigation.
 */

window.ReaderView = {
  currentBook: null,
  currentPage: 1,
  totalPages: 1,
  currentSpread: 0,
  maxSpreads: 0,
  sessionId: null,
  scale: 1.0,
  zoomLevel: 1.0,
  readingMode: 'dark', // 'light' | 'sepia' | 'dark'
  viewMode: 'spread', // 'spread' | 'single' | 'scroll'
  _scrollObserver: null,
  _renderedScrollPages: new Set(),
  isFullscreen: false,
  idleTimer: null,
  toolbarHideTimer: null,
  bookmarks: [],
  sessionStartTime: null,
  isPaused: false,
  activeDrawer: null, // 'toc' | 'bookmarks' | 'search'
  outline: [],
  searchResults: [],
  isSearching: false,

  /**
   * Opens a book in the 3D flipbook reader.
   * @param {Object} book - Book metadata object
   * @param {number} startPage - 1-based starting page number
   */
  async open(book, startPage = 1) {
    this.currentBook = book;
    this.currentPage = Math.max(1, startPage);
    this.zoomLevel = parseFloat((window.api.settings && await window.api.settings.get('readerZoom')) || '1.0') || 1.0;
    this.readingMode = (window.api.settings && await window.api.settings.get('readingMode')) || 'dark';
    this.viewMode = (window.api.settings && await window.api.settings.get('readerViewMode')) || 'spread';
    this._renderedScrollPages = new Set();

    let overlay = document.getElementById('readerOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'readerOverlay';
      overlay.className = 'reader-overlay';
      document.body.appendChild(overlay);
    }
    overlay.className = `reader-overlay theme-${this.readingMode}`;
    overlay.classList.remove('hidden');
    document.body.classList.add('reader-open');

    // Build the Reader DOM Structure
    overlay.innerHTML = `
      <!-- Top Floating Toolbar -->
      <header class="fb-topbar fb-toolbar-autohide" id="fbTopbar">
        <div class="fb-topbar-left">
          <button class="fb-btn" id="fbBackBtn" title="Back to Library (Esc)">
            ${window.icons?.arrowLeft || '←'} <span>Library</span>
          </button>
          <div class="fb-book-meta">
            <span class="fb-book-title" id="fbBookTitle">${this.escapeHtml(book.title || 'Untitled Book')}</span>
            <span class="fb-book-author" id="fbBookAuthor">${this.escapeHtml(book.author || 'Unknown Author')}</span>
          </div>
        </div>

        <div class="fb-topbar-right">
          <!-- View Mode Switcher: Single / Dual 3D / Continuous Scroll -->
          <div class="fb-view-group">
            <button class="fb-mode-btn ${this.viewMode === 'single' ? 'active' : ''}" id="fbViewSingleBtn" title="Single Page View (1)">
              <span>📄</span> <span>Single</span>
            </button>
            <button class="fb-mode-btn ${this.viewMode === 'spread' ? 'active' : ''}" id="fbViewSpreadBtn" title="Dual 3D Book View (2)">
              <span>📖</span> <span>Dual</span>
            </button>
            <button class="fb-mode-btn ${this.viewMode === 'scroll' ? 'active' : ''}" id="fbViewScrollBtn" title="Continuous Scroll (3)">
              <span>📜</span> <span>Scroll</span>
            </button>
          </div>

          <!-- Light / Sepia / Dark Mode Toggle Buttons -->
          <div class="fb-mode-group">
            <button class="fb-mode-btn ${this.readingMode === 'light' ? 'active' : ''}" id="fbModeLightBtn" title="Light Mode">
              <span>☀️</span>
            </button>
            <button class="fb-mode-btn ${this.readingMode === 'sepia' ? 'active' : ''}" id="fbModeSepiaBtn" title="Sepia Mode">
              <span>📜</span>
            </button>
            <button class="fb-mode-btn ${this.readingMode === 'dark' ? 'active' : ''}" id="fbModeDarkBtn" title="Dark Mode">
              <span>🌙</span>
            </button>
          </div>

          <button class="fb-btn fb-btn-icon" id="fbTocBtn" title="Table of Contents">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="15" y2="12"/><line x1="3" y1="18" x2="18" y2="18"/></svg>
          </button>
          <button class="fb-btn fb-btn-icon" id="fbSearchBtn" title="Search in Book">
            ${window.icons?.search || '🔍'}
          </button>
          <button class="fb-btn fb-btn-icon" id="fbBookmarkToggleBtn" title="Bookmark this page (B)">
            ${window.icons?.bookmark || '🔖'}
          </button>
          <button class="fb-btn fb-btn-icon" id="fbBookmarksListBtn" title="View Bookmarks">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><polyline points="10 2 10 10 13 7 16 10 16 2"/></svg>
          </button>
          <button class="fb-btn fb-btn-icon" id="fbFullscreenBtn" title="Toggle Fullscreen (F11)">
            ${window.icons?.fullscreen || '⛶'}
          </button>
        </div>
      </header>

      <!-- 3D Stage & Viewport (Flat Orthographic Alignment) -->
      <main class="fb-viewport" id="fbViewport">
        <!-- Floating Navigation Arrows -->
        <button class="fb-nav-arrow fb-nav-prev" id="fbNavPrev" title="Previous Page (←)">
          ${window.icons?.chevronLeft || '‹'}
        </button>
        <button class="fb-nav-arrow fb-nav-next" id="fbNavNext" title="Next Page (→)">
          ${window.icons?.chevronRight || '›'}
        </button>

        <!-- Zoom Scaling Wrapper -->
        <div class="fb-zoom-wrapper" id="fbZoomWrapper">
          <!-- Physical Book Spread -->
          <div class="fb-book" id="fbBook">
            <div class="fb-book-spread" id="fbBookSpread">
              <!-- Page Stack Depth Layers -->
              <div class="fb-stack-left"></div>
              <div class="fb-stack-right"></div>

              <!-- Left Page Container -->
              <div class="fb-page fb-page-left" id="fbPageLeft">
                <div class="fb-page-header">
                  <span id="fbLeftHeaderTitle"></span>
                  <span id="fbLeftHeaderPage"></span>
                </div>
                <div class="fb-page-content" id="fbLeftContent">
                  <canvas id="fbCanvasLeft" class="fb-page-canvas"></canvas>
                </div>
                <div class="fb-page-footer">
                  <span id="fbLeftPageNumber"></span>
                </div>
                <div class="fb-corner-hint fb-corner-hint-left" id="fbCornerLeft" title="Click to flip back"></div>
              </div>

              <!-- Center Book Spine Groove -->
              <div class="fb-spine"></div>

              <!-- Right Page Container -->
              <div class="fb-page fb-page-right" id="fbPageRight">
                <div class="fb-page-header">
                  <span id="fbRightHeaderPage"></span>
                  <span id="fbRightHeaderTitle"></span>
                </div>
                <div class="fb-page-content" id="fbRightContent">
                  <canvas id="fbCanvasRight" class="fb-page-canvas"></canvas>
                </div>
                <div class="fb-page-footer">
                  <span id="fbRightPageNumber"></span>
                </div>
                <div class="fb-corner-hint fb-corner-hint-right" id="fbCornerRight" title="Click to flip forward"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Single Page Stage -->
        <div class="fb-single-stage hidden" id="fbSingleStage">
          <div class="fb-single-page" id="fbSinglePage">
            <canvas id="fbCanvasSingle"></canvas>
            <div class="fb-text-layer" id="fbTextSingle"></div>
          </div>
        </div>

        <!-- Continuous Scroll Stage -->
        <div class="fb-scroll-stage hidden" id="fbScrollStage"></div>

        <!-- Session Inactivity Pause Overlay -->
        <div id="fbPauseOverlay" class="reader-pause-overlay hidden">
          <div style="background: rgba(13,15,23,0.9); padding: 24px 36px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.15); text-align: center; backdrop-filter: blur(10px); cursor: pointer;">
            <div style="font-size: 28px; margin-bottom: 8px;">📖</div>
            <div style="font-size: 16px; font-weight: 600;">Reading Session Paused</div>
            <div style="font-size: 13px; opacity: 0.7; margin-top: 4px;">Click anywhere to resume reading</div>
          </div>
        </div>
      </main>

      <!-- Bottom Floating Control Bar -->
      <footer class="fb-bottombar fb-toolbar-autohide" id="fbBottombar">
        <div class="fb-bottom-left">
          <button class="fb-btn fb-btn-icon" id="fbBottomPrev" title="Previous Page">
            ${window.icons?.chevronLeft || '‹'}
          </button>
          <div class="fb-page-selector">
            <span>Page</span>
            <input type="number" id="fbPageInput" class="fb-page-input" min="1" value="1" />
            <span>of <span id="fbTotalPagesDisplay">1</span></span>
          </div>
          <button class="fb-btn fb-btn-icon" id="fbBottomNext" title="Next Page">
            ${window.icons?.chevronRight || '›'}
          </button>
        </div>

        <div class="fb-bottom-center">
          <div class="fb-progress-wrap">
            <input type="range" id="fbSlider" class="fb-slider" min="1" max="1" value="1" />
          </div>
        </div>

        <div class="fb-bottom-right">
          <!-- Zoom Cluster -->
          <div class="fb-zoom-group">
            <button class="fb-zoom-btn" id="fbZoomOut" title="Zoom Out (Ctrl -)">−</button>
            <span class="fb-zoom-text" id="fbZoomText">100%</span>
            <button class="fb-zoom-btn" id="fbZoomIn" title="Zoom In (Ctrl +)">+</button>
            <button class="fb-btn fb-btn-icon" id="fbZoomFit" style="height: 28px; border: none; font-size: 11px; padding: 0 6px;" title="Reset Zoom (Ctrl 0)">Fit</button>
          </div>
        </div>
      </footer>

      <!-- Side Drawer Backdrop -->
      <div class="fb-drawer-backdrop" id="fbDrawerBackdrop"></div>

      <!-- Slide-in Drawer Panels -->
      <aside class="fb-drawer" id="fbDrawer">
        <div class="fb-drawer-header">
          <span class="fb-drawer-title" id="fbDrawerTitle">Table of Contents</span>
          <button class="fb-btn fb-btn-icon" id="fbDrawerCloseBtn">${window.icons?.close || '✕'}</button>
        </div>
        <div class="fb-drawer-body" id="fbDrawerBody"></div>
      </aside>
    `;

    // 1. Attach event listeners immediately so UI responds without delay
    this.attachEventListeners();
    this.resetIdleTimer();
    this.resetToolbarTimer();

    // 2. Initialize Database & File Session
    try {
      await window.api.books.recordOpened(book.id);
    } catch (e) {}

    try {
      this.totalPages = await window.PDFEngine.loadDocument(book.file_path);
    } catch (err) {
      console.error('Error loading PDF document:', err);
      if (window.Toast) window.Toast.error('Could not load PDF document');
      this.totalPages = 1;
    }
    if (!this.totalPages || this.totalPages < 1) this.totalPages = 1;

    // Calculate Spreads (Spread 0 = Cover, Spread 1 = P1-P2, Spread 2 = P3-P4...)
    this.maxSpreads = Math.ceil(this.totalPages / 2);
    this.currentSpread = this.pageToSpread(this.currentPage);

    try {
      this.sessionId = await window.api.sessions.startReading(book.id, this.currentPage);
      this.sessionStartTime = Date.now();
      this.bookmarks = (await window.api.books.getBookmarks(book.id)) || [];
    } catch (e) {}

    // Preload outline in background
    window.PDFEngine.getOutline().then(outline => {
      this.outline = outline || [];
    }).catch(() => {});

    // Render Initial View Mode
    await this.renderActiveView();
    this.updateControlsUI();
  },

  /**
   * Helper to map page number to spread index.
   */
  pageToSpread(pageNum) {
    if (pageNum <= 0) return 0;
    return Math.floor((pageNum - 1) / 2) + 1;
  },

  /**
   * Helper to get left and right page numbers for a given spread.
   */
  getSpreadPages(spreadIndex) {
    if (spreadIndex === 0) {
      return { left: null, right: 1, isCover: true };
    }
    const leftPage = (spreadIndex - 1) * 2 + 1;
    const rightPage = leftPage + 1;
    return {
      left: leftPage <= this.totalPages ? leftPage : null,
      right: rightPage <= this.totalPages ? rightPage : null,
      isCover: false,
    };
  },

  /**
   * Renders the current spread onto left and right pages.
   */
  async renderSpread(spreadIndex) {
    const { left, right, isCover } = this.getSpreadPages(spreadIndex);
    const leftPageEl = document.getElementById('fbPageLeft');
    const rightPageEl = document.getElementById('fbPageRight');
    const canvasLeft = document.getElementById('fbCanvasLeft');
    const canvasRight = document.getElementById('fbCanvasRight');
    const leftHeader = document.getElementById('fbLeftHeaderTitle');
    const rightHeader = document.getElementById('fbRightHeaderTitle');
    const leftNum = document.getElementById('fbLeftPageNumber');
    const rightNum = document.getElementById('fbRightPageNumber');

    if (!leftPageEl || !rightPageEl) return;

    // Render Left Page
    if (left !== null && left >= 1) {
      leftPageEl.classList.remove('fb-page-blank');
      if (canvasLeft) canvasLeft.style.display = 'block';
      if (leftHeader) leftHeader.textContent = this.currentBook?.title || '';
      if (leftNum) leftNum.textContent = left;
      if (canvasLeft && window.PDFEngine) {
        try {
          await window.PDFEngine.renderPage(left, canvasLeft, this.scale);
        } catch (e) {}
      }
    } else {
      if (canvasLeft) canvasLeft.style.display = 'none';
      if (leftHeader) leftHeader.textContent = '';
      if (leftNum) leftNum.textContent = '';
      leftPageEl.classList.add('fb-page-blank');
    }

    // Render Right Page (or Cover)
    if (isCover) {
      rightPageEl.classList.remove('fb-page-blank');
      if (canvasRight) canvasRight.style.display = 'none';
      if (rightHeader) rightHeader.textContent = '';
      if (rightNum) rightNum.textContent = '';

      // Render Cover Artwork
      let coverContainer = document.getElementById('fbCoverCard');
      if (!coverContainer) {
        coverContainer = document.createElement('div');
        coverContainer.id = 'fbCoverCard';
        coverContainer.className = 'fb-cover';
        coverContainer.innerHTML = `
          <div class="fb-cover-border"></div>
          <div class="fb-cover-inner-border"></div>
          <div class="fb-cover-emblem">📚</div>
          <div class="fb-cover-title">${this.escapeHtml(this.currentBook?.title || 'Personal Library')}</div>
          <div class="fb-cover-author">${this.escapeHtml(this.currentBook?.author || 'Author')}</div>
          <div class="fb-cover-footer">Digital Edition • Personal Library</div>
        `;
        document.getElementById('fbRightContent')?.appendChild(coverContainer);
      } else {
        coverContainer.style.display = 'flex';
      }
    } else {
      const cover = document.getElementById('fbCoverCard');
      if (cover) cover.style.display = 'none';

      if (right !== null && right <= this.totalPages) {
        rightPageEl.classList.remove('fb-page-blank');
        if (canvasRight) canvasRight.style.display = 'block';
        if (rightHeader) rightHeader.textContent = this.currentBook?.title || '';
        if (rightNum) rightNum.textContent = right;
        if (canvasRight && window.PDFEngine) {
          try {
            await window.PDFEngine.renderPage(right, canvasRight, this.scale);
          } catch (e) {}
        }
      } else {
        if (canvasRight) canvasRight.style.display = 'none';
        if (rightHeader) rightHeader.textContent = '';
        if (rightNum) rightNum.textContent = '';
        rightPageEl.classList.add('fb-page-blank');
      }
    }

    // Update active reading page pointer
    this.currentPage = left || right || 1;
    this.currentSpread = spreadIndex;

    // Save Progress & Sync Session
    if (this.currentBook) {
      window.api.books.updateProgress(this.currentBook.id, this.currentPage, this.totalPages).catch(() => {});
    }
    if (this.sessionId) {
      window.api.sessions.updatePage(this.sessionId, this.currentPage).catch(() => {});
    }

    this.updateControlsUI();
  },

  /**
   * Switch between 'spread' (Dual 3D), 'single', and 'scroll' view modes.
   */
  async setViewMode(mode) {
    if (!['spread', 'single', 'scroll'].includes(mode)) return;
    this.viewMode = mode;
    if (window.api.settings) {
      window.api.settings.set('readerViewMode', mode).catch(() => {});
    }
    await this.renderActiveView();
    this.updateControlsUI();
  },

  /**
   * Renders the currently selected viewMode ('spread', 'single', or 'scroll').
   */
  async renderActiveView() {
    const zoomWrapper = document.getElementById('fbZoomWrapper');
    const singleStage = document.getElementById('fbSingleStage');
    const scrollStage = document.getElementById('fbScrollStage');
    const navPrev = document.getElementById('fbNavPrev');
    const navNext = document.getElementById('fbNavNext');

    if (this._scrollObserver) {
      this._scrollObserver.disconnect();
      this._scrollObserver = null;
    }

    if (this.viewMode === 'spread') {
      zoomWrapper?.classList.remove('hidden');
      singleStage?.classList.add('hidden');
      scrollStage?.classList.add('hidden');
      navPrev?.classList.remove('hidden');
      navNext?.classList.remove('hidden');
      this.currentSpread = this.pageToSpread(this.currentPage);
      await this.renderSpread(this.currentSpread);
    } else if (this.viewMode === 'single') {
      zoomWrapper?.classList.add('hidden');
      singleStage?.classList.remove('hidden');
      scrollStage?.classList.add('hidden');
      navPrev?.classList.remove('hidden');
      navNext?.classList.remove('hidden');
      await this.renderSinglePage(this.currentPage);
    } else if (this.viewMode === 'scroll') {
      zoomWrapper?.classList.add('hidden');
      singleStage?.classList.add('hidden');
      scrollStage?.classList.remove('hidden');
      navPrev?.classList.add('hidden');
      navNext?.classList.add('hidden');
      await this.renderScrollMode();
    }
  },

  async renderSinglePage(pageNum) {
    this.currentPage = Math.max(1, Math.min(this.totalPages, pageNum));
    const canvas = document.getElementById('fbCanvasSingle');
    const textLayer = document.getElementById('fbTextSingle');
    if (canvas && window.PDFEngine) {
      try {
        await window.PDFEngine.renderPage(this.currentPage, canvas, 1.25 * this.zoomLevel, textLayer);
      } catch (e) {}
    }
    this._syncProgress();
    this.updateControlsUI();
  },

  async renderScrollMode() {
    const stage = document.getElementById('fbScrollStage');
    if (!stage || !window.PDFEngine) return;

    this._renderedScrollPages.clear();
    const renderScale = 1.15 * this.zoomLevel;
    const baseSize = await window.PDFEngine.getPageSize(1, renderScale);

    const frag = document.createDocumentFragment();
    for (let p = 1; p <= this.totalPages; p++) {
      const wrap = document.createElement('div');
      wrap.className = 'fb-scroll-page';
      wrap.dataset.scrollPage = String(p);
      wrap.style.width = `${baseSize.width}px`;
      wrap.style.height = `${baseSize.height}px`;
      wrap.innerHTML = `<canvas></canvas><div class="fb-text-layer"></div><span class="fb-scroll-badge">${p} / ${this.totalPages}</span>`;
      frag.appendChild(wrap);
    }
    stage.innerHTML = '';
    stage.appendChild(frag);

    // Lazy-render pages with IntersectionObserver
    this._scrollObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const p = parseInt(entry.target.dataset.scrollPage, 10);
        if (!this._renderedScrollPages.has(p)) {
          this._renderedScrollPages.add(p);
          const canvas = entry.target.querySelector('canvas');
          const textLayer = entry.target.querySelector('.fb-text-layer');
          window.PDFEngine.renderPage(p, canvas, renderScale, textLayer).then(() => {
            if (canvas.style.width) entry.target.style.width = canvas.style.width;
            if (canvas.style.height) entry.target.style.height = canvas.style.height;
          }).catch(() => {});
        }
        if (entry.intersectionRatio >= 0.4 && this.currentPage !== p) {
          this.currentPage = p;
          this._syncProgress();
          this.updateControlsUI();
        }
      }
    }, { root: stage, rootMargin: '400px 0px', threshold: [0.05, 0.45] });

    stage.querySelectorAll('.fb-scroll-page').forEach(el => this._scrollObserver.observe(el));

    // Jump to saved currentPage
    const targetEl = stage.querySelector(`[data-scroll-page="${this.currentPage}"]`);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'instant', block: 'start' });
    }
  },

  _syncProgress() {
    if (this.currentBook) {
      window.api.books.updateProgress(this.currentBook.id, this.currentPage, this.totalPages).catch(() => {});
    }
    if (this.sessionId) {
      window.api.sessions.updatePage(this.sessionId, this.currentPage).catch(() => {});
    }
  },

  /**
   * Flips forward to the next spread/page.
   */
  async next() {
    if (this.viewMode === 'single') {
      if (this.currentPage >= this.totalPages) return;
      await this.renderSinglePage(this.currentPage + 1);
      this.resetIdleTimer();
      return;
    }
    if (this.viewMode === 'scroll') {
      await this.goToPage(Math.min(this.totalPages, this.currentPage + 1));
      return;
    }
    if (this.currentSpread >= this.maxSpreads || (window.PageFlip && window.PageFlip.isAnimating())) return;
    const nextSpread = this.currentSpread + 1;
    const spreadEl = document.getElementById('fbBookSpread');

    const rightPageEl = document.getElementById('fbPageRight');
    const frontFace = rightPageEl ? rightPageEl.cloneNode(true) : '';

    const { left: nextLeft } = this.getSpreadPages(nextSpread);
    let backFace = document.createElement('div');
    backFace.className = 'fb-page fb-page-left';
    if (nextLeft && window.PDFEngine) {
      const tempCanvas = document.createElement('canvas');
      try {
        await window.PDFEngine.renderPage(nextLeft, tempCanvas, this.scale);
        backFace.appendChild(tempCanvas);
      } catch (e) {}
    }

    if (window.PageFlip) {
      await window.PageFlip.flip({
        bookSpread: spreadEl,
        direction: 'forward',
        frontContent: frontFace,
        backContent: backFace,
        onComplete: async () => {
          await this.renderSpread(nextSpread);
        },
      });
    } else {
      await this.renderSpread(nextSpread);
    }

    this.resetIdleTimer();
  },

  /**
   * Flips backward to the previous spread/page.
   */
  async prev() {
    if (this.viewMode === 'single') {
      if (this.currentPage <= 1) return;
      await this.renderSinglePage(this.currentPage - 1);
      this.resetIdleTimer();
      return;
    }
    if (this.viewMode === 'scroll') {
      await this.goToPage(Math.max(1, this.currentPage - 1));
      return;
    }
    if (this.currentSpread <= 0 || (window.PageFlip && window.PageFlip.isAnimating())) return;
    const prevSpread = this.currentSpread - 1;
    const spreadEl = document.getElementById('fbBookSpread');

    const leftPageEl = document.getElementById('fbPageLeft');
    const frontFace = leftPageEl ? leftPageEl.cloneNode(true) : '';

    const { right: prevRight, isCover } = this.getSpreadPages(prevSpread);
    let backFace = document.createElement('div');
    backFace.className = 'fb-page fb-page-right';
    if (isCover) {
      backFace.innerHTML = `<div class="fb-cover" style="position:relative; height:100%;"><div class="fb-cover-title">${this.escapeHtml(this.currentBook?.title)}</div></div>`;
    } else if (prevRight && window.PDFEngine) {
      const tempCanvas = document.createElement('canvas');
      try {
        await window.PDFEngine.renderPage(prevRight, tempCanvas, this.scale);
        backFace.appendChild(tempCanvas);
      } catch (e) {}
    }

    if (window.PageFlip) {
      await window.PageFlip.flip({
        bookSpread: spreadEl,
        direction: 'backward',
        frontContent: frontFace,
        backContent: backFace,
        onComplete: async () => {
          await this.renderSpread(prevSpread);
        },
      });
    } else {
      await this.renderSpread(prevSpread);
    }

    this.resetIdleTimer();
  },

  /**
   * Navigates directly to a target page number with validation.
   */
  async goToPage(pageNum) {
    const p = parseInt(pageNum, 10);
    if (isNaN(p) || p < 1 || p > this.totalPages) {
      if (window.Toast) window.Toast.error(`Invalid page. Enter a page between 1 and ${this.totalPages}`);
      return;
    }
    if (this.viewMode === 'single') {
      await this.renderSinglePage(p);
    } else if (this.viewMode === 'scroll') {
      this.currentPage = p;
      const el = document.querySelector(`#fbScrollStage [data-scroll-page="${p}"]`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      this._syncProgress();
      this.updateControlsUI();
    } else {
      const targetSpread = this.pageToSpread(p);
      if (targetSpread !== this.currentSpread) {
        await this.renderSpread(targetSpread);
      }
    }
    this.closeDrawer();
  },

  /**
   * Closes the reader and cleans up session/memory safely.
   */
  async close() {
    try {
      if (this.sessionId) {
        await window.api.sessions.endReading(this.sessionId, this.currentPage);
        this.sessionId = null;
      }
      const duration = Math.floor((Date.now() - (this.sessionStartTime || Date.now())) / 1000);
      if (duration > 0 && this.currentBook) {
        await window.api.books.addReadingTime(this.currentBook.id, duration);
      }
      await window.api.analytics.refreshStreak().catch(() => {});
    } catch (e) {
      console.warn('Session end notification error:', e);
    }

    if (this._scrollObserver) {
      this._scrollObserver.disconnect();
      this._scrollObserver = null;
    }

    this.removeEventListeners();

    if (window.PDFEngine && typeof window.PDFEngine.destroy === 'function') {
      try {
        window.PDFEngine.destroy();
      } catch (e) {}
    }

    const overlay = document.getElementById('readerOverlay');
    if (overlay) {
      overlay.classList.add('hidden');
      overlay.innerHTML = '';
    }
    document.body.classList.remove('reader-open');

    // Notify parent view / router to refresh
    document.dispatchEvent(new CustomEvent('reader:closed'));
  },

  /**
   * Updates top/bottom toolbar controls and indicators.
   */
  updateControlsUI() {
    const pageInput = document.getElementById('fbPageInput');
    const totalPagesDisplay = document.getElementById('fbTotalPagesDisplay');
    const slider = document.getElementById('fbSlider');
    const prevBtn = document.getElementById('fbNavPrev');
    const nextBtn = document.getElementById('fbNavNext');
    const bottomPrev = document.getElementById('fbBottomPrev');
    const bottomNext = document.getElementById('fbBottomNext');
    const bookmarkBtn = document.getElementById('fbBookmarkToggleBtn');
    const fsBtn = document.getElementById('fbFullscreenBtn');
    const zoomText = document.getElementById('fbZoomText');

    if (pageInput) {
      pageInput.value = this.currentPage;
      pageInput.max = this.totalPages;
    }
    if (totalPagesDisplay) totalPagesDisplay.textContent = this.totalPages;

    if (slider) {
      slider.max = this.totalPages;
      slider.value = this.currentPage;
    }

    const canPrev = this.viewMode === 'spread' ? this.currentSpread > 0 : this.currentPage > 1;
    const canNext = this.viewMode === 'spread' ? this.currentSpread < this.maxSpreads : this.currentPage < this.totalPages;

    if (prevBtn) prevBtn.disabled = !canPrev;
    if (bottomPrev) bottomPrev.disabled = !canPrev;
    if (nextBtn) nextBtn.disabled = !canNext;
    if (bottomNext) bottomNext.disabled = !canNext;

    if (bookmarkBtn) {
      const isBookmarked = this.bookmarks.some(b => b.page === this.currentPage);
      if (isBookmarked) {
        bookmarkBtn.classList.add('active');
      } else {
        bookmarkBtn.classList.remove('active');
      }
    }

    if (fsBtn) {
      fsBtn.innerHTML = document.fullscreenElement
        ? (window.icons?.fullscreenExit || '⛶')
        : (window.icons?.fullscreen || '⛶');
    }

    if (zoomText) {
      zoomText.textContent = `${Math.round(this.zoomLevel * 100)}%`;
    }

    const lightBtn = document.getElementById('fbModeLightBtn');
    const sepiaBtn = document.getElementById('fbModeSepiaBtn');
    const darkBtn = document.getElementById('fbModeDarkBtn');
    if (lightBtn) lightBtn.classList.toggle('active', this.readingMode === 'light');
    if (sepiaBtn) sepiaBtn.classList.toggle('active', this.readingMode === 'sepia');
    if (darkBtn) darkBtn.classList.toggle('active', this.readingMode === 'dark');

    document.getElementById('fbViewSingleBtn')?.classList.toggle('active', this.viewMode === 'single');
    document.getElementById('fbViewSpreadBtn')?.classList.toggle('active', this.viewMode === 'spread');
    document.getElementById('fbViewScrollBtn')?.classList.toggle('active', this.viewMode === 'scroll');
  },

  /**
   * Zoom In/Out/Fit controls.
   */
  zoomIn() {
    this.zoomLevel = Math.min(2.0, this.zoomLevel + 0.15);
    this.applyZoom();
  },

  zoomOut() {
    this.zoomLevel = Math.max(0.65, this.zoomLevel - 0.15);
    this.applyZoom();
  },

  resetZoom() {
    this.zoomLevel = 1.0;
    this.applyZoom();
  },

  applyZoom() {
    if (this.viewMode === 'spread') {
      const wrapper = document.getElementById('fbZoomWrapper');
      if (wrapper) {
        wrapper.style.transform = `scale(${this.zoomLevel})`;
      }
    } else if (this.viewMode === 'single') {
      this.renderSinglePage(this.currentPage);
    } else if (this.viewMode === 'scroll') {
      this.renderScrollMode();
    }
    this.updateControlsUI();
  },

  /**
   * Toggle Fullscreen.
   */
  toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => {
        this.isFullscreen = true;
        this.updateControlsUI();
      }).catch(() => {});
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().then(() => {
          this.isFullscreen = false;
          this.updateControlsUI();
        }).catch(() => {});
      }
    }
  },

  /**
   * Toggle Bookmark for the current page.
   */
  async toggleBookmark() {
    const targetPage = this.currentPage;
    const existing = this.bookmarks.find(b => b.page === targetPage);

    if (existing) {
      await window.api.books.deleteBookmark(existing.id);
      this.bookmarks = this.bookmarks.filter(b => b.page !== targetPage);
      if (window.Toast) window.Toast.info(`Bookmark removed for page ${targetPage}`);
    } else {
      const bm = await window.api.books.addBookmark(this.currentBook.id, targetPage, `Page ${targetPage}`);
      this.bookmarks.push({ id: bm?.id || Date.now(), page: targetPage, time: Date.now() });
      if (window.Toast) window.Toast.success(`📍 Page ${targetPage} bookmarked`);
    }

    this.updateControlsUI();
    if (this.activeDrawer === 'bookmarks') {
      this.renderBookmarksDrawer();
    }
  },

  /**
   * Switch reading mode theme (Light, Dark).
   */
  setReadingMode(mode) {
    this.readingMode = mode;
    const overlay = document.getElementById('readerOverlay');
    if (overlay) {
      overlay.className = `reader-overlay theme-${mode}`;
    }
    const lightBtn = document.getElementById('fbModeLightBtn');
    const sepiaBtn = document.getElementById('fbModeSepiaBtn');
    const darkBtn = document.getElementById('fbModeDarkBtn');
    if (lightBtn) lightBtn.classList.toggle('active', mode === 'light');
    if (sepiaBtn) sepiaBtn.classList.toggle('active', mode === 'sepia');
    if (darkBtn) darkBtn.classList.toggle('active', mode === 'dark');

    if (window.api.settings) {
      window.api.settings.set('readingMode', mode).catch(() => {});
    }
  },

  /**
   * Side Drawer Management (TOC, Bookmarks, Search).
   */
  openDrawer(type) {
    this.activeDrawer = type;
    const drawer = document.getElementById('fbDrawer');
    const backdrop = document.getElementById('fbDrawerBackdrop');
    const title = document.getElementById('fbDrawerTitle');

    if (!drawer || !backdrop) return;

    backdrop.classList.add('active');
    drawer.classList.add('active');

    if (type === 'toc') {
      if (title) title.innerHTML = `<span>📑</span> Table of Contents`;
      this.renderTocDrawer();
    } else if (type === 'bookmarks') {
      if (title) title.innerHTML = `<span>🔖</span> Bookmarks`;
      this.renderBookmarksDrawer();
    } else if (type === 'search') {
      if (title) title.innerHTML = `<span>🔍</span> Search in Book`;
      this.renderSearchDrawer();
    }
  },

  closeDrawer() {
    this.activeDrawer = null;
    const drawer = document.getElementById('fbDrawer');
    const backdrop = document.getElementById('fbDrawerBackdrop');
    if (drawer) drawer.classList.remove('active');
    if (backdrop) backdrop.classList.remove('active');
  },

  renderTocDrawer() {
    const body = document.getElementById('fbDrawerBody');
    if (!body) return;

    if (!this.outline || this.outline.length === 0) {
      const count = Math.min(10, Math.ceil(this.totalPages / 15));
      const items = [];
      for (let i = 1; i <= count; i++) {
        const p = (i - 1) * 15 + 1;
        items.push({ title: `Chapter ${i}`, page: p });
      }
      body.innerHTML = `
        <div style="font-size:12px; opacity:0.6; margin-bottom:12px;">Document Outline</div>
        <ul class="fb-toc-list">
          ${items.map(it => `
            <li class="fb-toc-item ${it.page === this.currentPage ? 'active' : ''}" data-page="${it.page}">
              <span>${this.escapeHtml(it.title)}</span>
              <span class="fb-toc-page">p. ${it.page}</span>
            </li>
          `).join('')}
        </ul>
      `;
    } else {
      const renderOutlineItems = (items) => {
        return items.map(it => `
          <li class="fb-toc-item ${it.page === this.currentPage ? 'active' : ''}" data-page="${it.page}">
            <span>${this.escapeHtml(it.title)}</span>
            <span class="fb-toc-page">p. ${it.page}</span>
          </li>
          ${it.items && it.items.length ? `<ul class="fb-toc-list" style="padding-left:14px;">${renderOutlineItems(it.items)}</ul>` : ''}
        `).join('');
      };

      body.innerHTML = `<ul class="fb-toc-list">${renderOutlineItems(this.outline)}</ul>`;
    }

    body.querySelectorAll('.fb-toc-item').forEach(el => {
      el.addEventListener('click', () => {
        const page = parseInt(el.dataset.page, 10);
        if (page) this.goToPage(page);
      });
    });
  },

  renderBookmarksDrawer() {
    const body = document.getElementById('fbDrawerBody');
    if (!body) return;

    if (!this.bookmarks || this.bookmarks.length === 0) {
      body.innerHTML = `
        <div style="text-align: center; padding: 40px 20px; opacity: 0.6;">
          <div style="font-size: 32px; margin-bottom: 8px;">🔖</div>
          <div style="font-weight: 600;">No Bookmarks Yet</div>
          <div style="font-size: 12px; margin-top: 4px;">Click the bookmark icon or press 'B' while reading to save pages.</div>
        </div>
      `;
      return;
    }

    const sorted = [...this.bookmarks].sort((a, b) => a.page - b.page);
    body.innerHTML = `
      <div class="fb-bm-list">
        ${sorted.map(bm => `
          <div class="fb-bm-card" data-page="${bm.page}">
            <div class="fb-bm-info">
              <span class="fb-bm-title">Page ${bm.page}</span>
              <span class="fb-bm-date">Saved Bookmark</span>
            </div>
            <button class="fb-btn fb-btn-icon fb-bm-del" data-id="${bm.id}" title="Delete Bookmark" style="width: 28px; height: 28px;">
              ${window.icons?.trash || '🗑'}
            </button>
          </div>
        `).join('')}
      </div>
    `;

    body.querySelectorAll('.fb-bm-card').forEach(el => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('.fb-bm-del')) return;
        const page = parseInt(el.dataset.page, 10);
        if (page) this.goToPage(page);
      });
    });

    body.querySelectorAll('.fb-bm-del').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = btn.dataset.id;
        await window.api.books.deleteBookmark(id);
        this.bookmarks = this.bookmarks.filter(b => String(b.id) !== String(id));
        this.renderBookmarksDrawer();
        this.updateControlsUI();
      });
    });
  },

  renderSearchDrawer() {
    const body = document.getElementById('fbDrawerBody');
    if (!body) return;

    body.innerHTML = `
      <div class="fb-search-box">
        ${window.icons?.search || '🔍'}
        <input type="text" id="fbSearchInput" placeholder="Search text in book..." />
      </div>
      <div id="fbSearchResultsContainer">
        <div style="text-align: center; padding: 30px 10px; opacity: 0.5; font-size: 13px;">
          Type a word or phrase to search across all pages.
        </div>
      </div>
    `;

    const input = document.getElementById('fbSearchInput');
    let debounceTimer = null;
    input?.addEventListener('input', (e) => {
      clearTimeout(debounceTimer);
      const query = e.target.value;
      debounceTimer = setTimeout(() => this.executeSearch(query), 350);
    });
    input?.focus();
  },

  async executeSearch(query) {
    const container = document.getElementById('fbSearchResultsContainer');
    if (!container) return;

    if (!query || query.trim().length < 2) {
      container.innerHTML = `<div style="text-align: center; padding: 30px 10px; opacity: 0.5; font-size: 13px;">Enter at least 2 characters to search.</div>`;
      return;
    }

    container.innerHTML = `<div style="text-align: center; padding: 20px; opacity: 0.7; font-size: 13px;">Searching document...</div>`;

    try {
      const results = await window.PDFEngine.search(query);
      if (!results || results.length === 0) {
        container.innerHTML = `<div style="text-align: center; padding: 30px 10px; opacity: 0.6; font-size: 13px;">No matches found for "${this.escapeHtml(query)}"</div>`;
        return;
      }

      container.innerHTML = `
        <div style="font-size: 12px; opacity: 0.6; margin-bottom: 8px;">${results.length} results found</div>
        <div>
          ${results.map(r => `
            <div class="fb-search-result-item" data-page="${r.page}">
              <div class="fb-search-result-page">Page ${r.page}</div>
              <div class="fb-search-result-snippet">${this.highlightMatch(r.snippet, query)}</div>
            </div>
          `).join('')}
        </div>
      `;

      container.querySelectorAll('.fb-search-result-item').forEach(el => {
        el.addEventListener('click', () => {
          const p = parseInt(el.dataset.page, 10);
          if (p) this.goToPage(p);
        });
      });
    } catch (err) {
      container.innerHTML = `<div style="color: #ef4444; font-size: 13px; padding: 12px;">Search failed: ${err.message}</div>`;
    }
  },

  highlightMatch(snippet, query) {
    const escaped = this.escapeHtml(snippet);
    const regex = new RegExp(`(${this.escapeRegex(query)})`, 'gi');
    return escaped.replace(regex, '<span class="fb-search-highlight">$1</span>');
  },

  /**
   * Toolbar Auto-Hide Timer.
   */
  resetToolbarTimer() {
    const topbar = document.getElementById('fbTopbar');
    const bottombar = document.getElementById('fbBottombar');
    if (topbar) topbar.classList.remove('fb-toolbar-hidden');
    if (bottombar) bottombar.classList.remove('fb-toolbar-hidden');

    if (this.toolbarHideTimer) clearTimeout(this.toolbarHideTimer);
    if (!this.activeDrawer) {
      this.toolbarHideTimer = setTimeout(() => {
        if (topbar) topbar.classList.add('fb-toolbar-hidden');
        if (bottombar) bottombar.classList.add('fb-toolbar-hidden');
      }, 3500);
    }
  },

  /**
   * Inactivity Idle Detection for session pause.
   */
  resetIdleTimer() {
    if (this.isPaused) {
      this.resumeSession();
    }
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => this.pauseSession(), 300000); // 5 mins
  },

  async pauseSession() {
    this.isPaused = true;
    const overlay = document.getElementById('fbPauseOverlay');
    if (overlay) overlay.classList.remove('hidden');

    if (this.sessionId) {
      await window.api.sessions.endReading(this.sessionId, this.currentPage);
      this.sessionId = null;
    }
  },

  async resumeSession() {
    this.isPaused = false;
    const overlay = document.getElementById('fbPauseOverlay');
    if (overlay) overlay.classList.add('hidden');

    if (this.currentBook) {
      this.sessionId = await window.api.sessions.startReading(this.currentBook.id, this.currentPage);
    }
  },

  /**
   * Keyboard shortcut handling.
   */
  handleKeydown(e) {
    this.resetIdleTimer();
    this.resetToolbarTimer();

    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
      e.preventDefault();
      this.next();
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
      e.preventDefault();
      this.prev();
    } else if (e.key === 'Home') {
      e.preventDefault();
      this.goToPage(1);
    } else if (e.key === 'End') {
      e.preventDefault();
      this.goToPage(this.totalPages);
    } else if (e.key === 'Escape') {
      if (this.activeDrawer) {
        this.closeDrawer();
      } else if (document.fullscreenElement) {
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
      this.resetZoom();
    } else if (e.ctrlKey && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      this.openDrawer('search');
    } else if (!e.ctrlKey && !e.metaKey && !e.target.matches('input, textarea')) {
      if (e.key === '1') { e.preventDefault(); this.setViewMode('single'); }
      else if (e.key === '2') { e.preventDefault(); this.setViewMode('spread'); }
      else if (e.key === '3') { e.preventDefault(); this.setViewMode('scroll'); }
      else if (e.key.toLowerCase() === 'b') { e.preventDefault(); this.toggleBookmark(); }
    } else if (e.key === 'F11') {
      e.preventDefault();
      this.toggleFullscreen();
    }
  },

  /**
   * Touch Gesture Support (Swipe left/right).
   */
  attachTouchGestures() {
    let touchStartX = 0;
    let touchStartY = 0;
    const viewport = document.getElementById('fbViewport');
    if (!viewport) return;

    viewport.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      }
    }, { passive: true });

    viewport.addEventListener('touchend', (e) => {
      if (e.changedTouches.length === 1) {
        const deltaX = e.changedTouches[0].clientX - touchStartX;
        const deltaY = e.changedTouches[0].clientY - touchStartY;
        if (Math.abs(deltaX) > 40 && Math.abs(deltaX) > Math.abs(deltaY)) {
          if (deltaX < 0) {
            this.next();
          } else {
            this.prev();
          }
        }
      }
    }, { passive: true });
  },

  /**
   * Event Listeners Registration.
   */
  attachEventListeners() {
    this._keydownHandler = this.handleKeydown.bind(this);
    this._mouseMoveHandler = () => {
      this.resetIdleTimer();
      this.resetToolbarTimer();
    };

    document.addEventListener('keydown', this._keydownHandler);
    document.addEventListener('mousemove', this._mouseMoveHandler);

    // Back to Library Button
    document.getElementById('fbBackBtn')?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.close();
    });

    // View Mode Buttons
    document.getElementById('fbViewSingleBtn')?.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      this.setViewMode('single');
    });
    document.getElementById('fbViewSpreadBtn')?.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      this.setViewMode('spread');
    });
    document.getElementById('fbViewScrollBtn')?.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      this.setViewMode('scroll');
    });

    // Light / Sepia / Dark Mode Buttons
    document.getElementById('fbModeLightBtn')?.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      this.setReadingMode('light');
    });
    document.getElementById('fbModeSepiaBtn')?.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      this.setReadingMode('sepia');
    });
    document.getElementById('fbModeDarkBtn')?.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      this.setReadingMode('dark');
    });

    // Navigation Buttons
    document.getElementById('fbNavPrev')?.addEventListener('click', () => this.prev());
    document.getElementById('fbNavNext')?.addEventListener('click', () => this.next());
    document.getElementById('fbBottomPrev')?.addEventListener('click', () => this.prev());
    document.getElementById('fbBottomNext')?.addEventListener('click', () => this.next());
    document.getElementById('fbCornerLeft')?.addEventListener('click', () => this.prev());
    document.getElementById('fbCornerRight')?.addEventListener('click', () => this.next());

    // Drawer Triggers
    document.getElementById('fbTocBtn')?.addEventListener('click', () => this.openDrawer('toc'));
    document.getElementById('fbSearchBtn')?.addEventListener('click', () => this.openDrawer('search'));
    document.getElementById('fbBookmarksListBtn')?.addEventListener('click', () => this.openDrawer('bookmarks'));
    document.getElementById('fbBookmarkToggleBtn')?.addEventListener('click', () => this.toggleBookmark());
    document.getElementById('fbFullscreenBtn')?.addEventListener('click', () => this.toggleFullscreen());

    // Drawer Close
    document.getElementById('fbDrawerCloseBtn')?.addEventListener('click', () => this.closeDrawer());
    document.getElementById('fbDrawerBackdrop')?.addEventListener('click', () => this.closeDrawer());

    // Page Input & Slider
    const pageInput = document.getElementById('fbPageInput');
    pageInput?.addEventListener('change', (e) => {
      this.goToPage(e.target.value);
    });

    const slider = document.getElementById('fbSlider');
    slider?.addEventListener('input', (e) => {
      this.goToPage(e.target.value);
    });

    // Zoom Buttons
    document.getElementById('fbZoomIn')?.addEventListener('click', () => this.zoomIn());
    document.getElementById('fbZoomOut')?.addEventListener('click', () => this.zoomOut());
    document.getElementById('fbZoomFit')?.addEventListener('click', () => this.resetZoom());

    // Pause Overlay Resume
    document.getElementById('fbPauseOverlay')?.addEventListener('click', () => this.resumeSession());

    // Mobile / Touch Gestures
    this.attachTouchGestures();
  },

  /**
   * Cleanup Listeners.
   */
  removeEventListeners() {
    if (this._keydownHandler) document.removeEventListener('keydown', this._keydownHandler);
    if (this._mouseMoveHandler) document.removeEventListener('mousemove', this._mouseMoveHandler);
    if (this.idleTimer) clearTimeout(this.idleTimer);
    if (this.toolbarHideTimer) clearTimeout(this.toolbarHideTimer);
  },

  escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  },

  escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  },
};
