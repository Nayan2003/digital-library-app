/**
 * Library View — shows all sections
 */
window.LibraryView = {
  async mount(container) {
    container.innerHTML = this._renderLoading();
    const sections = await window.api.sections.getAll();
    container.innerHTML = this._render(sections);
    this._bindEvents(container);
  },

  _renderLoading() {
    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">My Library</h1>
          <p class="page-subtitle">Your personal collection of knowledge</p>
        </div>
        <button class="btn btn-primary" disabled>
          ${window.icons.plus} Add Section
        </button>
      </div>
      <div class="sections-grid">
        ${[1,2,3].map(() => `<div class="section-card skeleton" style="height:160px"></div>`).join('')}
      </div>`;
  },

  _render(sections) {
    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">My Library</h1>
          <p class="page-subtitle">${sections.length} section${sections.length !== 1 ? 's' : ''} · Your personal collection</p>
        </div>
        <button class="btn btn-primary" id="addSectionBtn">
          ${window.icons.plus} Add Section
        </button>
      </div>

      ${sections.length === 0 ? this._renderEmpty() : `
        <div class="sections-grid">
          ${sections.map(s => window.SectionCard.render(s)).join('')}
        </div>
      `}`;
  },

  _renderEmpty() {
    return `
      <div class="empty-state">
        <div class="empty-icon">📚</div>
        <h2 class="empty-title">No sections yet</h2>
        <p class="empty-body">Create your first section to start organizing your books.</p>
        <button class="btn btn-primary" id="addSectionBtn">
          ${window.icons.plus} Create First Section
        </button>
      </div>`;
  },

  _bindEvents(container) {
    // Add section
    container.querySelectorAll('#addSectionBtn').forEach(btn => {
      btn.addEventListener('click', () => this._showAddSectionModal());
    });

    // Open section on double-click
    container.querySelectorAll('.section-card').forEach(card => {
      card.addEventListener('dblclick', () => {
        const id = card.dataset.sectionId;
        window.router.navigate('section-detail', { sectionId: id });
      });
      card.addEventListener('click', () => {
        const id = card.dataset.sectionId;
        window.router.navigate('section-detail', { sectionId: id });
      });
      // Right-click context menu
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
        // Re-mount the view
        const container = document.getElementById('viewContainer');
        await this.mount(container);
      },
    });
  },

  async _showRenameSectionModal(id, currentName) {
    window.Modal.prompt({
      title: 'Rename Section',
      label: 'Section Name',
      placeholder: 'Section name',
      value: currentName,
      confirmText: 'Rename',
      onConfirm: async (name) => {
        if (!name.trim()) return;
        await window.api.sections.update(id, name);
        window.Toast.success('Section renamed');
        const container = document.getElementById('viewContainer');
        await this.mount(container);
      },
    });
  },

  async _confirmDelete(id, name) {
    window.Modal.confirm({
      title: `Delete "${name}"?`,
      message: `This will permanently delete the section and all its books from your library. PDF files on disk will not be deleted.`,
      confirmText: 'Delete Section',
      danger: true,
      onConfirm: async () => {
        await window.api.sections.delete(id, true);
        window.Toast.info('Section deleted');
        const container = document.getElementById('viewContainer');
        await this.mount(container);
      },
    });
  },
};
