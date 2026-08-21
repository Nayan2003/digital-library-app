'use strict';
const { getDb } = require('./db');
const { generateId } = require('../utils/id');

const ACTIVITY_TYPES = {
  SECTION_CREATED: 'section_created',
  SECTION_DELETED: 'section_deleted',
  BOOK_ADDED: 'book_added',
  BOOK_OPENED: 'book_opened',
  BOOK_COMPLETED: 'book_completed',
  BOOK_DELETED: 'book_deleted',
  BOOKMARK_ADDED: 'bookmark_added',
};

/**
 * Log an activity event.
 */
function logActivity({ type, description, sectionId = null, bookId = null, metadata = null }) {
  const db = getDb();
  const id = generateId();
  const timestamp = Date.now();
  db.prepare(`
    INSERT INTO activity_log (id, type, timestamp, description, section_id, book_id, metadata)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, type, timestamp, description, sectionId, bookId, metadata ? JSON.stringify(metadata) : null);
}

/**
 * Get recent activity log entries.
 * @param {number} limit
 */
function getRecentActivity(limit = 100) {
  return getDb().prepare(`
    SELECT a.*,
      s.name as section_name,
      b.title as book_title
    FROM activity_log a
    LEFT JOIN sections s ON s.id = a.section_id
    LEFT JOIN books b ON b.id = a.book_id
    ORDER BY a.timestamp DESC
    LIMIT ?
  `).all(limit);
}

/** Clear all activity history. */
function clearActivity() {
  getDb().prepare('DELETE FROM activity_log').run();
}

module.exports = { logActivity, getRecentActivity, clearActivity, ACTIVITY_TYPES };
