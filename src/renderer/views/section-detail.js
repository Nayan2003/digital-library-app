/**
 * Section Detail View — shows books in a section with Managed Vault Drag-and-Drop,
 * Multi-PDF/Folder import, real PDF covers, favorites, author editing & collections.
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
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-secondary" id="importFolderBtn" title="Import all PDFs from a folder">
            📁 Import Folder
          </button>
          <button class="btn btn-primary" id="addBookBtn">
            ${window.icons.plus} Import PDF(s)
          </button>
        </div>
      </div>

      <!-- Drag & Drop Vault Import Zone -->
      <div class="dropzone-banner" id="pdfDropzone">
        <div class="dropzone-info">
          <div class="dropzone-icon">📥</div>
          <div>
            <div style="font-weight:600;color:var(--text-primary);font-size:14px">Drag & Drop PDFs here</div>
            <div style="font-size:12px;color:var(--text-muted)">Files are securely copied into your app library vault — safe even if originals are moved or deleted.</div>
          </div>
        </div>
        <div class="dropzone-actions">
          <button class="btn btn-secondary" id="dropzoneBrowseBtn">Browse Files</button>
        </div>
      </div>

      <!-- Toolbar -->
      <div class="toolbar">
        <div class="search-bar-inline">
          ${window.icons.search}
          <input type="text" id="bookSearch" placeholder="Search title, author, filename..." value="${this._esc(this._searchQuery)}" />
        </div>
        <div class="toolbar-right">
          <select id="sortSelect" class="form-select" style="width:auto">
            <option value="date_added" ${this._sortBy==='date_added'?'selected':''}>Date Added</option>
            <option value="name" ${this._sortBy==='name'?'selected':''}>Title</option>
            <option value="author" ${this._sortBy==='author'?'selected':''}>Author</option>
            <option value="progress" ${this._sortBy==='progress'?'selected':''}>Progress</option>
            <option value="last_opened" ${this._sortBy==='last_opened'?'selected':''}>Last Opened</option>
            <option value="size" ${this._sortBy==='size'?'selected':''}>File Size</option>
            <option value="favorites" ${this._sortBy==='favorites'?'selected':''}>Favorites First</option>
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

    window.BookCard.loadCovers(container);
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
      <p class="empty-body">Drag & drop PDFs above or click Import PDF(s) to store books in "${this._esc(this._section.name)}"</p>
      <button class="btn btn-primary" id="addBookBtnEmpty">${window.icons.plus} Import PDF(s)</button>
    </div>`;
  },

  _filterAndSort(books) {
    let list = [...books];
    if (this._searchQuery) {
      const q = this._searchQuery.toLowerCase();
      list = list.filter(b =>
        (b.title || '').toLowerCase().includes(q) ||
        (b.author || '').toLowerCase().includes(q) ||
        (b.file_name || '').toLowerCase().includes(q)
      );
    }
    switch (this._sortBy) {
      case 'name': list.sort((a, b) => (a.title || '').localeCompare(b.title || '')); break;
      case 'author': list.sort((a, b) => (a.author || '').localeCompare(b.author || '')); break;
      case 'progress': list.sort((a, b) => (b.progress || 0) - (a.progress || 0)); break;
      case 'last_opened': list.sort((a, b) => (b.last_opened_at || 0) - (a.last_opened_at || 0)); break;
      case 'size': list.sort((a, b) => (b.file_size || 0) - (a.file_size || 0)); break;
      case 'favorites': list.sort((a, b) => (b.is_favorite || 0) - (a.is_favorite || 0) || b.created_at - a.created_at); break;
      default: list.sort((a, b) => b.created_at - a.created_at); break;
    }
    return list;
  },

  _bindEvents(container) {
    container.querySelector('#backToLibrary')?.addEventListener('click', () => {
      window.router.navigate('library');
    });

    container.querySelector('#addBookBtn')?.addEventListener('click', () => this._importPdfs());
    container.querySelector('#addBookBtnEmpty')?.addEventListener('click', () => this._importPdfs());
    container.querySelector('#dropzoneBrowseBtn')?.addEventListener('click', () => this._importPdfs());
    container.querySelector('#importFolderBtn')?.addEventListener('click', () => this._importFolder());

    // Drag & Drop handlers on dropzone & entire container
    const dropzone = container.querySelector('#pdfDropzone');
    const onDragOver = (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone?.classList.add('drag-over');
    };
    const onDragLeave = (e) => {
      e.preventDefault();
      if (!container.contains(e.relatedTarget)) {
        dropzone?.classList.remove('drag-over');
      }
    };
    const onDrop = async (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone?.classList.remove('drag-over');

      const files = Array.from(e.dataTransfer?.files || []);
      const paths = files
        .map(f => window.api.files.getPathForFile?.(f) || f.path)
        .filter(p => p && p.toLowerCase().endsWith('.pdf'));

      if (!paths.length) {
        window.Toast.warning('Please drop valid .pdf files.');
        return;
      }

      window.Toast.info(`Importing ${paths.length} PDF(s) into library vault...`);
      const summary = await window.api.files.importPaths(paths, this._sectionId);
      await this._handleImportSummary(summary, container);
    };

    container.addEventListener('dragover', onDragOver);
    container.addEventListener('dragleave', onDragLeave);
    container.addEventListener('drop', onDrop);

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

      card.addEventListener('dblclick', () => this._openBook(book));
      card.querySelector('.book-open-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this._openBook(book);
      });

      card.querySelector('[data-fav-id]')?.addEventListener('click', async (e) => {
        e.stopPropagation();
        await this._toggleFavorite(book, container);
      });

      card.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        this._showBookContextMenu(e.clientX, e.clientY, book, container);
      });
    });
  },

  async _importPdfs() {
    const summary = await window.api.files.importPdfs(this._sectionId);
    if (summary?.canceled) return;
    await this._handleImportSummary(summary, document.getElementById('viewContainer'));
  },

  async _importFolder() {
    const summary = await window.api.files.importFolder(this._sectionId);
    if (summary?.canceled) return;
    await this._handleImportSummary(summary, document.getElementById('viewContainer'));
  },

  async _handleImportSummary(summary, container) {
    const imp = summary?.imported?.length || 0;
    const dup = summary?.duplicates?.length || 0;
    const inv = summary?.invalid?.length || 0;

    if (imp > 0) {
      window.Toast.success(`Stored ${imp} book${imp > 1 ? 's' : ''} inside app vault!`);
    }
    if (dup > 0) {
      window.Toast.warning(`Skipped ${dup} duplicate PDF${dup > 1 ? 's' : ''} already in your library.`);
    }
    if (inv > 0) {
      window.Toast.error(`${inv} file${inv > 1 ? 's' : ''} failed PDF validation.`);
    }
    if (imp === 0 && dup === 0 && inv === 0) {
      window.Toast.info('No PDF files found to import.');
    }

    await this._loadData();
    if (container) {
      this._render(container);
      this._bindEvents(container);
    }
  },

  async _openBook(book) {
    const exists = await window.api.files.exists(book.file_path);
    if (!exists) {
      this._showMissingFileError(book);
      return;
    }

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
        <p style="color:var(--text-secondary);margin-top:12px">Locate it to restore and save it inside your library vault.</p>`,
      confirmText: 'Locate File',
      cancelText: 'Remove from Library',
      onConfirm: async () => {
        const newPath = await window.api.files.relocate();
        if (newPath) {
          await window.api.books.update(book.id, { ...book, file_path: newPath, file_name: newPath.split(/[\\/]/).pop() });
          await window.api.files.migrateToVault(book.id).catch(() => {});
          window.Toast.success('File restored into app vault!');
          const c = document.getElementById('viewContainer');
          await this._loadData();
          this._render(c);
          this._bindEvents(c);
        }
      },
      onCancel: async () => {
        await window.api.books.delete(book.id);
        window.Toast.info('Book removed from library');
        const c = document.getElementById('viewContainer');
        await this._loadData();
        this._render(c);
        this._bindEvents(c);
      },
    });
  },

  _showBookContextMenu(x, y, book, container) {
    const items = [
      { label: 'Open', icon: window.icons.book, action: () => this._openBook(book) },
      { label: book.is_favorite ? 'Remove Favorite' : 'Add to Favorites', icon: window.icons.star || '★', action: () => this._toggleFavorite(book, container) },
      { divider: true },
      { label: book.completed ? 'Mark as Unread' : 'Mark as Completed', icon: window.icons.check, action: () => this._toggleCompleted(book) },
      { label: 'Edit Details (Title & Author)', icon: window.icons.edit, action: () => this._editBookDetails(book) },
      { label: 'Add to Collection', icon: window.icons.folder, action: () => this._addToCollection(book) },
      { label: 'Move to Section', icon: window.icons.folder, action: () => this._moveBook(book) },
    ];

    if (!book.is_managed) {
      items.push({
        label: 'Copy into App Vault',
        icon: window.icons.plus,
        action: async () => {
          try {
            await window.api.files.migrateToVault(book.id);
            window.Toast.success('Book copied safely into app vault!');
            await this._loadData();
            this._render(container);
            this._bindEvents(container);
          } catch (err) {
            window.Toast.error(err.message || 'Migration failed');
          }
        },
      });
    }

    items.push(
      { divider: true },
      { label: 'Show in Explorer', icon: window.icons.externalLink, action: () => window.api.files.showInExplorer(book.file_path) },
      { label: 'Remove from Library', icon: window.icons.trash, danger: true, action: () => this._removeBook(book) },
    );

    window.ContextMenu.show(x, y, items);
  },

  async _toggleFavorite(book, container) {
    const updated = await window.api.books.toggleFavorite(book.id);
    window.Toast.info(updated?.is_favorite ? `Added "${book.title}" to Favorites` : 'Removed from Favorites');
    await this._loadData();
    this._render(container);
    this._bindEvents(container);
  },

  async _toggleCompleted(book) {
    await window.api.books.markCompleted(book.id, !book.completed);
    window.Toast.success(book.completed ? 'Marked as unread' : '🎉 Marked as completed!');
    const c = document.getElementById('viewContainer');
    await this._loadData();
    this._render(c);
    this._bindEvents(c);
  },

  _editBookDetails(book) {
    window.Modal.show({
      title: 'Edit Book Details',
      body: `
        <div class="form-group">
          <label class="form-label">Title</label>
          <input type="text" class="form-input" id="editBookTitle" value="${this._esc(book.title)}" />
        </div>
        <div class="form-group" style="margin-top:12px">
          <label class="form-label">Author</label>
          <input type="text" class="form-input" id="editBookAuthor" placeholder="e.g. Robert C. Martin" value="${this._esc(book.author || '')}" />
        </div>
      `,
      footer: `<button class="btn btn-secondary" id="editCancel">Cancel</button>
               <button class="btn btn-primary" id="editSave">Save Changes</button>`,
      onClose: () => window.Modal.close(),
    });
    setTimeout(() => {
      document.getElementById('editCancel')?.addEventListener('click', () => window.Modal.close());
      document.getElementById('editSave')?.addEventListener('click', async () => {
        const title = document.getElementById('editBookTitle')?.value.trim();
        const author = document.getElementById('editBookAuthor')?.value.trim() || '';
        if (!title) return;
        await window.api.books.update(book.id, { ...book, title, author });
        window.Modal.close();
        window.Toast.success('Book updated!');
        const c = document.getElementById('viewContainer');
        await this._loadData();
        this._render(c);
        this._bindEvents(c);
      });
    }, 60);
  },

  async _addToCollection(book) {
    const collections = await window.api.collections.getAll();
    if (!collections.length) {
      window.Toast.info('Create a collection first under My Library → Collections.');
      return;
    }
    const opts = collections.map(c => `<option value="${c.id}">${c.icon} ${this._esc(c.name)}</option>`).join('');
    window.Modal.show({
      title: 'Add to Collection',
      body: `<div class="form-group">
        <label class="form-label">Choose Collection</label>
        <select class="form-select" id="colSelect">${opts}</select>
      </div>`,
      footer: `<button class="btn btn-secondary" id="colCancel">Cancel</button>
               <button class="btn btn-primary" id="colConfirm">Add</button>`,
      onClose: () => window.Modal.close(),
    });
    setTimeout(() => {
      document.getElementById('colCancel')?.addEventListener('click', () => window.Modal.close());
      document.getElementById('colConfirm')?.addEventListener('click', async () => {
        const colId = document.getElementById('colSelect')?.value;
        if (colId) {
          await window.api.collections.addBook(book.id, colId);
          window.Modal.close();
          window.Toast.success('Added to collection!');
        }
      });
    }, 60);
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
          const c = document.getElementById('viewContainer');
          await this._loadData();
          this._render(c);
          this._bindEvents(c);
        }
      });
    }, 60);
  },

  async _removeBook(book) {
    window.Modal.confirm({
      title: 'Remove Book?',
      message: `Remove "${this._esc(book.title)}" from your library?${book.is_managed ? '\n\nIts managed copy in the app vault will be removed; your original file stays untouched.' : ''}`,
      confirmText: 'Remove from Library',
      danger: true,
      onConfirm: async () => {
        await window.api.books.delete(book.id);
        window.Toast.info('Book removed from library');
        const c = document.getElementById('viewContainer');
        await this._loadData();
        this._render(c);
        this._bindEvents(c);
      },
    });
  },

  _esc(str) {
    if (!str) return '';
    return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  },
};
