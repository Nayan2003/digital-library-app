/**
 * Library View — Sections, All Books, Favorites & Custom Collections
 */
window.LibraryView = {
  _tab: 'sections', // 'sections' | 'all' | 'favorites' | 'collections'
  _selectedCollection: null,
  _sections: [],
  _books: [],
  _collections: [],

  async mount(container, params = {}) {
    if (params.tab) this._tab = params.tab;
    container.innerHTML = this._renderLoading();
    await this._loadData();
    container.innerHTML = await this._render();
    this._bindEvents(container);
    window.BookCard.loadCovers(container);
  },

  async _loadData() {
    [this._sections, this._books, this._collections] = await Promise.all([
      window.api.sections.getAll(),
      window.api.books.getAll(),
      window.api.collections.getAll(),
    ]);
  },

  _renderLoading() {
    return `<div class="page-header"><div><h1 class="page-title">My Library</h1></div></div>
      <div class="sections-grid">${[1,2,3].map(() => `<div class="section-card skeleton" style="height:160px"></div>`).join('')}</div>`;
  },

  async _render() {
    const favCount = this._books.filter(b => b.is_favorite).length;
    let bodyHtml = '';

    if (this._tab === 'sections') {
      bodyHtml = this._sections.length === 0
        ? this._renderEmpty('No sections yet', 'Create your first section to organize your books.', 'Create First Section', 'addSectionBtn')
        : `<div class="sections-grid">${this._sections.map(s => window.SectionCard.render(s)).join('')}</div>`;
    } else if (this._tab === 'all') {
      bodyHtml = this._books.length === 0
        ? this._renderEmpty('No books in your library', 'Import PDFs into a section to get started.', 'Go to Sections', 'gotoSectionsBtn')
        : `<div class="books-grid">${this._books.map(b => window.BookCard.render(b, 'grid')).join('')}</div>`;
    } else if (this._tab === 'favorites') {
      const favs = this._books.filter(b => b.is_favorite);
      bodyHtml = favs.length === 0
        ? this._renderEmpty('No favorite books yet', 'Click the ★ star on any book card to mark it as a favorite.', 'Browse All Books', 'gotoAllBtn')
        : `<div class="books-grid">${favs.map(b => window.BookCard.render(b, 'grid')).join('')}</div>`;
    } else if (this._tab === 'collections') {
      if (this._selectedCollection) {
        const colBooks = await window.api.collections.getBooks(this._selectedCollection.id);
        bodyHtml = `
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:16px">
            <button class="btn btn-secondary" id="backToColsBtn">← All Collections</button>
            <h2 style="margin:0;font-size:18px">${this._selectedCollection.icon} ${this._esc(this._selectedCollection.name)}</h2>
          </div>
          ${colBooks.length === 0
            ? `<div class="empty-state"><div class="empty-icon">📂</div><h2 class="empty-title">Collection is empty</h2><p class="empty-body">Right-click any book inside a section → "Add to Collection".</p></div>`
            : `<div class="books-grid">${colBooks.map(b => window.BookCard.render(b, 'grid')).join('')}</div>`
          }`;
      } else {
        bodyHtml = this._collections.length === 0
          ? this._renderEmpty('No collections yet', 'Group books across sections into custom reading collections.', 'New Collection', 'addCollectionBtn')
          : `<div class="collections-grid">${this._collections.map(c => `
              <div class="collection-card" data-collection-id="${c.id}">
                <div style="display:flex;align-items:center;justify-content:space-between">
                  <span style="font-size:26px">${c.icon || '📁'}</span>
                  <button class="btn btn-ghost btn-icon delete-col-btn" data-del-col="${c.id}" title="Delete Collection">🗑️</button>
                </div>
                <div style="font-weight:700;font-size:15px;color:var(--text-primary)">${this._esc(c.name)}</div>
                <div style="font-size:12px;color:var(--text-muted)">${c.book_count || 0} book${c.book_count === 1 ? '' : 's'}</div>
              </div>
            `).join('')}</div>`;
      }
    }

    const actionBtn = this._tab === 'collections'
      ? `<button class="btn btn-primary" id="addCollectionBtn">${window.icons.plus} New Collection</button>`
      : `<button class="btn btn-primary" id="addSectionBtn">${window.icons.plus} Add Section</button>`;

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">My Library</h1>
          <p class="page-subtitle">${this._sections.length} sections · ${this._books.length} books · ${favCount} favorites</p>
        </div>
        ${actionBtn}
      </div>

      <div class="lib-tabs">
        <button class="lib-tab-btn ${this._tab==='sections'?'active':''}" data-lib-tab="sections">📚 Sections (${this._sections.length})</button>
        <button class="lib-tab-btn ${this._tab==='all'?'active':''}" data-lib-tab="all">📖 All Books (${this._books.length})</button>
        <button class="lib-tab-btn ${this._tab==='favorites'?'active':''}" data-lib-tab="favorites">⭐ Favorites (${favCount})</button>
        <button class="lib-tab-btn ${this._tab==='collections'?'active':''}" data-lib-tab="collections">📂 Collections (${this._collections.length})</button>
      </div>

      ${bodyHtml}
    `;
  },

  _renderEmpty(title, body, btnLabel, btnId) {
    return `
      <div class="empty-state">
        <div class="empty-icon">📚</div>
        <h2 class="empty-title">${title}</h2>
        <p class="empty-body">${body}</p>
        <button class="btn btn-primary" id="${btnId}">${btnLabel}</button>
      </div>`;
  },

  _bindEvents(container) {
    container.querySelectorAll('[data-lib-tab]').forEach(btn => {
      btn.addEventListener('click', async () => {
        this._tab = btn.dataset.libTab;
        this._selectedCollection = null;
        container.innerHTML = await this._render();
        this._bindEvents(container);
        window.BookCard.loadCovers(container);
      });
    });

    container.querySelectorAll('#addSectionBtn').forEach(btn => btn.addEventListener('click', () => this._showAddSectionModal()));
    container.querySelectorAll('#addCollectionBtn').forEach(btn => btn.addEventListener('click', () => this._showAddCollectionModal()));
    container.querySelector('#gotoSectionsBtn')?.addEventListener('click', () => container.querySelector('[data-lib-tab="sections"]')?.click());
    container.querySelector('#gotoAllBtn')?.addEventListener('click', () => container.querySelector('[data-lib-tab="all"]')?.click());
    container.querySelector('#backToColsBtn')?.addEventListener('click', async () => {
      this._selectedCollection = null;
      container.innerHTML = await this._render();
      this._bindEvents(container);
    });

    // Section cards
    container.querySelectorAll('.section-card').forEach(card => {
      card.addEventListener('click', () => {
        window.router.navigate('section-detail', { sectionId: card.dataset.sectionId });
      });
      card.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        const id = card.dataset.sectionId;
        const name = card.dataset.sectionName;
        window.ContextMenu.show(e.clientX, e.clientY, [
          { label: 'Open', icon: window.icons.folder, action: () => window.router.navigate('section-detail', { sectionId: id }) },
          { divider: true },
          { label: 'Rename', icon: window.icons.edit, action: () => this._showRenameSectionModal(id, name) },
          { label: 'Delete Section', icon: window.icons.trash, danger: true, action: () => this._confirmDelete(id, name) },
        ]);
      });
    });

    // Collection cards
    container.querySelectorAll('.collection-card').forEach(card => {
      card.addEventListener('click', async (e) => {
        if (e.target.closest('.delete-col-btn')) return;
        this._selectedCollection = this._collections.find(c => c.id === card.dataset.collectionId);
        container.innerHTML = await this._render();
        this._bindEvents(container);
        window.BookCard.loadCovers(container);
      });
    });

    container.querySelectorAll('.delete-col-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        await window.api.collections.delete(btn.dataset.delCol);
        window.Toast.info('Collection deleted');
        await this.mount(container);
      });
    });

    // Book cards (in All Books / Favorites / Collection detail)
    container.querySelectorAll('[data-book-id]').forEach(card => {
      const book = this._books.find(b => b.id === card.dataset.bookId);
      if (!book) return;
      const open = async () => {
        const exists = await window.api.files.exists(book.file_path);
        if (!exists) {
          window.Toast.error('PDF missing — open its section to locate.');
          return;
        }
        window.ReaderView.open(book, book.completed ? 1 : (book.current_page || 1));
      };
      card.addEventListener('dblclick', open);
      card.querySelector('.book-open-btn')?.addEventListener('click', (e) => { e.stopPropagation(); open(); });
      card.querySelector('[data-fav-id]')?.addEventListener('click', async (e) => {
        e.stopPropagation();
        await window.api.books.toggleFavorite(book.id);
        await this._loadData();
        container.innerHTML = await this._render();
        this._bindEvents(container);
        window.BookCard.loadCovers(container);
      });
    });
  },

  async _showAddSectionModal() {
    window.Modal.prompt({
      title: 'Create New Section',
      label: 'Section Name',
      placeholder: 'e.g. Science, Programming, History...',
      confirmText: 'Create Section',
      onConfirm: async (name) => {
        if (!name.trim()) return;
        await window.api.sections.create(name);
        window.Toast.success(`Section "${name}" created!`);
        await this.mount(document.getElementById('viewContainer'));
      },
    });
  },

  async _showAddCollectionModal() {
    window.Modal.prompt({
      title: 'Create Collection',
      label: 'Collection Name',
      placeholder: 'e.g. Weekend Reads, Interview Prep...',
      confirmText: 'Create',
      onConfirm: async (name) => {
        if (!name.trim()) return;
        await window.api.collections.create({ name: name.trim(), icon: '📂' });
        window.Toast.success(`Collection "${name}" created!`);
        await this.mount(document.getElementById('viewContainer'));
      },
    });
  },

  async _showRenameSectionModal(id, currentName) {
    window.Modal.prompt({
      title: 'Rename Section',
      label: 'Section Name',
      value: currentName,
      confirmText: 'Rename',
      onConfirm: async (name) => {
        if (!name.trim()) return;
        await window.api.sections.update(id, name);
        window.Toast.success('Section renamed');
        await this.mount(document.getElementById('viewContainer'));
      },
    });
  },

  async _confirmDelete(id, name) {
    window.Modal.confirm({
      title: `Delete "${name}"?`,
      message: `This will permanently delete the section and all its books from your library.`,
      confirmText: 'Delete Section',
      danger: true,
      onConfirm: async () => {
        await window.api.sections.delete(id, true);
        window.Toast.info('Section deleted');
        await this.mount(document.getElementById('viewContainer'));
      },
    });
  },

  _esc(s) {
    return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  },
};
