/**
 * Settings View
 */
window.SettingsView = {
  settings: {},
  vaultStats: null,
  unmanagedCount: 0,

  async mount(container) {
    container.innerHTML = this._skeleton();
    try {
      const [settings, vaultStats, allBooks] = await Promise.all([
        window.api.settings.getAll(),
        window.api.files.getVaultStats(),
        window.api.books.getAll(),
      ]);
      this.settings = settings || {};
      this.vaultStats = vaultStats || { booksDir: '', fileCount: 0, totalBytes: 0 };
      this.unmanagedCount = (allBooks || []).filter(b => !b.is_managed).length;
      container.innerHTML = this._render();
      this._bindEvents(container);
    } catch (err) {
      container.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div>
        <h2 class="empty-title">Failed to load settings</h2>
        <p class="empty-body">${err.message}</p></div>`;
    }
  },

  _render() {
    const s = this.settings;
    const theme = s.theme || 'dark';
    const pageAnim = s.pageAnimation !== 'false';
    const animSpeed = s.animationSpeed || '400';
    const defaultZoom = s.readerZoom || '1.0';
    const rememberPage = s.rememberLastPage !== 'false';
    const defaultSort = s.defaultSort || 'date_added';
    const defaultView = s.defaultView || 'grid';
    const userName = s.userName || '';

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Settings</h1>
          <p class="page-subtitle">Customize your Personal Library experience</p>
        </div>
      </div>

      <div style="padding: 0 2rem 2rem; max-width: 720px;">

        <!-- Profile -->
        <div class="settings-section">
          <div class="settings-section-title">👤 Profile</div>
          <div class="settings-row">
            <div>
              <div class="settings-row-label">Your Name</div>
              <div class="settings-row-sub">Used in dashboard greeting</div>
            </div>
            <input type="text" id="userNameInput" class="form-input" style="width:200px" placeholder="e.g. Nayan" value="${this._esc(userName)}" />
          </div>
        </div>

        <!-- Appearance -->
        <div class="settings-section">
          <div class="settings-section-title">🎨 Appearance</div>
          <div class="settings-row">
            <div>
              <div class="settings-row-label">Theme</div>
              <div class="settings-row-sub">Choose your color scheme</div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn ${window.ThemeEngine?.getCurrent().id==='booknest'?'btn-primary':'btn-secondary'}" data-layout-theme="booknest">🌌 BookNest Midnight</button>
              <button class="btn ${window.ThemeEngine?.getCurrent().id==='teal-gold'?'btn-primary':'btn-secondary'}" data-layout-theme="teal-gold">🌙 Teal Gold Studio</button>
              <button class="btn ${window.ThemeEngine?.getCurrent().id==='booknest-light'?'btn-primary':'btn-secondary'}" data-layout-theme="booknest-light">☀️ BookNest Daylight</button>
            </div>
          </div>
        </div>

        <!-- Reader -->
        <div class="settings-section">
          <div class="settings-section-title">📖 Reader</div>
          <div class="settings-row">
            <div>
              <div class="settings-row-label">Page Animation</div>
              <div class="settings-row-sub">Enable page-turn animation</div>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" id="pageAnimToggle" ${pageAnim ? 'checked' : ''} />
              <span class="toggle-track"></span>
            </label>
          </div>
          <div class="settings-row">
            <div>
              <div class="settings-row-label">Animation Speed</div>
            </div>
            <select class="form-select" id="animSpeedSelect">
              <option value="600" ${animSpeed==='600'?'selected':''}>Slow</option>
              <option value="400" ${animSpeed==='400'?'selected':''}>Normal</option>
              <option value="200" ${animSpeed==='200'?'selected':''}>Fast</option>
            </select>
          </div>
          <div class="settings-row">
            <div>
              <div class="settings-row-label">Default Zoom</div>
            </div>
            <select class="form-select" id="zoomSelect">
              <option value="0.75" ${defaultZoom==='0.75'?'selected':''}>75%</option>
              <option value="1.0" ${defaultZoom==='1.0'?'selected':''}>100%</option>
              <option value="1.25" ${defaultZoom==='1.25'?'selected':''}>125%</option>
              <option value="1.5" ${defaultZoom==='1.5'?'selected':''}>150%</option>
            </select>
          </div>
          <div class="settings-row">
            <div>
              <div class="settings-row-label">Remember Last Page</div>
              <div class="settings-row-sub">Resume from where you left off</div>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" id="rememberPageToggle" ${rememberPage ? 'checked' : ''} />
              <span class="toggle-track"></span>
            </label>
          </div>
        </div>

        <!-- Library -->
        <div class="settings-section">
          <div class="settings-section-title">📚 Library</div>
          <div class="settings-row">
            <div><div class="settings-row-label">Default Sort</div></div>
            <select class="form-select" id="defaultSortSelect">
              <option value="date_added" ${defaultSort==='date_added'?'selected':''}>Date Added</option>
              <option value="name" ${defaultSort==='name'?'selected':''}>Name</option>
              <option value="progress" ${defaultSort==='progress'?'selected':''}>Progress</option>
              <option value="last_opened" ${defaultSort==='last_opened'?'selected':''}>Last Opened</option>
            </select>
          </div>
          <div class="settings-row">
            <div><div class="settings-row-label">Default View</div></div>
            <div style="display:flex;gap:8px">
              <button class="btn ${defaultView==='grid'?'btn-primary':'btn-secondary'}" data-view-mode="grid" id="viewGrid">Grid</button>
              <button class="btn ${defaultView==='list'?'btn-primary':'btn-secondary'}" data-view-mode="list" id="viewList">List</button>
            </div>
          </div>
        </div>

        <!-- Managed Library Vault -->
        <div class="settings-section">
          <div class="settings-section-title">🗄️ App Library Vault</div>
          <div class="settings-row">
            <div>
              <div class="settings-row-label">Managed PDF Storage</div>
              <div class="settings-row-sub">${this.vaultStats?.fileCount || 0} PDFs stored · ${fmt.fileSize(this.vaultStats?.totalBytes || 0)} used</div>
              <div class="settings-row-sub" style="font-size:11px;opacity:0.7;margin-top:2px;word-break:break-all">${this._esc(this.vaultStats?.booksDir || '')}</div>
            </div>
            <button class="btn btn-secondary" id="openVaultBtn">Open Folder</button>
          </div>
          ${this.unmanagedCount > 0 ? `
            <div class="settings-row">
              <div>
                <div class="settings-row-label">Migrate External Books (${this.unmanagedCount})</div>
                <div class="settings-row-sub">Copy older path-only books safely into the app vault</div>
              </div>
              <button class="btn btn-primary" id="migrateVaultBtn">Migrate All</button>
            </div>
          ` : ''}
        </div>

        <!-- Data -->
        <div class="settings-section">
          <div class="settings-section-title">💾 Data</div>
          <div class="settings-row">
            <div>
              <div class="settings-row-label">Export Library</div>
              <div class="settings-row-sub">Save all sections and books as JSON</div>
            </div>
            <button class="btn btn-secondary" id="exportBtn">Export</button>
          </div>
          <div class="settings-row">
            <div>
              <div class="settings-row-label">Import Library</div>
              <div class="settings-row-sub">Restore from a backup JSON</div>
            </div>
            <button class="btn btn-secondary" id="importBtn">Import</button>
          </div>
          <div class="settings-row">
            <div>
              <div class="settings-row-label">Clear Activity History</div>
              <div class="settings-row-sub">Remove all activity log entries</div>
            </div>
            <button class="btn btn-danger" id="clearActivityBtn">Clear History</button>
          </div>
        </div>

        <!-- About -->
        <div class="settings-section">
          <div class="settings-section-title">ℹ️ About</div>
          <div class="settings-row">
            <div class="settings-row-label">Personal Library</div>
            <div class="settings-row-sub">v1.0.0</div>
          </div>
          <div class="settings-row">
            <div class="settings-row-label">A fully offline personal PDF library manager.</div>
          </div>
        </div>

      </div>
    `;
  },

  _skeleton() {
    return `<div class="page-header"><div>
      <div class="skeleton" style="width:160px;height:32px;border-radius:8px;margin-bottom:8px"></div>
    </div></div>
    <div style="padding:0 2rem;max-width:720px">
      ${[1,2,3,4].map(() => `<div class="skeleton" style="height:140px;border-radius:12px;margin-bottom:1rem"></div>`).join('')}
    </div>`;
  },

  _bindEvents(container) {
    // User name
    container.querySelector('#userNameInput')?.addEventListener('change', async (e) => {
      const val = e.target.value.trim() || 'Nayan';
      await this._save('userName', val);
      window.store.set('settings', { ...this.settings, userName: val });
      const initial = val.charAt(0).toUpperCase();
      document.getElementById('topbarUserName') && (document.getElementById('topbarUserName').textContent = val);
      document.getElementById('topbarAvatar') && (document.getElementById('topbarAvatar').textContent = initial);
      document.getElementById('bnProfileName') && (document.getElementById('bnProfileName').textContent = val);
      document.getElementById('bnProfileAvatar') && (document.getElementById('bnProfileAvatar').textContent = initial);
    });

    // Layout Theme
    container.querySelectorAll('[data-layout-theme]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.layoutTheme;
        await window.ThemeEngine.setTheme(id);
      });
    });

    // View mode
    container.querySelectorAll('[data-view-mode]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const m = btn.dataset.viewMode;
        await this._save('defaultView', m);
        container.innerHTML = this._render();
        this._bindEvents(container);
      });
    });

    // Toggles
    container.querySelector('#pageAnimToggle')?.addEventListener('change', async (e) => {
      await this._save('pageAnimation', e.target.checked ? 'true' : 'false');
      window.PageFlip.setEnabled(e.target.checked);
    });
    container.querySelector('#rememberPageToggle')?.addEventListener('change', async (e) => {
      await this._save('rememberLastPage', e.target.checked ? 'true' : 'false');
    });

    // Selects
    container.querySelector('#animSpeedSelect')?.addEventListener('change', async (e) => {
      await this._save('animationSpeed', e.target.value);
      window.PageFlip.setSpeed(parseInt(e.target.value));
    });
    container.querySelector('#zoomSelect')?.addEventListener('change', async (e) => {
      await this._save('readerZoom', e.target.value);
    });
    container.querySelector('#defaultSortSelect')?.addEventListener('change', async (e) => {
      await this._save('defaultSort', e.target.value);
    });

    // Vault actions
    container.querySelector('#openVaultBtn')?.addEventListener('click', () => {
      window.api.files.openVaultFolder();
    });
    container.querySelector('#migrateVaultBtn')?.addEventListener('click', async () => {
      const books = await window.api.books.getAll();
      const targets = books.filter(b => !b.is_managed);
      let moved = 0;
      let failed = 0;
      for (const b of targets) {
        try {
          await window.api.files.migrateToVault(b.id);
          moved++;
        } catch {
          failed++;
        }
      }
      window.Toast.success(`Migrated ${moved} book(s) to app vault${failed ? ` (${failed} missing on disk)` : ''}!`);
      await this.mount(container);
    });

    // Export
    container.querySelector('#exportBtn')?.addEventListener('click', async () => {
      try {
        const [sections, books] = await Promise.all([
          window.api.sections.getAll(),
          window.api.books.getAll(),
        ]);
        const ok = await window.api.files.exportData({ sections, books, exported_at: Date.now() });
        if (ok) window.Toast.success('Library exported!');
      } catch (err) { window.Toast.error('Export failed'); }
    });

    // Import
    container.querySelector('#importBtn')?.addEventListener('click', async () => {
      window.Toast.info('Import coming soon — manually place JSON backup into userData folder');
    });

    // Clear activity
    container.querySelector('#clearActivityBtn')?.addEventListener('click', () => {
      window.Modal.confirm({
        title: 'Clear Activity History?',
        message: 'This will delete all activity logs. Reading sessions and statistics are NOT affected.',
        confirmText: 'Clear History',
        danger: true,
        onConfirm: async () => {
          await window.api.activity.clear();
          window.Toast.info('Activity history cleared');
        },
      });
    });
  },

  async _save(key, value) {
    await window.api.settings.set(key, value);
    if (!this.settings) this.settings = {};
    this.settings[key] = value;
  },

  _esc(s) { return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); },
};
