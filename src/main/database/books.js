'use strict';
const { getDb } = require('./db');
const { generateId } = require('../utils/id');

/** @param {string} sectionId */
function getBooksBySection(sectionId) {
  return getDb().prepare(`
    SELECT * FROM books WHERE section_id = ? ORDER BY created_at DESC
  `).all(sectionId);
}

/** @param {string} id */
function getBookById(id) {
  return getDb().prepare('SELECT * FROM books WHERE id = ?').get(id);
}

/** @returns {object[]} All books */
function getAllBooks() {
  return getDb().prepare('SELECT * FROM books ORDER BY last_opened_at DESC').all();
}

/**
 * Create a new book entry.
 * @param {object} data
 */
function createBook({ sectionId, title, filePath, fileName, totalPages = 0 }) {
  const db = getDb();
  const id = generateId();
  const now = Date.now();
  db.prepare(`
    INSERT INTO books (id, section_id, title, file_path, file_name, created_at, updated_at,
      last_opened_at, total_pages, current_page, progress, completed, total_reading_time)
    VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, 1, 0.0, 0, 0)
  `).run(id, sectionId, title.trim(), filePath, fileName, now, now, totalPages);
  return getBookById(id);
}

/**
 * Update book metadata (title, section, etc.)
 */
function updateBook(id, fields) {
  const db = getDb();
  const book = getBookById(id);
  if (!book) return null;
  const updated = { ...book, ...fields, updated_at: Date.now() };
  db.prepare(`
    UPDATE books SET
      section_id = ?, title = ?, file_path = ?, file_name = ?,
      updated_at = ?, last_opened_at = ?,
      total_pages = ?, current_page = ?, progress = ?,
      completed = ?, total_reading_time = ?
    WHERE id = ?
  `).run(
    updated.section_id, updated.title, updated.file_path, updated.file_name,
    updated.updated_at, updated.last_opened_at,
    updated.total_pages, updated.current_page, updated.progress,
    updated.completed, updated.total_reading_time,
    id
  );
  return getBookById(id);
}

/**
 * Update reading progress for a book.
 */
function updateProgress(id, currentPage, totalPages) {
  const progress = totalPages > 0 ? Math.round((currentPage / totalPages) * 100) / 100 : 0;
  const completed = currentPage >= totalPages && totalPages > 0 ? 1 : 0;
  const now = Date.now();
  getDb().prepare(`
    UPDATE books SET current_page = ?, total_pages = ?, progress = ?,
      completed = ?, updated_at = ?
    WHERE id = ?
  `).run(currentPage, totalPages, progress, completed, now, id);
  return getBookById(id);
}

/**
 * Record a book being opened.
 */
function recordOpened(id) {
  const now = Date.now();
  getDb().prepare('UPDATE books SET last_opened_at = ?, updated_at = ? WHERE id = ?').run(now, now, id);
}

/**
 * Add reading time (in seconds) to a book.
 */
function addReadingTime(id, seconds) {
  getDb().prepare('UPDATE books SET total_reading_time = total_reading_time + ? WHERE id = ?').run(seconds, id);
}

/**
 * Mark a book as completed.
 */
function markCompleted(id, completed = true) {
  const now = Date.now();
  getDb().prepare('UPDATE books SET completed = ?, updated_at = ? WHERE id = ?').run(completed ? 1 : 0, now, id);
  return getBookById(id);
}

/** Delete a book and its associated data */
function deleteBook(id) {
  const db = getDb();
  const del = db.transaction(() => {
    db.prepare('DELETE FROM reading_sessions WHERE book_id = ?').run(id);
    db.prepare('DELETE FROM bookmarks WHERE book_id = ?').run(id);
    db.prepare('DELETE FROM books WHERE id = ?').run(id);
  });
  del();
}

/** Full-text search across books */
function searchBooks(query) {
  const q = `%${query}%`;
  return getDb().prepare(`
    SELECT b.*, s.name as section_name
    FROM books b
    LEFT JOIN sections s ON s.id = b.section_id
    WHERE b.title LIKE ? OR b.file_name LIKE ?
    ORDER BY b.last_opened_at DESC
    LIMIT 20
  `).all(q, q);
}

/** Bookmarks */
function addBookmark(bookId, page, note = '') {
  const db = getDb();
  const id = generateId();
  const now = Date.now();
  db.prepare('INSERT INTO bookmarks (id, book_id, page, note, created_at) VALUES (?, ?, ?, ?, ?)').run(id, bookId, page, note, now);
  return { id, bookId, page, note, created_at: now };
}

function getBookmarks(bookId) {
  return getDb().prepare('SELECT * FROM bookmarks WHERE book_id = ? ORDER BY page ASC').all(bookId);
}

function deleteBookmark(id) {
  getDb().prepare('DELETE FROM bookmarks WHERE id = ?').run(id);
}

module.exports = {
  getBooksBySection, getBookById, getAllBooks, createBook, updateBook,
  updateProgress, recordOpened, addReadingTime, markCompleted, deleteBook,
  searchBooks, addBookmark, getBookmarks, deleteBookmark
};
