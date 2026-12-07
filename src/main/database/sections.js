'use strict';
const { getDb } = require('./db');
const { generateId } = require('../utils/id');
const { deleteManagedPdf, deleteCoverImage } = require('../utils/storage');

/** @returns {object[]} All sections ordered by created_at DESC */
function getAllSections() {
  return getDb().prepare(`
    SELECT s.*,
      (SELECT COUNT(*) FROM books b WHERE b.section_id = s.id) as book_count
    FROM sections s
    ORDER BY s.created_at DESC
  `).all();
}

/** @param {string} id */
function getSectionById(id) {
  return getDb().prepare('SELECT * FROM sections WHERE id = ?').get(id);
}

/**
 * @param {string} name
 * @returns {object} Created section
 */
function createSection(name) {
  const db = getDb();
  const id = generateId();
  const now = Date.now();
  db.prepare('INSERT INTO sections (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)').run(id, name.trim(), now, now);
  return getSectionById(id);
}

/**
 * @param {string} id
 * @param {string} name
 */
function updateSection(id, name) {
  const now = Date.now();
  getDb().prepare('UPDATE sections SET name = ?, updated_at = ? WHERE id = ?').run(name.trim(), now, id);
  return getSectionById(id);
}

/**
 * @param {string} id
 * @param {boolean} deleteBooks - also delete associated books
 */
function deleteSection(id, deleteBooks = false) {
  const db = getDb();
  const books = db.prepare('SELECT id, file_path, cover_path, is_managed FROM books WHERE section_id = ?').all(id);
  const del = db.transaction(() => {
    for (const book of books) {
      db.prepare('DELETE FROM reading_sessions WHERE book_id = ?').run(book.id);
      db.prepare('DELETE FROM bookmarks WHERE book_id = ?').run(book.id);
      db.prepare('DELETE FROM book_collections WHERE book_id = ?').run(book.id);
    }
    db.prepare('DELETE FROM books WHERE section_id = ?').run(id);
    db.prepare('DELETE FROM sections WHERE id = ?').run(id);
  });
  del();

  for (const book of books) {
    if (book.is_managed) deleteManagedPdf(book.file_path);
    if (book.cover_path) deleteCoverImage(book.cover_path);
  }
}

module.exports = { getAllSections, getSectionById, createSection, updateSection, deleteSection };
