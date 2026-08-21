/**
 * Global search overlay
 */
window.Search = (() => {
  let _debounce = null;

  function open() {
    const overlay = document.getElementById('searchOverlay');
    const input = document.getElementById('globalSearchInput');
    if (!overlay) return;
    overlay.classList.remove('hidden');
    overlay.classList.add('search-visible');
    setTimeout(() => { input?.focus(); input?.select(); }, 50);
  }

  function close() {
    const overlay = document.getElementById('searchOverlay');
    if (!overlay) return;
    overlay.classList.remove('search-visible');
    setTimeout(() => overlay.classList.add('hidden'), 200);
    document.getElementById('searchResults').innerHTML = '';
    document.getElementById('globalSearchInput').value = '';
  }

  // Wire backdrop click and Escape
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelector('.search-backdrop')?.addEventListener('click', close);

    document.getElementById('globalSearchInput')?.addEventListener('input', (e) => {
      clearTimeout(_debounce);
      _debounce = setTimeout(() => performSearch(e.target.value), 200);
    });

    document.getElementById('globalSearchInput')?.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
    });
  });

  async function performSearch(query) {
    const results = document.getElementById('searchResults');
    if (!results) return;

    if (!query.trim()) {
      results.innerHTML = '';
      return;
    }

    results.innerHTML = `<div class="search-loading">Searching...</div>`;

    try {
      const [books, sections] = await Promise.all([
        window.api.books.search(query),
        window.api.sections.getAll().then(all =>
          all.filter(s => s.name.toLowerCase().includes(query.toLowerCase()))
        ),
      ]);

      let html = '';

      if (sections.length > 0) {
        html += `<div class="search-group-label">Sections</div>`;
        html += sections.map(s => `
          <div class="search-result-item" data-type="section" data-id="${s.id}">
            <div class="search-result-icon">${window.icons.folder}</div>
            <div>
              <div class="search-result-title">${esc(s.name)}</div>
              <div class="search-result-sub">${s.book_count || 0} books</div>
            </div>
          </div>`).join('');
      }

      if (books.length > 0) {
        html += `<div class="search-group-label">Books</div>`;
        html += books.map(b => {
          const progress = Math.round((b.progress || 0) * 100);
          return `<div class="search-result-item" data-type="book" data-id="${b.id}" data-section="${b.section_id}">
            <div class="search-result-icon">${window.icons.book}</div>
            <div>
              <div class="search-result-title">${esc(b.title)}</div>
              <div class="search-result-sub">${b.section_name || ''} ${b.total_pages ? `· ${progress}% · pg ${b.current_page}/${b.total_pages}` : ''}</div>
            </div>
          </div>`;
        }).join('');
      }

      if (!html) {
        html = `<div class="search-empty">No results for "${esc(query)}"</div>`;
      }

      results.innerHTML = html;

      // Bind clicks
      results.querySelectorAll('.search-result-item').forEach(item => {
        item.addEventListener('click', () => {
          close();
          const type = item.dataset.type;
          if (type === 'section') {
            window.router.navigate('section-detail', { sectionId: item.dataset.id });
          } else if (type === 'book') {
            window.router.navigate('section-detail', { sectionId: item.dataset.section });
          }
        });
      });
    } catch (err) {
      results.innerHTML = `<div class="search-error">Search failed</div>`;
    }
  }

  function esc(s) { return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

  return { open, close };
})();
