/**
 * Themes View — Structural Layout & UI Theme Switcher
 * Changes the entire app shell (sidebar, topbar) and dashboard widgets, not just colors.
 */
window.ThemesView = {
  async mount(container) {
    const themes = window.ThemeEngine.getAll();
    const active = window.ThemeEngine.getCurrent();

    container.innerHTML = `
      <div class="page-header" style="margin-bottom:22px">
        <div>
          <h1 class="page-title">Themes & Layouts</h1>
          <p class="page-subtitle">Switch complete dashboard layouts, sidebar structures, widgets, and color palettes</p>
        </div>
      </div>

      <div class="themes-grid">
        ${themes.map(t => this._renderCard(t, t.id === active.id)).join('')}
      </div>
    `;

    container.querySelectorAll('.theme-layout-card').forEach(card => {
      card.addEventListener('click', async () => {
        const id = card.dataset.themeId;
        await window.ThemeEngine.setTheme(id);
        const applied = window.ThemeEngine.getCurrent();
        window.Toast?.success(`Switched to "${applied.name}" layout`);
      });
    });
  },

  _renderCard(theme, isActive) {
    const [bg, card, accent, accent2] = theme.previewColors;
    const isFullSidebar = theme.layout === 'booknest';

    return `
      <div class="theme-layout-card ${isActive ? 'active' : ''}" data-theme-id="${theme.id}">
        <div class="theme-preview-box" style="background:${bg}">
          <!-- Mini Sidebar Preview -->
          <div class="theme-preview-sidebar" style="width:${isFullSidebar ? '58px' : '22px'};background:${card};border:1px solid rgba(255,255,255,0.08)">
            <div style="height:8px;width:100%;border-radius:4px;background:${accent}"></div>
            <div style="height:6px;width:${isFullSidebar ? '85%' : '100%'};border-radius:3px;background:rgba(148,163,184,0.35)"></div>
            <div style="height:6px;width:${isFullSidebar ? '70%' : '100%'};border-radius:3px;background:rgba(148,163,184,0.25)"></div>
            <div style="height:6px;width:${isFullSidebar ? '80%' : '100%'};border-radius:3px;background:rgba(148,163,184,0.25)"></div>
            ${isFullSidebar ? `<div style="margin-top:auto;height:22px;border-radius:5px;background:linear-gradient(135deg,${accent},${accent2});opacity:0.85"></div>` : ''}
          </div>

          <!-- Mini Dashboard Layout Preview -->
          <div class="theme-preview-main">
            ${isFullSidebar ? `
              <div class="theme-preview-blocks" style="grid-template-columns:1.7fr 1fr;flex:none;height:44px">
                <div style="border-radius:8px;background:linear-gradient(135deg,#1e2d6d,${accent})"></div>
                <div style="border-radius:8px;background:${card};border:1px solid rgba(255,255,255,0.08)"></div>
              </div>
              <div class="theme-preview-blocks" style="grid-template-columns:1.2fr 1fr;flex:none;height:44px">
                <div style="border-radius:8px;background:${card};border:1px solid rgba(255,255,255,0.08)"></div>
                <div style="border-radius:8px;background:${card};border:1px solid rgba(255,255,255,0.08)"></div>
              </div>
              <div class="theme-preview-blocks" style="grid-template-columns:repeat(5,1fr)">
                <div style="border-radius:5px;background:${accent};opacity:0.7"></div>
                <div style="border-radius:5px;background:${accent2};opacity:0.7"></div>
                <div style="border-radius:5px;background:${card}"></div>
                <div style="border-radius:5px;background:${card}"></div>
                <div style="border-radius:5px;background:${card}"></div>
              </div>
            ` : `
              <div class="theme-preview-bar" style="background:${card};border:1px solid rgba(255,255,255,0.08)"></div>
              <div class="theme-preview-blocks" style="grid-template-columns:1.6fr 1fr">
                <div style="display:flex;flex-direction:column;gap:6px">
                  <div style="flex:1;border-radius:6px;background:${card};border:1px solid rgba(255,255,255,0.08)"></div>
                  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;height:28px">
                    <div style="border-radius:5px;background:${accent}"></div>
                    <div style="border-radius:5px;background:${card}"></div>
                    <div style="border-radius:5px;background:${card}"></div>
                  </div>
                </div>
                <div style="border-radius:6px;background:${card};border:1px solid rgba(255,255,255,0.08)"></div>
              </div>
            `}
          </div>
        </div>

        <div class="theme-card-body">
          <div class="theme-card-head">
            <span class="theme-card-title">${theme.name}</span>
            <span class="theme-badge">${isActive ? 'Active' : theme.badge}</span>
          </div>
          <p class="theme-card-desc">${theme.description}</p>
          <button class="theme-apply-btn">${isActive ? '✓ Currently Active' : 'Apply Theme & Layout'}</button>
        </div>
      </div>
    `;
  },
};
