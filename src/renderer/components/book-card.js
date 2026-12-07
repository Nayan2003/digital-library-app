/**
 * Book Card component — supports grid and list view modes,
 * real PDF page-1 covers, favorite toggle, author display, and vault status badge.
 */
window.BookCard = {
  render(book, mode = 'grid') {
    const progress = Math.round((book.progress || 0) * 100);
    const colors = [
      'linear-gradient(135deg,#7c3aed,#6366f1)',
      'linear-gradient(135deg,#0ea5e9,#6366f1)',
      'linear-gradient(135deg,#10b981,#0ea5e9)',
      'linear-gradient(135deg,#f59e0b,#ef4444)',
      'linear-gradient(135deg,#ec4899,#7c3aed)',
    ];
    const color = colors[(book.title || 'A').charCodeAt(0) % colors.length];
    const initial = (book.title || 'B').charAt(0).toUpperCase();
    const isFav = !!book.is_favorite;
    const isManaged = !!book.is_managed;
    const sizeText = book.file_size ? fmt.fileSize(book.file_size) : '';

    if (mode === 'list') {
      return `
        <div class="book-list-item hover-lift" data-book-id="${book.id}">
          <div class="book-list-cover" data-cover-path="${this._esc(book.file_path)}" data-cover-book-id="${book.id}" style="background:${color};position:relative;overflow:hidden">
            <span>${initial}</span>
            ${book.completed ? '<span class="completed-badge-sm">✓</span>' : ''}
          </div>
          <div class="book-list-info">
            <div class="book-list-title">${this._esc(book.title)}</div>
            <div class="book-list-meta">
              ${book.author ? `${this._esc(book.author)} · ` : ''}
              ${book.total_pages ? `Page ${book.current_page || 1}/${book.total_pages}` : 'PDF'}
              ${sizeText ? ` · ${sizeText}` : ''}
              ${isManaged ? ' · <span class="vault-tag-inline">In Vault</span>' : ' · <span class="ext-tag-inline">External</span>'}
            </div>
          </div>
          <div class="book-list-right">
            <button class="btn btn-ghost btn-icon book-fav-btn ${isFav ? 'active' : ''}" data-fav-id="${book.id}" title="${isFav ? 'Remove from Favorites' : 'Add to Favorites'}">
              ${isFav ? '★' : '☆'}
            </button>
            ${book.completed
              ? '<span class="badge badge-success">Completed</span>'
              : `<div style="text-align:right">
                  <div style="font-size:0.85rem;color:var(--accent)">${progress}%</div>
                  <div class="progress-bar" style="width:80px;margin-top:4px"><div class="progress-fill" style="width:${progress}%"></div></div>
                </div>`
            }
            <button class="btn btn-ghost btn-icon book-open-btn" title="Open">
              ${window.icons.book}
            </button>
          </div>
        </div>`;
    }

    return `
      <div class="book-card hover-lift ${book.completed ? 'completed' : ''}" data-book-id="${book.id}">
        <div class="book-card-cover" data-cover-path="${this._esc(book.file_path)}" data-cover-book-id="${book.id}" style="background:${color};position:relative;overflow:hidden">
          <span class="book-cover-initial">${initial}</span>
          <button class="book-fav-pill ${isFav ? 'active' : ''}" data-fav-id="${book.id}" title="${isFav ? 'Unfavorite' : 'Favorite'}">
            ${isFav ? '★' : '☆'}
          </button>
          <span class="book-vault-pill ${isManaged ? 'managed' : 'external'}" title="${isManaged ? 'Stored inside App Vault' : 'Linked from external disk path'}">
            ${isManaged ? '🔒' : '🔗'}
          </span>
          ${book.completed ? '<div class="completed-badge">✓ Done</div>' : ''}
          <div class="book-progress-bar"><div class="book-progress-fill" style="width:${progress}%"></div></div>
          <button class="btn book-open-btn book-open-overlay" title="Open">
            ${window.icons.book} Open
          </button>
        </div>
        <div class="book-card-body">
          <div class="book-card-title" title="${this._esc(book.title)}">${this._esc(book.title)}</div>
          ${book.author ? `<div class="book-card-author">${this._esc(book.author)}</div>` : ''}
          <div class="book-card-meta">
            ${book.total_pages ? `${progress}% · pg ${book.current_page}/${book.total_pages}` : 'PDF'}${sizeText ? ` · ${sizeText}` : ''}
          </div>
        </div>
      </div>`;
  },

  async loadCovers(container) {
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
        const span = el.querySelector('.book-cover-initial, span');
        if (span && !span.classList.contains('completed-badge-sm')) {
          span.style.display = 'none';
        }
        el.prepend(img);
      }
    }
  },

  _esc(s) {
    return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  },
};
