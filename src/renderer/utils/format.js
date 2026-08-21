/**
 * Format utilities for the renderer process.
 */

window.fmt = {
  /**
   * Format seconds to human-readable duration.
   * @param {number} seconds
   * @returns {string}
   */
  duration(seconds) {
    if (!seconds || seconds < 1) return '0m';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    if (h > 0 && m > 0) return `${h}h ${m}m`;
    if (h > 0) return `${h}h`;
    return `${m}m`;
  },

  /**
   * Format a timestamp to a readable date string.
   * @param {number} ts - Unix timestamp in ms
   * @param {object} opts
   */
  date(ts, opts = {}) {
    if (!ts) return 'Never';
    const d = new Date(ts);
    const defaultOpts = { day: 'numeric', month: 'short', year: 'numeric' };
    return d.toLocaleDateString('en-US', { ...defaultOpts, ...opts });
  },

  /**
   * Format timestamp as short date (e.g. "16 Aug 2026")
   */
  shortDate(ts) {
    if (!ts) return '—';
    return this.date(ts, { day: 'numeric', month: 'short', year: 'numeric' });
  },

  /**
   * Format timestamp as time string.
   */
  time(ts) {
    if (!ts) return '';
    return new Date(ts).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  },

  /**
   * Format a timestamp as relative time (e.g. "2 hours ago")
   */
  relative(ts) {
    if (!ts) return 'Never';
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / 60000);
    const hrs = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    if (hrs < 24) return `${hrs}h ago`;
    if (days < 7) return `${days}d ago`;
    return this.shortDate(ts);
  },

  /**
   * Format progress as percentage string.
   */
  progress(value) {
    return `${Math.round((value || 0) * 100)}%`;
  },

  /**
   * Format file size.
   */
  fileSize(bytes) {
    if (!bytes) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  },

  /**
   * Get greeting based on current time.
   */
  greeting() {
    const h = new Date().getHours();
    if (h < 12) return 'Good Morning';
    if (h < 17) return 'Good Afternoon';
    if (h < 21) return 'Good Evening';
    return 'Good Night';
  },

  /**
   * Format today's date in full.
   */
  todayFull() {
    return new Date().toLocaleDateString('en-US', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });
  },

  /**
   * Format a number with comma separators.
   */
  number(n) {
    return (n || 0).toLocaleString();
  },

  /**
   * Convert a reading_sessions day list to streak display text.
   */
  streak(n) {
    if (!n) return '0 days';
    if (n === 1) return '1 day';
    return `${n} days`;
  },

  /**
   * Format YYYY-MM-DD string to display format.
   */
  dateStr(str) {
    if (!str) return '—';
    const [y, m, d] = str.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
  },
};
