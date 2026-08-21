/**
 * Section Card component
 */
window.SectionCard = {
  render(section) {
    const colors = ['#7c3aed','#6366f1','#0ea5e9','#10b981','#f59e0b','#ef4444','#ec4899','#8b5cf6'];
    const color = colors[section.name.charCodeAt(0) % colors.length];
    const initial = section.name.charAt(0).toUpperCase();
    const bookCount = section.book_count || 0;

    return `
      <div class="section-card hover-lift" data-section-id="${section.id}" data-section-name="${this._esc(section.name)}">
        <div class="section-card-header">
          <div class="section-icon" style="background: ${color}22; color: ${color}">
            ${initial}
          </div>
          <div class="section-card-actions">
            <span class="badge badge-muted">${bookCount} book${bookCount !== 1 ? 's' : ''}</span>
          </div>
        </div>
        <div class="section-name">${this._esc(section.name)}</div>
        <div class="section-meta">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="12" height="12"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          Created ${fmt.shortDate(section.created_at)}
        </div>
      </div>`;
  },
  _esc(s) { return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); },
};
