/**
 * Book Card component — supports grid and list view modes.
 */
window.BookCard = {
  render(book, mode = 'grid') {
    const progress = Math.round((book.progress || 0) * 100);
    const colors = ['linear-gradient(135deg,#7c3aed,#6366f1)','linear-gradient(135deg,#0ea5e9,#6366f1)','linear-gradient(135deg,#10b981,#0ea5e9)','linear-gradient(135deg,#f59e0b,#ef4444)','linear-gradient(135deg,#ec4899,#7c3aed)'];
    const color = colors[book.title.charCodeAt(0) % colors.length];
    const initial = book.title.charAt(0).toUpperCase();

    if (mode === 'list') {
      return `
        <div class="book-list-item hover-lift" data-book-id="${book.id}">
          <div class="book-list-cover" style="background:${color}">
            <span>${initial}</span>
            ${book.completed ? '<span class="completed-badge-sm">✓</span>' : ''}
          </div>
          <div class="book-list-info">
            <div class="book-list-title">${this._esc(book.title)}</div>
            <div class="book-list-meta">
              ${book.total_pages ? `Page ${book.current_page || 1} / ${book.total_pages}` : 'PDF'}
              ${book.last_opened_at ? ` · Last opened ${fmt.relative(book.last_opened_at)}` : ''}
            </div>
          </div>
          <div class="book-list-right">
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
        <div class="book-card-cover" style="background:${color}">
          <span class="book-cover-initial">${initial}</span>
          ${book.completed ? '<div class="completed-badge">✓ Done</div>' : ''}
          <div class="book-progress-bar"><div class="book-progress-fill" style="width:${progress}%"></div></div>
          <button class="btn book-open-btn book-open-overlay" title="Open">
            ${window.icons.book} Open
          </button>
        </div>
        <div class="book-card-body">
          <div class="book-card-title" title="${this._esc(book.title)}">${this._esc(book.title)}</div>
          <div class="book-card-meta">
            ${book.total_pages ? `${progress}% · pg ${book.current_page}/${book.total_pages}` : 'PDF'}
          </div>
          <div class="book-card-meta" style="margin-top:2px">
            ${book.last_opened_at ? fmt.relative(book.last_opened_at) : fmt.shortDate(book.created_at)}
          </div>
        </div>
      </div>`;
  },
  _esc(s) { return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); },
};
