/**
 * Section Detail View — shows books in a section
 */
window.SectionDetailView = {
  _sectionId: null,
  _section: null,
  _books: [],
  _sortBy: 'date_added',
  _viewMode: 'grid',
  _searchQuery: '',

  async mount(container, params = {}) {
    this._sectionId = params.sectionId;
    this._sortBy = (await window.api.settings.get('defaultSort')) || 'date_added';
    this._viewMode = (await window.api.settings.get('defaultView')) || 'grid';
    container.innerHTML = this._renderLoading();
    await this._loadData();
    this._render(container);
    this._bindEvents(container);
  },

  async _loadData() {
    [this._section, this._books] = await Promise.all([
      window.api.sections.getById(this._sectionId),
      window.api.books.getBySection(this._sectionId),
    ]);
  },

  _render(container) {
    if (!this._section) {
      container.innerHTML = `<div class="empty-state"><p>Section not found.</p></div>`;
      return;
    }
    const filtered = this._filterAndSort(this._books);
    container.innerHTML = `
      <div class="page-header">
        <div style="display:flex;align-items:center;gap:12px">
          <button class="btn btn-ghost btn-icon" id="backToLibrary" title="Back to Library">
            ${window.icons.arrowLeft}
          </button>
          <div>
            <h1 class="page-title">${this._esc(this._section.name)}</h1>
            <p class="page-subtitle">Created ${fmt.shortDate(this._section.created_at)} · ${this._books.length} book${this._books.length !== 1 ? 's' : ''}</p>
          </div>
        </div>
        <button class="btn btn-primary" id="addBookBtn">
          ${window.icons.plus} Add PDF
        </button>
      </div>

      <!-- Toolbar -->
      <div class="toolbar">
        <div class="search-bar-inline">
          ${window.icons.search}
          <input type="text" id="bookSearch" placeholder="Search books..." value="${this._esc(this._searchQuery)}" />
        </div>
        <div class="toolbar-right">
          <select id="sortSelect" class="form-select" style="width:auto">
            <option value="date_added" ${this._sortBy==='date_added'?'selected':''}>Date Added</option>
            <option value="name" ${this._sortBy==='name'?'selected':''}>Name</option>
            <option value="progress" ${this._sortBy==='progress'?'selected':''}>Progress</option>
            <option value="last_opened" ${this._sortBy==='last_opened'?'selected':''}>Last Opened</option>
          </select>
          <button class="btn btn-ghost btn-icon ${this._viewMode==='grid'?'active':''}" id="gridViewBtn" title="Grid view">
            ${window.icons.grid}
          </button>
          <button class="btn btn-ghost btn-icon ${this._viewMode==='list'?'active':''}" id="listViewBtn" title="List view">
            ${window.icons.list}
          </button>
        </div>
      </div>

      ${filtered.length === 0 ? this._renderEmpty() : `
        <div class="${this._viewMode === 'grid' ? 'books-grid' : 'books-list'}">
          ${filtered.map(b => window.BookCard.render(b, this._viewMode)).join('')}
        </div>
      `}`;
  },

  _renderLoading() {
    return `<div class="page-header"><div><div class="skeleton" style="width:200px;height:32px;border-radius:8px;margin-bottom:8px"></div></div></div>
      <div class="books-grid">${[1,2,3,4].map(() => `<div class="book-card skeleton" style="height:240px"></div>`).join('')}</div>`;
  },

  _renderEmpty() {
    if (this._searchQuery) {
      return `<div class="empty-state"><div class="empty-icon">🔍</div><h2 class="empty-title">No results found</h2><p class="empty-body">Try a different search term.</p></div>`;
    }
    return `<div class="empty-state">
      <div class="empty-icon">📄</div>
      <h2 class="empty-title">No books yet</h2>
      <p class="empty-body">Add your first PDF to "${this._esc(this._section.name)}"</p>
      <button class="btn btn-primary" id="addBookBtnEmpty">${window.icons.plus} Add PDF</button>
    </div>`;
  },

  _filterAndSort(books) {
    let list = [...books];
    if (this._searchQuery) {
      const q = this._searchQuery.toLowerCase();
      list = list.filter(b => b.title.toLowerCase().includes(q) || b.file_name.toLowerCase().includes(q));
    }
    switch (this._sortBy) {
      case 'name': list.sort((a, b) => a.title.localeCompare(b.title)); break;
      case 'progress': list.sort((a, b) => (b.progress || 0) - (a.progress || 0)); break;
      case 'last_opened': list.sort((a, b) => (b.last_opened_at || 0) - (a.last_opened_at || 0)); break;
      default: list.sort((a, b) => b.created_at - a.created_at); break;
    }
    return list;
  },

  _bindEvents(container) {
    // Back
    container.querySelector('#backToLibrary')?.addEventListener('click', () => {
      window.router.navigate('library');
    });

    // Add book
    container.querySelector('#addBookBtn')?.addEventListener('click', () => this._addPdf());
    container.querySelector('#addBookBtnEmpty')?.addEventListener('click', () => this._addPdf());

    // Search
    const searchInput = container.querySelector('#bookSearch');
    if (searchInput) {
      let timer;
      searchInput.addEventListener('input', (e) => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          this._searchQuery = e.target.value;
          this._render(container);
          this._bindEvents(container);
        }, 200);
      });
    }

    // Sort
    container.querySelector('#sortSelect')?.addEventListener('change', (e) => {
      this._sortBy = e.target.value;
      window.api.settings.set('defaultSort', this._sortBy);
      this._render(container);
      this._bindEvents(container);
    });

    // View mode
    container.querySelector('#gridViewBtn')?.addEventListener('click', () => {
      this._viewMode = 'grid';
      window.api.settings.set('defaultView', 'grid');
      this._render(container);
      this._bindEvents(container);
    });
    container.querySelector('#listViewBtn')?.addEventListener('click', () => {
      this._viewMode = 'list';
      window.api.settings.set('defaultView', 'list');
      this._render(container);
      this._bindEvents(container);
    });

    // Book card interactions
    container.querySelectorAll('[data-book-id]').forEach(card => {
      const bookId = card.dataset.bookId;
      const book = this._books.find(b => b.id === bookId);
      if (!book) return;

      // Double-click or click on open button to open reader
      card.addEventListener('dblclick', () => this._openBook(book));
      card.querySelector('.book-open-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this._openBook(book);
      });

      // Right-click context menu
      card.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        this._showBookContextMenu(e.clientX, e.clientY, book);
      });
    });
  },

  async _addPdf() {
    const result = await window.api.files.selectPdf();
    if (!result) return;

    // Check if file already in library
    const allBooks = await window.api.books.getAll();
    const existing = allBooks.find(b => b.file_path === result.filePath);
    if (existing) {
      window.Toast.warning('This PDF is already in your library.');
      return;
    }

    // Show rename modal
    window.Modal.prompt({
      title: 'Add PDF Book',
      label: 'Book Title',
      placeholder: 'Enter book title',
      value: result.title,
      confirmText: 'Add to Library',
      onConfirm: async (title) => {
        if (!title.trim()) return;
        const book = await window.api.books.create({
          sectionId: this._sectionId,
          title: title.trim(),
          filePath: result.filePath,
          fileName: result.fileName,
          totalPages: 0,
        });
        window.Toast.success(`"${title}" added to library!`);
        await this._loadData();
        this._render(document.getElementById('viewContainer'));
        this._bindEvents(document.getElementById('viewContainer'));
      },
    });
  },

  async _openBook(book) {
    // Check if file exists
    const exists = await window.api.files.exists(book.file_path);
    if (!exists) {
      this._showMissingFileError(book);
      return;
    }

    // Check if we should show resume dialog
    const rememberLastPage = (await window.api.settings.get('rememberLastPage')) !== 'false';
    if (rememberLastPage && book.current_page > 1 && !book.completed) {
      window.Modal.confirm({
        title: `Continue Reading`,
        message: `<div style="text-align:center">
          <div style="font-size:1.1rem;font-weight:600;margin-bottom:8px">${this._esc(book.title)}</div>
          <div style="color:var(--text-muted)">You were on page ${book.current_page} of ${book.total_pages || '?'}</div>
        </div>`,
        confirmText: 'Continue',
        cancelText: 'Start From Beginning',
        onConfirm: () => window.ReaderView.open(book, book.current_page),
        onCancel: () => window.ReaderView.open(book, 1),
      });
    } else {
      window.ReaderView.open(book, book.completed ? 1 : book.current_page);
    }
  },

  async _showMissingFileError(book) {
    window.Modal.confirm({
      title: '📂 File Not Found',
      message: `<p style="color:var(--text-secondary)">The PDF file for <strong>${this._esc(book.title)}</strong> could not be located.</p>
        <p style="color:var(--text-muted);font-size:0.85rem;margin-top:8px">${this._esc(book.file_path)}</p>
        <p style="color:var(--text-secondary);margin-top:12px">The file may have been moved or deleted.</p>`,
      confirmText: 'Locate File',
      cancelText: 'Remove from Library',
      onConfirm: async () => {
        const newPath = await window.api.files.relocate();
        if (newPath) {
          await window.api.books.update(book.id, { ...book, file_path: newPath, file_name: newPath.split(/[\\/]/).pop() });
          window.Toast.success('File location updated!');
          await this._loadData();
          this._render(document.getElementById('viewContainer'));
          this._bindEvents(document.getElementById('viewContainer'));
        }
      },
      onCancel: async () => {
        window.Modal.confirm({
          title: 'Remove from Library?',
          message: `Remove "${this._esc(book.title)}" from your library? The PDF file will not be deleted from disk.`,
          confirmText: 'Remove',
          danger: true,
          onConfirm: async () => {
            await window.api.books.delete(book.id);
            window.Toast.info('Book removed from library');
            await this._loadData();
            this._render(document.getElementById('viewContainer'));
            this._bindEvents(document.getElementById('viewContainer'));
          },
        });
      },
    });
  },

  _showBookContextMenu(x, y, book) {
    window.ContextMenu.show(x, y, [
      { label: 'Open', icon: window.icons.book, action: () => this._openBook(book) },
      { label: 'Continue Reading', icon: window.icons.arrowRight, action: () => this._openBook(book) },
      { divider: true },
      { label: book.completed ? 'Mark as Unread' : 'Mark as Completed', icon: window.icons.check,
        action: () => this._toggleCompleted(book) },
      { label: 'Rename', icon: window.icons.edit, action: () => this._renameBook(book) },
      { label: 'Move to Section', icon: window.icons.folder, action: () => this._moveBook(book) },
      { divider: true },
      { label: 'Show in Explorer', icon: window.icons.externalLink, action: () => window.api.files.showInExplorer(book.file_path) },
      { label: 'Remove from Library', icon: window.icons.trash, danger: true, action: () => this._removeBook(book) },
    ]);
  },

  async _toggleCompleted(book) {
    await window.api.books.markCompleted(book.id, !book.completed);
    window.Toast.success(book.completed ? 'Marked as unread' : '🎉 Marked as completed!');
    await this._loadData();
    this._render(document.getElementById('viewContainer'));
    this._bindEvents(document.getElementById('viewContainer'));
  },

  _renameBook(book) {
    window.Modal.prompt({
      title: 'Rename Book',
      label: 'Title',
      value: book.title,
      confirmText: 'Rename',
      onConfirm: async (title) => {
        if (!title.trim()) return;
        await window.api.books.update(book.id, { ...book, title: title.trim() });
        window.Toast.success('Book renamed');
        await this._loadData();
        this._render(document.getElementById('viewContainer'));
        this._bindEvents(document.getElementById('viewContainer'));
      },
    });
  },

  async _moveBook(book) {
    const sections = await window.api.sections.getAll();
    const otherSections = sections.filter(s => s.id !== this._sectionId);
    if (!otherSections.length) {
      window.Toast.info('No other sections to move to.');
      return;
    }
    const opts = otherSections.map(s => `<option value="${s.id}">${this._esc(s.name)}</option>`).join('');
    window.Modal.show({
      title: 'Move to Section',
      body: `<div class="form-group">
        <label class="form-label">Select Section</label>
        <select class="form-select" id="moveSectionSelect">${opts}</select>
      </div>`,
      footer: `<button class="btn btn-secondary" id="moveCancel">Cancel</button>
               <button class="btn btn-primary" id="moveConfirm">Move</button>`,
      onClose: () => window.Modal.close(),
    });
    setTimeout(() => {
      document.getElementById('moveCancel')?.addEventListener('click', () => window.Modal.close());
      document.getElementById('moveConfirm')?.addEventListener('click', async () => {
        const newSectionId = document.getElementById('moveSectionSelect')?.value;
        if (newSectionId) {
          await window.api.books.update(book.id, { ...book, section_id: newSectionId });
          window.Modal.close();
          window.Toast.success('Book moved!');
          await this._loadData();
          this._render(document.getElementById('viewContainer'));
          this._bindEvents(document.getElementById('viewContainer'));
        }
      });
    }, 100);
  },

  async _removeBook(book) {
    window.Modal.confirm({
      title: 'Remove Book?',
      message: `Remove "${this._esc(book.title)}" from your library?\n\nThe PDF file on your computer will NOT be deleted.`,
      confirmText: 'Remove from Library',
      danger: true,
      onConfirm: async () => {
        await window.api.books.delete(book.id);
        window.Toast.info('Book removed from library');
        await this._loadData();
        this._render(document.getElementById('viewContainer'));
        this._bindEvents(document.getElementById('viewContainer'));
      },
    });
  },

  _esc(str) {
    if (!str) return '';
    return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  },
};
