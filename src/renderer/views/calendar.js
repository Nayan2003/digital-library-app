window.CalendarView = {
  currentDate: new Date(),
  activityData: {},
  
  async mount(container) {
    this.container = container;
    await this.loadData();
    this.render();
  },

  async loadData() {
    const data = await window.api.analytics.getActivityCalendar();
    this.activityData = {};
    if (data && Array.isArray(data)) {
      data.forEach(item => {
        this.activityData[item.date] = item.reading_seconds;
      });
    }
  },

  render() {
    const year = this.currentDate.getFullYear();
    const month = this.currentDate.getMonth();
    
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    
    let html = `
      <div class="calendar-container">
        <div class="calendar-header">
          <h2>${monthNames[month]} ${year}</h2>
          <div class="calendar-nav">
            <button id="calPrevMonth">&lt;</button>
            <button id="calTodayBtn">Today</button>
            <button id="calNextMonth">&gt;</button>
          </div>
        </div>
        <div class="calendar-grid">
          <div class="cal-day-name">Sun</div>
          <div class="cal-day-name">Mon</div>
          <div class="cal-day-name">Tue</div>
          <div class="cal-day-name">Wed</div>
          <div class="cal-day-name">Thu</div>
          <div class="cal-day-name">Fri</div>
          <div class="cal-day-name">Sat</div>
    `;

    for (let i = 0; i < firstDay; i++) {
      html += `<div class="cal-day empty"></div>`;
    }

    const today = new Date();
    
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const seconds = this.activityData[dateStr] || 0;
      
      let intensityClass = 'activity-none';
      if (seconds > 0 && seconds <= 600) intensityClass = 'activity-low';
      else if (seconds > 600 && seconds <= 1800) intensityClass = 'activity-medium';
      else if (seconds > 1800 && seconds <= 3600) intensityClass = 'activity-high';
      else if (seconds > 3600) intensityClass = 'activity-very-high';
      
      let isToday = (today.getFullYear() === year && today.getMonth() === month && today.getDate() === day);
      let classes = `cal-day ${intensityClass}`;
      if (isToday) classes += ` is-today`;

      html += `<div class="${classes}" data-date="${dateStr}">${day}</div>`;
    }

    html += `
        </div>
        <div class="calendar-legend">
          <span>Less</span>
          <div class="legend-box activity-none"></div>
          <div class="legend-box activity-low"></div>
          <div class="legend-box activity-medium"></div>
          <div class="legend-box activity-high"></div>
          <div class="legend-box activity-very-high"></div>
          <span>More</span>
        </div>
        <div id="calendarDetailPanel" class="calendar-detail-panel hidden">
          <!-- Details will load here -->
        </div>
      </div>
    `;

    this.container.innerHTML = html;

    this.container.querySelector('#calPrevMonth').addEventListener('click', () => {
      this.currentDate.setMonth(this.currentDate.getMonth() - 1);
      this.render();
    });
    this.container.querySelector('#calNextMonth').addEventListener('click', () => {
      this.currentDate.setMonth(this.currentDate.getMonth() + 1);
      this.render();
    });
    this.container.querySelector('#calTodayBtn').addEventListener('click', () => {
      this.currentDate = new Date();
      this.render();
    });

    const dayEls = this.container.querySelectorAll('.cal-day:not(.empty)');
    dayEls.forEach(el => {
      el.addEventListener('click', async (e) => {
        dayEls.forEach(d => d.classList.remove('selected'));
        el.classList.add('selected');
        const dateStr = el.getAttribute('data-date');
        await this.showDayDetails(dateStr);
      });
    });
  },

  async showDayDetails(dateStr) {
    const panel = this.container.querySelector('#calendarDetailPanel');
    panel.innerHTML = '<div class="loader">Loading details...</div>';
    panel.classList.remove('hidden');

    try {
      const details = await window.api.sessions.getDayActivity(dateStr);
      if (!details) {
        panel.innerHTML = `<div>No activity recorded for ${dateStr}.</div>`;
        return;
      }
      
      const formatTime = (secs) => {
        const h = Math.floor(secs / 3600);
        const m = Math.floor((secs % 3600) / 60);
        return h > 0 ? `${h}h ${m}m` : `${m}m`;
      };

      panel.innerHTML = `
        <div class="cal-detail-header">📅 Activity for ${fmt.dateStr(dateStr)}</div>
        <div class="cal-detail-grid">
          <div class="stat-box">
            <div class="stat-label">App Usage</div>
            <div class="stat-value">${fmt.duration(details.app_usage || 0)}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">Reading Time</div>
            <div class="stat-value">${fmt.duration(details.reading_time || 0)}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">Pages Read</div>
            <div class="stat-value">${details.pages_read || 0}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">Books Opened</div>
            <div class="stat-value">${details.books_opened || 0}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">Sessions</div>
            <div class="stat-value">${details.sessions || 0}</div>
          </div>
        </div>
      `;
    } catch (err) {
      console.error(err);
      panel.innerHTML = `<div class="error">Failed to load data.</div>`;
    }
  }
};
