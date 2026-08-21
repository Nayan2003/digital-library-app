/**
 * Statistics View — reading analytics with Chart.js
 */
window.StatisticsView = {
  _charts: [],
  _period: 14,

  async mount(container) {
    container.innerHTML = this._skeleton();
    try {
      // Dynamic import Chart.js (ESM)
      if (!this.Chart) {
        const mod = await import('../../../node_modules/chart.js/auto/auto.js');
        this.Chart = mod.Chart || mod.default;
        if (mod.registerables && this.Chart.register) {
          this.Chart.register(...mod.registerables);
        }
        if (this.Chart && this.Chart.defaults) {
          this.Chart.defaults.color = getComputedStyle(document.documentElement).getPropertyValue('--text-secondary') || '#a0a3b1';
          if (this.Chart.defaults.font) {
            this.Chart.defaults.font.family = 'Segoe UI, system-ui, sans-serif';
          }
        }
      }
    } catch (e) {
      console.warn('Chart.js not available, showing text stats only', e);
    }

    // Load all data
    const [stats, streak] = await Promise.all([
      window.api.analytics.getDashboardStats(),
      Promise.resolve(null), // streak from stats
    ]);

    container.innerHTML = this._render(stats);
    await this._drawCharts(container);
    this._bindEvents(container, stats);
  },

  _render(stats) {
    const s = stats || {};
    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Reading Statistics</h1>
          <p class="page-subtitle">Track your reading progress and habits</p>
        </div>
        <div style="display:flex;gap:8px;align-items:center">
          <select class="form-select" id="periodSelect">
            <option value="7">Last 7 days</option>
            <option value="14" selected>Last 14 days</option>
            <option value="30">Last 30 days</option>
          </select>
        </div>
      </div>

      <div style="padding:0 2rem 2rem">

        <!-- Summary row -->
        <div class="stats-grid" style="margin-bottom:1.5rem">
          ${this._miniStat('Total Reading', fmt.duration(s.totalReadingTime || 0))}
          ${this._miniStat('Pages Read', fmt.number(s.totalPagesRead || 0))}
          ${this._miniStat('Books Completed', fmt.number(s.completedBooks || 0))}
          ${this._miniStat('Current Streak', fmt.streak(s.currentStreak || 0) + ' 🔥')}
          ${this._miniStat('Longest Streak', fmt.streak(s.longestStreak || 0))}
          ${this._miniStat("Today's Reading", fmt.duration(s.todayReadingTime || 0))}
        </div>

        <!-- Charts grid -->
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:1.25rem">

          <div class="chart-card">
            <div class="chart-header">
              <span style="font-weight:600">Daily Reading Time</span>
              <span style="font-size:0.75rem;color:var(--text-muted)">minutes</span>
            </div>
            <div class="chart-container" style="height:220px">
              <canvas id="chartReadingTime"></canvas>
            </div>
          </div>

          <div class="chart-card">
            <div class="chart-header">
              <span style="font-weight:600">Pages Read Per Day</span>
            </div>
            <div class="chart-container" style="height:220px">
              <canvas id="chartPagesRead"></canvas>
            </div>
          </div>

          <div class="chart-card">
            <div class="chart-header">
              <span style="font-weight:600">App Usage Per Day</span>
              <span style="font-size:0.75rem;color:var(--text-muted)">minutes</span>
            </div>
            <div class="chart-container" style="height:220px">
              <canvas id="chartAppUsage"></canvas>
            </div>
          </div>

          <div class="chart-card">
            <div class="chart-header">
              <span style="font-weight:600">Most Read Sections</span>
            </div>
            <div class="chart-container" style="height:220px">
              <canvas id="chartSections"></canvas>
            </div>
          </div>

          <div class="chart-card" style="grid-column:1/-1">
            <div class="chart-header">
              <span style="font-weight:600">Most Read Books</span>
            </div>
            <div class="chart-container" style="height:200px">
              <canvas id="chartBooks"></canvas>
            </div>
          </div>

        </div>
      </div>
    `;
  },

  _miniStat(label, value) {
    return `<div class="stat-card">
      <div class="stat-card-value">${value}</div>
      <div class="stat-card-label">${label}</div>
    </div>`;
  },

  _skeleton() {
    return `<div class="page-header"><div>
      <div class="skeleton" style="width:200px;height:32px;border-radius:8px"></div>
    </div></div>
    <div style="padding:0 2rem">
      <div class="stats-grid" style="margin-bottom:1.5rem">
        ${Array(6).fill('<div class="stat-card skeleton" style="height:80px"></div>').join('')}
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:1.25rem">
        ${Array(5).fill('<div class="chart-card skeleton" style="height:260px"></div>').join('')}
      </div>
    </div>`;
  },

  async _drawCharts(container) {
    if (!this.Chart) return;
    this._destroyCharts();

    const [readingData, appData, topBooks, topSections] = await Promise.all([
      window.api.sessions.getDailyReadingTime(this._period),
      window.api.sessions.getDailyAppUsage(this._period),
      window.api.analytics.getMostReadBooks(5),
      window.api.analytics.getMostReadSections(6),
    ]);

    const accentColor = 'rgba(124,58,237,0.85)';
    const accent2Color = 'rgba(99,102,241,0.75)';
    const gridColor = 'rgba(255,255,255,0.06)';
    const textColor = '#a0a3b1';

    const baseOpts = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: gridColor }, ticks: { color: textColor, maxRotation: 30 } },
        y: { grid: { color: gridColor }, ticks: { color: textColor } },
      },
    };

    // 1. Daily Reading Time (line chart)
    const rtLabels = readingData.map(d => d.date.slice(5));
    const rtData = readingData.map(d => Math.round(d.total_seconds / 60));
    const ctx1 = container.querySelector('#chartReadingTime');
    if (ctx1) {
      this._charts.push(new this.Chart(ctx1, {
        type: 'line',
        data: {
          labels: rtLabels,
          datasets: [{ data: rtData, borderColor: '#7c3aed', backgroundColor: 'rgba(124,58,237,0.15)', fill: true, tension: 0.4, pointRadius: 3 }]
        },
        options: { ...baseOpts },
      }));
    }

    // 2. Pages Per Day (bar chart)
    const pLabels = readingData.map(d => d.date.slice(5));
    const pData = readingData.map(d => d.pages_read);
    const ctx2 = container.querySelector('#chartPagesRead');
    if (ctx2) {
      this._charts.push(new this.Chart(ctx2, {
        type: 'bar',
        data: {
          labels: pLabels,
          datasets: [{ data: pData, backgroundColor: accentColor, borderRadius: 4 }]
        },
        options: { ...baseOpts },
      }));
    }

    // 3. App Usage (bar chart)
    const auLabels = appData.map(d => d.date.slice(5));
    const auData = appData.map(d => Math.round(d.total_seconds / 60));
    const ctx3 = container.querySelector('#chartAppUsage');
    if (ctx3) {
      this._charts.push(new this.Chart(ctx3, {
        type: 'bar',
        data: {
          labels: auLabels,
          datasets: [{ data: auData, backgroundColor: accent2Color, borderRadius: 4 }]
        },
        options: { ...baseOpts },
      }));
    }

    // 4. Sections doughnut
    const ctx4 = container.querySelector('#chartSections');
    if (ctx4 && topSections.length > 0) {
      const pallete = ['#7c3aed','#6366f1','#0ea5e9','#10b981','#f59e0b','#ef4444'];
      this._charts.push(new this.Chart(ctx4, {
        type: 'doughnut',
        data: {
          labels: topSections.map(s => s.name),
          datasets: [{ data: topSections.map(s => Math.round((s.reading_time||0)/60)), backgroundColor: pallete, borderWidth: 0 }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: true, position: 'right', labels: { color: textColor, boxWidth: 12 } } } },
      }));
    }

    // 5. Top Books horizontal bar
    const ctx5 = container.querySelector('#chartBooks');
    if (ctx5 && topBooks.length > 0) {
      this._charts.push(new this.Chart(ctx5, {
        type: 'bar',
        data: {
          labels: topBooks.map(b => b.title.length > 22 ? b.title.slice(0,22)+'…' : b.title),
          datasets: [{ data: topBooks.map(b => Math.round((b.reading_time||0)/60)), backgroundColor: accentColor, borderRadius: 4 }]
        },
        options: {
          ...baseOpts,
          indexAxis: 'y',
          scales: {
            x: { grid: { color: gridColor }, ticks: { color: textColor } },
            y: { grid: { color: 'transparent' }, ticks: { color: textColor } },
          },
        },
      }));
    }
  },

  _destroyCharts() {
    this._charts.forEach(c => c.destroy());
    this._charts = [];
  },

  _bindEvents(container, stats) {
    container.querySelector('#periodSelect')?.addEventListener('change', async (e) => {
      this._period = parseInt(e.target.value);
      await this._drawCharts(container);
    });
  },
};
