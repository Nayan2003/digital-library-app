'use strict';
const { getDb } = require('./db');

/**
 * Aggregate dashboard statistics.
 */
function getDashboardStats() {
  const db = getDb();

  const sections = db.prepare('SELECT COUNT(*) as count FROM sections').get();
  const books = db.prepare('SELECT COUNT(*) as count FROM books').get();
  const completed = db.prepare('SELECT COUNT(*) as count FROM books WHERE completed = 1').get();
  const totalPages = db.prepare('SELECT COALESCE(SUM(pages_read), 0) as total FROM reading_sessions WHERE ended_at IS NOT NULL').get();
  const totalReadingTime = db.prepare('SELECT COALESCE(SUM(duration), 0) as total FROM reading_sessions WHERE ended_at IS NOT NULL').get();
  const totalAppTime = db.prepare('SELECT COALESCE(SUM(duration), 0) as total FROM app_sessions WHERE ended_at IS NOT NULL').get();
  const streak = db.prepare('SELECT * FROM reading_streak WHERE id = 1').get();

  // Today's reading time
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayReading = db.prepare(
    'SELECT COALESCE(SUM(duration), 0) as total FROM reading_sessions WHERE started_at >= ? AND ended_at IS NOT NULL'
  ).get(todayStart.getTime());

  return {
    totalSections: sections ? sections.count : 0,
    totalBooks: books ? books.count : 0,
    completedBooks: completed ? completed.count : 0,
    totalPagesRead: totalPages ? totalPages.total : 0,
    totalReadingTime: totalReadingTime ? totalReadingTime.total : 0,
    totalAppTime: totalAppTime ? totalAppTime.total : 0,
    currentStreak: streak ? streak.current_streak : 0,
    longestStreak: streak ? streak.longest_streak : 0,
    todayReadingTime: todayReading ? todayReading.total : 0,
  };
}

/**
 * Get reading stats for charts — returns raw session data for JS-side grouping.
 */
function getReadingChartData(days = 14) {
  const db = getDb();
  const cutoff = Date.now() - days * 86400000;

  const sessions = db.prepare(
    'SELECT started_at, duration, pages_read FROM reading_sessions WHERE started_at >= ? AND ended_at IS NOT NULL ORDER BY started_at ASC'
  ).all(cutoff);

  const appSessions = db.prepare(
    'SELECT started_at, duration FROM app_sessions WHERE started_at >= ? AND ended_at IS NOT NULL ORDER BY started_at ASC'
  ).all(cutoff);

  return { sessions, appSessions };
}

/**
 * Get most read sections.
 */
function getMostReadSections(limit = 5) {
  const db = getDb();
  const sections = db.prepare('SELECT * FROM sections').all();
  const results = [];

  for (const s of sections) {
    const books = db.prepare('SELECT id FROM books WHERE section_id = ?').all(s.id);
    let reading_time = 0;
    for (const b of books) {
      const r = db.prepare('SELECT COALESCE(SUM(duration), 0) as t FROM reading_sessions WHERE book_id = ? AND ended_at IS NOT NULL').get(b.id);
      if (r) reading_time += r.t;
    }
    results.push({ ...s, book_count: books.length, reading_time });
  }

  return results.sort((a, b) => b.reading_time - a.reading_time).slice(0, limit);
}

/**
 * Get most read books.
 */
function getMostReadBooks(limit = 5) {
  const db = getDb();
  const books = db.prepare('SELECT b.*, s.name as section_name FROM books b LEFT JOIN sections s ON s.id = b.section_id').all();
  const results = [];

  for (const b of books) {
    const r = db.prepare('SELECT COALESCE(SUM(duration), 0) as t, COALESCE(SUM(pages_read), 0) as p FROM reading_sessions WHERE book_id = ? AND ended_at IS NOT NULL').get(b.id);
    results.push({ ...b, reading_time: r ? r.t : 0, pages_read_total: r ? r.p : 0 });
  }

  return results.sort((a, b) => b.reading_time - a.reading_time).slice(0, limit);
}

/**
 * Get all reading days with reading time for calendar heat map.
 */
function getActivityCalendar() {
  const db = getDb();
  const sessions = db.prepare(
    'SELECT started_at, duration FROM reading_sessions WHERE ended_at IS NOT NULL'
  ).all();

  // Group by date on JS side
  const map = {};
  for (const s of sessions) {
    const date = new Date(s.started_at).toISOString().slice(0, 10);
    if (!map[date]) map[date] = 0;
    map[date] += s.duration;
  }

  return Object.entries(map).map(([date, reading_seconds]) => ({ date, reading_seconds }));
}

/** Update reading streak in DB. */
function updateStreak(currentStreak, longestStreak, lastReadDate) {
  getDb().prepare(
    'UPDATE reading_streak SET current_streak = ?, longest_streak = ?, last_read_date = ? WHERE id = 1'
  ).run(currentStreak, longestStreak, lastReadDate);
}

module.exports = {
  getDashboardStats, getReadingChartData, getMostReadSections,
  getMostReadBooks, getActivityCalendar, updateStreak
};
