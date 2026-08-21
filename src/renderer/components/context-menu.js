/**
 * Context menu — uses CSS classes from components.css
 */
window.ContextMenu = (() => {
  let _visible = false;

  function getEl() {
    return document.getElementById('contextMenu');
  }

  function hide() {
    const el = getEl();
    if (!el) return;
    el.classList.add('hidden');
    _visible = false;
  }

  // Global hide on click-outside / Escape
  document.addEventListener('click', (e) => {
    if (_visible && !getEl()?.contains(e.target)) hide();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hide();
  });

  return {
    show(x, y, items) {
      const el = getEl();
      if (!el) return;

      // Clear and build using DOM (supports SVG icons correctly)
      el.innerHTML = '';
      items.forEach((item) => {
        if (item.divider) {
          const d = document.createElement('div');
          d.className = 'context-menu-divider';
          el.appendChild(d);
          return;
        }
        const btn = document.createElement('button');
        btn.className = `context-menu-item${item.danger ? ' danger' : ''}`;
        const icon = document.createElement('span');
        icon.className = 'context-menu-icon';
        icon.innerHTML = item.icon || '';
        const label = document.createElement('span');
        label.textContent = item.label;
        btn.appendChild(icon);
        btn.appendChild(label);
        btn.addEventListener('click', () => { hide(); item.action?.(); });
        el.appendChild(btn);
      });

      el.classList.remove('hidden');
      _visible = true;

      // Position to stay within viewport
      el.style.left = '0px';
      el.style.top = '0px';
      el.style.visibility = 'hidden';

      requestAnimationFrame(() => {
        const w = el.offsetWidth;
        const h = el.offsetHeight;
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const left = x + w > vw ? Math.max(0, x - w) : x;
        const top = y + h > vh ? Math.max(0, y - h) : y;
        el.style.left = `${left}px`;
        el.style.top = `${top}px`;
        el.style.visibility = 'visible';
      });
    },

    hide,
  };
})();
