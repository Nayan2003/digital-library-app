'use strict';
const { getDb } = require('./db');
const { generateId } = require('../utils/id');

// ─── App Sessions ────────────────────────────────────────────────

/** Start a new app session. Returns the session id. */
function startAppSession() {
  const db = getDb();
  const id = generateId();
  const now = Date.now();

  // Close any dangling sessions from previous crashes
  const danglers = db.prepare('SELECT id, started_at FROM app_sessions WHERE ended_at IS NULL').all();
  for (const d of danglers) {
    db.prepare('UPDATE app_sessions SET ended_at = ?, duration = ? WHERE id = ?').run(now, now - d.started_at, d.id);
  }

  db.prepare('INSERT INTO app_sessions (id, started_at) VALUES (?, ?)').run(id, now);
  return id;
}

/** End an app session. */
function endAppSession(id) {
  const now = Date.now();
  const session = getDb().prepare('SELECT * FROM app_sessions WHERE id = ?').get(id);
  if (!session) return;
  const duration = now - session.started_at;
  getDb().prepare('UPDATE app_sessions SET ended_at = ?, duration = ? WHERE id = ?').run(now, duration, id);
}

// ─── Reading Sessions ─────────────────────────────────────────────

/** Start a new reading session. Returns the session id. */
function startReadingSession(bookId, startingPage) {
  const db = getDb();
  const id = generateId();
  const now = Date.now();
  db.prepare(
    'INSERT INTO reading_sessions (id, book_id, started_at, starting_page, ending_page, pages_read) VALUES (?, ?, ?, ?, ?, 0)'
  ).run(id, bookId, now, startingPage, startingPage);
  return id;
}

/** End a reading session. */
function endReadingSession(id, endingPage) {
  const db = getDb();
  const session = db.prepare('SELECT * FROM reading_sessions WHERE id = ?').get(id);
  if (!session) return null;
  const now = Date.now();
  const duration = Math.round((now - session.started_at) / 1000);
  const pagesRead = Math.max(0, endingPage - session.starting_page);
  db.prepare(
    'UPDATE reading_sessions SET ended_at = ?, duration = ?, ending_page = ?, pages_read = ? WHERE id = ?'
  ).run(now, duration, endingPage, pagesRead, id);
  return { duration, pagesRead };
}

/** Update ending page mid-session. */
function updateReadingSessionPage(id, currentPage) {
  getDb().prepare('UPDATE reading_sessions SET ending_page = ? WHERE id = ?').run(currentPage, id);
}

/** Get reading sessions for a book. */
function getReadingSessionsForBook(bookId) {
  return getDb().prepare('SELECT * FROM reading_sessions WHERE book_id = ? ORDER BY started_at DESC').all(bookId);
}

/** Get daily reading time for the last N days (JS-side grouping). */
function getDailyReadingTime(days = 30) {
  const cutoff = Date.now() - days * 86400000;
  const sessions = getDb().prepare(
    'SELECT started_at, duration, pages_read FROM reading_sessions WHERE started_at >= ? AND ended_at IS NOT NULL'
  ).all(cutoff);

  const map = {};
  for (const s of sessions) {
    const date = new Date(s.started_at).toISOString().slice(0, 10);
    if (!map[date]) map[date] = { date, total_seconds: 0, pages_read: 0 };
    map[date].total_seconds += s.duration;
    map[date].pages_read += s.pages_read;
  }
  return Object.values(map).sort((a, b) => a.date.localeCompare(b.date));
}

/** Get daily app usage for the last N days (JS-side grouping). */
function getDailyAppUsage(days = 30) {
  const cutoff = Date.now() - days * 86400000;
  const sessions = getDb().prepare(
    'SELECT started_at, duration FROM app_sessions WHERE started_at >= ? AND ended_at IS NOT NULL'
  ).all(cutoff);

  const map = {};
  for (const s of sessions) {
    const date = new Date(s.started_at).toISOString().slice(0, 10);
    if (!map[date]) map[date] = { date, total_seconds: 0 };
    map[date].total_seconds += s.duration;
  }
  return Object.values(map).sort((a, b) => a.date.localeCompare(b.date));
}

/** Get activity summary for a specific date (YYYY-MM-DD). */
function getDayActivity(dateStr) {
  const db = getDb();
  const start = new Date(dateStr).getTime();
  const end = start + 86400000;

  const readSessions = db.prepare(
    'SELECT duration, pages_read, book_id FROM reading_sessions WHERE started_at >= ? AND started_at < ? AND ended_at IS NOT NULL'
  ).all(start, end);

  const appSessions = db.prepare(
    'SELECT duration FROM app_sessions WHERE started_at >= ? AND started_at < ? AND ended_at IS NOT NULL'
  ).all(start, end);

  const booksSet = new Set(readSessions.map(s => s.book_id));

  return {
    reading_time: readSessions.reduce((sum, s) => sum + s.duration, 0),
    pages_read: readSessions.reduce((sum, s) => sum + s.pages_read, 0),
    sessions: readSessions.length,
    app_usage: appSessions.reduce((sum, s) => sum + s.duration, 0),
    books_opened: booksSet.size,
  };
}

/** Get all unique dates (YYYY-MM-DD) that had reading activity. */
function getReadingDays() {
  const sessions = getDb().prepare(
    'SELECT started_at FROM reading_sessions WHERE ended_at IS NOT NULL'
  ).all();
  const days = new Set(sessions.map(s => new Date(s.started_at).toISOString().slice(0, 10)));
  return [...days].sort();
}

module.exports = {
  startAppSession, endAppSession,
  startReadingSession, endReadingSession, updateReadingSessionPage,
  getReadingSessionsForBook, getDailyReadingTime, getDailyAppUsage,
  getDayActivity, getReadingDays
};
